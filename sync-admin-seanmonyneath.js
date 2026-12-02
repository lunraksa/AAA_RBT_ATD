/**
 * Sync SEAN MONYNEATH with Base64 Photo to Cloud Firestore, Firebase Realtime Database, and PostgreSQL
 */

const https = require('https');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
require('dotenv').config();

const imgPath = path.join(__dirname, 'assets', 'sean_monyneath.jpg');
const imgBase64 = fs.readFileSync(imgPath).toString('base64');
const photoDataUri = `data:image/jpeg;base64,${imgBase64}`;

const adminData = {
  username: 'seanmonyneath',
  name: 'SEAN MONYNEATH',
  role: 'Administrator & Robotics Lead',
  photo: photoDataUri,
  email: 'seanmonyneath@robotics.edu',
  phone: '+855 12 666 777',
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
  console.log('📡 1. Writing Base64 photo to Firebase Realtime Database (/admins/seanmonyneath & /admins/monyneath)...');
  const payload = JSON.stringify(adminData);
  
  // 1. seanmonyneath
  const options1 = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admins/seanmonyneath.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  const res1 = await httpsRequest(options1, payload);
  console.log('✅ RTDB seanmonyneath Success:', res1.status);

  // 2. monyneath alias
  const monyneathData = { ...adminData, username: 'monyneath' };
  const payload2 = JSON.stringify(monyneathData);
  const options2 = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admins/monyneath.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload2)
    }
  };
  const res2 = await httpsRequest(options2, payload2);
  console.log('✅ RTDB monyneath Success:', res2.status);
}

async function syncToFirestore() {
  console.log('\n📂 2. Writing Base64 photo to Cloud Firestore (collection: admins, doc: seanmonyneath)...');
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

  // doc 1: seanmonyneath
  const options1 = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admins/seanmonyneath',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  const res1 = await httpsRequest(options1, payload);
  console.log('✅ Firestore seanmonyneath Success:', res1.status);

  // doc 2: monyneath
  const firestoreDoc2 = {
    fields: {
      ...firestoreDoc.fields,
      username: { stringValue: 'monyneath' }
    }
  };
  const payload2 = JSON.stringify(firestoreDoc2);
  const options2 = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admins/monyneath',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload2)
    }
  };
  const res2 = await httpsRequest(options2, payload2);
  console.log('✅ Firestore monyneath Success:', res2.status);
}

async function syncToPostgres() {
  console.log('\n🐘 3. Writing to PostgreSQL Database (table: admins)...');
  const pool = new Pool({
    user: process.env.PGUSER || 'postgres',
    host: process.env.PGHOST || 'localhost',
    database: process.env.PGDATABASE || 'robotics_attendance',
    password: process.env.PGPASSWORD,
    port: parseInt(process.env.PGPORT, 10) || 5433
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
      'seanmonyneath',
      'SEAN MONYNEATH',
      'Administrator & Robotics Lead',
      'seanmonyneath@robotics.edu',
      '+855 12 666 777',
      'Robotics & STEM Department Administrator',
      'assets/sean_monyneath.jpg',
      'admin123',
      '1234',
      true
    ]);
    await pool.query(query, [
      'monyneath',
      'SEAN MONYNEATH',
      'Administrator & Robotics Lead',
      'seanmonyneath@robotics.edu',
      '+855 12 666 777',
      'Robotics & STEM Department Administrator',
      'assets/sean_monyneath.jpg',
      'admin123',
      '1234',
      true
    ]);
    console.log('✅ PostgreSQL Success: seanmonyneath and monyneath upserted into admins table.');
  } catch (err) {
    console.error('❌ Error syncing to PostgreSQL:', err.message);
  } finally {
    await pool.end();
  }
}

async function run() {
  try {
    await syncToRealtimeDb();
    await syncToFirestore();
    await syncToPostgres();
    console.log('\n🎉 Successfully synchronized SEAN MONYNEATH across Firebase Realtime Database, Cloud Firestore, and PostgreSQL!');
  } catch (err) {
    console.error('❌ Error syncing admin:', err.message);
  }
}

run();
