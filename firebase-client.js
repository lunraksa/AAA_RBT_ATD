/**
 * Firebase Realtime Database Client for Two-Way Live Sync
 * Enables instant multi-client real-time editing and synchronization
 */

class FirebaseClient {
  constructor() {
    this.db = null;
    this.isConnected = false;
    this.listeners = {
      students: [],
      logs: [],
      matrix: [],
      profile: [],
      connection: [],
      adminLogs: [],
      activeAdmin: [],
      adminPresence: [],
      admins: [],
      courses: [],
      appState: []
    };
    this._lastData = {};
    this._rtdbAdminsMap = {};
    this._fsAdminsMap = {};
    this._presenceHeartbeat = null;
    this._activePresenceKey = null;
    this._activePresenceSession = null;
    this.isInitialized = false;
    this.init();
  }

  init() {
    if (typeof window === 'undefined' || !window.firebase) {
      console.warn('[FirebaseClient] Firebase SDK not loaded on window.');
      return;
    }
    const config = window.FIREBASE_CONFIG;
    if (!config || !config.databaseURL) {
      console.warn('[FirebaseClient] FIREBASE_CONFIG missing or invalid.');
      return;
    }

    try {
      if (!window.firebase.apps.length) {
        window.firebase.initializeApp(config);
      } else {
        window.firebase.app();
      }

      this.db = window.firebase.database();
      this.firestore = null;
      if (typeof window.firebase.firestore === 'function') {
        try {
          this.firestore = window.firebase.firestore();
          console.log('[FirebaseClient] Initialized with Cloud Firestore (Two-way live sync enabled)!');
        } catch (fErr) {
          console.warn('[FirebaseClient] Firestore init notice:', fErr.message);
        }
      }

      this.storage = null;
      if (typeof window.firebase.storage === 'function') {
        try {
          this.storage = window.firebase.storage();
          console.log('[FirebaseClient] Initialized with Cloud Storage for student & admin photo management!');
        } catch (sErr) {
          console.warn('[FirebaseClient] Storage init notice:', sErr.message);
        }
      }
      this.isInitialized = true;
      console.log('[FirebaseClient] Initialized with RTDB (Background mode):', config.databaseURL);

      this.setupConnectionListener();
      this.setupRealtimeListeners();
    } catch (err) {
      console.error('[FirebaseClient] Initialization error:', err);
    }
  }

  // Monitor live connection status (.info/connected)
  setupConnectionListener() {
    if (!this.db) return;
    const connectedRef = this.db.ref('.info/connected');
    connectedRef.on('value', (snap) => {
      this.isConnected = snap.val() === true;
      console.log(`[FirebaseClient] RTDB Connection Status: ${this.isConnected ? 'CONNECTED' : 'DISCONNECTED'}`);
      this.updateConnectionBadge();
      if (this.isConnected && this._activePresenceSession) {
        this.setActiveAdmin(this._activePresenceSession).catch(() => { });
      }
      this.notifyListeners('connection', this.isConnected);
    });
  }

  // Update top navigation live sync badge (kept hidden per UI preference)
  updateConnectionBadge() {
    const badge = document.getElementById('firebaseLiveBadge');
    if (badge) {
      badge.style.display = 'none';
    }
  }

  // Setup core real-time subscriptions
  setupRealtimeListeners() {
    if (!this.db) return;

    // 1. Students Realtime Listener
    const studentsRef = this.db.ref('students');
    studentsRef.on('value', async (snapshot) => {
      const data = snapshot.val();
      let studentsList = data ? Object.values(data) : [];
      console.log(`[FirebaseClient] Realtime Students Sync: ${studentsList.length} students received.`);

      // Self-healing auto-fallback: If RTDB has 0 students but Firestore is available, recover from Firestore!
      if (studentsList.length === 0 && this.firestore) {
        try {
          const fsSnap = await this.firestore.collection('students').get();
          if (!fsSnap.empty) {
            console.log(`[FirebaseClient] Auto-Recovering ${fsSnap.size} students from Cloud Firestore...`);
            const recovered = [];
            fsSnap.forEach(doc => {
              const d = doc.data();
              if (d && (d.id || doc.id)) {
                recovered.push({ ...d, id: (d.id || doc.id).trim().toUpperCase() });
              }
            });
            if (recovered.length > 0) {
              studentsList = recovered;
              // Push to RTDB so other sessions get updated
              const updates = {};
              recovered.forEach(s => {
                updates['students/' + s.id] = { ...s, updatedAt: Date.now() };
              });
              this.db.ref().update(updates).catch(() => { });
            }
          }
        } catch (e) {
          console.warn('[FirebaseClient] Auto-recovery from Firestore notice:', e.message);
        }
      }

      this.notifyListeners('students', studentsList);

      // Auto-mirror all existing RTDB students to Cloud Firestore once per session if any are missing
      if (studentsList.length > 0 && this.firestore && !this._hasAutoSyncedStudentsToFirestore) {
        this._hasAutoSyncedStudentsToFirestore = true;
        this.reconcileStudentsToFirestore(studentsList).catch(() => { });
      }
    }, (err) => console.warn('[FirebaseClient] Students listener error:', err));

    // 2. Attendance Logs Realtime Listener
    const logsRef = this.db.ref('attendance_logs');
    logsRef.on('value', (snapshot) => {
      const data = snapshot.val();
      const logsList = data ? Object.values(data) : [];
      console.log(`[FirebaseClient] Realtime Logs Sync: ${logsList.length} logs received.`);
      this.notifyListeners('logs', logsList);
    }, (err) => console.warn('[FirebaseClient] Logs listener error:', err));

    // 3. Matrix Overrides Realtime Listener
    const matrixRef = this.db.ref('matrix_overrides');
    matrixRef.on('value', (snapshot) => {
      const data = snapshot.val() || {};
      console.log(`[FirebaseClient] Realtime Matrix Overrides Sync.`);
      this.notifyListeners('matrix', data);
    }, (err) => console.warn('[FirebaseClient] Matrix listener error:', err));

    // 4. Admin Profile Realtime Listener
    const profileRef = this.db.ref('admin_profile');
    profileRef.on('value', (snapshot) => {
      const profile = snapshot.val();
      if (profile) {
        this.notifyListeners('profile', profile);
      }
    }, (err) => console.warn('[FirebaseClient] Profile listener error:', err));

    // 5. Admin Activity & Login Logs Realtime Listener
    const adminLogsRef = this.db.ref('admin_logs');
    adminLogsRef.on('value', (snapshot) => {
      const data = snapshot.val();
      const list = data ? Object.values(data) : [];
      list.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
      console.log(`[FirebaseClient] Realtime Admin Logs Sync: ${list.length} entries.`);
      this.notifyListeners('adminLogs', list);
    }, (err) => console.warn('[FirebaseClient] Admin logs listener error:', err));

    // 6. Active Admin Session Realtime Presence Listener
    const activeAdminRef = this.db.ref('active_admin_session');
    activeAdminRef.on('value', (snapshot) => {
      const activeSession = snapshot.val();
      console.log('[FirebaseClient] Realtime Active Admin Sync:', activeSession);
      this.notifyListeners('activeAdmin', activeSession);
      if (activeSession && activeSession.sessions && typeof activeSession.sessions === 'object') {
        this.notifyListeners('adminPresence', activeSession.sessions);
      } else {
        this.notifyListeners('adminPresence', {});
      }
    }, (err) => console.warn('[FirebaseClient] Active admin listener error:', err));

    // 6b. Multi-Admin Presence Sessions Listener (granular updates)
    const activeSessionsRef = this.db.ref('active_admin_session/sessions');
    activeSessionsRef.on('value', (snapshot) => {
      const sessionsMap = snapshot.val() || {};
      this.notifyListeners('adminPresence', sessionsMap);
    }, (err) => console.warn('[FirebaseClient] Admin presence listener error:', err));

    // 7. Registered Administrators Realtime Directory Listener (RTDB + Cloud Firestore merged by newest updatedAt)
    const emitMergedAdmins = () => {
      const merged = new Map();
      const isUsablePhoto = (p) => typeof p === 'string' && p.trim() && p !== '[object Object]' && !p.includes('favicon') && !p.includes('robot');
      const ingest = (mapObj) => {
        if (!mapObj || typeof mapObj !== 'object') return;
        Object.entries(mapObj).forEach(([k, v]) => {
          if (!v || typeof v !== 'object') return;
          const cleanU = String(v.username || k).toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!cleanU) return;
          const cleanV = { ...v };
          if (cleanV.photo === '[object Object]') delete cleanV.photo;
          const prev = merged.get(cleanU);
          const prevTs = Number((prev && prev.updatedAt) || 0);
          const nextTs = Number(cleanV.updatedAt || 0);
          if (!prev || nextTs >= prevTs) {
            const bestPhoto = isUsablePhoto(cleanV.photo)
              ? cleanV.photo
              : (prev && isUsablePhoto(prev.photo) ? prev.photo : (cleanV.photo || (prev && prev.photo) || 'assets/favicon.svg'));
            merged.set(cleanU, { ...(prev || {}), ...cleanV, photo: bestPhoto, username: cleanU });
          } else if (prev && !isUsablePhoto(prev.photo) && isUsablePhoto(cleanV.photo)) {
            merged.set(cleanU, { ...prev, photo: cleanV.photo, username: cleanU });
          }
        });
      };
      ingest(this._rtdbAdminsMap);
      ingest(this._fsAdminsMap);
      const adminsList = Array.from(merged.values());
      if (adminsList.length > 0) {
        console.log(`[FirebaseClient] Unified Cloud Admins Sync: ${adminsList.length} admins.`);
        this.notifyListeners('admins', adminsList);
      }
    };

    const adminsRef = this.db.ref('admins');
    adminsRef.on('value', (snapshot) => {
      const data = snapshot.val();
      this._rtdbAdminsMap = (data && typeof data === 'object') ? data : {};
      emitMergedAdmins();
    }, (err) => console.warn('[FirebaseClient] Admins directory listener error:', err));

    if (this.firestore) {
      try {
        this.firestore.collection('admins').onSnapshot((snapshot) => {
          const fsMap = {};
          snapshot.forEach(doc => {
            const d = doc.data();
            if (d && typeof d === 'object') {
              fsMap[doc.id] = { username: doc.id, ...d };
            }
          });
          this._fsAdminsMap = fsMap;
          emitMergedAdmins();
        }, (fErr) => {
          console.warn('[FirebaseClient] Firestore admins onSnapshot notice:', fErr.message);
        });
      } catch (err) { }

      // 7b. Unified Cloud App State Realtime Listener (branches, term_control, system_settings, logbooks, trash)
      try {
        this.firestore.collection('app_state').onSnapshot((snapshot) => {
          const stateMap = {};
          snapshot.forEach(doc => {
            const d = doc.data();
            if (d && typeof d === 'object') {
              stateMap[doc.id] = d;
            }
          });
          if (Object.keys(stateMap).length > 0) {
            console.log(`[FirebaseClient] Cloud Firestore app_state Sync: ${Object.keys(stateMap).join(', ')}`);
            this.notifyListeners('appState', stateMap);
          }
        }, (fErr) => {
          console.warn('[FirebaseClient] Firestore app_state onSnapshot notice:', fErr.message);
        });
      } catch (err) { }
    }

    // 8. Courses & Curriculum Multi-Device Realtime Listener
    // A. Realtime Listener on Cloud Firestore (Primary, unrestricted)
    if (this.firestore) {
      try {
        this.firestore.collection('courses').doc('curriculum').onSnapshot((doc) => {
          if (doc.exists) {
            const data = doc.data();
            if (data && Array.isArray(data.levels) && data.levels.length > 0) {
              console.log(`[FirebaseClient] Cloud Firestore Realtime Courses Sync: ${data.levels.length} levels received.`);
              this.notifyListeners('courses', data);
            }
          }
        }, (fErr) => {
          console.warn('[FirebaseClient] Firestore courses onSnapshot notice:', fErr.message);
        });
      } catch (err) { }
    }

    // B. Realtime Listener on RTDB under admin_profile/courses (Allowed by RTDB permissions)
    if (this.db) {
      try {
        const profileCoursesRef = this.db.ref('admin_profile/courses');
        profileCoursesRef.on('value', (snap) => {
          const data = snap.val();
          if (data && Array.isArray(data.levels) && data.levels.length > 0) {
            console.log(`[FirebaseClient] RTDB admin_profile/courses Sync: ${data.levels.length} levels received.`);
            this.notifyListeners('courses', data);
          }
        }, (err) => console.warn('[FirebaseClient] RTDB admin_profile/courses listener error:', err));
      } catch (e) { }

      // C. Fallback listener on root /courses
      try {
        const coursesRef = this.db.ref('courses');
        coursesRef.on('value', (snapshot) => {
          const data = snapshot.val();
          if (data && data.levels && Array.isArray(data.levels)) {
            console.log(`[FirebaseClient] Realtime Courses Sync: ${data.levels.length} levels received.`);
            this.notifyListeners('courses', data);
          }
        }, (err) => console.warn('[FirebaseClient] Courses listener notice (Firestore fallback active):', err.message));
      } catch (e) { }

      // D. Live Google Sheets Auto-Sync Config shared across all devices
      try {
        this.db.ref('admin_profile/google_sheets_config').on('value', (snap) => {
          const cfg = snap.val();
          if (cfg && typeof cfg.webAppUrl === 'string') {
            try {
              const stored = localStorage.getItem('face_attendance_settings');
              const parsed = stored ? JSON.parse(stored) : {};
              parsed.googleSheets = { ...(parsed.googleSheets || {}), webAppUrl: cfg.webAppUrl.trim() };
              localStorage.setItem('face_attendance_settings', JSON.stringify(parsed));
            } catch (e) { }
          }
        });
      } catch (e) { }
    }
  }

  // Listener registration
  onStudentsChange(cb) {
    if (typeof cb === 'function') this.listeners.students.push(cb);
  }

  onLogsChange(cb) {
    if (typeof cb === 'function') this.listeners.logs.push(cb);
  }

  onMatrixChange(cb) {
    if (typeof cb === 'function') this.listeners.matrix.push(cb);
  }

  onProfileChange(cb) {
    if (typeof cb === 'function') this.listeners.profile.push(cb);
  }

  onConnectionChange(cb) {
    if (typeof cb === 'function') this.listeners.connection.push(cb);
  }

  onAdminLogsChange(cb) {
    if (typeof cb === 'function') this.listeners.adminLogs.push(cb);
  }

  onActiveAdminChange(cb) {
    if (typeof cb === 'function') this.listeners.activeAdmin.push(cb);
  }

  onAdminPresenceChange(cb) {
    if (typeof cb === 'function') {
      this.listeners.adminPresence.push(cb);
      if (this._lastData && this._lastData.adminPresence !== undefined) {
        try { cb(this._lastData.adminPresence); } catch (e) { }
      }
    }
  }

  onAdminsChange(cb) {
    if (typeof cb === 'function') {
      this.listeners.admins.push(cb);
      if (this._lastData && Array.isArray(this._lastData.admins) && this._lastData.admins.length > 0) {
        try { cb(this._lastData.admins); } catch (e) { }
      }
    }
  }

  onCoursesChange(cb) {
    if (typeof cb === 'function') {
      this.listeners.courses.push(cb);
      if (this._lastData && this._lastData.courses) {
        try { cb(this._lastData.courses); } catch (e) { }
      }
    }
  }

  onAppStateChange(cb) {
    if (typeof cb === 'function') {
      this.listeners.appState.push(cb);
      if (this._lastData && this._lastData.appState) {
        try { cb(this._lastData.appState); } catch (e) { }
      }
    }
  }

  // Save any shared application state document directly to Cloud Firestore (accessible on all devices)
  async saveAppState(docId, dataObj) {
    if (!docId || !dataObj || typeof dataObj !== 'object') return false;
    const cleanId = String(docId).trim();
    const payload = {
      ...this.sanitizePayload(dataObj),
      updatedAt: Date.now()
    };
    if (this.firestore) {
      try {
        await this.firestore.collection('app_state').doc(cleanId).set(payload, { merge: false });
        console.log(`[FirebaseClient] Synced app_state/${cleanId} to Cloud Firestore.`);
        return true;
      } catch (fErr) {
        console.warn(`[FirebaseClient] saveAppState(${cleanId}) error:`, fErr.message);
      }
    }
    return false;
  }

  notifyListeners(type, data) {
    if (this._lastData) {
      this._lastData[type] = data;
    }
    if (this.listeners[type]) {
      this.listeners[type].forEach(cb => {
        try { cb(data); } catch (e) { console.error(`[FirebaseClient] Listener error (${type}):`, e); }
      });
    }
  }

  // On-demand live cloud lookup for a single administrator (used during multi-device login)
  async fetchAdminAccount(rawQuery) {
    const cleanKey = String(rawQuery || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanKey || cleanKey.length < 2) return null;

    const withTimeout = (promise, ms = 4500) => Promise.race([
      promise,
      new Promise(resolve => setTimeout(() => resolve(null), ms))
    ]);

    const matchFromMap = (mapObj) => {
      if (!mapObj || typeof mapObj !== 'object') return null;
      if (mapObj[cleanKey] && typeof mapObj[cleanKey] === 'object') {
        return { username: cleanKey, ...mapObj[cleanKey] };
      }
      const list = Object.values(mapObj);
      return list.find(a => {
        if (!a || typeof a !== 'object') return false;
        const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const em = String(a.email || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        return u === cleanKey || n === cleanKey || (em && em === cleanKey);
      }) || null;
    };

    // 1. Fast direct RTDB single-account lookup (admins/{cleanKey})
    if (this.db) {
      try {
        const directSnap = await withTimeout(this.db.ref('admins/' + cleanKey).once('value'), 4000);
        const directVal = directSnap && typeof directSnap.val === 'function' ? directSnap.val() : null;
        if (directVal && typeof directVal === 'object') {
          return { username: cleanKey, ...directVal };
        }
      } catch (e) { }

      // 2. Fallback: scan RTDB admins directory (handles login by Full Name or Email)
      try {
        const allSnap = await withTimeout(this.db.ref('admins').once('value'), 4500);
        const allVal = allSnap && typeof allSnap.val === 'function' ? allSnap.val() : null;
        if (allVal && typeof allVal === 'object') {
          const allList = Object.values(allVal);
          this.notifyListeners('admins', allList);
          const found = matchFromMap(allVal);
          if (found) return found;
        }
      } catch (e) { }
    }

    // 3. Fallback: Cloud Firestore lookup (admins/{cleanKey})
    if (this.firestore) {
      try {
        const docSnap = await withTimeout(this.firestore.collection('admins').doc(cleanKey).get(), 4000);
        if (docSnap && docSnap.exists) {
          return { username: cleanKey, ...docSnap.data() };
        }
      } catch (e) { }
    }

    // 4. Final fallback: Direct Firebase RTDB REST fetch (works even if WebSocket SDK is still connecting)
    const dbUrl = (window.FIREBASE_CONFIG && window.FIREBASE_CONFIG.databaseURL)
      ? String(window.FIREBASE_CONFIG.databaseURL).replace(/\/+$/, '')
      : '';
    if (dbUrl && typeof fetch === 'function') {
      try {
        const res = await withTimeout(fetch(`${dbUrl}/admins/${encodeURIComponent(cleanKey)}.json`), 4000);
        if (res && res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object') {
            return { username: cleanKey, ...data };
          }
        }
      } catch (e) { }
    }

    return null;
  }

  // ==========================================
  // CLOUD STORAGE OPERATIONS (Student & Admin Photos)
  // ==========================================

  // Upload a photo (File, Blob, or Base64 data URL) to Cloud Storage and return public CDN URL
  async uploadPhoto(fileOrBase64, pathPrefix = 'student_photos') {
    if (!this.storage) {
      console.warn('[FirebaseClient] Cloud Storage not initialized, retaining original photo.');
      return fileOrBase64;
    }
    if (!fileOrBase64) return null;

    // If it's already a hosted URL or asset path, don't re-upload
    if (typeof fileOrBase64 === 'string' && (fileOrBase64.startsWith('http') || fileOrBase64.startsWith('assets/'))) {
      return fileOrBase64;
    }

    try {
      const fileName = `${pathPrefix}/${Date.now()}_${Math.random().toString(36).substring(2, 8)}.jpg`;
      const storageRef = this.storage.ref().child(fileName);

      if (typeof fileOrBase64 === 'string' && fileOrBase64.startsWith('data:image')) {
        const uploadTask = await storageRef.putString(fileOrBase64, 'data_url');
        const downloadUrl = await uploadTask.ref.getDownloadURL();
        console.log('[FirebaseClient] Photo successfully uploaded to Cloud Storage:', downloadUrl);
        return downloadUrl;
      } else if (fileOrBase64 instanceof Blob || fileOrBase64 instanceof File) {
        const uploadTask = await storageRef.put(fileOrBase64);
        const downloadUrl = await uploadTask.ref.getDownloadURL();
        console.log('[FirebaseClient] Photo successfully uploaded to Cloud Storage:', downloadUrl);
        return downloadUrl;
      }
      return fileOrBase64;
    } catch (err) {
      console.warn('[FirebaseClient] Upload to Cloud Storage notice:', err.message);
      return fileOrBase64;
    }
  }

  // ==========================================
  // REALTIME DATABASE & FIRESTORE MUTATION OPERATIONS
  // ==========================================

  // Prepare a Firestore-safe student document (no undefined, no nested arrays, doc size < 1 MiB)
  prepareStudentFirestorePayload(studentData) {
    const cleanId = String(studentData.id || '').trim().toUpperCase().replace(/\//g, '_');
    const sanitizeValue = (val) => {
      if (val === undefined) return null;
      if (val === null || typeof val === 'boolean' || typeof val === 'string') return val;
      if (typeof val === 'number') return Number.isFinite(val) ? val : null;
      if (Array.isArray(val)) {
        return val.map(item => Array.isArray(item) ? JSON.stringify(item) : sanitizeValue(item));
      }
      if (typeof val === 'object') {
        const out = {};
        Object.keys(val).forEach(k => {
          if (val[k] !== undefined) out[k] = sanitizeValue(val[k]);
        });
        return out;
      }
      return String(val);
    };

    const cleanStudent = sanitizeValue(studentData) || {};
    const payload = {
      ...cleanStudent,
      id: cleanId,
      name: cleanStudent.name || 'Unknown',
      branch: cleanStudent.branch || 'Funmall',
      class: cleanStudent.class || 'AI',
      department: cleanStudent.department || 'Saturday',
      updatedAt: Date.now(),
      syncedToFirestoreAt: new Date().toISOString()
    };

    // Guard against Firestore 1 MiB document size limit on oversized base64 images
    if (typeof payload.photo === 'string' && payload.photo.length > 750000) {
      payload.photo = 'assets/default_robot_avatar.svg';
    }
    return payload;
  }

  // Save or update student in realtime (RTDB + Cloud Firestore + Backend API)
  async saveStudent(studentData) {
    if (!studentData || !studentData.id) return false;
    const cleanId = String(studentData.id).trim().toUpperCase().replace(/\//g, '_');

    // Cleanse undefined values to satisfy RTDB & Firestore
    let cleanStudent = {};
    try {
      cleanStudent = JSON.parse(JSON.stringify(studentData));
    } catch (e) {
      cleanStudent = { ...studentData };
    }

    const payload = {
      ...cleanStudent,
      id: cleanId,
      updatedAt: Date.now()
    };

    if (this.db) {
      try {
        await this.db.ref('students/' + cleanId).set(payload);
        console.log(`[FirebaseClient] Student ${cleanId} saved to Firebase RTDB in real time.`);
      } catch (err) {
        console.error('[FirebaseClient] Save student failed:', err);
      }
    }

    if (this.firestore) {
      try {
        const fsPayload = this.prepareStudentFirestorePayload(payload);
        await this.firestore.collection('students').doc(cleanId).set(fsPayload, { merge: true });
        console.log(`[FirebaseClient] Student ${cleanId} synced to Cloud Firestore.`);
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore save student notice:', fErr.message);
      }
    }

    // Always attempt backend API sync (passes signed session token + cookies)
    try {
      const apiBase = (typeof window !== 'undefined' && window.location.origin.includes('http'))
        ? `${window.location.origin}/api`
        : 'http://localhost:5000/api';
      const headers = { 'Content-Type': 'application/json' };
      try {
        const token = sessionStorage.getItem('aaa_rbt_auth_token');
        if (token) headers['Authorization'] = `Bearer ${token}`;
      } catch (e) { }
      fetch(`${apiBase}/students`, {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify(payload)
      }).catch(() => { });
    } catch (apiErr) { }

    return true;
  }

  // Sync ALL students to Cloud Firestore in safe chunks (max 400 per batch)
  async syncAllStudentsToFirestore(studentsList = []) {
    if (!this.firestore) {
      return { ok: false, synced: 0, total: 0, error: 'Cloud Firestore is not initialized.' };
    }
    let list = Array.isArray(studentsList) ? studentsList.filter(s => s && s.id) : [];
    if (list.length === 0 && this.db) {
      try {
        const snap = await this.db.ref('students').once('value');
        const data = snap.val();
        if (data) list = Object.values(data).filter(s => s && s.id);
      } catch (e) { }
    }
    if (list.length === 0) {
      return { ok: true, synced: 0, total: 0, error: null };
    }

    const CHUNK_SIZE = 400;
    let synced = 0;
    try {
      for (let i = 0; i < list.length; i += CHUNK_SIZE) {
        const chunk = list.slice(i, i + CHUNK_SIZE);
        const batch = this.firestore.batch();
        chunk.forEach(student => {
          const fsPayload = this.prepareStudentFirestorePayload(student);
          if (!fsPayload.id) return;
          const docRef = this.firestore.collection('students').doc(fsPayload.id);
          batch.set(docRef, fsPayload, { merge: true });
        });
        await batch.commit();
        synced += chunk.length;
      }
      console.log(`[FirebaseClient] Synced ${synced}/${list.length} students to Cloud Firestore.`);
      return { ok: true, synced, total: list.length, error: null };
    } catch (err) {
      console.warn('[FirebaseClient] Bulk sync students to Cloud Firestore failed:', err.message);
      return { ok: false, synced, total: list.length, error: err.message || 'Firestore write failed' };
    }
  }

  // Reconcile any missing RTDB students into Cloud Firestore automatically
  async reconcileStudentsToFirestore(studentsList = []) {
    if (!this.firestore || !Array.isArray(studentsList) || studentsList.length === 0) return;
    try {
      const fsSnap = await this.firestore.collection('students').get();
      const existingIds = new Set();
      fsSnap.forEach(doc => existingIds.add(String(doc.id).trim().toUpperCase()));
      const missing = studentsList.filter(s => s && s.id && !existingIds.has(String(s.id).trim().toUpperCase().replace(/\//g, '_')));
      if (missing.length > 0) {
        console.log(`[FirebaseClient] Reconciling ${missing.length} missing students to Cloud Firestore...`);
        await this.syncAllStudentsToFirestore(missing);
      }
    } catch (err) {
      console.warn('[FirebaseClient] Firestore student reconciliation notice:', err.message);
    }
  }

  // Delete student in realtime (RTDB + Firestore)
  async deleteStudent(studentId, studentData = null) {
    if (!studentId) return false;
    const cleanId = String(studentId).trim().toUpperCase();
    const trashPayload = studentData ? { ...studentData, id: cleanId, deletedAt: Date.now() } : { id: cleanId, deletedAt: Date.now() };

    if (this.db) {
      try {
        await this.db.ref('students/' + cleanId).remove();
        await this.db.ref('deleted_students/' + cleanId).set(trashPayload);
        console.log(`[FirebaseClient] Student ${cleanId} removed from Firebase RTDB in real time.`);
      } catch (err) {
        console.error('[FirebaseClient] Delete student failed:', err);
      }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('students').doc(cleanId).delete();
        await this.firestore.collection('deleted_students').doc(cleanId).set(trashPayload, { merge: true });
        console.log(`[FirebaseClient] Student ${cleanId} removed from Cloud Firestore.`);
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore delete notice:', fErr.message);
      }
    }
    return true;
  }

  // Restore deleted student in realtime (RTDB + Firestore)
  async restoreStudent(studentData) {
    if (!studentData || !studentData.id) return false;
    const cleanId = String(studentData.id).trim().toUpperCase();
    const payload = {
      ...studentData,
      id: cleanId,
      updatedAt: Date.now()
    };
    delete payload.deletedAt;

    if (this.db) {
      try {
        await this.db.ref('students/' + cleanId).set(payload);
        await this.db.ref('deleted_students/' + cleanId).remove();
        console.log(`[FirebaseClient] Student ${cleanId} restored in Firebase RTDB.`);
      } catch (err) {
        console.error('[FirebaseClient] Restore student failed:', err);
      }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('students').doc(cleanId).set(payload, { merge: true });
        await this.firestore.collection('deleted_students').doc(cleanId).delete();
        console.log(`[FirebaseClient] Student ${cleanId} restored in Cloud Firestore.`);
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore restore notice:', fErr.message);
      }
    }
    return true;
  }

  // Restore all deleted students from deleted_students or default roster
  async restoreAllStudents(allStudentsList = []) {
    if (!this.db && !this.firestore) return false;
    try {
      if (this.db) {
        const updates = {};
        allStudentsList.forEach(s => {
          updates['students/' + s.id] = { ...s, updatedAt: Date.now() };
        });
        await this.db.ref().update(updates);
        await this.db.ref('deleted_students').remove();
      }

      if (this.firestore) {
        await this.syncAllStudentsToFirestore(allStudentsList);
      }
      console.log(`[FirebaseClient] All students restored across Realtime DB and Cloud Firestore.`);
      return true;
    } catch (err) {
      console.error('[FirebaseClient] Restore all students failed:', err);
      return false;
    }
  }

  // Pull and restore all students directly from Cloud Firestore into RTDB and system
  async restoreFromFirestore() {
    if (!this.firestore) {
      console.warn('[FirebaseClient] Cloud Firestore is not initialized.');
      return [];
    }
    try {
      console.log('[FirebaseClient] Restoring students directly from Cloud Firestore...');
      const snapshot = await this.firestore.collection('students').get();
      const studentsMap = new Map();

      snapshot.forEach(doc => {
        const data = doc.data();
        const id = (data.id || doc.id).trim().toUpperCase();
        studentsMap.set(id, {
          ...data,
          id,
          name: data.name || 'Unknown',
          class: data.class || 'AI',
          department: data.department || 'Saturday',
          branch: data.branch || 'Funmall',
          updatedAt: Date.now()
        });
      });

      // Also recover any student in deleted_students (e.g. STU-001)
      try {
        const delSnap = await this.firestore.collection('deleted_students').get();
        for (const doc of delSnap.docs) {
          const data = doc.data();
          const id = (data.id || doc.id).trim().toUpperCase();
          if (!studentsMap.has(id)) {
            const recoveredObj = {
              ...data,
              id,
              name: data.name || 'Unknown',
              class: data.class || 'AI',
              department: data.department || 'Saturday',
              branch: data.branch || 'Funmall',
              updatedAt: Date.now()
            };
            delete recoveredObj.deletedAt;
            studentsMap.set(id, recoveredObj);
            // Put back into firestore active
            await this.firestore.collection('students').doc(id).set(recoveredObj, { merge: true });
            await this.firestore.collection('deleted_students').doc(id).delete();
          }
        }
      } catch (delErr) {
        console.warn('[FirebaseClient] Error checking Firestore deleted_students:', delErr);
      }

      const allStudents = Array.from(studentsMap.values());
      allStudents.sort((a, b) => {
        const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
        return numA - numB;
      });

      if (this.db) {
        const updates = {};
        allStudents.forEach(s => {
          updates['students/' + s.id] = s;
        });
        await this.db.ref().update(updates);
        await this.db.ref('deleted_students').remove();
      }

      console.log(`[FirebaseClient] Restored ${allStudents.length} students from Cloud Firestore!`);
      this.notifyListeners('students', allStudents);
      return allStudents;
    } catch (err) {
      console.error('[FirebaseClient] Failed to restore from Cloud Firestore:', err);
      return [];
    }
  }

  // Save attendance check-in log in realtime (RTDB + Firestore)
  async saveLog(logEntry) {
    if (!logEntry || !logEntry.id) return false;
    const payload = {
      ...logEntry,
      updatedAt: Date.now()
    };

    if (this.db) {
      try {
        await this.db.ref('attendance_logs/' + logEntry.id).set(payload);
        console.log(`[FirebaseClient] Log ${logEntry.id} recorded to Firebase RTDB in real time.`);
      } catch (err) {
        console.error('[FirebaseClient] Save log failed:', err);
      }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('attendance_logs').doc(logEntry.id).set(payload, { merge: true });
        console.log(`[FirebaseClient] Log ${logEntry.id} synced to Cloud Firestore.`);
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore save log notice:', fErr.message);
      }
    }
    return true;
  }

  // Toggle or override an attendance matrix cell in realtime (RTDB + Firestore)
  async saveMatrixCell(studentId, dateStr, status) {
    if (!studentId || !dateStr) return false;
    const cleanId = studentId.toUpperCase();
    const key = `${cleanId}_${dateStr.replace(/[^a-zA-Z0-9]/g, '_')}`;
    const payload = {
      studentId: cleanId,
      date: dateStr,
      status: status,
      updatedAt: Date.now()
    };

    if (this.db) {
      try {
        await this.db.ref('matrix_overrides/' + key).set(payload);
        console.log(`[FirebaseClient] Matrix cell override (${studentId} @ ${dateStr} = ${status}) saved in real time.`);
      } catch (err) {
        console.error('[FirebaseClient] Save matrix cell failed:', err);

      }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('matrix_overrides').doc(key).set(payload, { merge: true });
      } catch (fErr) { }
    }
    return true;
  }

  // Helper to sanitize payload and remove undefined properties (critical for Firestore)
  sanitizePayload(obj) {
    if (!obj) return {};
    try {
      return JSON.parse(JSON.stringify(obj, (k, v) => (v === undefined ? null : v)));
    } catch (e) {
      return { ...obj };
    }
  }

  // Save admin profile in realtime (RTDB + Firestore)
  async saveProfile(profileData) {
    if (!profileData) return false;
    const cleanProfile = this.sanitizePayload(profileData);
    const payload = {
      ...cleanProfile,
      updatedAt: Date.now()
    };

    if (payload.username === 'lunraksa' || (payload.name && payload.name.trim().toUpperCase() === 'LUN RAKSA')) {
      if (!payload.photo || payload.photo.includes('robot') || payload.photo.includes('favicon')) {
        payload.photo = 'assets/lun_raksa.jpg';
      }
    }

    if (this.db) {
      try {
        await this.db.ref('admin_profile').set(payload);
        console.log('[FirebaseClient] Admin profile synced to Firebase RTDB in real time.');
      } catch (err) {
        console.error('[FirebaseClient] Save profile failed (RTDB):', err);
      }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('admin_profile').doc('profile').set(payload, { merge: true });
        console.log('[FirebaseClient] Admin profile synced to Cloud Firestore.');
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore save profile notice:', fErr.message);
      }
    }

    // Backend fallback sync
    try {
      const apiBase = (typeof window !== 'undefined' && window.location.origin.includes('http'))
        ? `${window.location.origin}/api`
        : 'http://localhost:5000/api';
      fetch(`${apiBase}/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => { });
    } catch (apiErr) { }

    return true;
  }

  // Record an administrator action or login log in Firebase (RTDB + Firestore)
  async logAdminActivity(action, details, extra = {}) {
    try {
      const logId = 'ADMLOG-' + Date.now();
      const session = (window.storageManager && window.storageManager.getSession()) || {};
      const cleanExtra = this.sanitizePayload(extra);
      const payload = {
        id: logId,
        action: action || 'ADMIN_ACTION',
        adminName: cleanExtra.adminName || session.name || 'Head Administrator',
        adminRole: cleanExtra.adminRole || session.role || 'Administrator',
        details: details || '',
        timestamp: new Date().toISOString(),
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString(),
        ...cleanExtra
      };

      if (this.db) {
        try {
          await this.db.ref('admin_logs/' + logId).set(payload);
          console.log(`[FirebaseClient] Admin log recorded to RTDB: [${action}] ${details}`);
        } catch (err) {
          console.warn('[FirebaseClient] Record admin log failed (RTDB):', err);
        }
      }

      if (this.firestore) {
        try {
          await this.firestore.collection('admin_logs').doc(logId).set(payload, { merge: true });
          console.log(`[FirebaseClient] Admin log synced to Cloud Firestore: [${action}]`);
        } catch (fErr) {
          console.warn('[FirebaseClient] Firestore record admin log notice:', fErr.message);
        }
      }

      return true;
    } catch (err) {
      console.warn('[FirebaseClient] logAdminActivity error:', err);
      return false;
    }
  }

  getDeviceSummary() {
    try {
      const ua = (typeof navigator !== 'undefined' && navigator.userAgent) ? navigator.userAgent : '';
      const isMobile = /Android|iPhone|iPod|IEMobile|Opera Mini/i.test(ua);
      const isTablet = /iPad|Tablet/i.test(ua);
      const deviceType = isMobile ? 'Mobile' : (isTablet ? 'Tablet' : 'Desktop');
      let browser = 'Browser';
      if (/Edg\//i.test(ua)) browser = 'Edge';
      else if (/Chrome\//i.test(ua)) browser = 'Chrome';
      else if (/Safari\//i.test(ua)) browser = 'Safari';
      else if (/Firefox\//i.test(ua)) browser = 'Firefox';
      return `${deviceType} · ${browser}`;
    } catch (e) {
      return 'Web Browser';
    }
  }

  // Active Admin Session Realtime Presence (RTDB Multi-Admin Sessions + Firestore)
  async setActiveAdmin(session) {
    if (!session) return false;
    try {
      const cleanSession = this.sanitizePayload(session);
      const cleanKey = String(cleanSession.username || cleanSession.name || 'admin').toLowerCase().replace(/[^a-z0-9]/g, '') || 'admin';
      const now = Date.now();
      const loginTime = cleanSession.loginTime || new Date().toLocaleTimeString();
      const loginDate = cleanSession.loginDate || new Date().toISOString().split('T')[0];
      const device = this.getDeviceSummary();
      const isHead = cleanKey === 'lunraksa' || cleanKey === 'raksa' || cleanSession.isHeadAdmin === true || String(cleanSession.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') === 'lunraksa';

      this._activePresenceKey = cleanKey;
      this._activePresenceSession = { ...cleanSession, username: cleanKey, loginTime, loginDate, loginTimestamp: cleanSession.loginTimestamp || now };

      const sessionEntry = {
        username: cleanKey,
        name: cleanSession.name || 'Administrator',
        role: isHead ? 'Head Administrator' : (cleanSession.role || 'Administrator'),
        photo: cleanSession.photo || 'assets/favicon.svg',
        isAdmin: cleanSession.isAdmin !== false,
        isHeadAdmin: isHead,
        status: 'ONLINE',
        loginTime,
        loginDate,
        loginTimestamp: cleanSession.loginTimestamp || now,
        lastSeen: now,
        timestamp: now,
        device
      };

      const rootSummary = {
        username: cleanKey,
        name: sessionEntry.name,
        role: sessionEntry.role,
        photo: sessionEntry.photo,
        isAdmin: sessionEntry.isAdmin,
        status: 'ONLINE',
        loginTime,
        loginDate,
        timestamp: now,
        device
      };

      if (this.db) {
        try {
          const sessionRef = this.db.ref('active_admin_session/sessions/' + cleanKey);
          try {
            sessionRef.onDisconnect().update({
              status: 'OFFLINE',
              lastSeen: (window.firebase && window.firebase.database && window.firebase.database.ServerValue)
                ? window.firebase.database.ServerValue.TIMESTAMP
                : Date.now(),
              logoutTime: new Date().toLocaleTimeString()
            });
          } catch (odErr) { }
          await sessionRef.set(sessionEntry);
          await this.db.ref('active_admin_session').update(rootSummary);
          console.log(`[FirebaseClient] Active admin presence set in Firebase RTDB: ${sessionEntry.name} (${cleanKey})`);
        } catch (err) { }
      }

      if (this.firestore) {
        try {
          await this.firestore.collection('active_admin_session').doc('current').set(rootSummary, { merge: true });
          await this.firestore.collection('active_admin_session').doc('session_' + cleanKey).set(sessionEntry, { merge: true });
        } catch (fErr) { }
      }

      if (this._presenceHeartbeat) {
        clearInterval(this._presenceHeartbeat);
        this._presenceHeartbeat = null;
      }
      this._presenceHeartbeat = setInterval(() => {
        if (!this.db || !this._activePresenceKey) return;
        try {
          this.db.ref('active_admin_session/sessions/' + this._activePresenceKey).update({
            status: 'ONLINE',
            lastSeen: Date.now(),
            timestamp: Date.now()
          }).catch(() => { });
        } catch (hbErr) { }
      }, 45000);

      return true;
    } catch (err) {
      console.warn('[FirebaseClient] setActiveAdmin error:', err);
      return false;
    }
  }

  async clearActiveAdmin(session = null) {
    if (this._presenceHeartbeat) {
      clearInterval(this._presenceHeartbeat);
      this._presenceHeartbeat = null;
    }
    const cleanKey = String(
      (session && (session.username || session.name)) || this._activePresenceKey || ''
    ).toLowerCase().replace(/[^a-z0-9]/g, '');
    this._activePresenceKey = null;
    this._activePresenceSession = null;

    const now = Date.now();
    const payload = {
      status: 'OFFLINE',
      logoutTime: new Date().toLocaleTimeString(),
      logoutDate: new Date().toISOString().split('T')[0],
      lastSeen: now,
      timestamp: now
    };

    if (this.db) {
      try {
        if (cleanKey) {
          const sessionRef = this.db.ref('active_admin_session/sessions/' + cleanKey);
          try { sessionRef.onDisconnect().cancel(); } catch (e) { }
          await sessionRef.update(payload);
        }
        await this.db.ref('active_admin_session').update({
          lastLogoutUser: cleanKey || 'admin',
          lastLogoutTime: payload.logoutTime,
          timestamp: now
        });
        console.log(`[FirebaseClient] Active admin cleared in Firebase RTDB (${cleanKey || 'default'}).`);
      } catch (err) { }
    }

    if (this.firestore) {
      try {
        if (cleanKey) {
          await this.firestore.collection('active_admin_session').doc('session_' + cleanKey).set(payload, { merge: true });
        }
        await this.firestore.collection('active_admin_session').doc('current').set(payload, { merge: true });
      } catch (fErr) { }
    }

    return true;
  }

  // Head Administrator Control: Update admin fields (role, disabled, password, isAdmin, deleted, forceLogoutAt)
  async updateAdminAccount(username, patch = {}, auditAction = '', auditDetails = '') {
    if (!username) return false;
    const cleanKey = String(username).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanKey) return false;
    const cleanPatch = this.sanitizePayload({ ...patch, username: cleanKey, updatedAt: Date.now() });

    if (this.db) {
      try {
        await this.db.ref('admins/' + cleanKey).update(cleanPatch);
      } catch (err) {
        console.warn('[FirebaseClient] updateAdminAccount RTDB error:', err);
      }
    }
    if (this.firestore) {
      try {
        await this.firestore.collection('admins').doc(cleanKey).set(cleanPatch, { merge: true });
      } catch (fErr) { }
    }
    if (auditAction) {
      await this.logAdminActivity(auditAction, auditDetails || `Updated admin "${cleanKey}".`, {
        targetUsername: cleanKey,
        patchKeys: Object.keys(patch)
      });
    }
    return true;
  }

  // Head Administrator Control: Force-logout a specific admin immediately across all devices
  async forceLogoutAdmin(usernames = [], displayName = '') {
    const keys = Array.isArray(usernames) ? usernames : [usernames];
    const cleanKeys = Array.from(new Set(keys.map(u => String(u || '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)));
    const now = Date.now();
    const logoutPayload = {
      status: 'OFFLINE',
      logoutTime: new Date().toLocaleTimeString(),
      logoutDate: new Date().toISOString().split('T')[0],
      forcedByHeadAdmin: true,
      lastSeen: now,
      timestamp: now
    };

    for (const k of cleanKeys) {
      if (k === 'lunraksa' || k === 'raksa') continue;
      if (this.db) {
        try {
          await this.db.ref('admins/' + k).update({ username: k, forceLogoutAt: now, updatedAt: now });
          await this.db.ref('active_admin_session/sessions/' + k).update(logoutPayload);
        } catch (err) { }
      }
      if (this.firestore) {
        try {
          await this.firestore.collection('admins').doc(k).set({ username: k, forceLogoutAt: now, updatedAt: now }, { merge: true });
          await this.firestore.collection('active_admin_session').doc('session_' + k).set(logoutPayload, { merge: true });
        } catch (fErr) { }
      }
    }

    await this.logAdminActivity(
      'ADMIN_FORCE_LOGOUT',
      `Head Administrator LUN RAKSA forced logout for "${displayName || cleanKeys[0] || 'Admin'}".`,
      { targetAdmin: displayName || cleanKeys[0] }
    );
    return true;
  }

  // Head Administrator Control: Delete/Remove an administrator account
  async deleteAdminAccount(usernames = [], displayName = '') {
    const keys = Array.isArray(usernames) ? usernames : [usernames];
    const cleanKeys = Array.from(new Set(keys.map(u => String(u || '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean)));
    const now = Date.now();

    for (const k of cleanKeys) {
      if (k === 'lunraksa' || k === 'raksa') continue;
      const tombstone = {
        username: k,
        deleted: true,
        disabled: true,
        forceLogoutAt: now,
        updatedAt: now
      };
      if (this.db) {
        try {
          await this.db.ref('admins/' + k).update(tombstone);
          await this.db.ref('active_admin_session/sessions/' + k).remove();
        } catch (err) { }
      }
      if (this.firestore) {
        try {
          await this.firestore.collection('admins').doc(k).set(tombstone, { merge: true });
        } catch (fErr) { }
      }
    }

    await this.logAdminActivity(
      'ADMIN_DELETED',
      `Head Administrator LUN RAKSA removed administrator account "${displayName || cleanKeys[0] || 'Admin'}".`,
      { targetAdmin: displayName || cleanKeys[0] }
    );
    return true;
  }

  // Save / Register or Update an administrator account (RTDB + Cloud Firestore)
  async saveAdminAccount(adminData, options = {}) {
    if (!adminData) return false;
    try {
      const cleanKey = String(adminData.username || adminData.name).toLowerCase().replace(/[^a-z0-9]/g, '');
      const cleanData = this.sanitizePayload(adminData);
      const payload = {
        ...cleanData,
        username: cleanKey,
        updatedAt: Date.now()
      };

      if (cleanKey === 'lunraksa' || (payload.name && payload.name.trim().toUpperCase() === 'LUN RAKSA')) {
        if (!payload.photo || payload.photo.includes('robot') || payload.photo.includes('favicon')) {
          payload.photo = 'assets/lun_raksa.jpg';
        }
      }

      if (this.db) {
        try {
          await this.db.ref('admins/' + cleanKey).set(payload);
          console.log(`[FirebaseClient] Admin account ${adminData.name} (${cleanKey}) saved to Firebase RTDB.`);
        } catch (err) {
          console.warn(`[FirebaseClient] RTDB saveAdminAccount(${cleanKey}) notice:`, err.message);
        }
      }

      if (this.firestore) {
        try {
          await this.firestore.collection('admins').doc(cleanKey).set(payload, { merge: true });
          console.log(`[FirebaseClient] Admin account ${adminData.name} (${cleanKey}) synced to Cloud Firestore.`);
        } catch (fErr) {
          console.warn(`[FirebaseClient] Firestore saveAdminAccount(${cleanKey}) notice:`, fErr.message);
        }
      }

      if (!options.silentAudit) {
        const isUpdate = !!options.isProfileUpdate;
        await this.logAdminActivity(
          isUpdate ? 'ADMIN_PROFILE_UPDATED' : 'ADMIN_CREATED',
          isUpdate
            ? `Administrator "${adminData.name}" updated their profile/photo (synced across all devices).`
            : `New administrator account created for "${adminData.name}" (${adminData.role || 'Administrator'}).`,
          { adminName: adminData.name, adminRole: adminData.role, username: cleanKey }
        );
      }
      return true;
    } catch (err) {
      console.error('[FirebaseClient] saveAdminAccount error:', err);
      return false;
    }
  }

  // Save Branch list (Cloud Firestore app_state/branches + legacy paths)
  async saveBranches(branchesList) {
    if (!Array.isArray(branchesList)) return false;
    const payload = {
      list: branchesList,
      branches: branchesList,
      updatedAt: Date.now()
    };

    if (this.firestore) {
      try {
        await this.firestore.collection('app_state').doc('branches').set(payload, { merge: false });
        await this.firestore.collection('branches').doc('list').set(payload, { merge: true });
        console.log('[FirebaseClient] Branches synced to Cloud Firestore.');
      } catch (fErr) { }
    }

    if (this.db) {
      try {
        await this.db.ref('branches').set(branchesList);
      } catch (err) { }
    }
    return true;
  }

  // Save Exam (RTDB + Firestore)
  async saveExam(examData) {
    if (!examData || !examData.id) return false;
    const cleanExam = this.sanitizePayload(examData);
    const payload = {
      ...cleanExam,
      updatedAt: Date.now()
    };

    if (this.db) {
      try {
        await this.db.ref('exams/' + cleanExam.id).set(payload);
      } catch (err) { }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('exams').doc(cleanExam.id).set(payload, { merge: true });
        console.log(`[FirebaseClient] Exam ${cleanExam.id} synced to Cloud Firestore.`);
      } catch (fErr) { }
    }
    return true;
  }

  // Save Exam Grades (RTDB + Firestore)
  async saveGrades(examId, gradesMap) {
    if (!examId || !gradesMap) return false;
    const cleanGrades = this.sanitizePayload(gradesMap);

    if (this.db) {
      try {
        await this.db.ref(`exams/${examId}/grades`).update(cleanGrades);
      } catch (err) { }
    }

    if (this.firestore) {
      try {
        await this.firestore.collection('exams').doc(examId).set({
          grades: cleanGrades,
          updatedAt: Date.now()
        }, { merge: true });
        console.log(`[FirebaseClient] Exam grades for ${examId} synced to Cloud Firestore.`);
      } catch (fErr) { }
    }
    return true;
  }

  // Delete Exam (RTDB + Firestore)
  async deleteExam(examId) {
    if (!examId) return false;
    if (this.db) {
      try {
        await this.db.ref('exams/' + examId).remove();
      } catch (err) { }
    }
    if (this.firestore) {
      try {
        await this.firestore.collection('exams').doc(examId).delete();
        console.log(`[FirebaseClient] Exam ${examId} removed from Cloud Firestore.`);
      } catch (fErr) { }
    }
    return true;
  }

  // Save shared Google Sheets Web App Auto-Sync URL to RTDB + Firestore
  async saveGoogleSheetsConfig(cfg) {
    const webAppUrl = String((cfg && cfg.webAppUrl) || '').trim();
    const payload = { webAppUrl, updatedAt: Date.now() };
    if (this.db) {
      try {
        await this.db.ref('admin_profile/google_sheets_config').set(payload);
        console.log('[FirebaseClient] Google Sheets auto-sync config saved to RTDB.');
      } catch (err) { }
    }
    if (this.firestore) {
      try {
        await this.firestore.collection('admin_profile').doc('google_sheets_config').set(payload, { merge: true });
      } catch (fErr) { }
    }
    return true;
  }

  // Save Course Curriculum in realtime across all devices (Firestore + RTDB admin_profile + Backend)
  async saveCourses(coursesData) {
    if (!coursesData || !coursesData.levels) return false;
    const cleanCourses = this.sanitizePayload(coursesData);
    const payload = {
      ...cleanCourses,
      updatedAt: Date.now()
    };

    // 1. Cloud Firestore (Primary reliable storage)
    if (this.firestore) {
      try {
        await this.firestore.collection('courses').doc('curriculum').set(payload, { merge: true });
        console.log(`[FirebaseClient] Courses (${payload.levels.length} levels) synced to Cloud Firestore.`);
      } catch (fErr) {
        console.warn('[FirebaseClient] Firestore save courses notice:', fErr.message);
      }
    }

    // 2. Firebase RTDB under admin_profile/courses (Allowed by RTDB permissions)
    if (this.db) {
      try {
        await this.db.ref('admin_profile/courses').set(payload);
        console.log(`[FirebaseClient] Courses (${payload.levels.length} levels) synced to RTDB admin_profile/courses.`);
      } catch (err) { }

      // 3. Fallback attempt to root /courses
      try {
        await this.db.ref('courses').set(payload);
      } catch (e) { }
    }

    // Backend fallback sync
    try {
      const apiBase = (typeof window !== 'undefined' && window.location.origin.includes('http'))
        ? `${window.location.origin}/api`
        : 'http://localhost:5000/api';
      fetch(`${apiBase}/courses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).catch(() => { });
    } catch (apiErr) { }

    return true;
  }

  // Seed default dataset to Firebase RTDB if empty
  async seedInitialData(defaultStudents = [], initialLogs = []) {
    if (!this.db) return;
    try {
      const snap = await this.db.ref('students').once('value');
      if (!snap.exists() || !snap.val() || Object.keys(snap.val()).length === 0) {
        console.log('[FirebaseClient] Database is empty. Seeding initial student roster & logs to Firebase RTDB...');
        const studentsObj = {};
        defaultStudents.forEach(s => {
          studentsObj[s.id] = { ...s, updatedAt: Date.now() };
        });
        await this.db.ref('students').set(studentsObj);

        if (initialLogs.length > 0) {
          const logsObj = {};
          initialLogs.forEach(l => {
            logsObj[l.id] = { ...l, updatedAt: Date.now() };
          });
          await this.db.ref('attendance_logs').set(logsObj);
        }
        console.log('[FirebaseClient] Initial seeding complete.');
      }
    } catch (err) {
      console.warn('[FirebaseClient] Seeding check error:', err);
    }
  }
}

// Instantiate global client
window.firebaseClient = new FirebaseClient();
