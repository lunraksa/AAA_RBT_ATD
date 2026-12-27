/**
 * REST API Server for AAA Robotics Attendance
 * Connects front-end application to PostgreSQL (or automatic JSON database fallback)
 * Serves web application files and provides JSON REST endpoints.
 */

const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const { Pool } = require('pg');
require('dotenv').config();

const app = express();
app.disable('x-powered-by');
const PORT = parseInt(process.env.PORT, 10) || 5000;

// ============================================================================
// SECURITY MIDDLEWARE (Headers, Strict CORS, Rate Limiting, Signed Sessions)
// ============================================================================
const CSP_HEADER_VALUE = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' https://www.gstatic.com https://*.firebaseio.com https://apis.google.com",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "connect-src 'self' https://*.firebaseio.com wss://*.firebaseio.com https://firestore.googleapis.com https://*.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://api.telegram.org https://script.google.com https://script.googleusercontent.com",
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'"
].join('; ');

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader('Content-Security-Policy', CSP_HEADER_VALUE);
  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

const TRUSTED_ORIGINS = new Set([
  'https://new-phi-eight-77.vercel.app',
  'https://aaa-rbt.web.app',
  'https://aaa-rbt.firebaseapp.com',
  ...(process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(o => o.trim())
    .filter(Boolean)
]);

app.use(cors({
  origin(origin, callback) {
    // Allow same-origin / non-browser tools (no Origin header)
    if (!origin) return callback(null, true);
    const isLocal = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
    if (isLocal || TRUSTED_ORIGINS.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS policy'));
  },
  credentials: true
}));

app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Simple In-Memory Rate Limiter with Automatic Stale-Bucket Pruning
const rateBuckets = new Map();
function createRateLimiter({ windowMs, max, keyPrefix }) {
  return (req, res, next) => {
    const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown').toString().split(',')[0].trim();
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets.entries()) {
        if (!v || now > v.resetAt) rateBuckets.delete(k);
      }
    }
    let bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      bucket = { count: 0, resetAt: now + windowMs };
      rateBuckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      const retrySec = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        success: false,
        error: `Too many requests. Please wait ${retrySec}s and try again.`
      });
    }
    next();
  };
}

const loginRateLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 15, keyPrefix: 'login' });
const apiWriteRateLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 120, keyPrefix: 'write' });

// HMAC-SHA256 Signed Session Token Helper (Server-side Auth)
const SESSION_SECRET = process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(String(process.env.FIREBASE_API_KEY || 'aaa-rbt-local') + ':session-v2').digest('hex');
const SESSION_COOKIE_NAME = 'aaa_rbt_session';

function signSessionToken(payload) {
  const data = Buffer.from(JSON.stringify({
    ...payload,
    iat: Date.now(),
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000 // 30 days persistent session
  })).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [data, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!parsed || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  cookieHeader.split(';').forEach(part => {
    const idx = part.indexOf('=');
    if (idx > 0) {
      out[part.slice(0, idx).trim()] = decodeURIComponent(part.slice(idx + 1).trim());
    }
  });
  return out;
}

function getAuthenticatedSession(req) {
  const cookies = parseCookies(req.headers.cookie);
  const bearer = (req.headers.authorization || '').startsWith('Bearer ')
    ? req.headers.authorization.slice(7).trim()
    : '';
  const headerToken = req.headers['x-auth-token'] || '';
  const token = cookies[SESSION_COOKIE_NAME] || bearer || headerToken;
  return verifySessionToken(token);
}

function requireAuth(req, res, next) {
  const session = getAuthenticatedSession(req);
  if (!session) {
    return res.status(401).json({
      success: false,
      error: 'Authentication required. Please sign in.'
    });
  }
  req.userSession = session;
  next();
}

function requireAdmin(req, res, next) {
  const session = getAuthenticatedSession(req);
  if (!session || !session.isAdmin) {
    return res.status(401).json({
      success: false,
      error: 'Administrator authentication required. Please sign in again.'
    });
  }
  req.adminSession = session;
  next();
}

function timingSafeStrEqual(a, b) {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordOnServer(plainPass, storedPass) {
  const input = String(plainPass || '').trim();
  const stored = String(storedPass || '').trim();
  if (!input || !stored) return false;
  if (stored.startsWith('sha256$')) {
    const parts = stored.split('$');
    if (parts.length !== 3) return false;
    const [, salt, expectedHex] = parts;
    const actualHex = crypto.createHash('sha256').update(`${salt}:AAA_RBT_PWD_V1:${input}`).digest('hex');
    return timingSafeStrEqual(actualHex, expectedHex);
  }
  return timingSafeStrEqual(input, stored);
}

function sanitizeProfile(profile) {
  if (!profile || typeof profile !== 'object') return {};
  const clean = { ...profile };
  delete clean.password;
  delete clean.pin;
  return clean;
}

// Explicit Block on Sensitive Server Files (Defense-in-Depth)
app.use((req, res, next) => {
  const lowerPath = (req.path || '').toLowerCase();
  const forbiddenPatterns = [
    /^\/\.env/i,
    /serviceaccount/i,
    /^\/local_db\.json$/i,
    /^\/auth_users\.json$/i,
    /^\/server\.js$/i,
    /^\/firebase-admin\.js$/i,
    /^\/schema\.sql$/i,
    /^\/package(-lock)?\.json$/i,
    /^\/(sync|test|cleanup|restore|setup|update|view)-.*\.js$/i,
    /^\/database\.rules\.json$/i,
    /\.rules$/i,
    /\.(bat|cmd|ps1|sh|sql|log)$/i,
    /^\/\.git/i,
    /^\/scratch/i,
    /^\/google-apps-script/i,
    /^\/security/i
  ];
  if (forbiddenPatterns.some(rx => rx.test(lowerPath))) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
});

// Explicit Allowlisted Static Front-End Routes (NEVER serve entire __dirname!)
app.get('/index.html', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});
app.get('/styles.css', (req, res) => {
  res.setHeader('Content-Type', 'text/css');
  res.sendFile(path.join(__dirname, 'styles.css'));
});
app.get('/app.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'app.js'));
});
app.get('/db.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'db.js'));
});
app.get('/storage.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'storage.js'));
});
app.get('/face-engine.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'face-engine.js'));
});
app.get('/firebase-config.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'firebase-config.js'));
});
app.get('/firebase-client.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'firebase-client.js'));
});
app.get('/postgres-client.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'postgres-client.js'));
});
app.get('/html2pdf.bundle.min.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript');
  res.sendFile(path.join(__dirname, 'html2pdf.bundle.min.js'));
});
app.get('/i18n.js', (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.sendFile(path.join(__dirname, 'i18n.js'));
});
app.get('/manifest.json', (req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
  res.sendFile(path.join(__dirname, 'manifest.json'));
});

// Explicit handler for safe public assets folder ONLY
app.use('/assets', express.static(path.join(__dirname, 'assets'), { dotfiles: 'deny' }));
app.get('/assets/:file', (req, res) => {
  const filePath = path.join(__dirname, 'assets', path.basename(req.params.file));
  if (fs.existsSync(filePath)) {
    return res.sendFile(filePath);
  }
  res.status(404).send('Asset not found');
});


// Cloud Firestore Admin SDK Integration
let firestoreAdminDb = null;
try {
  const fbAdmin = require('./firebase-admin');
  if (fbAdmin && fbAdmin.db) {
    firestoreAdminDb = fbAdmin.db;
    console.log('✅ [Server] Cloud Firestore Admin SDK connected.');
  }
} catch (e) {
  console.warn('⚠️ [Server] Firebase Admin load notice:', e.message);
}

// ============================================================================
// LOCAL JSON DATABASE FALLBACK (Guarantees zero-config operation if PG is off)
// ============================================================================
const LOCAL_DB_PATH = path.join(__dirname, 'local_db.json');

function readLocalDb() {
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      return JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf-8'));
    }
  } catch (e) {
    console.warn('[Local DB Notice] Read error, resetting:', e.message);
  }
  return {
    profile: {
      name: 'LUN RAKSA',
      role: 'Head Administrator',
      photo: 'assets/lun_raksa.jpg',
      email: 'raksa.lun@robotics.edu',
      phone: '+855 12 888 999',
      bio: 'Robotics & AI Department Head',
      password: 'admin123',
      pin: '1234',
      isAdmin: true
    },
    students: [],
    logs: [],
    settings: {
      soundEnabled: true,
      theme: 'default'
    }
  };
}

function writeLocalDb(data) {
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  } catch (e) {
    console.error('[Local DB Error] Write failed:', e.message);
  }
}

// Ensure default JSON DB exists
if (!fs.existsSync(LOCAL_DB_PATH)) {
  writeLocalDb(readLocalDb());
}

// ============================================================================
// POSTGRESQL POOL CONNECTION & INITIALIZATION
// ============================================================================
let isPgConnected = false;
const pool = new Pool({
  user: process.env.PGUSER || 'postgres',
  host: process.env.PGHOST || 'localhost',
  database: process.env.PGDATABASE || 'robotics_attendance',
  password: process.env.PGPASSWORD || 'postgres',
  port: parseInt(process.env.PGPORT, 10) || 5433,
  connectionTimeoutMillis: 2500
});

async function startDatabase() {
  pool.connect((err, client, release) => {
    if (err) {
      isPgConnected = false;
      console.log('ℹ️  [Database Mode] PostgreSQL offline. Running on high-performance Local JSON Database (local_db.json)');
    } else {
      isPgConnected = true;
      console.log('✅ [Database Mode] Connected to PostgreSQL:', process.env.PGDATABASE || 'robotics_attendance');
      release();
      initSchema();
    }
  });
}

startDatabase();

async function initSchema() {
  const schemaQuery = `
    CREATE TABLE IF NOT EXISTS students (
      id VARCHAR(30) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      branch VARCHAR(50) DEFAULT 'Funmall',
      class VARCHAR(50) NOT NULL,
      session VARCHAR(50) DEFAULT 'Session 1',
      department VARCHAR(50) DEFAULT 'Saturday',
      email VARCHAR(150),
      photo TEXT,
      descriptor JSONB
    );

    CREATE TABLE IF NOT EXISTS attendance_logs (
      id VARCHAR(80) PRIMARY KEY,
      student_id VARCHAR(30),
      student_name VARCHAR(150) NOT NULL,
      class VARCHAR(50) NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
      date DATE NOT NULL,
      status VARCHAR(30) NOT NULL,
      confidence FLOAT DEFAULT 1.0,
      mode VARCHAR(80) DEFAULT 'ID Check-in'
    );

    CREATE TABLE IF NOT EXISTS settings (
      key VARCHAR(50) PRIMARY KEY,
      value JSONB NOT NULL
    );

    CREATE TABLE IF NOT EXISTS deleted_students (
      id VARCHAR(30) PRIMARY KEY,
      name VARCHAR(150) NOT NULL,
      branch VARCHAR(50) DEFAULT 'Funmall',
      class VARCHAR(50) NOT NULL,
      department VARCHAR(50) DEFAULT 'Saturday',
      photo TEXT,
      deleted_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
    );

    ALTER TABLE students ADD COLUMN IF NOT EXISTS branch VARCHAR(50) DEFAULT 'Funmall';
    ALTER TABLE deleted_students ADD COLUMN IF NOT EXISTS branch VARCHAR(50) DEFAULT 'Funmall';
    ALTER TABLE students ADD COLUMN IF NOT EXISTS session VARCHAR(50) DEFAULT 'Session 1';

    CREATE INDEX IF NOT EXISTS idx_logs_date ON attendance_logs(date);
    CREATE INDEX IF NOT EXISTS idx_logs_student ON attendance_logs(student_id);
    CREATE INDEX IF NOT EXISTS idx_students_class ON students(class);
    CREATE INDEX IF NOT EXISTS idx_students_branch ON students(branch);
  `;
  try {
    await pool.query(schemaQuery);
    console.log('[PostgreSQL Schema] Tables verified & ready with branch column.');
  } catch (e) {
    console.warn('[PostgreSQL Schema Warning]', e.message);
  }
}

// ============================================================================
// REST API ENDPOINTS
// ============================================================================

// 1. API Documentation & Overview
app.get('/api', (req, res) => {
  res.json({
    name: 'Robotics School Attendance REST API',
    version: '2.5.0',
    status: 'online',
    database: isPgConnected ? 'PostgreSQL' : 'Local JSON DB (local_db.json)',
    endpoints: {
      'GET /api/health': 'Check system & database connectivity',
      'GET /api/profile': 'Retrieve Administrator Profile details',
      'POST /api/profile': 'Save / update Administrator Profile (name, photo, role, bio, etc.)',
      'GET /api/students': 'Retrieve list of all enrolled students',
      'POST /api/students': 'Register new student or update student details',
      'DELETE /api/students/:id': 'Remove student from system roster',
      'GET /api/logs': 'Get all attendance check-in records',
      'POST /api/logs': 'Record student check-in log entry',
      'GET /api/stats': 'Get high-level summary KPIs (total students, present today, etc.)',
      'GET /api/settings': 'Get system preferences and theme config',
      'POST /api/settings': 'Save system preferences',
      'GET /api/firebase/config': 'Get Firebase web application SDK configuration',
      'GET /api/firebase/status': 'Check Firebase Realtime Database connection health',
      'POST /api/firebase/seed': 'Push local/PostgreSQL data directly to Firebase Realtime Database'
    }
  });
});

// 2. Health Check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    database: isPgConnected ? 'PostgreSQL' : 'Local JSON Storage',
    timestamp: new Date().toISOString()
  });
});

// 2b. Server-Side Signed Auth Session Endpoints (HttpOnly Cookie + Bearer Token)
const AUTHORIZED_ADMIN_USERNAMES = new Set([
  'lunraksa', 'raksa', 'rompheaktra', 'seangnavorn', 'nysokchanthyphynit',
  'leab', 'bleab', 'reach', 'bunchhay', 'romdoul', 'socheata', 'sovanlyseth',
  'kimhuoy', 'choukimhuoy', 'runsokheng', 'sokheng', 'seanmonyneath', 'monyneath',
  'sronsovannary', 'sovannary', 'uongvoleak', 'voleak', 'sreymechly', 'sreymech', 'lysreymech'
]);

app.post('/api/auth/login', loginRateLimiter, async (req, res) => {
  const { username, password, name, role, isAdmin } = req.body || {};
  const cleanUser = String(username || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanPass = String(password || '').trim();

  if (!cleanUser || !cleanPass) {
    return res.status(400).json({ success: false, error: 'Username and password are required.' });
  }

  // Verify credentials against live Firebase admin record or local database
  if (isAdmin) {
    const db = readLocalDb();
    let cloudAdmin = null;
    try {
      const dbUrl = (process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com').replace(/\/$/, '');
      const r = await fetch(`${dbUrl}/admins/${encodeURIComponent(cleanUser)}.json`);
      if (r.ok) cloudAdmin = await r.json();
    } catch (e) { }

    const isKnownAdmin = Boolean(cloudAdmin && !cloudAdmin.deleted && !cloudAdmin.disabled) ||
      AUTHORIZED_ADMIN_USERNAMES.has(cleanUser) ||
      (db.profile && String(db.profile.username || '').toLowerCase() === cleanUser);

    if (!isKnownAdmin) {
      return res.status(403).json({ success: false, error: 'Unauthorized administrator account.' });
    }
    if (cloudAdmin && (cloudAdmin.deleted || cloudAdmin.disabled) && cleanUser !== 'lunraksa' && cleanUser !== 'raksa') {
      return res.status(403).json({ success: false, error: 'Administrator account is disabled.' });
    }

    const expectedPass = String(
      (cloudAdmin && cloudAdmin.password) ||
      process.env.ADMIN_MASTER_PASSWORD ||
      (db.profile && db.profile.password) ||
      ''
    ).trim();

    if (!verifyPasswordOnServer(cleanPass, expectedPass)) {
      return res.status(401).json({ success: false, error: 'Invalid credentials.' });
    }
  }

  const token = signSessionToken({
    username: cleanUser,
    name: String(name || username).slice(0, 120),
    role: isAdmin ? String(role || 'Administrator').slice(0, 80) : 'Standard User',
    isAdmin: Boolean(isAdmin)
  });

  const isProd = process.env.NODE_ENV === 'production' || req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${30 * 24 * 60 * 60}${isProd ? '; Secure' : ''}`
  );

  res.json({
    success: true,
    token,
    session: { username: cleanUser, isAdmin: Boolean(isAdmin) }
  });
});

app.post('/api/auth/logout', (req, res) => {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Strict; Max-Age=0`);
  res.json({ success: true });
});

app.get('/api/auth/me', (req, res) => {
  const session = getAuthenticatedSession(req);
  if (!session) {
    return res.json({ authenticated: false, isAdmin: false });
  }
  res.json({
    authenticated: true,
    isAdmin: Boolean(session.isAdmin),
    username: session.username,
    name: session.name,
    role: session.role
  });
});

// 3. Admin Profile: Get Profile (Sanitized — never leaks password or PIN)
app.get('/api/profile', async (req, res) => {
  try {
    if (isPgConnected) {
      const result = await pool.query("SELECT value FROM settings WHERE key = 'adminProfile'");
      if (result.rows.length > 0) {
        return res.json(sanitizeProfile(result.rows[0].value));
      }
    }
    const db = readLocalDb();
    res.json(sanitizeProfile(db.profile));
  } catch (err) {
    const db = readLocalDb();
    res.json(sanitizeProfile(db.profile));
  }
});

// 4. Admin Profile: Update Profile (Name, Image, Role, Bio, More...)
app.post('/api/profile', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const profileData = req.body;
  if (!profileData || typeof profileData !== 'object') {
    return res.status(400).json({ error: 'Invalid profile data payload' });
  }

  try {
    // Save to local JSON DB
    const db = readLocalDb();
    db.profile = { ...db.profile, ...profileData };
    writeLocalDb(db);

    // Save to PostgreSQL if available
    if (isPgConnected) {
      await pool.query(
        "INSERT INTO settings (key, value) VALUES ('adminProfile', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
        [JSON.stringify(db.profile)]
      );
    }

    // Sync to Cloud Firestore via Admin SDK
    if (firestoreAdminDb) {
      try {
        await firestoreAdminDb.collection('admin_profile').doc('profile').set({
          ...db.profile,
          updatedAt: new Date().toISOString()
        }, { merge: true });
        console.log('[Firestore Admin] Admin profile synced to Cloud Firestore.');
      } catch (fsErr) {
        console.warn('[Firestore Admin] Profile save notice:', fsErr.message);
      }
    }

    res.json({
      success: true,
      message: 'Admin profile updated successfully!',
      profile: sanitizeProfile(db.profile)
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 5. Students: Get All Students (Authenticated users only)
app.get('/api/students', requireAuth, async (req, res) => {
  try {
    if (isPgConnected) {
      const result = await pool.query('SELECT * FROM students ORDER BY id ASC');
      return res.json(result.rows);
    }
    const db = readLocalDb();
    res.json(db.students || []);
  } catch (err) {
    const db = readLocalDb();
    res.json(db.students || []);
  }
});

// 6. Students: Add or Update Student
app.post('/api/students', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const { id, name, branch, class: className, session, department, email, photo, descriptor, schedule, sessionsPaid, remark } = req.body;
  if (!id || !name) {
    return res.status(400).json({ error: 'Student ID and Full Name are required.' });
  }

  const studentObj = {
    id,
    name,
    branch: branch || 'Funmall',
    class: className || 'AI',
    session: session || 'Session 1',
    department: department || 'Saturday',
    schedule: schedule || 'Saturday Morning (08:30-10:00AM)',
    sessionsPaid: sessionsPaid || '11 SESSIONS',
    remark: remark || '',
    email: email || '',
    photo: photo || null,
    descriptor: descriptor || []
  };

  try {
    // Save to local JSON
    const db = readLocalDb();
    const existingIndex = db.students.findIndex(s => s.id === id);
    if (existingIndex >= 0) {
      db.students[existingIndex] = { ...db.students[existingIndex], ...studentObj };
    } else {
      db.students.push(studentObj);
    }
    writeLocalDb(db);

    // Save to Postgres if connected
    if (isPgConnected) {
      const query = `
        INSERT INTO students (id, name, branch, class, session, department, email, photo, descriptor)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (id) 
        DO UPDATE SET name = $2, branch = $3, class = $4, session = $5, department = $6, email = $7, photo = EXCLUDED.photo, descriptor = EXCLUDED.descriptor
        RETURNING *;
      `;
      const values = [id, name, studentObj.branch, studentObj.class, studentObj.session, studentObj.department, studentObj.email, studentObj.photo, JSON.stringify(studentObj.descriptor)];
      await pool.query(query, values);
    }

    // Sync to Cloud Firestore via Admin SDK
    if (firestoreAdminDb) {
      try {
        await firestoreAdminDb.collection('students').doc(id).set({
          ...studentObj,
          updatedAt: new Date().toISOString()
        }, { merge: true });
        console.log(`[Firestore Admin] Student ${id} synced to Cloud Firestore.`);
      } catch (fsErr) {
        console.warn('[Firestore Admin] Student save notice:', fsErr.message);
      }
    }

    res.json({ success: true, student: studentObj });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 7. Students: Delete Student
app.delete('/api/students/:id', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const studentId = req.params.id;
  try {
    const db = readLocalDb();
    db.students = db.students.filter(s => s.id !== studentId);
    writeLocalDb(db);

    if (isPgConnected) {
      await pool.query('DELETE FROM students WHERE id = $1', [studentId]);
    }

    // Sync deletion to Cloud Firestore via Admin SDK
    if (firestoreAdminDb) {
      try {
        await firestoreAdminDb.collection('students').doc(studentId).delete();
        console.log(`[Firestore Admin] Student ${studentId} removed from Cloud Firestore.`);
      } catch (fsErr) { }
    }

    res.json({ success: true, id: studentId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 8. Attendance Logs: Get All Logs (Authenticated users only)
app.get('/api/logs', requireAuth, async (req, res) => {
  try {
    if (isPgConnected) {
      const result = await pool.query('SELECT id, student_id AS "studentId", student_name AS "studentName", class, timestamp, date, status, confidence, mode FROM attendance_logs ORDER BY timestamp DESC');
      return res.json(result.rows);
    }
    const db = readLocalDb();
    res.json(db.logs || []);
  } catch (err) {
    const db = readLocalDb();
    res.json(db.logs || []);
  }
});

// 9. Attendance Logs: Add Log Entry
app.post('/api/logs', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const { id, studentId, studentName, class: className, timestamp, date, status, confidence, mode } = req.body;
  const logEntry = {
    id: id || `LOG-${Date.now()}`,
    studentId: studentId || '',
    studentName: studentName || 'Unknown Student',
    class: className || 'AI',
    timestamp: timestamp || new Date().toISOString(),
    date: date || new Date().toISOString().split('T')[0],
    status: status || 'Present',
    confidence: confidence || 1.0,
    mode: mode || 'ID Check-in'
  };

  try {
    const db = readLocalDb();
    db.logs.unshift(logEntry);
    if (db.logs.length > 500) db.logs = db.logs.slice(0, 500); // Cap at 500
    writeLocalDb(db);

    if (isPgConnected) {
      const query = `
        INSERT INTO attendance_logs (id, student_id, student_name, class, timestamp, date, status, confidence, mode)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        ON CONFLICT (id) DO NOTHING
        RETURNING *;
      `;
      const values = [logEntry.id, logEntry.studentId, logEntry.studentName, logEntry.class, logEntry.timestamp, logEntry.date, logEntry.status, logEntry.confidence, logEntry.mode];
      await pool.query(query, values);
    }

    // Sync attendance log to Cloud Firestore via Admin SDK
    if (firestoreAdminDb) {
      try {
        await firestoreAdminDb.collection('attendance_logs').doc(logEntry.id).set({
          ...logEntry,
          syncedAt: new Date().toISOString()
        }, { merge: true });
        console.log(`[Firestore Admin] Log ${logEntry.id} synced to Cloud Firestore.`);
      } catch (fsErr) { }
    }

    res.json({ success: true, log: logEntry });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 10. Dashboard Statistics Summary (Authenticated users only)
app.get('/api/stats', requireAuth, (req, res) => {
  const db = readLocalDb();
  const today = new Date().toISOString().split('T')[0];
  const todayLogs = db.logs.filter(l => l.date === today && (l.status === 'Present' || l.status === 'Late'));
  const uniqueStudentsToday = new Set(todayLogs.map(l => l.studentId || l.studentName)).size;

  res.json({
    totalStudents: db.students.length,
    presentToday: uniqueStudentsToday,
    totalLogsRecorded: db.logs.length,
    classes: {
      AI: db.students.filter(s => s.class === 'AI').length,
      '3D': db.students.filter(s => s.class === '3D').length,
      HTML: db.students.filter(s => s.class === 'HTML').length,
      Python: db.students.filter(s => s.class === 'Python').length,
      'Level 1': db.students.filter(s => s.class === 'Level 1').length,
      'Level 2': db.students.filter(s => s.class === 'Level 2').length,
      'Level 3': db.students.filter(s => s.class === 'Level 3').length,
      'Level 4': db.students.filter(s => s.class === 'Level 4').length,
      'Level 5': db.students.filter(s => s.class === 'Level 5').length
    }
  });
});

// 11. Firebase Realtime Database Configuration
app.get('/api/firebase/config', (req, res) => {
  res.json({
    projectId: process.env.FIREBASE_PROJECT_ID || 'system-300c6',
    databaseURL: process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com',
    appId: process.env.FIREBASE_APP_ID || '1:1068770269317:web:7e9917c88355863214b1ec',
    apiKey: process.env.FIREBASE_API_KEY || 'AIzaSyBE9ZogMchNy_HD1fc0dEIo5WMj5KY2enQ',
    authDomain: 'system-300c6.firebaseapp.com'
  });
});

// 12. Firebase Realtime Database Status & Health
app.get('/api/firebase/status', async (req, res) => {
  const dbUrl = process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com';
  try {
    const checkRes = await fetch(`${dbUrl}/.json?shallow=true`);
    if (checkRes.ok) {
      return res.json({
        status: 'online',
        connected: true,
        databaseURL: dbUrl,
        provider: 'Firebase Realtime Database',
        timestamp: new Date().toISOString()
      });
    } else {
      return res.status(checkRes.status).json({
        status: 'error',
        connected: false,
        httpStatus: checkRes.status,
        databaseURL: dbUrl
      });
    }
  } catch (err) {
    res.status(500).json({
      status: 'offline',
      connected: false,
      error: err.message,
      databaseURL: dbUrl
    });
  }
});

// 13. Firebase Data Seed / Push Endpoint
app.post('/api/firebase/seed', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const dbUrl = process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com';
  try {
    let students = [];
    if (isPgConnected) {
      const stResult = await pool.query('SELECT * FROM students ORDER BY id ASC');
      students = stResult.rows;
    } else {
      const local = readLocalDb();
      students = local.students || [];
    }

    const studentsObj = {};
    students.forEach(s => {
      studentsObj[s.id] = { ...s, updatedAt: Date.now() };
    });

    const putRes = await fetch(`${dbUrl}/students.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentsObj)
    });

    if (putRes.ok) {
      res.json({
        success: true,
        message: 'Successfully seeded database into Firebase Realtime Database',
        studentsSeeded: Object.keys(studentsObj).length
      });
    } else {
      res.status(putRes.status).json({
        success: false,
        message: 'Firebase responded with error',
        statusCode: putRes.status
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 14. Firebase Restore Students Endpoint
app.post('/api/firebase/restore', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const dbUrl = process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com';
  try {
    let students = [];
    if (isPgConnected) {
      const stResult = await pool.query('SELECT * FROM students ORDER BY id ASC');
      students = stResult.rows;
    } else {
      const local = readLocalDb();
      students = local.students || [];
    }

    const studentsObj = {};
    students.forEach(s => {
      studentsObj[s.id] = { ...s, updatedAt: Date.now() };
    });

    // 1. Put all students back into /students.json
    const putRes = await fetch(`${dbUrl}/students.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(studentsObj)
    });

    // 2. Clear /deleted_students.json
    await fetch(`${dbUrl}/deleted_students.json`, {
      method: 'DELETE'
    });

    if (putRes.ok) {
      res.json({
        success: true,
        message: 'All students restored back to active roster in Firebase Realtime Database!',
        restoredCount: Object.keys(studentsObj).length,
        students: Object.keys(studentsObj)
      });
    } else {
      res.status(putRes.status).json({
        success: false,
        message: 'Firebase error during restore',
        statusCode: putRes.status
      });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 15. Get Admin Activity Logs from Firebase Realtime Database (Admin only)
app.get('/api/firebase/admin-logs', requireAdmin, async (req, res) => {
  const dbUrl = process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com';
  try {
    const fetchRes = await fetch(`${dbUrl}/admin_logs.json`);
    const data = await fetchRes.json();
    const logs = data ? Object.values(data) : [];
    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    res.json({ success: true, count: logs.length, logs });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 16. Record an Admin Activity Log in Firebase Realtime Database (Admin only)
app.post('/api/firebase/admin-logs', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  const dbUrl = process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com';
  const { action, adminName, adminRole, details, status } = req.body;
  const logId = 'ADMLOG-' + Date.now();
  const logEntry = {
    id: logId,
    action: action || 'ADMIN_ACTION',
    adminName: adminName || 'Head Administrator',
    adminRole: adminRole || 'Administrator',
    details: details || '',
    status: status || 'SUCCESS',
    timestamp: new Date().toISOString(),
    date: new Date().toISOString().split('T')[0],
    time: new Date().toLocaleTimeString()
  };

  try {
    const putRes = await fetch(`${dbUrl}/admin_logs/${logId}.json`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(logEntry)
    });
    if (putRes.ok) {
      res.json({ success: true, log: logEntry });
    } else {
      res.status(putRes.status).json({ success: false, message: 'Firebase error' });
    }
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 15. Courses & Curriculum Management Endpoints
app.get('/api/courses', async (req, res) => {
  const db = readLocalDb();
  res.json(db.courses || { levels: [] });
});

app.post('/api/courses', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  try {
    const coursesData = req.body;
    const db = readLocalDb();
    db.courses = coursesData;
    writeLocalDb(db);
    res.json({ success: true, courses: coursesData });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 16. Class Session Logbook Endpoints
app.get('/api/logbook', async (req, res) => {
  try {
    const db = readLocalDb();
    res.json(db.logbook || []);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/logbook', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  try {
    const logbookData = req.body;
    const db = readLocalDb();
    db.logbook = Array.isArray(logbookData) ? logbookData : (db.logbook || []);
    writeLocalDb(db);
    res.json({ success: true, logbook: db.logbook });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 17. Individual Student Logbook Endpoints (1-Student-by-1-Student)
app.get('/api/student-logbook', async (req, res) => {
  try {
    const db = readLocalDb();
    res.json(db.studentLogbook || {});
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/student-logbook', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  try {
    const data = req.body;
    const db = readLocalDb();
    db.studentLogbook = data || {};
    writeLocalDb(db);
    res.json({ success: true, studentLogbook: db.studentLogbook });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 18. Google Sheets Web App Auto-Open Config (Shared across devices)
app.get('/api/config/google-sheets', (req, res) => {
  try {
    const db = readLocalDb();
    const webAppUrl = (process.env.GOOGLE_SHEETS_WEBAPP_URL || db.googleSheetsWebAppUrl || '').trim();
    res.json({ success: true, webAppUrl });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/config/google-sheets', apiWriteRateLimiter, requireAdmin, (req, res) => {
  try {
    const webAppUrl = String((req.body && req.body.webAppUrl) || '').trim();
    if (webAppUrl && !/^https:\/\/script\.google\.com\/macros\/s\//i.test(webAppUrl)) {
      return res.status(400).json({ success: false, error: 'Invalid Google Apps Script Web App URL' });
    }
    const db = readLocalDb();
    db.googleSheetsWebAppUrl = webAppUrl;
    writeLocalDb(db);
    res.json({ success: true, webAppUrl });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// 18b. Live CSV Feeds from Firebase RTDB for Google Sheets =IMPORTDATA(...)
const csvEscapeCell = (v) => {
  const s = String(v == null ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const normalizeLevelForSheet = (raw) => {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return 'Unassigned';
  const compact = cleaned.toLowerCase().replace(/[\s_-]+/g, '');
  if (/^(level|lvl|l)0?1$/.test(compact)) return 'Level 01';
  if (/^(level|lvl|l)0?2$/.test(compact)) return 'Level 02';
  if (/^(level|lvl|l)0?3$/.test(compact)) return 'Level 03';
  if (/^(level|lvl|l)0?4$/.test(compact)) return 'Level 04';
  if (/^(level|lvl|l)0?5$/.test(compact)) return 'Level 05';
  if (/^(level|lvl|l)0?6$/.test(compact)) return 'Level 06';
  if (compact === '3d') return '3D';
  if (compact === 'ai') return 'AI';
  if (compact === 'html') return 'HTML';
  if (compact === 'python') return 'Python';
  return cleaned;
};
const fetchLiveStudentsForCsv = async () => {
  const rtdbUrl = (process.env.FIREBASE_DATABASE_URL || 'https://system-300c6-default-rtdb.firebaseio.com').replace(/\/$/, '') + '/students.json';
  const r = await fetch(rtdbUrl);
  const raw = await r.json();
  const list = (raw && typeof raw === 'object') ? Object.values(raw).filter(Boolean) : [];
  list.sort((a, b) => {
    const na = parseInt(String(a.id || '').replace(/\D/g, ''), 10) || 0;
    const nb = parseInt(String(b.id || '').replace(/\D/g, ''), 10) || 0;
    return na - nb || String(a.id || '').localeCompare(String(b.id || ''));
  });
  return list;
};

app.get('/api/sheets/students.csv', async (req, res) => {
  try {
    const students = await fetchLiveStudentsForCsv();
    const rows = [
      ['No.', 'Student ID', 'Student Name', 'Level / Program', 'Branch', 'Schedule Day', 'Session', 'Email'],
      ...students.map((s, idx) => [
        idx + 1,
        s.id || '',
        s.name || '',
        normalizeLevelForSheet(s.class),
        s.branch || 'Funmall',
        s.department || 'Saturday',
        s.session || 'Session 1',
        s.email || ''
      ])
    ];
    const csv = '\uFEFF' + rows.map(r => r.map(csvEscapeCell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(csv);
  } catch (err) {
    res.status(500).send('Error,' + csvEscapeCell(err.message));
  }
});

app.get('/api/sheets/summary.csv', async (req, res) => {
  try {
    const students = await fetchLiveStudentsForCsv();
    const branches = ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    students.forEach(s => { const b = s.branch || 'Funmall'; if (!branches.includes(b)) branches.push(b); });
    const levels = ['Level 01', 'Level 02', 'Level 03', 'Level 04', 'Level 05', 'Level 06', '3D', 'AI', 'HTML', 'Python'];
    students.forEach(s => { const l = normalizeLevelForSheet(s.class); if (!levels.includes(l)) levels.push(l); });

    const total = students.length;
    const header = ['Level / Program', 'Total Students', 'Share (%)', 'Saturday', 'Sunday', ...branches];
    const body = levels.map(lvl => {
      const subset = students.filter(s => normalizeLevelForSheet(s.class) === lvl);
      const sat = subset.filter(s => String(s.department || 'Saturday').toLowerCase() !== 'sunday').length;
      const sun = subset.filter(s => String(s.department || 'Saturday').toLowerCase() === 'sunday').length;
      const pct = total > 0 ? ((subset.length / total) * 100).toFixed(1) + '%' : '0%';
      return [lvl, subset.length, pct, sat, sun, ...branches.map(b => subset.filter(s => (s.branch || 'Funmall') === b).length)];
    });
    const satTotal = students.filter(s => String(s.department || 'Saturday').toLowerCase() !== 'sunday').length;
    const sunTotal = students.filter(s => String(s.department || 'Saturday').toLowerCase() === 'sunday').length;
    const totalRow = ['TOTAL ENROLLED', total, total > 0 ? '100%' : '0%', satTotal, sunTotal, ...branches.map(b => students.filter(s => (s.branch || 'Funmall') === b).length)];

    const csv = '\uFEFF' + [header, ...body, totalRow].map(r => r.map(csvEscapeCell).join(',')).join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.send(csv);
  } catch (err) {
    res.status(500).send('Error,' + csvEscapeCell(err.message));
  }
});

// 19. Secure Server-Side Telegram Proxy (Keeps TELEGRAM_BOT_TOKEN off the client when configured in .env / Vercel)
app.post('/api/telegram/send', apiWriteRateLimiter, requireAdmin, async (req, res) => {
  try {
    const { text, parse_mode, botToken: reqToken, chatId: reqChatId } = req.body || {};
    const botToken = (process.env.TELEGRAM_BOT_TOKEN || reqToken || '').trim();
    const chatId = (process.env.TELEGRAM_CHAT_ID || reqChatId || '').trim();

    if (!botToken || !chatId) {
      return res.status(400).json({ ok: false, error: 'Telegram Bot Token or Chat ID is not configured.' });
    }
    if (!text || typeof text !== 'string' || text.length > 4096) {
      return res.status(400).json({ ok: false, error: 'Invalid message text (1-4096 chars).' });
    }

    const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text,
        parse_mode: parse_mode || 'HTML'
      })
    });
    const tgData = await tgRes.json();
    res.status(tgRes.ok ? 200 : 502).json(tgData);
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Fallback to front-end index.html for root or unknown route
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Start Server with EADDRINUSE auto-fallback
function startServer(portToUse) {
  const server = app.listen(portToUse, () => {
    console.log(`\n=============================================================`);
    console.log(`🚀 AAA Robotics Attendance REST API Server Running!`);
    console.log(`📡 API Base URL:       http://localhost:${portToUse}/api`);
    console.log(`🌐 Web App Interface:  http://localhost:${portToUse}`);
    console.log(`📖 API Endpoints Info: http://localhost:${portToUse}/api`);
    console.log(`=============================================================\n`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Port Notice] Port ${portToUse} is in use. Trying port ${portToUse + 1}...`);
      startServer(portToUse + 1);
    } else {
      console.error('[Server Error]', err);
    }
  });
}

if (require.main === module) {
  startServer(PORT);
}

module.exports = app;
