/**
 * Sync SREYMECH LY to Firebase Realtime Database, Cloud Firestore, and PostgreSQL
 */

const https = require('https');
const { Pool } = require('pg');
require('dotenv').config();

const adminData = {
  username: 'sreymechly',
  name: 'SREYMECH LY',
  role: 'Administrator & Robotics Lead',
  photo: 'assets/sreymech_ly.jpg',
  email: 'sreymech.ly@robotics.edu',
  phone: '+855 12 444 999',
  bio: 'Robotics & STEM Department Administrator',
  password: 'admin123',
  pin: '1234',
  isAdmin: true,
  createdAt: new Date().toISOString(),
  updatedAt: Date.now()
};

function httpsRequest(options, data) {
  return new Promise((resolve, reject) => {
    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', chunk => body += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ status: res.statusCode, body });
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${body}`));
        }
      });
    });
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

async function syncToRealtimeDb() {
  console.log('1. Writing to Firebase Realtime Database (/admins/sreymechly)...');
  const payload = JSON.stringify(adminData);
  const options = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admins/sreymechly.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  const res = await httpsRequest(options, payload);
  console.log('RTDB /admins/sreymechly Success:', res.status);
}

async function syncToFirestore() {
  console.log('\n2. Writing to Cloud Firestore (collection: admins, doc: sreymechly)...');
  const firestoreDoc = {
    fields: {
      username: { stringValue: adminData.username },
      name: { stringValue: adminData.name },
      role: { stringValue: adminData.role },
      photo: { stringValue: adminData.photo },
      email: { stringValue: adminData.email },
      phone: { stringValue: adminData.phone },
      bio: { stringValue: adminData.bio },
      password: { stringValue: adminData.password },
      pin: { stringValue: adminData.pin },
      isAdmin: { booleanValue: adminData.isAdmin },
      createdAt: { stringValue: adminData.createdAt },
      updatedAt: { integerValue: String(adminData.updatedAt) }
    }
  };
  const payload = JSON.stringify(firestoreDoc);
  const options = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admins/sreymechly',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  try {
    const res = await httpsRequest(options, payload);
    console.log('Firestore sreymechly Success:', res.status);
  } catch (err) {
    console.warn('Firestore REST note (non-blocking; RTDB is primary admins source):', err.message);
  }
}

async function syncToPostgres() {
  console.log('\n3. Syncing to PostgreSQL (table: admins)...');
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/attendance_db'
  });

  try {
    const query = `
      INSERT INTO admins (username, name, role, email, phone, bio, photo, password, pin, is_admin)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      ON CONFLICT (username) DO UPDATE SET
        name = EXCLUDED.name,
        role = EXCLUDED.role,
        email = EXCLUDED.email,
        phone = EXCLUDED.phone,
        bio = EXCLUDED.bio,
        photo = EXCLUDED.photo,
        password = EXCLUDED.password,
        pin = EXCLUDED.pin,
        is_admin = EXCLUDED.is_admin;
    `;
    await pool.query(query, [
      adminData.username,
      adminData.name,
      adminData.role,
      adminData.email,
      adminData.phone,
      adminData.bio,
      adminData.photo,
      adminData.password,
      adminData.pin,
      adminData.isAdmin
    ]);
    console.log('PostgreSQL Success: sreymechly upserted into admins table.');
  } catch (err) {
    console.warn('PostgreSQL note (not critical if not running):', err.message);
  } finally {
    try { await pool.end(); } catch (e) {}
  }
}

async function run() {
  try {
    await syncToRealtimeDb();
    await syncToFirestore();
    await syncToPostgres();
    console.log('\nSuccessfully synced SREYMECH LY!');
  } catch (err) {
    console.error('Error syncing admin:', err.message);
    process.exit(1);
  }
}

run();
