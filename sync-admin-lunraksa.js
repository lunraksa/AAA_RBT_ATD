/**
 * Sync LUN RAKSA to Cloud Firestore and Firebase Realtime Database
 * Updates photo to 'assets/lun_raksa.jpg'
 */

const https = require('https');

const adminData = {
  username: 'lunraksa',
  name: 'LUN RAKSA',
  role: 'Administrator & Robotics Lead',
  photo: 'assets/lun_raksa.jpg',
  email: 'raksa.lun@robotics.edu',
  phone: '+855 12 888 999',
  bio: 'Robotics & AI Department Head',
  password: 'admin123',
  pin: '1234',
  isAdmin: true,
  createdAt: '2026-09-25T06:52:35.554Z',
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
  console.log('📡 1. Writing to Firebase Realtime Database (/admins/lunraksa & /admin_profile)...');
  const payload = JSON.stringify(adminData);
  
  // 1. /admins/lunraksa.json
  const options1 = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admins/lunraksa.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  };
  const res1 = await httpsRequest(options1, payload);
  console.log('✅ RTDB /admins/lunraksa Success:', res1.status);

  // 2. /admin_profile.json
  const adminProfilePayload = JSON.stringify({
    username: adminData.username,
    name: adminData.name,
    role: adminData.role,
    photo: adminData.photo,
    email: adminData.email,
    phone: adminData.phone,
    bio: adminData.bio,
    password: adminData.password,
    pin: adminData.pin,
    isAdmin: adminData.isAdmin,
    updatedAt: Date.now()
  });
  const options2 = {
    hostname: 'system-300c6-default-rtdb.firebaseio.com',
    port: 443,
    path: '/admin_profile.json',
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(adminProfilePayload)
    }
  };
  const res2 = await httpsRequest(options2, adminProfilePayload);
  console.log('✅ RTDB /admin_profile Success:', res2.status);
}

async function syncToFirestore() {
  console.log('\n📂 2. Writing to Cloud Firestore...');

  // 1. Update /admins/lunraksa document
  const firestoreAdminDoc = {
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
  const adminPayload = JSON.stringify(firestoreAdminDoc);
  const adminOptions = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admins/lunraksa',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(adminPayload)
    }
  };
  const resAdmin = await httpsRequest(adminOptions, adminPayload);
  console.log('✅ Firestore /admins/lunraksa Success:', resAdmin.status);

  // 2. Update /admin_profile/profile document
  const firestoreProfileDoc = {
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
      updatedAt: { integerValue: String(adminData.updatedAt) }
    }
  };
  const profilePayload = JSON.stringify(firestoreProfileDoc);
  const profileOptions = {
    hostname: 'firestore.googleapis.com',
    port: 443,
    path: '/v1/projects/system-300c6/databases/(default)/documents/admin_profile/profile',
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(profilePayload)
    }
  };
  const resProfile = await httpsRequest(profileOptions, profilePayload);
  console.log('✅ Firestore /admin_profile/profile Success:', resProfile.status);
}

async function run() {
  try {
    await syncToRealtimeDb();
    await syncToFirestore();
    console.log('\n🎉 Successfully updated LUN RAKSA in Cloud Firestore and Firebase Realtime Database!');
  } catch (err) {
    console.error('❌ Error syncing admin to Firebase:', err.message);
    process.exit(1);
  }
}

run();
