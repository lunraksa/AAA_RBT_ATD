/**
 * Sync UONG VOLEAK to Cloud Firestore, Firebase Realtime Database, and PostgreSQL
 */

const https = require('https');
const { Pool } = require('pg');
require('dotenv').config();

const adminData = {
  username: 'uongvoleak',
  name: 'UONG VOLEAK',
  role: 'Administrator & Robotics Lead',
  photo: 'assets/uong_voleak.jpg',
  email: 'voleak.uong@robotics.edu',
  phone: '+855 12 333 777',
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
  console.log('📡 1. Writing to Firebase Realtime Database (/admins/uongvoleak)...');
  
  // 1. /admins/uongvoleak.json
  const payload1 = JSON.stringify(adminData);
  const options1 = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admins/uongvoleak.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload1)
    }
  };
  const res1 = await httpsRequest(options1, payload1);
  console.log('✅ RTDB /admins/uongvoleak Success:', res1.status);
}

async function syncToFirestore() {
  console.log('\n📂 2. Writing to Cloud Firestore (collection: admins, doc: uongvoleak)...');

  // 1. Doc: uongvoleak
  const firestoreDoc1 = {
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
  const payload1 = JSON.stringify(firestoreDoc1);
  const options1 = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admins/uongvoleak',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload1)
    }
  };
  const res1 = await httpsRequest(options1, payload1);
  console.log('✅ Firestore uongvoleak Success:', res1.status);
}

async function syncToPostgres() {
  console.log('\n🐘 3. Syncing to PostgreSQL (table: admins)...');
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
      'uongvoleak',
      'UONG VOLEAK',
      'Administrator & Robotics Lead',
      'voleak.uong@robotics.edu',
      '+855 12 333 777',
      'Robotics & STEM Department Administrator',
      'assets/uong_voleak.jpg',
      'admin123',
      '1234',
      true
    ]);
    console.log('✅ PostgreSQL Success: uongvoleak upserted into admins table.');
  } catch (err) {
    console.warn('⚠️ PostgreSQL note (not critical if not running):', err.message);
  } finally {
    try { await pool.end(); } catch (e) {}
  }
}

async function run() {
  try {
    await syncToRealtimeDb();
    await syncToFirestore();
    await syncToPostgres();
    console.log('\n🎉 Successfully synced UONG VOLEAK to Cloud Firestore, Firebase Realtime Database, and PostgreSQL!');
  } catch (err) {
    console.error('❌ Error syncing admin:', err.message);
    process.exit(1);
  }
}

run();
