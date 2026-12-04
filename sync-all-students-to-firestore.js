/**
 * Sync ALL students from Firebase Realtime Database (and local_db.json fallback)
 * to Cloud Firestore (`students` collection), plus ensure `admins/sreymechly` is synced.
 */

const https = require('https');
const fs = require('fs');
const path = require('path');

const PROJECT_ID = 'system-300c6';
const RTDB_HOST = 'system-300c6-default-rtdb.firebaseio.com';
const FIRESTORE_HOST = 'firestore.googleapis.com';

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

function toFirestoreValue(val) {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    return { stringValue: val };
  }
  if (Array.isArray(val)) {
    // Firestore forbids nested arrays; stringify inner arrays safely
    const values = val.map(item =>
      Array.isArray(item) ? { stringValue: JSON.stringify(item) } : toFirestoreValue(item)
    );
    return { arrayValue: { values } };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v === undefined) continue;
      fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

function toFirestoreDocument(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined) continue;
    fields[k] = toFirestoreValue(v);
  }
  return { fields };
}

async function fetchRtdbJson(dbPath) {
  const res = await httpsRequest({
    hostname: RTDB_HOST,
    port: 443,
    path: dbPath,
    method: 'GET'
  });
  return JSON.parse(res.body || 'null');
}

async function upsertFirestoreDoc(collection, docId, dataObj) {
  const safeDocId = encodeURIComponent(String(docId).trim().replace(/\//g, '_'));
  const payload = JSON.stringify(toFirestoreDocument(dataObj));
  const res = await httpsRequest({
    hostname: FIRESTORE_HOST,
    port: 443,
    path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${safeDocId}`,
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(payload)
    }
  }, payload);
  return res.status;
}

async function listFirestoreCollection(collection) {
  const docs = [];
  let pageToken = '';
  do {
    const query = pageToken ? `?pageSize=300&pageToken=${encodeURIComponent(pageToken)}` : '?pageSize=300';
    const res = await httpsRequest({
      hostname: FIRESTORE_HOST,
      port: 443,
      path: `/v1/projects/${PROJECT_ID}/databases/(default)/documents/${collection}${query}`,
      method: 'GET'
    });
    const parsed = JSON.parse(res.body || '{}');
    if (Array.isArray(parsed.documents)) {
      docs.push(...parsed.documents);
    }
    pageToken = parsed.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function run() {
  console.log('1. Fetching students from Firebase Realtime Database...');
  const rtdbStudentsRaw = await fetchRtdbJson('/students.json');
  const studentsMap = new Map();

  if (rtdbStudentsRaw && typeof rtdbStudentsRaw === 'object') {
    for (const [key, s] of Object.entries(rtdbStudentsRaw)) {
      if (!s || typeof s !== 'object') continue;
      const cleanId = String(s.id || key).trim().toUpperCase().replace(/\//g, '_');
      if (!cleanId) continue;
      studentsMap.set(cleanId, { ...s, id: cleanId });
    }
  }
  console.log(`   Found ${studentsMap.size} students in Firebase RTDB.`);

  // Check local_db.json only if RTDB was empty
  if (studentsMap.size === 0) {
    const localDbPath = path.join(__dirname, 'local_db.json');
    if (fs.existsSync(localDbPath)) {
      try {
        const localData = JSON.parse(fs.readFileSync(localDbPath, 'utf-8'));
        const localStudents = Array.isArray(localData.students) ? localData.students : [];
        localStudents.forEach(s => {
          if (!s || !s.id) return;
          const cleanId = String(s.id).trim().toUpperCase().replace(/\//g, '_');
          if (!studentsMap.has(cleanId)) {
            studentsMap.set(cleanId, { ...s, id: cleanId });
          }
        });
        console.log(`   Loaded ${studentsMap.size} students from local_db.json fallback.`);
      } catch (e) { }
    }
  }

  console.log('2. Checking existing Cloud Firestore `students` collection...');
  const existingFsDocs = await listFirestoreCollection('students');
  console.log(`   Existing Firestore student docs: ${existingFsDocs.length}`);

  const allStudents = Array.from(studentsMap.values()).sort((a, b) => {
    const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
    return numA - numB;
  });

  console.log(`3. Syncing ${allStudents.length} students to Cloud Firestore...`);
  let syncedCount = 0;
  let failedCount = 0;

  // Run in small parallel batches of 10 for fast, reliable syncing
  const BATCH_SIZE = 10;
  for (let i = 0; i < allStudents.length; i += BATCH_SIZE) {
    const chunk = allStudents.slice(i, i + BATCH_SIZE);
    await Promise.all(chunk.map(async (student) => {
      try {
        const payload = {
          ...student,
          id: student.id,
          name: student.name || 'Unknown',
          class: student.class || 'AI',
          branch: student.branch || 'Funmall',
          department: student.department || 'Saturday',
          updatedAt: Date.now(),
          syncedToFirestoreAt: new Date().toISOString()
        };
        // Guard against Firestore 1 MiB document size limit on huge base64 photos
        if (typeof payload.photo === 'string' && payload.photo.length > 750000) {
          payload.photo = 'assets/default_robot_avatar.svg';
        }
        await upsertFirestoreDoc('students', student.id, payload);
        syncedCount++;
      } catch (err) {
        failedCount++;
        console.error(`   Failed to sync ${student.id} (${student.name}):`, err.message);
      }
    }));
  }

  console.log(`   Synced: ${syncedCount}/${allStudents.length}, Failed: ${failedCount}`);

  // Also ensure SREYMECH LY admin doc is synced in Cloud Firestore
  console.log('4. Syncing admins/sreymechly to Cloud Firestore...');
  const rtdbAdmin = await fetchRtdbJson('/admins/sreymechly.json');
  if (rtdbAdmin) {
    await upsertFirestoreDoc('admins', 'sreymechly', rtdbAdmin);
    console.log('   Synced admins/sreymechly to Cloud Firestore.');
  }

  const afterFsDocs = await listFirestoreCollection('students');
  console.log(`5. Verification: Cloud Firestore \`students\` collection now has ${afterFsDocs.length} documents.`);

  if (failedCount > 0) {
    process.exit(1);
  }
}

run().catch(err => {
  console.error('Sync failed:', err.message);
  process.exit(1);
});
