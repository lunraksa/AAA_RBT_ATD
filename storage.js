/**
 * Storage Manager for AI Face Scan Student Attendance System
 * Handles LocalStorage persistence, seed data generation, and CSV export.
 */

const STORAGE_KEYS = {
  STUDENTS: 'face_attendance_students',
  LOGS: 'face_attendance_logs',
  SETTINGS: 'face_attendance_settings',
  TRASH: 'face_attendance_deleted_students',
  AUTH: 'face_attendance_auth_session',
  TERM_CONTROL: 'face_attendance_term_control',
  EXAMS: 'face_attendance_exams',
  GRADES: 'face_attendance_grades',
  ADMINS: 'face_attendance_admins',
  ADMIN_LOGS: 'face_attendance_admin_logs',
  BRANCHES: 'face_attendance_branches',
  COURSES: 'face_attendance_courses',
  LOGBOOK: 'face_attendance_logbook',
  STUDENT_LOGBOOK: 'face_attendance_student_logbook',
  TEACHER_PORTFOLIOS: 'face_attendance_teacher_portfolios'
};

// Default Pre-Configured Branches Directory
const DEFAULT_BRANCHES = ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];

// Default Pre-Configured Administrators Directory
const DEFAULT_ADMINS = [
  {
    username: 'lunraksa',
    name: 'LUN RAKSA',
    role: 'Head Administrator',
    photo: 'assets/lun_raksa.jpg',
    email: 'raksa.lun@robotics.edu',
    phone: '+855 12 888 999',
    bio: 'Robotics & AI Department Head',
    password: 'sha256$0248fed81bc33c710391db61$fca192f927df1411362e1a30ca8a20f60d7ba5dea1fecc198060f5c2b10d0081',
    pin: '1234',
    isAdmin: true,
    isHeadAdmin: true
  },
  {
    username: 'rompheaktra',
    name: 'ROM PHEAKTRA',
    role: 'Lead Instructor',
    photo: 'assets/rom_pheaktra.jpg',
    email: 'pheaktra.rom@robotics.edu',
    phone: '+855 12 777 666',
    bio: 'Hardware & Microcontroller Specialist',
    password: 'sha256$f436772bbfaf0b092962cc24$d60633b2dc479a8df616f83a00eb5e34fb375a84f91e6c4f0cd9615b9100a112',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'seangnavorn',
    name: 'SEANG NAVORN',
    role: 'System Administrator',
    photo: 'assets/seang_navorn.jpg',
    email: 'navorn.seang@robotics.edu',
    phone: '+855 12 555 444',
    bio: 'Database & Network Engineer',
    password: 'sha256$b086b20ef13f1c99ab7e80e3$4322b89eef3bbb349283b34cd98371814055ca909a24adf1fbec3010f4e8f7eb',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'nysokchanthyphynit',
    name: 'NY SOKCHANTHYPHYNIT',
    role: 'School Director',
    photo: 'assets/ny_sokchanthyphynit.jpg',
    email: 'phynit.ny@robotics.edu',
    phone: '+855 12 333 222',
    bio: 'Academic Dean & STEM Lead',
    password: 'sha256$59586f5d886034256fd5e831$796655793c160dee0d73e6ed2735100854d3aab3c0742f043029c13997b3c116',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'leab',
    name: 'MENG KIMLEAP',
    role: 'Administrator & Academic Dean',
    photo: 'assets/leab.jpg',
    email: 'bleab@robotics.edu',
    phone: '+855 12 333 222',
    bio: 'Academic Dean & STEM Lead',
    password: 'sha256$4bc4481c812fba71091f5168$733aa278ffd41228df43122fe09451d667d18b875a1a53ba0bfc0b79c714a78d',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'bleab',
    name: 'MENG KIMLEAP',
    role: 'Administrator & Academic Dean',
    photo: 'assets/leab.jpg',
    email: 'bleab@robotics.edu',
    phone: '+855 12 333 222',
    bio: 'Academic Dean & STEM Lead',
    password: 'sha256$4bc4481c812fba71091f5168$733aa278ffd41228df43122fe09451d667d18b875a1a53ba0bfc0b79c714a78d',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'reach',
    name: 'SENG SOVANNAREACH',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/reach.jpg',
    email: 'reach@robotics.edu',
    phone: '+855 12 777 888',
    bio: 'Robotics Department Administrator',
    password: 'sha256$01ab3b605ccb6bc591d5d2d8$cdc93703ab81efee4b12f61c2a7286b1c349d405587d8f35f2cbd99afb5c2c1f',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'bunchhay',
    name: 'TAN BUNCHHAY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/bunchhay.jpg',
    email: 'bunchhay@robotics.edu',
    phone: '+855 12 999 000',
    bio: 'Robotics & AI Department Administrator',
    password: 'sha256$d50a2175103d7a5ab7211119$b25d27a53d4a6dbe6455fa80b87de09396fa13edc55f02e5271144ea0c9b2505',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'romdoul',
    name: 'HENGKOENG ROMDOUL',
    role: 'Administrator',
    photo: 'assets/romdoul.jpg',
    email: 'romdoul@robotics.edu',
    phone: '+855 12 444 555',
    bio: 'Robotics & Academic Administrator',
    password: 'sha256$6b515863704bfaf118567adf$6259eeb434fd131eaae76f468905412407c1a10b1abeb951e6e8ea2ec4095b28',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'socheata',
    name: 'VIT SOCHEATA',
    role: 'Administrator',
    photo: 'assets/socheata.jpg',
    email: 'socheata@robotics.edu',
    phone: '+855 12 666 555',
    bio: 'Robotics & Academic Administrator',
    password: 'sha256$bfb50fb88175b8aed7b27300$0cbc4407a40953039c94a315fb42f8be234144fae1ab3e91408f4e1e31dde0ad',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'sovanlyseth',
    name: 'PHONN SOVANLYSETH',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sovanlyseth.jpg',
    email: 'sovanlyseth@robotics.edu',
    phone: '+855 12 555 666',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$520961cbd2f1f18e52587921$1479321c3f7a198c49451999e8d4a6a122f7a520fdd22332e108cc0982307785',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'kimhuoy',
    name: 'CHOU KIMHUOY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/chou_kimhuoy.jpg',
    email: 'kimhuoy.chou@robotics.edu',
    phone: '+855 12 777 888',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$86e0e43506329c4ac1507b0d$532b39ad624dd595ddc7d2fdfb8256e43d5f43fe186e0a82270f668b07ffcc49',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'choukimhuoy',
    name: 'CHOU KIMHUOY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/chou_kimhuoy.jpg',
    email: 'kimhuoy.chou@robotics.edu',
    phone: '+855 12 777 888',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$86e0e43506329c4ac1507b0d$532b39ad624dd595ddc7d2fdfb8256e43d5f43fe186e0a82270f668b07ffcc49',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'runsokheng',
    name: 'RUN SOKHENG',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/run_sokheng.jpg',
    email: 'runsokheng@robotics.edu',
    phone: '+855 12 888 999',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$445374d229106a7e27f725a6$afdca847ef47fb5b8a516ebf84126a266eb457cb7b665786f087e5e26025e272',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'sokheng',
    name: 'RUN SOKHENG',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/run_sokheng.jpg',
    email: 'runsokheng@robotics.edu',
    phone: '+855 12 888 999',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$445374d229106a7e27f725a6$afdca847ef47fb5b8a516ebf84126a266eb457cb7b665786f087e5e26025e272',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'seanmonyneath',
    name: 'SEAN MONYNEATH',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sean_monyneath.jpg',
    email: 'seanmonyneath@robotics.edu',
    phone: '+855 12 666 777',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$cb571f3fe90ac3b4fe448095$6be83b054e9ddb28dd8d9b4dc1bc0f69b3ada76166a4ed80d25a2eef817651be',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'monyneath',
    name: 'SEAN MONYNEATH',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sean_monyneath.jpg',
    email: 'seanmonyneath@robotics.edu',
    phone: '+855 12 666 777',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$cb571f3fe90ac3b4fe448095$6be83b054e9ddb28dd8d9b4dc1bc0f69b3ada76166a4ed80d25a2eef817651be',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'sronsovannary',
    name: 'SRON SOVANNARY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sron_sovannary.jpg',
    email: 'sronsovannary@robotics.edu',
    phone: '+855 12 555 888',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$7688a3f9abe9946bd63039e9$dd24186faaec4c0e362c9715333bc5e1c1be4e7f067b5d09afedf7bff1ee5c1d',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'sovannary',
    name: 'SRON SOVANNARY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sron_sovannary.jpg',
    email: 'sronsovannary@robotics.edu',
    phone: '+855 12 555 888',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$7688a3f9abe9946bd63039e9$dd24186faaec4c0e362c9715333bc5e1c1be4e7f067b5d09afedf7bff1ee5c1d',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'uongvoleak',
    name: 'UONG VOLEAK',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/uong_voleak.jpg',
    email: 'voleak.uong@robotics.edu',
    phone: '+855 12 333 777',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$0d2dc6808cf5ad617f941200$1d3874f81ca7b185a0e10da644434b2f9da639d299ea66d0df945937c4c0fb1b',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'sreymechly',
    name: 'SREYMECH LY',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/sreymech_ly.jpg',
    email: 'sreymech.ly@robotics.edu',
    phone: '+855 12 444 999',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$579b35953f57583dd6ae24d3$4d29e677b45b0ca6f5941734f7f93ab57ff76014079d7b09c7a81c78dfa0ecca',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'hoeunraksa',
    name: 'HOEUN RAKSA',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/favicon.svg',
    email: 'hoeunraksa@robotics.edu',
    phone: '',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$0ba52dc14302f4935c872866$91a6099ee18b15431287a83739f6fa4f215bc56ef36e6b577e2f920507a6c9fc',
    pin: '1234',
    isAdmin: true
  },
  {
    username: 'teavmuolsakda',
    name: 'TEAV MUOLSAKDA',
    role: 'Administrator & Robotics Lead',
    photo: 'assets/favicon.svg',
    email: 'teavmuolsakda@robotics.edu',
    phone: '',
    bio: 'Robotics & STEM Department Administrator',
    password: 'sha256$2b62f62025cea3ba4b90a31b$7be5449c713db17a32564ff260a7720c64256f4d4857bd1e61de2f4a54e8d830',
    pin: '1234',
    isAdmin: true
  }
];

const KNOWN_ADMIN_NAMES = {
  'lunraksa': 'LUN RAKSA',
  'hoeunraksa': 'HOEUN RAKSA',
  'rompheaktra': 'ROM PHEAKTRA',
  'seangnavorn': 'SEANG NAVORN',
  'nysokchanthyphynit': 'NY SOKCHANTHYPHYNIT',
  'leab': 'MENG KIMLEAP',
  'bleab': 'MENG KIMLEAP',
  'reach': 'SENG SOVANNAREACH',
  'bunchhay': 'TAN BUNCHHAY',
  'romdoul': 'HENGKOENG ROMDOUL',
  'socheata': 'VIT SOCHEATA',
  'sovanlyseth': 'PHONN SOVANLYSETH',
  'kimhuoy': 'CHOU KIMHUOY',
  'choukimhuoy': 'CHOU KIMHUOY',
  'runsokheng': 'RUN SOKHENG',
  'sokheng': 'RUN SOKHENG',
  'seanmonyneath': 'SEAN MONYNEATH',
  'monyneath': 'SEAN MONYNEATH',
  'sronsovannary': 'SRON SOVANNARY',
  'sovannary': 'SRON SOVANNARY',
  'uongvoleak': 'UONG VOLEAK',
  'voleak': 'UONG VOLEAK',
  'sreymechly': 'SREYMECH LY',
  'sreymech': 'SREYMECH LY',
  'lysreymech': 'SREYMECH LY'
};

// 5 Recognized Branches across AAA Robotics Academy
const ACADEMY_BRANCHES = ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];

/// Initial Seed Students Directory (Clean & Empty - Students created via registration)
const DEFAULT_STUDENTS = [];

// Historical Attendance Matrix Data
const DEFAULT_TERM4_MATRIX = {};

class StorageManager {
  constructor() {
    this._studentsMemoryCache = null;
    this._adminPresenceMap = {};
    this.initStorage();
  }

  // Validate whether an admin photo URL/dataURI is a real custom/asset image (rejects placeholders & corrupted values)
  isValidAdminPhoto(photo) {
    if (!photo || typeof photo !== 'string') return false;
    const t = photo.trim();
    if (!t || t === '[object Object]' || t === 'null' || t === 'undefined') return false;
    if (t.includes('favicon') || t.includes('default_robot_avatar') || t.includes('robot')) return false;
    return true;
  }

  // Quota-safe localStorage write: automatically trims oversized student base64 photos from localStorage backup on QuotaExceededError
  // (Full student photos always remain intact in this._studentsMemoryCache + Firebase RTDB/Firestore)
  safeSetItem(key, value) {
    try {
      localStorage.setItem(key, value);
      return true;
    } catch (e) {
      try {
        const rawStu = localStorage.getItem(STORAGE_KEYS.STUDENTS);
        if (rawStu && rawStu.length > 500000) {
          const parsed = JSON.parse(rawStu);
          if (Array.isArray(parsed)) {
            const slim = parsed.map(s => {
              const copy = { ...s };
              if (typeof copy.photo === 'string' && copy.photo.startsWith('data:image')) {
                copy.photo = 'assets/default_robot_avatar.svg';
              }
              if (Array.isArray(copy.descriptor) && copy.descriptor.length > 0) {
                copy.descriptor = [];
              }
              return copy;
            });
            localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(slim));
          }
        }
        localStorage.setItem(key, value);
        return true;
      } catch (e2) {
        console.warn(`[Storage] Quota notice saving ${key} (cloud sync unaffected):`, e2.message);
        return false;
      }
    }
  }

  // Academy Branches Management (Create & retrieve dynamic branches)
  getBranches() {
    try {
      const stored = JSON.parse(localStorage.getItem('face_attendance_branches'));
      if (Array.isArray(stored) && stored.length > 0) {
        return stored;
      }
    } catch (e) { }
    return ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
  }

  addBranch(newBranchName) {
    if (!newBranchName) return null;
    const clean = String(newBranchName).trim();
    if (!clean) return null;
    const branches = this.getBranches();
    if (!branches.some(b => b.toLowerCase() === clean.toLowerCase())) {
      branches.push(clean);
      localStorage.setItem('face_attendance_branches', JSON.stringify(branches));
      if (window.firebaseClient && window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('branches').set(branches);
        } catch (e) { }
      }
    }
    return clean;
  }

  // ============================================================================
  // CRYPTOGRAPHIC PASSWORD HASHING & SESSION INTEGRITY HELPERS
  // ============================================================================
  constantTimeEqual(a, b) {
    const strA = String(a || '');
    const strB = String(b || '');
    const maxLen = Math.max(strA.length, strB.length);
    let diff = strA.length ^ strB.length;
    for (let i = 0; i < maxLen; i++) {
      diff |= (strA.charCodeAt(i) || 0) ^ (strB.charCodeAt(i) || 0);
    }
    return diff === 0;
  }

  async sha256Hex(message) {
    const text = String(message || '');
    if (window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(text);
      const hashBuf = await window.crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(hashBuf))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
    }
    // Fallback deterministic FNV-1a 64-bit hex if SubtleCrypto unavailable (e.g. non-HTTPS legacy env)
    let h1 = 0xdeadbeef ^ text.length;
    let h2 = 0x41c6ce57 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  async hashPasswordSecure(plainPassword) {
    const raw = String(plainPassword || '').trim();
    if (!raw) return '';
    if (raw.startsWith('sha256$')) return raw; // Already hashed
    let salt = '';
    if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(12);
      window.crypto.getRandomValues(bytes);
      salt = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
    } else {
      salt = Math.random().toString(36).slice(2) + Date.now().toString(36);
    }
    const digest = await this.sha256Hex(`${salt}:AAA_RBT_PWD_V1:${raw}`);
    return `sha256$${salt}$${digest}`;
  }

  async verifyPasswordSecure(plainPassword, storedPassword) {
    const input = String(plainPassword || '').trim();
    const stored = String(storedPassword || '').trim();
    if (!input || !stored) return false;
    if (stored.startsWith('sha256$')) {
      const parts = stored.split('$');
      if (parts.length !== 3) return false;
      const [, salt, expectedHex] = parts;
      const actualHex = await this.sha256Hex(`${salt}:AAA_RBT_PWD_V1:${input}`);
      return this.constantTimeEqual(actualHex, expectedHex);
    }
    return this.constantTimeEqual(input, stored);
  }

  computeSessionIntegrity(sessionObj) {
    if (!sessionObj || typeof sessionObj !== 'object') return '';
    const canonical = [
      'AAA_RBT_SEC_2026_V2',
      String(sessionObj.username || '').toLowerCase(),
      String(sessionObj.name || '').toUpperCase(),
      String(sessionObj.role || ''),
      sessionObj.isAdmin ? '1' : '0',
      sessionObj.isHeadAdmin ? '1' : '0',
      sessionObj.explicitLogin ? '1' : '0',
      String(sessionObj.loginTimestamp || 0),
      String(sessionObj.expiresAt || 0)
    ].join('|');
    let h1 = 0x811c9dc5;
    let h2 = 0x9e3779b9;
    for (let i = 0; i < canonical.length; i++) {
      const c = canonical.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619);
      h2 = Math.imul(h2 ^ (c + i), 2654435761);
    }
    return ((h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0'));
  }

  verifySessionIntegrity(sessionObj) {
    if (!sessionObj || typeof sessionObj !== 'object') {
      return { valid: false, reason: 'missing' };
    }
    if (!sessionObj.explicitLogin && !sessionObj.loginDate) {
      return { valid: false, reason: 'unauthenticated' };
    }
    const now = Date.now();
    if (Number(sessionObj.expiresAt) > 0 && now > Number(sessionObj.expiresAt)) {
      return { valid: false, reason: 'expired' };
    }
    if (sessionObj.sessionSig) {
      const expected = this.computeSessionIntegrity(sessionObj);
      if (!this.constantTimeEqual(sessionObj.sessionSig, expected)) {
        return { valid: false, reason: 'tampered' };
      }
    }
    return { valid: true };
  }

  renewSessionIfValid(sessionObj) {
    if (!sessionObj || typeof sessionObj !== 'object') return null;
    const check = this.verifySessionIntegrity(sessionObj);
    if (!check.valid) return null;
    const prefs = this.getSystemPreferences();
    const rawHours = prefs.sessionTimeoutHours !== undefined ? Number(prefs.sessionTimeoutHours) : 720;
    const nextExpiresAt = rawHours <= 0 ? 0 : (Date.now() + rawHours * 60 * 60 * 1000);
    return this.saveSession({
      ...sessionObj,
      expiresAt: nextExpiresAt,
      lastActiveAt: Date.now()
    });
  }

  // Authentication & Session Management (Persisted across tabs, browser restarts, and days)
  getSession() {
    try {
      const sess = sessionStorage.getItem(STORAGE_KEYS.AUTH);
      if (sess) return JSON.parse(sess);
      const local = localStorage.getItem(STORAGE_KEYS.AUTH);
      if (local) {
        const parsed = JSON.parse(local);
        sessionStorage.setItem(STORAGE_KEYS.AUTH, local);
        return parsed;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  saveSession(userSession) {
    const existing = this.getSession() || {};
    const updated = { ...existing, ...userSession };
    // Never persist raw passwords or PINs inside browser session storage
    delete updated.password;
    delete updated.pin;
    if (!updated.loginTimestamp) updated.loginTimestamp = Date.now();
    if (updated.keepSignedIn === undefined) updated.keepSignedIn = true;
    const prefs = this.getSystemPreferences();
    const rawHours = prefs.sessionTimeoutHours !== undefined ? Number(prefs.sessionTimeoutHours) : 720;
    if (updated.expiresAt === undefined) {
      updated.expiresAt = rawHours <= 0 ? 0 : (Date.now() + rawHours * 60 * 60 * 1000);
    }
    updated.sessionSig = this.computeSessionIntegrity(updated);
    const serialized = JSON.stringify(updated);
    try {
      sessionStorage.setItem(STORAGE_KEYS.AUTH, serialized);
    } catch (e) { }
    if (updated.keepSignedIn !== false) {
      this.safeSetItem(STORAGE_KEYS.AUTH, serialized);
    } else {
      try { localStorage.removeItem(STORAGE_KEYS.AUTH); } catch (e) { }
    }
    return updated;
  }

  clearSession() {
    sessionStorage.removeItem(STORAGE_KEYS.AUTH);
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    } catch (e) { }
  }

  getAdminProfile() {
    const session = this.getSession() || {};
    const settings = this.getSystemSettings();
    const adminConfig = settings.adminProfile || {};

    const cleanUser = String(session.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanName = String(session.name || '').toLowerCase();
    const savedCustomAvatar = cleanUser ? localStorage.getItem('custom_admin_avatar_' + cleanUser) : null;
    const admins = this.getAdmins();
    const matchedAdmin = admins.find(a => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return (cleanUser && (u === cleanUser || n === cleanUser)) ||
        (cleanName && (n === cleanName || u === cleanName || n.includes(cleanName) || cleanName.includes(n)));
    }) || null;

    // Cloud-first resolution: live cloud admin directory (matchedAdmin) ALWAYS wins over stale localStorage caches
    const cloudPhoto = (matchedAdmin && matchedAdmin.photo && !matchedAdmin.photo.includes('favicon') && !matchedAdmin.photo.includes('robot'))
      ? matchedAdmin.photo
      : '';
    let photo = cloudPhoto || session.photo || savedCustomAvatar || (matchedAdmin && matchedAdmin.photo) || adminConfig.photo;
    if (typeof photo !== 'string') photo = (photo && typeof photo.url === 'string') ? photo.url : '';
    if (!cloudPhoto && !savedCustomAvatar) {
      if ((cleanUser === 'lunraksa' || cleanUser === 'raksa' || cleanName === 'lun raksa' || cleanName === 'lunraksa' || (!cleanUser && !cleanName)) && (!photo || photo.includes('favicon') || photo.includes('robot') || photo.includes('sovannary') || photo.includes('monyneath'))) {
        photo = 'assets/lun_raksa.jpg';
      }
      if ((cleanUser === 'bleab' || cleanUser === 'leab' || cleanName.includes('leab') || cleanName.includes('kimleap') || cleanName.includes('meng')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/leab.jpg';
      }
      if ((cleanUser === 'reach' || cleanName.includes('reach') || cleanName.includes('sovannareach')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/reach.jpg';
      }
      if ((cleanUser === 'bunchhay' || cleanName.includes('bunchhay') || cleanName.includes('tan')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/bunchhay.jpg';
      }
      if ((cleanUser === 'romdoul' || cleanName.includes('romdoul') || cleanName.includes('hengkoeng')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/romdoul.jpg';
      }
      if ((cleanUser === 'socheata' || cleanName.includes('socheata') || cleanName.includes('vit')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/socheata.jpg';
      }
      if ((cleanUser === 'sovanlyseth' || cleanName.includes('sovanlyseth') || cleanName.includes('lyseth') || cleanName.includes('phonn')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/sovanlyseth.jpg';
      }
      if ((cleanUser === 'kimhuoy' || cleanUser === 'choukimhuoy' || cleanName.includes('kimhuoy') || cleanName.includes('huoy') || cleanName.includes('chou')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/chou_kimhuoy.jpg';
      }
      if ((cleanUser === 'runsokheng' || cleanUser === 'sokheng' || cleanName.includes('sokheng') || cleanName.includes('heng') || cleanName.includes('run')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/run_sokheng.jpg';
      }
      if ((cleanUser === 'seanmonyneath' || cleanUser === 'monyneath' || cleanName.includes('monyneath') || cleanName.includes('sean') || cleanName.includes('neath')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/sean_monyneath.jpg';
      }
      if ((cleanUser === 'sronsovannary' || cleanUser === 'sovannary' || cleanName.includes('sovannary') || cleanName.includes('sron') || cleanName.includes('nary')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/sron_sovannary.jpg';
      }
      if ((cleanUser === 'uongvoleak' || cleanUser === 'voleak' || cleanName.includes('voleak') || cleanName.includes('uong')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/uong_voleak.jpg';
      }
      if ((cleanUser === 'sreymechly' || cleanUser === 'sreymech' || cleanUser === 'lysreymech' || cleanName.includes('sreymech')) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
        photo = 'assets/sreymech_ly.jpg';
      }
    }

    const rawName = session.name || (matchedAdmin && matchedAdmin.name) || adminConfig.name || 'LUN RAKSA';
    const mappedName = KNOWN_ADMIN_NAMES[session.username] || (rawName ? rawName.toUpperCase() : 'LUN RAKSA');

    if (cleanUser === 'lunraksa' || cleanUser === 'raksa' || cleanName === 'lun raksa' || cleanName === 'lunraksa' || mappedName === 'LUN RAKSA') {
      if (!photo || photo.includes('favicon') || photo.includes('robot') || photo.includes('sovannary') || photo.includes('monyneath')) {
        photo = 'assets/lun_raksa.jpg';
      }
    }

    return {
      name: mappedName,
      role: (matchedAdmin && matchedAdmin.role) || session.role || adminConfig.role || 'Head Administrator',
      photo: photo || (matchedAdmin && matchedAdmin.photo) || 'assets/lun_raksa.jpg',
      email: (matchedAdmin && matchedAdmin.email) || session.email || adminConfig.email || 'raksa.lun@robotics.edu',
      phone: (matchedAdmin && matchedAdmin.phone) || session.phone || adminConfig.phone || '+855 12 888 999',
      bio: (matchedAdmin && matchedAdmin.bio) || session.bio || adminConfig.bio || 'Robotics & AI Department Head',
      password: (matchedAdmin && matchedAdmin.password) || '',
      pin: (matchedAdmin && matchedAdmin.pin) || session.pin || adminConfig.pin || '1234',
      isAdmin: session.isAdmin !== undefined ? session.isAdmin : true
    };
  }

  saveAdminProfile(profileData) {
    const session = this.getSession() || {};
    const cleanUser = String(profileData.username || session.username || profileData.name || session.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanName = String(profileData.name || session.name || '').toLowerCase();
    const savedCustomAvatar = cleanUser ? localStorage.getItem('custom_admin_avatar_' + cleanUser) : null;

    let defaultPhoto = 'assets/lun_raksa.jpg';
    if (cleanUser === 'sreymechly' || cleanUser === 'sreymech' || cleanUser === 'lysreymech' || cleanName.includes('sreymech')) {
      defaultPhoto = 'assets/sreymech_ly.jpg';
    } else if (cleanUser === 'uongvoleak' || cleanUser === 'voleak' || cleanName.includes('voleak') || cleanName.includes('uong')) {
      defaultPhoto = 'assets/uong_voleak.jpg';
    } else if (cleanUser === 'sronsovannary' || cleanUser === 'sovannary' || cleanName.includes('sovannary') || cleanName.includes('sron') || cleanName.includes('nary')) {
      defaultPhoto = 'assets/sron_sovannary.jpg';
    } else if (cleanUser === 'seanmonyneath' || cleanUser === 'monyneath' || cleanName.includes('monyneath') || cleanName.includes('sean') || cleanName.includes('neath')) {
      defaultPhoto = 'assets/sean_monyneath.jpg';
    } else if (cleanUser === 'runsokheng' || cleanUser === 'sokheng' || cleanName.includes('sokheng') || cleanName.includes('run')) {
      defaultPhoto = 'assets/run_sokheng.jpg';
    } else if (cleanUser === 'kimhuoy' || cleanUser === 'choukimhuoy' || cleanName.includes('kimhuoy') || cleanName.includes('chou')) {
      defaultPhoto = 'assets/chou_kimhuoy.jpg';
    } else if (cleanUser === 'sovanlyseth' || cleanName.includes('sovanlyseth')) {
      defaultPhoto = 'assets/sovanlyseth.jpg';
    } else if (cleanUser === 'socheata' || cleanName.includes('socheata')) {
      defaultPhoto = 'assets/socheata.jpg';
    } else if (cleanUser === 'romdoul' || cleanName.includes('romdoul')) {
      defaultPhoto = 'assets/romdoul.jpg';
    } else if (cleanUser === 'bunchhay' || cleanName.includes('bunchhay')) {
      defaultPhoto = 'assets/bunchhay.jpg';
    } else if (cleanUser === 'reach' || cleanName.includes('reach')) {
      defaultPhoto = 'assets/reach.jpg';
    } else if (cleanUser === 'leab' || cleanUser === 'bleab' || cleanName.includes('leab')) {
      defaultPhoto = 'assets/leab.jpg';
    }

    const incomingPhoto = this.isValidAdminPhoto(profileData.photo) ? profileData.photo : '';
    const sessionPhoto = this.isValidAdminPhoto(session.photo) ? session.photo : '';
    const cachedPhoto = this.isValidAdminPhoto(savedCustomAvatar) ? savedCustomAvatar : '';
    let finalPhoto = incomingPhoto || cachedPhoto || sessionPhoto || (typeof profileData.photo === 'string' && profileData.photo !== '[object Object]' ? profileData.photo : '') || defaultPhoto;
    if (cleanUser === 'lunraksa' || cleanUser === 'raksa' || cleanName === 'lun raksa' || cleanName === 'lunraksa') {
      if (!finalPhoto || finalPhoto.includes('favicon') || finalPhoto.includes('robot') || finalPhoto.includes('sovannary') || finalPhoto.includes('monyneath')) {
        finalPhoto = 'assets/lun_raksa.jpg';
      }
    }
    if (this.isValidAdminPhoto(finalPhoto) && cleanUser) {
      this.safeSetItem('custom_admin_avatar_' + cleanUser, finalPhoto);
    }

    const updatedSession = this.saveSession({
      ...session,
      username: cleanUser || session.username || '',
      name: String(profileData.name || session.name || 'LUN RAKSA').toUpperCase(),
      role: profileData.role || session.role || 'Head Administrator',
      photo: finalPhoto,
      email: profileData.email !== undefined ? profileData.email : session.email,
      phone: profileData.phone !== undefined ? profileData.phone : session.phone,
      bio: profileData.bio !== undefined ? profileData.bio : session.bio,
      isAdmin: profileData.isAdmin !== undefined ? profileData.isAdmin : true
    });

    try {
      let settings = this.getSystemSettings();
      const safeProfileCopy = { ...profileData, username: cleanUser || session.username || '', photo: finalPhoto };
      delete safeProfileCopy.password;
      delete safeProfileCopy.pin;
      settings.adminProfile = safeProfileCopy;
      this.safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) { }

    // Also update this admin in the persistent administrators directory (synced across all aliases & cloud DB)
    if (cleanUser) {
      const adminObj = this.findAdmin(cleanUser) || updatedSession;
      this.saveAdmin({
        ...adminObj,
        username: cleanUser,
        name: updatedSession.name,
        role: updatedSession.role,
        photo: finalPhoto,
        email: updatedSession.email,
        phone: updatedSession.phone,
        bio: updatedSession.bio,
        password: profileData.password || adminObj.password,
        pin: profileData.pin || adminObj.pin,
        isAdmin: true
      }, { isProfileUpdate: true });
    }

    return updatedSession;
  }

  getSystemSettings() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || {};
    } catch (e) {
      return {};
    }
  }

  getSystemPreferences() {
    const settings = this.getSystemSettings();
    const defaults = {
      theme: 'default',
      soundEnabled: false,
      autoReport: true,
      weekendOnlyCheckin: true,
      enforceCheckinHours: false,
      checkinStartTime: '00:00',
      checkinEndTime: '23:59',
      weekend24hMigrated: true,
      lateThresholdMin: 15,
      defaultBranch: 'auto',
      schoolName: 'AAA Robotics Attendance',
      brandShortName: 'AAA RBT',
      studentIdPrefix: 'STU-',
      idleLogoutMinutes: 0,
      sessionTimeoutHours: 720,
      keepSignedInV1Migrated: true,
      readOnlyPasscode: 'sha256$8781c9de5b20d64a813b1d84$ab87bfdfe6dfac5f967808c6efd96bd88c130cd52837c23096e2a6c0996278bb',
      securityEpoch: 'SEC-20261226-ROTATE1',
      telegramNotifyCheckin: true,
      telegramNotifyLate: true,
      telegramNotifyAutoReport: true
    };
    const saved = settings.preferences || {};
    // One-time migration: upgrade legacy 08:30-17:00 lock & 12h/30m auto-logout to Keep Signed In across days
    if (!saved.weekend24hMigrated || !saved.keepSignedInV1Migrated) {
      const migrated = {
        ...defaults,
        ...saved,
        weekendOnlyCheckin: saved.weekendOnlyCheckin !== false,
        enforceCheckinHours: false,
        checkinStartTime: '00:00',
        checkinEndTime: '23:59',
        weekend24hMigrated: true,
        idleLogoutMinutes: !saved.keepSignedInV1Migrated ? 0 : (saved.idleLogoutMinutes !== undefined ? saved.idleLogoutMinutes : 0),
        sessionTimeoutHours: !saved.keepSignedInV1Migrated ? 720 : (saved.sessionTimeoutHours !== undefined ? saved.sessionTimeoutHours : 720),
        keepSignedInV1Migrated: true
      };
      try {
        settings.preferences = migrated;
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      } catch (e) { }
      return migrated;
    }
    return { ...defaults, ...saved };
  }

  saveSystemPreferences(prefs) {
    let settings = this.getSystemSettings();
    settings.preferences = { ...this.getSystemPreferences(), ...prefs };
    this.safeSetItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('system_settings', {
        preferences: settings.preferences,
        telegram: settings.telegram || null
      });
    }
    return settings.preferences;
  }

  parseTimeToMinutes(hhmm, fallbackMin) {
    const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return fallbackMin;
    const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    return h * 60 + min;
  }

  formatTime12h(hhmm) {
    const m = String(hhmm || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return hhmm || '';
    let h = parseInt(m[1], 10);
    const min = m[2];
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${h}:${min} ${ampm}`;
  }

  // Check whether an account/session belongs to the sole Head Administrator (LUN RAKSA)
  isHeadAdmin(sessionOrUser) {
    if (!sessionOrUser) return false;
    const u = String(sessionOrUser.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const n = String(sessionOrUser.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return u === 'lunraksa' || u === 'raksa' || n === 'lunraksa';
  }

  // Return all known alias usernames belonging to the same physical admin person
  getAdminAliasUsernames(usernameOrAdmin) {
    const rawU = typeof usernameOrAdmin === 'string'
      ? usernameOrAdmin
      : (usernameOrAdmin && (usernameOrAdmin.username || usernameOrAdmin.name) || '');
    const cleanU = String(rawU).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanU) return [];

    const aliasGroups = [
      ['lunraksa', 'raksa'],
      ['leab', 'bleab'],
      ['kimhuoy', 'choukimhuoy'],
      ['runsokheng', 'sokheng'],
      ['seanmonyneath', 'monyneath'],
      ['sronsovannary', 'sovannary'],
      ['uongvoleak', 'voleak'],
      ['sreymechly', 'sreymech', 'lysreymech']
    ];
    for (const grp of aliasGroups) {
      if (grp.includes(cleanU)) return grp;
    }

    // Also match any stored entries sharing the same normalized full name
    const all = this.getAdmins({ includeDeleted: true });
    const match = all.find(a => String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '') === cleanU);
    if (match && match.name) {
      const targetName = String(match.name).toLowerCase().replace(/[^a-z0-9]/g, '');
      const sameName = all
        .filter(a => String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '') === targetName)
        .map(a => String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, ''))
        .filter(Boolean);
      return Array.from(new Set([cleanU, ...sameName]));
    }
    return [cleanU];
  }

  getAdminPresence() {
    return this._adminPresenceMap || {};
  }

  setAdminPresence(presenceMap) {
    this._adminPresenceMap = (presenceMap && typeof presenceMap === 'object') ? { ...presenceMap } : {};
    return this._adminPresenceMap;
  }

  // Quota-safe admins persistence + in-memory cache so new devices never lose cloud-synced admins
  persistAdminsCache(adminsList) {
    if (!Array.isArray(adminsList)) return;
    this._adminsMemoryCache = adminsList;
    if (!this.safeSetItem(STORAGE_KEYS.ADMINS, JSON.stringify(adminsList))) {
      // If localStorage is still tight because of large base64 photos, slim oversized photos for cache only
      const slim = adminsList.map(a => {
        if (a && typeof a.photo === 'string' && a.photo.startsWith('data:image') && a.photo.length > 16000) {
          return { ...a, photo: 'assets/favicon.svg' };
        }
        return a;
      });
      this.safeSetItem(STORAGE_KEYS.ADMINS, JSON.stringify(slim));
    }
  }

  // Merge a single cloud-fetched admin record into local/memory cache (used on fresh-device login)
  cacheRemoteAdmin(remoteAdmin) {
    if (!remoteAdmin || (!remoteAdmin.username && !remoteAdmin.name)) return null;
    const cleanU = String(remoteAdmin.username || remoteAdmin.name).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanU) return null;
    const normalized = {
      ...remoteAdmin,
      username: cleanU,
      name: String(remoteAdmin.name || cleanU).toUpperCase(),
      password: remoteAdmin.password || '',
      pin: remoteAdmin.pin || '1234',
      isAdmin: true
    };
    const all = this.getAdmins({ includeDeleted: true });
    const idx = all.findIndex(a => String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '') === cleanU);
    if (idx >= 0) {
      all[idx] = { ...all[idx], ...normalized };
    } else {
      all.push(normalized);
    }
    this.persistAdminsCache(all);
    return normalized;
  }

  // Administrators Directory Management
  getAdmins(options = {}) {
    const includeDeleted = !!(options && options.includeDeleted);
    try {
      const storedRaw = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMINS));
      const stored = (Array.isArray(this._adminsMemoryCache) && this._adminsMemoryCache.length > 0)
        ? this._adminsMemoryCache
        : storedRaw;
      const map = new Map();
      DEFAULT_ADMINS.forEach(a => {
        const cleanU = String(a.username).toLowerCase().replace(/[^a-z0-9]/g, '');
        const customPhoto = cleanU ? localStorage.getItem('custom_admin_avatar_' + cleanU) : null;
        map.set(a.username, { ...a, photo: customPhoto || a.photo });
      });
      if (Array.isArray(stored) && stored.length > 0) {
        stored.forEach(a => {
          if (a && a.username) {
            const defaultEntry = map.get(a.username) || {};
            const cleanU = String(a.username).toLowerCase().replace(/[^a-z0-9]/g, '');
            const customPhoto = cleanU ? localStorage.getItem('custom_admin_avatar_' + cleanU) : null;
            const hasCloudPhoto = this.isValidAdminPhoto(a.photo);
            const validCustom = this.isValidAdminPhoto(customPhoto) ? customPhoto : '';
            let photo = hasCloudPhoto ? a.photo : (validCustom || (typeof a.photo === 'string' && a.photo !== '[object Object]' ? a.photo : ''));
            if ((!photo || photo.includes('favicon') || photo.includes('robot')) && defaultEntry.photo) {
              photo = defaultEntry.photo;
            }
            const mappedName = KNOWN_ADMIN_NAMES[a.username] || (a.name ? a.name.toUpperCase() : (defaultEntry.name || 'ADMINISTRATOR'));
            const mergedEntry = {
              ...defaultEntry,
              ...a,
              name: mappedName,
              photo: photo || defaultEntry.photo || 'assets/favicon.svg'
            };
            if (this.isHeadAdmin(mergedEntry)) {
              mergedEntry.role = 'Head Administrator';
              mergedEntry.isHeadAdmin = true;
              mergedEntry.isAdmin = true;
              mergedEntry.disabled = false;
              mergedEntry.deleted = false;
            } else if (mergedEntry.role === 'Head Administrator') {
              mergedEntry.role = defaultEntry.role && defaultEntry.role !== 'Head Administrator' ? defaultEntry.role : 'Administrator';
              mergedEntry.isHeadAdmin = false;
            }
            map.set(a.username, mergedEntry);
          }
        });
      }
      const list = Array.from(map.values()).map(a => {
        const cleanU = String(a.username).toLowerCase().replace(/[^a-z0-9]/g, '');
        const customPhoto = cleanU ? localStorage.getItem('custom_admin_avatar_' + cleanU) : null;
        const hasCloudPhoto = this.isValidAdminPhoto(a.photo);
        const validCustom = this.isValidAdminPhoto(customPhoto) ? customPhoto : '';
        const isHead = this.isHeadAdmin(a);
        return {
          ...a,
          name: KNOWN_ADMIN_NAMES[a.username] || (a.name ? a.name.toUpperCase() : 'ADMINISTRATOR'),
          role: isHead ? 'Head Administrator' : (a.role === 'Head Administrator' ? 'Administrator' : (a.role || 'Administrator')),
          isHeadAdmin: isHead,
          disabled: isHead ? false : !!a.disabled,
          deleted: isHead ? false : !!a.deleted,
          photo: hasCloudPhoto ? a.photo : (validCustom || (typeof a.photo === 'string' && a.photo !== '[object Object]' ? a.photo : '') || 'assets/favicon.svg')
        };
      });
      return includeDeleted ? list : list.filter(a => !a.deleted);
    } catch (e) {
      return [...DEFAULT_ADMINS];
    }
  }

  // Deduplicated directory (1 card per unique administrator, merging alias entries cleanly)
  getUniqueAdmins() {
    const all = this.getAdmins();
    const byPerson = new Map();
    const preferredPrimary = {
      'CHOU KIMHUOY': 'choukimhuoy',
      'MENG KIMLEAP': 'bleab',
      'RUN SOKHENG': 'runsokheng',
      'SEAN MONYNEATH': 'seanmonyneath',
      'SRON SOVANNARY': 'sronsovannary',
      'SREYMECH LY': 'sreymechly',
      'LUN RAKSA': 'lunraksa'
    };

    all.forEach(a => {
      const personKey = String(a.name || a.username || '').trim().toUpperCase();
      if (!personKey) return;
      const existing = byPerson.get(personKey);
      if (!existing) {
        byPerson.set(personKey, {
          ...a,
          aliases: Array.from(new Set(this.getAdminAliasUsernames(a.username)))
        });
      } else {
        const preferThis = preferredPrimary[personKey] && a.username === preferredPrimary[personKey];
        const merged = {
          ...(preferThis ? existing : a),
          ...(preferThis ? a : existing),
          disabled: existing.disabled || a.disabled,
          isAdmin: existing.isAdmin === false || a.isAdmin === false ? false : true,
          forceLogoutAt: Math.max(existing.forceLogoutAt || 0, a.forceLogoutAt || 0),
          aliases: Array.from(new Set([...(existing.aliases || []), a.username, ...this.getAdminAliasUsernames(a.username)]))
        };
        if ((a.updatedAt || 0) > (existing.updatedAt || 0)) {
          merged.role = a.role;
          merged.isAdmin = a.isAdmin;
          merged.disabled = a.disabled;
          merged.password = a.password;
          if (this.isValidAdminPhoto(a.photo)) {
            merged.photo = a.photo;
          }
        } else if (!this.isValidAdminPhoto(merged.photo)) {
          if (this.isValidAdminPhoto(a.photo)) merged.photo = a.photo;
          else if (this.isValidAdminPhoto(existing.photo)) merged.photo = existing.photo;
        }
        // Prefer uploaded custom data-URI photo over bundled default asset if it's newer or equal
        const aIsCustom = this.isValidAdminPhoto(a.photo) && a.photo.startsWith('data:image');
        const exIsCustom = this.isValidAdminPhoto(existing.photo) && existing.photo.startsWith('data:image');
        if (aIsCustom && (!exIsCustom || (a.updatedAt || 0) >= (existing.updatedAt || 0))) {
          merged.photo = a.photo;
        } else if (exIsCustom && !aIsCustom && (existing.updatedAt || 0) >= (a.updatedAt || 0)) {
          merged.photo = existing.photo;
        }
        byPerson.set(personKey, merged);
      }
    });
    return Array.from(byPerson.values());
  }

  // Head Administrator Control: Update fields across an admin & its aliases, syncing to Firebase
  updateAdminControl(username, patch = {}, auditAction = '', auditDetails = '') {
    if (!username) return null;
    const aliases = this.getAdminAliasUsernames(username);
    if (aliases.some(k => k === 'lunraksa' || k === 'raksa')) return null;

    const all = this.getAdmins({ includeDeleted: true });
    let primaryUpdated = null;
    const now = Date.now();

    all.forEach((a, idx) => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (aliases.includes(u)) {
        all[idx] = { ...a, ...patch, updatedAt: now };
        if (!primaryUpdated || u === String(username).toLowerCase().replace(/[^a-z0-9]/g, '')) {
          primaryUpdated = all[idx];
        }
      }
    });

    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(all));
    } catch (e) { }

    if (window.firebaseClient && typeof window.firebaseClient.updateAdminAccount === 'function') {
      aliases.forEach((aliasKey, idx) => {
        const existing = all.find(a => String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '') === aliasKey);
        const fullPatch = existing ? { ...existing, ...patch, updatedAt: now } : { ...patch, username: aliasKey, updatedAt: now };
        window.firebaseClient.updateAdminAccount(aliasKey, fullPatch, idx === 0 ? auditAction : '', idx === 0 ? auditDetails : '');
      });
    }
    return primaryUpdated;
  }

  // Head Administrator Control: Force-logout an admin across all devices
  forceLogoutAdmin(username, displayName = '') {
    if (!username) return false;
    const aliases = this.getAdminAliasUsernames(username);
    if (aliases.some(k => k === 'lunraksa' || k === 'raksa')) return false;

    const now = Date.now();
    const all = this.getAdmins({ includeDeleted: true });
    all.forEach((a, idx) => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (aliases.includes(u)) {
        all[idx] = { ...a, forceLogoutAt: now, updatedAt: now };
      }
    });
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(all));
    } catch (e) { }

    // Immediately mark offline in local presence cache for snappy UI feedback
    aliases.forEach(k => {
      if (this._adminPresenceMap && this._adminPresenceMap[k]) {
        this._adminPresenceMap[k] = { ...this._adminPresenceMap[k], status: 'OFFLINE', lastSeen: now };
      }
    });

    if (window.firebaseClient && typeof window.firebaseClient.forceLogoutAdmin === 'function') {
      window.firebaseClient.forceLogoutAdmin(aliases, displayName || username);
    }
    return true;
  }

  // Head Administrator Control: Delete/Remove an admin account permanently
  deleteAdminAccount(username, displayName = '') {
    if (!username) return false;
    const aliases = this.getAdminAliasUsernames(username);
    if (aliases.some(k => k === 'lunraksa' || k === 'raksa')) return false;

    const now = Date.now();
    const all = this.getAdmins({ includeDeleted: true });
    all.forEach((a, idx) => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (aliases.includes(u)) {
        all[idx] = { ...a, deleted: true, disabled: true, forceLogoutAt: now, updatedAt: now };
      }
    });
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(all));
    } catch (e) { }

    aliases.forEach(k => {
      if (this._adminPresenceMap && this._adminPresenceMap[k]) {
        delete this._adminPresenceMap[k];
      }
    });

    if (window.firebaseClient && typeof window.firebaseClient.deleteAdminAccount === 'function') {
      window.firebaseClient.deleteAdminAccount(aliases, displayName || username);
    }
    return true;
  }

  // Teachers & Evaluators Directory (all Academy Administrators are Teachers)
  getTeachers() {
    try {
      const admins = this.getAdmins();
      const adminNames = admins.map(a => a.name).filter(Boolean);
      const defaultNames = DEFAULT_ADMINS.map(a => a.name).filter(Boolean);
      const uniqueNames = Array.from(new Set([...adminNames, ...defaultNames]));
      return uniqueNames.sort((a, b) => a.localeCompare(b));
    } catch (e) {
      const fallback = DEFAULT_ADMINS.map(a => a.name).filter(Boolean);
      return Array.from(new Set(fallback)).sort((a, b) => a.localeCompare(b));
    }
  }

  findAdmin(query) {
    if (!query) return null;
    const clean = String(query).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!clean || clean.length < 2) return null;
    const admins = this.getAdmins();
    const settings = this.getSystemSettings();
    const profile = settings.adminProfile || null;

    // 1. Check exact username, full name, or email match
    for (const a of admins) {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const em = String(a.email || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (u === clean || n === clean || (em && (em === clean || clean.includes(em)))) {
        const customPhoto = u ? localStorage.getItem('custom_admin_avatar_' + u) : null;
        const hasCloudPhoto = a.photo && !String(a.photo).includes('favicon') && !String(a.photo).includes('robot');
        const resolvedPhoto = hasCloudPhoto ? a.photo : (customPhoto || a.photo);
        return { ...a, photo: resolvedPhoto, password: a.password || '', pin: a.pin || '1234' };
      }
    }

    // 2. Specific aliases for the core recognized administrators
    let found = null;
    if (clean === 'admin' || clean === 'administrator' || clean === 'manager' || clean === 'root') {
      found = admins.find(a => a.username === 'kimhuoy' || a.username === 'choukimhuoy') || admins[0];
    } else if (clean.includes('phynit') || clean.includes('sokchanthy') || clean.includes('chanthy')) {
      found = admins.find(a => a.username === 'nysokchanthyphynit');
    } else if (clean.includes('navorn') || clean.includes('seang')) {
      found = admins.find(a => a.username === 'seangnavorn');
    } else if (clean.includes('hoeun') || clean === 'hoeunraksa') {
      found = admins.find(a => a.username === 'hoeunraksa');
    } else if (clean === 'raksa' || clean === 'lun' || clean === 'lunraksa' || (clean.includes('lun') && clean.includes('raksa'))) {
      found = admins.find(a => a.username === 'lunraksa');
    } else if (clean.includes('pheaktra') || clean === 'rom' || clean === 'rompheaktra') {
      found = admins.find(a => a.username === 'rompheaktra');
    } else if (clean.includes('bleab') || clean.includes('leab') || clean.includes('meng') || clean.includes('kimleap') || clean === 'mengkimleap') {
      found = admins.find(a => a.username === 'bleab' || a.username === 'leab');
    } else if (clean.includes('reach') || clean.includes('sovannareach') || clean === 'seng' || clean.includes('sengsovannareach')) {
      found = admins.find(a => a.username === 'reach');
    } else if (clean.includes('bunchhay') || clean === 'chhay' || clean.includes('chhay') || clean.includes('tanbunchhay') || clean === 'tan') {
      found = admins.find(a => a.username === 'bunchhay');
    } else if (clean.includes('romdoul') || clean.includes('hengkoeng') || clean.includes('koeng') || clean.includes('hengkoengromdoul')) {
      found = admins.find(a => a.username === 'romdoul');
    } else if (clean.includes('socheata') || clean.includes('cheata') || clean === 'vit' || clean.includes('vitsocheata')) {
      found = admins.find(a => a.username === 'socheata');
    } else if (clean.includes('sovanlyseth') || clean.includes('lyseth') || clean.includes('seth') || clean.includes('phonn') || clean.includes('phonnsovanlyseth')) {
      found = admins.find(a => a.username === 'sovanlyseth');
    } else if (clean.includes('kimhuoy') || clean.includes('huoy') || clean.includes('chou') || clean.includes('choukimhuoy')) {
      found = admins.find(a => a.username === 'kimhuoy' || a.username === 'choukimhuoy');
    } else if (clean.includes('runsokheng') || clean.includes('sokheng') || clean.includes('heng') || clean === 'run') {
      found = admins.find(a => a.username === 'runsokheng' || a.username === 'sokheng');
    } else if (clean.includes('seanmonyneath') || clean.includes('monyneath') || clean.includes('neath') || clean === 'sean') {
      found = admins.find(a => a.username === 'seanmonyneath' || a.username === 'monyneath');
    } else if (clean.includes('sronsovannary') || clean.includes('sovannary') || clean.includes('sron') || clean === 'nary') {
      found = admins.find(a => a.username === 'sronsovannary' || a.username === 'sovannary');
    } else if (clean.includes('uongvoleak') || clean.includes('voleak') || clean.includes('uong')) {
      found = admins.find(a => a.username === 'uongvoleak');
    } else if (clean.includes('sreymechly') || clean.includes('sreymech') || clean.includes('lysreymech') || clean === 'mech') {
      found = admins.find(a => a.username === 'sreymechly' || a.username === 'sreymech');
    }

    if (found) {
      const u = String(found.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const customPhoto = u ? localStorage.getItem('custom_admin_avatar_' + u) : null;
      const hasCloudPhoto = found.photo && !String(found.photo).includes('favicon') && !String(found.photo).includes('robot');
      const resolvedPhoto = hasCloudPhoto ? found.photo : (customPhoto || found.photo);
      return { ...found, photo: resolvedPhoto, password: found.password || '', pin: found.pin || '1234' };
    }

    return null;
  }

  saveAdmin(adminData, options = {}) {
    if (!adminData) return null;
    const cleanUsername = String(adminData.username || adminData.name).toLowerCase().replace(/[^a-z0-9]/g, '');
    const isHead = this.isHeadAdmin({ username: cleanUsername, name: adminData.name });
    const nowTs = Date.now();
    const formatted = {
      username: cleanUsername,
      name: String(adminData.name || 'Administrator').toUpperCase(),
      role: isHead ? 'Head Administrator' : (adminData.role === 'Head Administrator' ? 'Administrator' : (adminData.role || 'Administrator')),
      photo: adminData.photo || 'assets/favicon.svg',
      email: adminData.email || '',
      phone: adminData.phone || '',
      bio: adminData.bio || '',
      password: adminData.password || '',
      pin: adminData.pin || '1234',
      isAdmin: isHead ? true : (adminData.isAdmin !== false),
      isHeadAdmin: isHead,
      disabled: isHead ? false : !!adminData.disabled,
      deleted: false,
      forceLogoutAt: adminData.forceLogoutAt || 0,
      createdAt: adminData.createdAt || new Date().toISOString(),
      updatedAt: nowTs
    };

    const admins = this.getAdmins({ includeDeleted: true });
    // Keep all alias keys (e.g. runsokheng + sokheng, leab + bleab) synced with the exact same photo & profile!
    const aliases = this.getAdminAliasUsernames(cleanUsername);
    const targetKeys = Array.from(new Set([cleanUsername, ...aliases]));

    targetKeys.forEach((key, idx) => {
      const entry = { ...formatted, username: key };
      const existingIdx = admins.findIndex(a => String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '') === key);
      if (existingIdx >= 0) {
        admins[existingIdx] = { ...admins[existingIdx], ...entry };
      } else if (key === cleanUsername) {
        admins.push(entry);
      }
      if (entry.photo && !entry.photo.includes('favicon') && !entry.photo.includes('robot')) {
        try { localStorage.setItem('custom_admin_avatar_' + key, entry.photo); } catch (e) { }
      }
      if (window.firebaseClient && (existingIdx >= 0 || key === cleanUsername)) {
        window.firebaseClient.saveAdminAccount(entry, {
          ...options,
          silentAudit: idx > 0 || !!options.silentAudit
        });
      }
    });

    this.persistAdminsCache(admins);
    return formatted;
  }

  getAdminLogs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMIN_LOGS)) || [];
    } catch (e) {
      return [];
    }
  }

  saveAdminLogs(logs) {
    try {
      localStorage.setItem(STORAGE_KEYS.ADMIN_LOGS, JSON.stringify(logs));
    } catch (e) { }
  }

  // Branch Directory Management
  getBranches() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.BRANCHES));
      if (Array.isArray(stored) && stored.length > 0) {
        const merged = Array.from(new Set([...DEFAULT_BRANCHES, ...stored]));
        return merged;
      }
      return [...DEFAULT_BRANCHES];
    } catch (e) {
      return [...DEFAULT_BRANCHES];
    }
  }

  addBranch(newBranch) {
    if (!newBranch) return null;
    const clean = String(newBranch).trim();
    if (!clean || clean === '__new__' || clean === 'auto' || clean === 'all') return null;
    const current = this.getBranches();
    if (!current.some(b => b.toLowerCase() === clean.toLowerCase())) {
      current.push(clean);
      localStorage.setItem(STORAGE_KEYS.BRANCHES, JSON.stringify(current));
      if (window.firebaseClient && typeof window.firebaseClient.saveBranches === 'function') {
        window.firebaseClient.saveBranches(current);
      } else if (window.firebaseClient && window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('branches').set(current);
        } catch (e) { }
      }
    }
    return clean;
  }

  initStorage() {
    try {
      // Safety: Never auto-purge Firebase/localStorage on fresh browsers or new domains!
      localStorage.setItem('face_attendance_roster_purged_v4', 'true');

      let storedStudents = JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS));
      if (!storedStudents || !Array.isArray(storedStudents)) {
        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
      }

      let storedLogs = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGS));
      if (!storedLogs || !Array.isArray(storedLogs)) {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
      }

      // Ensure administrators retain their real photos and updated uppercase names
      try {
        if (!localStorage.getItem('face_attendance_admin_names_v2')) {
          localStorage.setItem('face_attendance_admin_names_v2', 'true');
        }

        const activeSession = JSON.parse(sessionStorage.getItem(STORAGE_KEYS.AUTH));
        if (activeSession) {
          const u = String(activeSession.username || '').toLowerCase();
          if (KNOWN_ADMIN_NAMES[u]) {
            activeSession.name = KNOWN_ADMIN_NAMES[u];
          } else if (activeSession.name) {
            activeSession.name = activeSession.name.toUpperCase();
          }

          if (u === 'bleab' || u === 'leab' || (activeSession.name && (activeSession.name.toLowerCase().includes('leab') || activeSession.name.toLowerCase().includes('kimleap') || activeSession.name.toLowerCase().includes('meng')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/leab.jpg';
            }
          }
          if (u === 'reach' || (activeSession.name && (activeSession.name.toLowerCase().includes('reach') || activeSession.name.toLowerCase().includes('sovannareach')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/reach.jpg';
            }
          }
          if (u === 'bunchhay' || (activeSession.name && (activeSession.name.toLowerCase().includes('bunchhay') || activeSession.name.toLowerCase().includes('tan')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/bunchhay.jpg';
            }
          }
          if (u === 'romdoul' || (activeSession.name && (activeSession.name.toLowerCase().includes('romdoul') || activeSession.name.toLowerCase().includes('hengkoeng')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/romdoul.jpg';
            }
          }
          if (u === 'socheata' || (activeSession.name && (activeSession.name.toLowerCase().includes('socheata') || activeSession.name.toLowerCase().includes('vit')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/socheata.jpg';
            }
          }
          if (u === 'lunraksa' || u === 'raksa' || (activeSession.name && activeSession.name.trim().toUpperCase() === 'LUN RAKSA')) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot') || activeSession.photo.includes('sovannary') || activeSession.photo.includes('monyneath')) {
              activeSession.photo = 'assets/lun_raksa.jpg';
            }
          }
          if (u === 'sovanlyseth' || (activeSession.name && (activeSession.name.toLowerCase().includes('sovanlyseth') || activeSession.name.toLowerCase().includes('lyseth') || activeSession.name.toLowerCase().includes('phonn')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/sovanlyseth.jpg';
            }
          }
          if (u === 'kimhuoy' || u === 'choukimhuoy' || (activeSession.name && (activeSession.name.toLowerCase().includes('kimhuoy') || activeSession.name.toLowerCase().includes('huoy') || activeSession.name.toLowerCase().includes('chou')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/chou_kimhuoy.jpg';
            }
          }
          if (u === 'runsokheng' || u === 'sokheng' || (activeSession.name && (activeSession.name.toLowerCase().includes('sokheng') || activeSession.name.toLowerCase().includes('run')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/run_sokheng.jpg';
            }
          }
          if (u === 'seanmonyneath' || u === 'monyneath' || (activeSession.name && (activeSession.name.toLowerCase().includes('monyneath') || activeSession.name.toLowerCase().includes('sean')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/sean_monyneath.jpg';
            }
          }
          if (u === 'sronsovannary' || u === 'sovannary' || (activeSession.name && (activeSession.name.toLowerCase().includes('sovannary') || activeSession.name.toLowerCase().includes('sron') || activeSession.name.toLowerCase().includes('nary')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/sron_sovannary.jpg';
            }
          }
          if (u === 'uongvoleak' || u === 'voleak' || (activeSession.name && (activeSession.name.toLowerCase().includes('voleak') || activeSession.name.toLowerCase().includes('uong')))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/uong_voleak.jpg';
            }
          }
          if (u === 'sreymechly' || u === 'sreymech' || u === 'lysreymech' || (activeSession.name && activeSession.name.toLowerCase().includes('sreymech'))) {
            if (!activeSession.photo || activeSession.photo.includes('favicon') || activeSession.photo.includes('robot')) {
              activeSession.photo = 'assets/sreymech_ly.jpg';
            }
          }
          sessionStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(activeSession));
          try {
            localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(activeSession));
          } catch (e) { }
        }

        let storedAdmins = JSON.parse(localStorage.getItem(STORAGE_KEYS.ADMINS));
        if (Array.isArray(storedAdmins)) {
          let updated = false;
          storedAdmins = storedAdmins.map(a => {
            if (!a) return a;
            const u = String(a.username || '').toLowerCase();
            const expectedName = KNOWN_ADMIN_NAMES[u] || (a.name ? a.name.toUpperCase() : 'ADMINISTRATOR');
            if (a.name !== expectedName) {
              a.name = expectedName;
              updated = true;
            }
            if (u === 'lunraksa' || u === 'raksa' || (a.name && a.name.trim().toUpperCase() === 'LUN RAKSA')) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot') || a.photo.includes('sovannary') || a.photo.includes('monyneath')) {
                updated = true;
                return { ...a, photo: 'assets/lun_raksa.jpg' };
              }
            }
            if (u === 'bleab' || u === 'leab' || (a.name && (a.name.toLowerCase().includes('leab') || a.name.toLowerCase().includes('kimleap') || a.name.toLowerCase().includes('meng')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/leab.jpg' };
              }
            }
            if (u === 'reach' || (a.name && (a.name.toLowerCase().includes('reach') || a.name.toLowerCase().includes('sovannareach')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/reach.jpg' };
              }
            }
            if (u === 'bunchhay' || (a.name && (a.name.toLowerCase().includes('bunchhay') || a.name.toLowerCase().includes('tan')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/bunchhay.jpg' };
              }
            }
            if (u === 'romdoul' || (a.name && (a.name.toLowerCase().includes('romdoul') || a.name.toLowerCase().includes('hengkoeng')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/romdoul.jpg' };
              }
            }
            if (u === 'socheata' || (a.name && (a.name.toLowerCase().includes('socheata') || a.name.toLowerCase().includes('vit')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/socheata.jpg' };
              }
            }
            if (u === 'sovanlyseth' || (a.name && (a.name.toLowerCase().includes('sovanlyseth') || a.name.toLowerCase().includes('lyseth') || a.name.toLowerCase().includes('phonn')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/sovanlyseth.jpg' };
              }
            }
            if (u === 'kimhuoy' || u === 'choukimhuoy' || (a.name && (a.name.toLowerCase().includes('kimhuoy') || a.name.toLowerCase().includes('huoy') || a.name.toLowerCase().includes('chou')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/chou_kimhuoy.jpg' };
              }
            }
            if (u === 'runsokheng' || u === 'sokheng' || (a.name && (a.name.toLowerCase().includes('sokheng') || a.name.toLowerCase().includes('run')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/run_sokheng.jpg' };
              }
            }
            if (u === 'seanmonyneath' || u === 'monyneath' || (a.name && (a.name.toLowerCase().includes('monyneath') || a.name.toLowerCase().includes('sean')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/sean_monyneath.jpg' };
              }
            }
            if (u === 'sronsovannary' || u === 'sovannary' || (a.name && (a.name.toLowerCase().includes('sovannary') || a.name.toLowerCase().includes('sron') || a.name.toLowerCase().includes('nary')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/sron_sovannary.jpg' };
              }
            }
            if (u === 'uongvoleak' || u === 'voleak' || (a.name && (a.name.toLowerCase().includes('voleak') || a.name.toLowerCase().includes('uong')))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/uong_voleak.jpg' };
              }
            }
            if (u === 'sreymechly' || u === 'sreymech' || u === 'lysreymech' || (a.name && a.name.toLowerCase().includes('sreymech'))) {
              if (!a.photo || a.photo.includes('favicon') || a.photo.includes('robot')) {
                updated = true;
                return { ...a, photo: 'assets/sreymech_ly.jpg' };
              }
            }
            return a;
          });
          if (updated) {
            localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(storedAdmins));
          }
        }
      } catch (e) { }
    } catch (e) {
      console.warn('Storage init notice:', e);
    }

    this.syncFromPostgres();
    this.setupFirebaseSync();
  }

  // Clear all students and logs from system
  clearAllStudents() {
    localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify([]));
    localStorage.setItem(STORAGE_KEYS.TRASH, JSON.stringify([]));
    localStorage.removeItem('face_attendance_11week');
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('students').remove();
        window.firebaseClient.db.ref('attendance_logs').remove();
        window.firebaseClient.db.ref('matrix_overrides').remove();
      } catch (e) { }
    }
    if (window.app) {
      if (typeof window.app.renderStudentTable === 'function') window.app.renderStudentTable();
      if (typeof window.app.renderQuickStudentTiles === 'function') window.app.renderQuickStudentTiles();
      if (typeof window.app.renderStats === 'function') window.app.renderStats();
      if (typeof window.app.render11WeekMatrix === 'function') window.app.render11WeekMatrix();
      if (typeof window.app.renderAttendanceTable === 'function') window.app.renderAttendanceTable();
    }
  }

  // Setup real-time Firebase two-way synchronization
  setupFirebaseSync() {
    if (!window.firebaseClient) return;

    setTimeout(() => {
      if (!window.firebaseClient) return;

      // 1. Realtime Students Sync from other devices/tabs
      window.firebaseClient.onStudentsChange(remoteStudents => {
        if (Array.isArray(remoteStudents)) {
          remoteStudents.sort((a, b) => {
            const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
            const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
            return numA - numB;
          });
          this.persistStudentsCache(remoteStudents);
          if (window.app && typeof window.app.onRealtimeSync === 'function') {
            window.app.onRealtimeSync('students');
          }
        }
      });

      // 2. Realtime Attendance Logs Sync
      window.firebaseClient.onLogsChange(remoteLogs => {
        if (Array.isArray(remoteLogs)) {
          remoteLogs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
          try {
            localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(remoteLogs));
          } catch (e) {
            console.warn('[Storage] Logs localStorage quota notice:', e.message);
          }
          if (window.app && typeof window.app.onRealtimeSync === 'function') {
            window.app.onRealtimeSync('logs');
          }
        }
      });

      // 3. Realtime Matrix Overrides Sync
      window.firebaseClient.onMatrixChange(overrides => {
        if (overrides && typeof overrides === 'object') {
          const storedMatrix = JSON.parse(localStorage.getItem('face_attendance_11week')) || {};
          const storedRemarks = this.getMatrixRemarks();
          const storedRsCfg = this.getRollSheetConfig();
          let hasUpdates = false;
          let hasRemarkUpdates = false;
          let hasRsCfgUpdates = false;
          Object.values(overrides).forEach(item => {
            if (item && item.studentId === '__RS_HIDDEN__' && item.date === '__HIDDEN__' && item.status) {
              try {
                const parsedHidden = JSON.parse(item.status);
                if (Array.isArray(parsedHidden)) {
                  const curStr = localStorage.getItem('face_attendance_hidden_rollsheets') || '[]';
                  const nextStr = JSON.stringify(parsedHidden);
                  if (curStr !== nextStr) {
                    localStorage.setItem('face_attendance_hidden_rollsheets', nextStr);
                    hasRsCfgUpdates = true;
                  }
                }
              } catch (e) { }
            } else if (item && item.studentId === '__RS_LISTS__' && item.date === '__LISTS__' && item.status) {
              try {
                const parsedLists = JSON.parse(item.status);
                if (Array.isArray(parsedLists)) {
                  const curStr = localStorage.getItem('face_attendance_custom_rollsheets') || '[]';
                  const nextStr = JSON.stringify(parsedLists);
                  if (curStr !== nextStr) {
                    localStorage.setItem('face_attendance_custom_rollsheets', nextStr);
                    hasRsCfgUpdates = true;
                  }
                }
              } catch (e) { }
            } else if (item && item.studentId === '__RS__' && item.date) {
              const val = String(item.status || '');
              if ((storedRsCfg[item.date] || '') !== val) {
                if (val) storedRsCfg[item.date] = val; else delete storedRsCfg[item.date];
                hasRsCfgUpdates = true;
              }
            } else if (item && item.studentId && item.date === '__REMARK__') {
              const cid = String(item.studentId).trim().toUpperCase();
              const val = String(item.status || '').trim();
              if ((storedRemarks[cid] || '') !== val) {
                if (val) storedRemarks[cid] = val; else delete storedRemarks[cid];
                hasRemarkUpdates = true;
              }
            } else if (item && item.studentId && item.date && item.status) {
              if (!storedMatrix[item.studentId]) storedMatrix[item.studentId] = {};
              if (storedMatrix[item.studentId][item.date] !== item.status) {
                storedMatrix[item.studentId][item.date] = item.status;
                hasUpdates = true;
              }
            }
          });
          if (hasRemarkUpdates) {
            try { localStorage.setItem('face_attendance_matrix_remarks', JSON.stringify(storedRemarks)); } catch (e) { }
          }
          if (hasRsCfgUpdates) {
            try { localStorage.setItem('face_attendance_rollsheet_config', JSON.stringify(storedRsCfg)); } catch (e) { }
          }
          if (hasUpdates || hasRemarkUpdates || hasRsCfgUpdates) {
            if (hasUpdates) localStorage.setItem('face_attendance_11week', JSON.stringify(storedMatrix));
            if (window.app && typeof window.app.onRealtimeSync === 'function') {
              window.app.onRealtimeSync('matrix');
            }
          }
        }
      });

      // 4. Realtime Admin Profile Preferences Sync (only apply if it matches the currently signed-in admin!)
      window.firebaseClient.onProfileChange(profile => {
        if (!profile) return;
        const curSession = this.getSession();
        const curU = String((curSession && curSession.username) || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const profU = String(profile.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        if (curU && profU && curU === profU) {
          try { localStorage.setItem('admin_profile_preferences', JSON.stringify(profile)); } catch (e) { }
          if (window.app && typeof window.app.loadAdminProfile === 'function') {
            window.app.loadAdminProfile();
          }
        }
      });

      // 5. Realtime Admin Logs Sync
      window.firebaseClient.onAdminLogsChange(adminLogs => {
        if (Array.isArray(adminLogs)) {
          this.safeSetItem(STORAGE_KEYS.ADMIN_LOGS, JSON.stringify(adminLogs));
          if (window.app && typeof window.app.onRealtimeSync === 'function') {
            window.app.onRealtimeSync('adminLogs', adminLogs);
          }
        }
      });

      // 6. Realtime Active Admin Session Sync
      window.firebaseClient.onActiveAdminChange(activeAdmin => {
        if (window.app && typeof window.app.onRealtimeSync === 'function') {
          window.app.onRealtimeSync('activeAdmin', activeAdmin);
        }
      });

      // 6b. Realtime Multi-Admin Online Presence Sync
      if (typeof window.firebaseClient.onAdminPresenceChange === 'function') {
        window.firebaseClient.onAdminPresenceChange(presenceMap => {
          this.setAdminPresence(presenceMap);
          if (window.app && typeof window.app.onRealtimeSync === 'function') {
            window.app.onRealtimeSync('adminPresence', presenceMap);
          }
        });
      }

      // 7. Realtime Registered Admins Directory Sync
      window.firebaseClient.onAdminsChange(remoteAdmins => {
        if (Array.isArray(remoteAdmins) && remoteAdmins.length > 0) {
          const map = new Map();
          DEFAULT_ADMINS.forEach(a => map.set(a.username, { ...a }));
          remoteAdmins.forEach(a => {
            if (a && a.username) {
              const defaultEntry = map.get(a.username) || {};
              let photo = this.isValidAdminPhoto(a.photo) ? a.photo : (defaultEntry.photo || '');
              if (a.username === 'lunraksa' || a.username === 'raksa' || (a.name && a.name.trim().toUpperCase() === 'LUN RAKSA')) {
                if (!photo || photo.includes('favicon') || photo.includes('robot') || photo.includes('sovannary') || photo.includes('monyneath')) {
                  photo = 'assets/lun_raksa.jpg';
                }
              } else if ((a.username === 'leab' || a.username === 'bleab' || (a.name && (a.name.toLowerCase().includes('leab') || a.name.toLowerCase().includes('kimleap') || a.name.toLowerCase().includes('meng')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/leab.jpg';
              } else if ((a.username === 'reach' || (a.name && (a.name.toLowerCase().includes('reach') || a.name.toLowerCase().includes('sovannareach')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/reach.jpg';
              } else if ((a.username === 'bunchhay' || (a.name && (a.name.toLowerCase().includes('bunchhay') || a.name.toLowerCase().includes('tan')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/bunchhay.jpg';
              } else if ((a.username === 'romdoul' || (a.name && (a.name.toLowerCase().includes('romdoul') || a.name.toLowerCase().includes('hengkoeng')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/romdoul.jpg';
              } else if ((a.username === 'socheata' || (a.name && (a.name.toLowerCase().includes('socheata') || a.name.toLowerCase().includes('vit')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/socheata.jpg';
              } else if ((a.username === 'sovanlyseth' || (a.name && (a.name.toLowerCase().includes('sovanlyseth') || a.name.toLowerCase().includes('lyseth') || a.name.toLowerCase().includes('phonn')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/sovanlyseth.jpg';
              } else if ((a.username === 'kimhuoy' || a.username === 'choukimhuoy' || (a.name && (a.name.toLowerCase().includes('kimhuoy') || a.name.toLowerCase().includes('huoy') || a.name.toLowerCase().includes('chou')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/chou_kimhuoy.jpg';
              } else if ((a.username === 'runsokheng' || a.username === 'sokheng' || (a.name && (a.name.toLowerCase().includes('sokheng') || a.name.toLowerCase().includes('run')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/run_sokheng.jpg';
              } else if ((a.username === 'seanmonyneath' || a.username === 'monyneath' || (a.name && (a.name.toLowerCase().includes('monyneath') || a.name.toLowerCase().includes('sean')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/sean_monyneath.jpg';
              } else if ((a.username === 'sronsovannary' || a.username === 'sovannary' || (a.name && (a.name.toLowerCase().includes('sovannary') || a.name.toLowerCase().includes('sron') || a.name.toLowerCase().includes('nary')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/sron_sovannary.jpg';
              } else if ((a.username === 'uongvoleak' || a.username === 'voleak' || (a.name && (a.name.toLowerCase().includes('voleak') || a.name.toLowerCase().includes('uong')))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/uong_voleak.jpg';
              } else if ((a.username === 'sreymechly' || a.username === 'sreymech' || a.username === 'lysreymech' || (a.name && a.name.toLowerCase().includes('sreymech'))) && (!photo || photo.includes('favicon') || photo.includes('robot'))) {
                photo = 'assets/sreymech_ly.jpg';
              } else if ((!photo || photo.includes('favicon') || photo.includes('robot')) && defaultEntry.photo) {
                photo = defaultEntry.photo;
              }
              const mappedName = KNOWN_ADMIN_NAMES[a.username] || (a.name ? a.name.toUpperCase() : (defaultEntry.name || 'ADMINISTRATOR'));
              const merged = {
                ...defaultEntry,
                ...a,
                name: mappedName,
                photo: photo || defaultEntry.photo || 'assets/favicon.svg'
              };
              if (this.isHeadAdmin(merged)) {
                merged.role = 'Head Administrator';
                merged.isHeadAdmin = true;
                merged.isAdmin = true;
                merged.disabled = false;
                merged.deleted = false;
              } else if (merged.role === 'Head Administrator') {
                merged.role = defaultEntry.role && defaultEntry.role !== 'Head Administrator' ? defaultEntry.role : 'Administrator';
                merged.isHeadAdmin = false;
              }
              map.set(a.username, merged);
            }
          });
          const mergedList = Array.from(map.values()).map(a => ({
            ...a,
            name: KNOWN_ADMIN_NAMES[a.username] || (a.name ? a.name.toUpperCase() : 'ADMINISTRATOR')
          }));
          // Refresh per-admin local avatar cache from authoritative cloud photo so stale old images are overwritten
          mergedList.forEach(a => {
            const cleanU = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            if (cleanU && a.photo && !String(a.photo).includes('favicon') && !String(a.photo).includes('robot')) {
              try {
                localStorage.setItem('custom_admin_avatar_' + cleanU, a.photo);
              } catch (e) { }
            }
          });
          this.persistAdminsCache(mergedList);

          // If the currently signed-in admin was updated on another device, sync their live session immediately!
          const curSession = this.getSession();
          if (curSession && curSession.isAdmin) {
            const curU = String(curSession.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const curN = String(curSession.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
            const liveSelf = mergedList.find(a => {
              const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
              const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
              return (curU && u === curU) || (curN && n === curN);
            });
            if (liveSelf && !liveSelf.deleted && !liveSelf.disabled) {
              const nextPhoto = (liveSelf.photo && !liveSelf.photo.includes('favicon') && !liveSelf.photo.includes('robot'))
                ? liveSelf.photo
                : curSession.photo;
              if (nextPhoto !== curSession.photo || liveSelf.name !== curSession.name || liveSelf.role !== curSession.role || liveSelf.email !== curSession.email || liveSelf.phone !== curSession.phone || liveSelf.bio !== curSession.bio) {
                this.saveSession({
                  ...curSession,
                  name: liveSelf.name || curSession.name,
                  role: liveSelf.role || curSession.role,
                  photo: nextPhoto,
                  email: liveSelf.email || curSession.email,
                  phone: liveSelf.phone || curSession.phone,
                  bio: liveSelf.bio || curSession.bio
                });
              }
            }
          }

          if (window.app && typeof window.app.onRealtimeSync === 'function') {
            window.app.onRealtimeSync('admins', mergedList);
          }
        }
      });

      // 8. Realtime Courses & Curriculum Multi-Device Sync
      if (typeof window.firebaseClient.onCoursesChange === 'function') {
        window.firebaseClient.onCoursesChange(remoteCourses => {
          if (remoteCourses && Array.isArray(remoteCourses.levels) && remoteCourses.levels.length > 0) {
            console.log(`[Storage] Remote courses received from cloud: ${remoteCourses.levels.length} levels.`);
            this.safeSetItem(STORAGE_KEYS.COURSES, JSON.stringify(remoteCourses));
            if (window.app && typeof window.app.onRealtimeSync === 'function') {
              window.app.onRealtimeSync('courses', remoteCourses);
            }
          }
        });
      }

      // 9. Realtime Term Control & Per-Branch Term Start Dates Sync
      if (window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('term_control').on('value', (snap) => {
            const remoteTerm = snap && snap.val ? snap.val() : null;
            if (remoteTerm && typeof remoteTerm === 'object' && remoteTerm.startDate) {
              const curStr = localStorage.getItem(STORAGE_KEYS.TERM_CONTROL) || '';
              const nextStr = JSON.stringify(remoteTerm);
              if (curStr !== nextStr) {
                try {
                  localStorage.setItem(STORAGE_KEYS.TERM_CONTROL, nextStr);
                } catch (e) { }
                if (window.app && typeof window.app.onRealtimeSync === 'function') {
                  window.app.onRealtimeSync('termControl', remoteTerm);
                }
              }
            }
          });
        } catch (e) { }
      }

      // 10. Realtime Examinations Sync via Cloud Firestore (keeps create/edit/delete in sync across devices)
      if (window.firebaseClient.firestore) {
        try {
          window.firebaseClient.firestore.collection('exams').onSnapshot((snapshot) => {
            const remoteExams = [];
            snapshot.forEach(doc => {
              const data = doc.data();
              if (data && !data.deleted) {
                remoteExams.push({ id: doc.id, ...data });
              }
            });
            remoteExams.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
            const curStr = localStorage.getItem(STORAGE_KEYS.EXAMS);
            const nextStr = JSON.stringify(remoteExams);
            if (curStr !== nextStr) {
              try {
                localStorage.setItem(STORAGE_KEYS.EXAMS, nextStr);
              } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('exams', remoteExams);
              }
            }
          }, (fErr) => {
            console.warn('[Storage] Firestore exams listener notice:', fErr.message);
          });
        } catch (e) { }
      }

      // 11. Unified Cloud Firestore app_state Realtime Sync (Branches, Term Control, Settings, Logbooks, Trash)
      if (typeof window.firebaseClient.onAppStateChange === 'function') {
        window.firebaseClient.onAppStateChange((stateMap) => {
          if (!stateMap || typeof stateMap !== 'object') return;

          // A. Branches
          if (stateMap.branches && Array.isArray(stateMap.branches.list)) {
            const mergedBranches = Array.from(new Set([...DEFAULT_BRANCHES, ...stateMap.branches.list]));
            const cur = localStorage.getItem(STORAGE_KEYS.BRANCHES) || '';
            const next = JSON.stringify(mergedBranches);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.BRANCHES, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('branches', mergedBranches);
              }
            }
          }

          // B. Term Control & Per-Branch Term Start Dates
          if (stateMap.term_control && stateMap.term_control.startDate) {
            const cur = localStorage.getItem(STORAGE_KEYS.TERM_CONTROL) || '';
            const next = JSON.stringify(stateMap.term_control);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.TERM_CONTROL, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('termControl', stateMap.term_control);
              }
            }
          }

          // C. System Settings & Telegram Config
          if (stateMap.system_settings && typeof stateMap.system_settings === 'object') {
            const localSettings = this.getSystemSettings();
            const nextSettings = {
              ...localSettings,
              ...(stateMap.system_settings.preferences ? { preferences: stateMap.system_settings.preferences } : {}),
              ...(stateMap.system_settings.telegram ? { telegram: stateMap.system_settings.telegram } : {})
            };
            const cur = localStorage.getItem(STORAGE_KEYS.SETTINGS) || '';
            const next = JSON.stringify(nextSettings);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.SETTINGS, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('settings', nextSettings);
              }
            }
          }

          // D. Class Logbook Entries
          if (stateMap.class_logbook && Array.isArray(stateMap.class_logbook.entries)) {
            const cur = localStorage.getItem(STORAGE_KEYS.LOGBOOK) || '';
            const next = JSON.stringify(stateMap.class_logbook.entries);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.LOGBOOK, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('logbook', stateMap.class_logbook.entries);
              }
            }
          }

          // E. Individual Student Learning Logbooks
          if (stateMap.student_logbook && stateMap.student_logbook.records && typeof stateMap.student_logbook.records === 'object') {
            const cur = localStorage.getItem(STORAGE_KEYS.STUDENT_LOGBOOK) || '';
            const next = JSON.stringify(stateMap.student_logbook.records);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.STUDENT_LOGBOOK, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('studentLogbook', stateMap.student_logbook.records);
              }
            }
          }

          // F. Deleted Students Trash Bin
          if (stateMap.trash_students && Array.isArray(stateMap.trash_students.items)) {
            const cur = localStorage.getItem(STORAGE_KEYS.TRASH) || '';
            const next = JSON.stringify(stateMap.trash_students.items);
            if (cur !== next) {
              try { localStorage.setItem(STORAGE_KEYS.TRASH, next); } catch (e) { }
              if (window.app && typeof window.app.onRealtimeSync === 'function') {
                window.app.onRealtimeSync('trash', stateMap.trash_students.items);
              }
            }
          }

          // G. Teacher Portfolios (Synced across all devices in realtime)
          if (stateMap.teacher_portfolios && stateMap.teacher_portfolios.records && typeof stateMap.teacher_portfolios.records === 'object') {
            this._teacherPortfoliosCache = { ...(this._teacherPortfoliosCache || {}), ...stateMap.teacher_portfolios.records };
            this.safeSetItem(STORAGE_KEYS.TEACHER_PORTFOLIOS, JSON.stringify(this._teacherPortfoliosCache));
            if (window.app && typeof window.app.onRealtimeSync === 'function') {
              window.app.onRealtimeSync('teacherPortfolios', this._teacherPortfoliosCache);
            }
          }
        });
      }

      // Also listen to RTDB admin_profile/teacher_portfolios as a fast backup mirror
      if (window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('admin_profile/teacher_portfolios').on('value', (snap) => {
            const data = snap.val();
            if (data && typeof data === 'object' && Object.keys(data).length > 0) {
              const localMap = this.getTeacherPortfolios();
              let changed = false;
              Object.entries(data).forEach(([k, remoteItem]) => {
                if (!remoteItem || typeof remoteItem !== 'object') return;
                const localItem = localMap[k];
                if (!localItem || Number(remoteItem.updatedAt || 0) > Number(localItem.updatedAt || 0)) {
                  localMap[k] = remoteItem;
                  changed = true;
                }
              });
              if (changed) {
                this._teacherPortfoliosCache = localMap;
                this.safeSetItem(STORAGE_KEYS.TEACHER_PORTFOLIOS, JSON.stringify(localMap));
                if (window.app && typeof window.app.onRealtimeSync === 'function') {
                  window.app.onRealtimeSync('teacherPortfolios', localMap);
                }
              }
            }
          });
        } catch (e) { }
      }
    }, 300);
  }

  // Sync latest records from PostgreSQL database into application memory
  syncFromPostgres() {
    try {
      if (window.pgClient && window.pgClient.isConnected) {
        window.pgClient.fetchStudents().then(pgStudents => {
          if (pgStudents && Array.isArray(pgStudents) && pgStudents.length > 0) {
            this.persistStudentsCache(pgStudents);
          }
        }).catch(err => { });

        window.pgClient.fetchLogs().then(pgLogs => {
          if (pgLogs && Array.isArray(pgLogs) && pgLogs.length > 0) {
            localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(pgLogs));
          }
        }).catch(err => { });
      }
    } catch (e) {
      console.warn('[PostgreSQL Sync Notice]', e);
    }
  }

  // Normalize default student avatar (replace empty or legacy Unsplash stock photos with Robot avatar)
  normalizeStudentPhoto(photo) {
    const raw = String(photo || '').trim();
    if (
      !raw ||
      raw.includes('images.unsplash.com/photo-1507003211169-0a1dd7228f2d') ||
      raw.includes('images.unsplash.com/photo-1534528741775-53994a69daeb')
    ) {
      return 'assets/default_robot_avatar.svg';
    }
    return raw;
  }

  // Persist all students to unlimited in-memory cache + quota-safe localStorage
  // (Automatically strips heavy Base64 photos ONLY from localStorage backup when > 1.8MB so localStorage NEVER fills the 5MB browser quota!)
  persistStudentsCache(students) {
    const list = Array.isArray(students) ? students.map(s => ({ ...s })) : [];
    this._studentsMemoryCache = list;
    const writeSlim = () => {
      try {
        const slim = list.map(s => {
          const copy = { ...s };
          if (typeof copy.photo === 'string' && copy.photo.startsWith('data:image')) {
            copy.photo = 'assets/default_robot_avatar.svg';
          }
          if (Array.isArray(copy.descriptor) && copy.descriptor.length > 0) {
            copy.descriptor = [];
          }
          return copy;
        });
        localStorage.setItem(STORAGE_KEYS.STUDENTS, JSON.stringify(slim));
        return true;
      } catch (e2) {
        console.warn('[Storage] Using in-memory students cache only:', e2.message);
        return false;
      }
    };
    try {
      const fullStr = JSON.stringify(list);
      // Keep at least ~3MB headroom in localStorage for admin profiles, avatars, logs, terms, and exams
      if (fullStr.length > 1800000) {
        return writeSlim();
      }
      localStorage.setItem(STORAGE_KEYS.STUDENTS, fullStr);
      return true;
    } catch (e) {
      return writeSlim();
    }
  }

  // Get all students sorted from small to big by Student ID (STU-001 to STU-XXX)
  getStudents() {
    try {
      const source = Array.isArray(this._studentsMemoryCache)
        ? this._studentsMemoryCache.map(s => ({ ...s }))
        : (JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENTS)) || DEFAULT_STUDENTS);
      const students = Array.isArray(source) ? source : [];
      const branches = this.getBranches ? this.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
      const defaultBranch = branches[0] || 'Funmall';
      students.forEach(s => {
        if (!s.branch) {
          s.branch = defaultBranch;
        }
        if (!s.session) {
          s.session = 'Session 1';
        }
        s.photo = this.normalizeStudentPhoto(s.photo);
      });
      students.sort((a, b) => {
        const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
        const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
        return numA - numB;
      });
      return students;
    } catch (e) {
      console.error('Error loading students:', e);
      return DEFAULT_STUDENTS;
    }
  }

  // Normalize student names consistently for duplicate detection
  normalizeStudentNameKey(name) {
    return String(name || '').trim().replace(/\s+/g, ' ').toUpperCase();
  }

  // Find an existing student with the same normalized full name (optionally excluding the student currently being edited)
  findDuplicateStudent(name, excludeStudentId = '') {
    const targetName = this.normalizeStudentNameKey(name);
    if (!targetName) return null;
    const excludeId = String(excludeStudentId || '').trim().toUpperCase();
    const students = this.getStudents();
    return students.find(s => {
      if (!s) return false;
      if (excludeId && String(s.id || '').trim().toUpperCase() === excludeId) return false;
      return this.normalizeStudentNameKey(s.name) === targetName;
    }) || null;
  }

  // Save new student (guarantees unique Student ID, blocks duplicate names, sorted small to big)
  saveStudent(studentData) {
    studentData.photo = this.normalizeStudentPhoto(studentData.photo);
    studentData.name = this.normalizeStudentNameKey(studentData.name);
    let students = this.getStudents();
    const existingIdx = students.findIndex(s => s.id === studentData.id);

    if (existingIdx >= 0) {
      students[existingIdx] = { ...students[existingIdx], ...studentData };
    } else {
      // Block registering a duplicate student who already exists in the system
      const duplicateMatch = this.findDuplicateStudent(studentData.name);
      if (duplicateMatch) {
        return { duplicate: true, existing: duplicateMatch };
      }
      // Ensure unique Student ID
      const existingIds = new Set(students.map(s => s.id.toUpperCase()));
      if (existingIds.has(studentData.id.toUpperCase())) {
        let num = 1;
        while (existingIds.has('STU-' + String(num).padStart(3, '0'))) {
          num++;
        }
        studentData.id = 'STU-' + String(num).padStart(3, '0');
      }
      students.push(studentData);
    }

    students.sort((a, b) => {
      const numA = parseInt(String(a.id).replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(String(b.id).replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    this.persistStudentsCache(students);
    if (window.dbManager) {
      window.dbManager.saveStudent(studentData);
    }
    if (window.pgClient && window.pgClient.isConnected) {
      window.pgClient.saveStudent(studentData);
    }
    if (window.firebaseClient) {
      window.firebaseClient.saveStudent(studentData);
    }
    if (typeof this.scheduleGoogleSheetsAutoSync === 'function') {
      this.scheduleGoogleSheetsAutoSync();
    }
    return studentData;
  }

  // Update specific student profile photo/image
  updateStudentPhoto(studentId, photoDataUrl) {
    const students = this.getStudents();
    const cleanTargetId = String(studentId).trim().toUpperCase();
    const student = students.find(s => String(s.id).trim().toUpperCase() === cleanTargetId);
    if (student) {
      student.photo = photoDataUrl;
      try {
        this.persistStudentsCache(students);
        if (window.dbManager) window.dbManager.saveStudent(student);
        if (window.pgClient && window.pgClient.isConnected) window.pgClient.saveStudent(student);
        if (window.firebaseClient) window.firebaseClient.saveStudent(student);
        if (typeof this.scheduleGoogleSheetsAutoSync === 'function') this.scheduleGoogleSheetsAutoSync();
        return { success: true, student };
      } catch (e) {
        console.error('[Storage Error] Failed to save photo:', e);
        return { success: false, reason: 'Storage quota exceeded' };
      }
    }
    return { success: false, reason: 'Student not found' };
  }

  // Edit/Update full student profile details
  updateStudentProfile(studentId, updatedFields) {
    const students = this.getStudents();
    const index = students.findIndex(s => s.id === studentId);
    if (index >= 0) {
      students[index] = { ...students[index], ...updatedFields };
      this.persistStudentsCache(students);
      if (window.dbManager) window.dbManager.saveStudent(students[index]);
      if (window.pgClient && window.pgClient.isConnected) window.pgClient.saveStudent(students[index]);
      if (window.firebaseClient) window.firebaseClient.saveStudent(students[index]);
      if (typeof this.scheduleGoogleSheetsAutoSync === 'function') this.scheduleGoogleSheetsAutoSync();
      return { success: true, student: students[index] };
    }
    return { success: false, reason: 'Student not found' };
  }

  // Get Trash / Deleted Students list
  getDeletedStudents() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.TRASH)) || [];
    } catch (e) {
      return [];
    }
  }

  // Delete student and move to trash bin cleanly (preserving permanent IDs so RTDB & Firestore stay 100% in sync)
  deleteStudent(studentId) {
    const allStudents = this.getStudents();
    const cleanTargetId = String(studentId).trim().toUpperCase();
    const target = allStudents.find(s => String(s.id).trim().toUpperCase() === cleanTargetId);

    if (target) {
      const trash = this.getDeletedStudents();
      const filteredTrash = trash.filter(t => String(t.id).trim().toUpperCase() !== cleanTargetId);
      const slimTarget = { ...target, deletedAt: new Date().toISOString() };
      if (typeof slimTarget.photo === 'string' && slimTarget.photo.startsWith('data:image')) {
        slimTarget.photo = 'assets/default_robot_avatar.svg';
      }
      filteredTrash.unshift(slimTarget);
      try {
        localStorage.setItem(STORAGE_KEYS.TRASH, JSON.stringify(filteredTrash));
      } catch (e) { }
      if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
        window.firebaseClient.saveAppState('trash_students', { items: filteredTrash });
      }
    }

    const students = allStudents.filter(s => String(s.id).trim().toUpperCase() !== cleanTargetId);
    this.persistStudentsCache(students);

    if (window.firebaseClient) {
      window.firebaseClient.deleteStudent(cleanTargetId, target);
    }
    if (typeof this.scheduleGoogleSheetsAutoSync === 'function') {
      this.scheduleGoogleSheetsAutoSync();
    }

    return { success: true, deletedStudent: target };
  }

  // Restore a deleted student from Trash Bin preserving exact original ID & data
  restoreStudent(studentId) {
    let trash = this.getDeletedStudents();
    const targetIndex = trash.findIndex(s => s.id === studentId);

    if (targetIndex < 0) {
      return { success: false, reason: 'Student not found in trash' };
    }

    const [restored] = trash.splice(targetIndex, 1);
    localStorage.setItem(STORAGE_KEYS.TRASH, JSON.stringify(trash));
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('trash_students', { items: trash });
    }

    delete restored.deletedAt;

    let students = this.getStudents();
    const existingIds = new Set(students.map(s => s.id.toUpperCase()));

    // Preserve original ID if available, otherwise assign next unique STU-XXX ID
    if (existingIds.has(restored.id.toUpperCase())) {
      let num = 1;
      while (existingIds.has('STU-' + String(num).padStart(3, '0'))) {
        num++;
      }
      restored.id = 'STU-' + String(num).padStart(3, '0');
    }

    students.push(restored);

    // Sort students by numeric ID for clean ordering
    students.sort((a, b) => {
      const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

    this.persistStudentsCache(students);

    if (window.firebaseClient) {
      window.firebaseClient.restoreStudent(restored);
    }
    if (window.pgClient && window.pgClient.isConnected) {
      window.pgClient.saveStudent(restored);
    }
    if (typeof this.scheduleGoogleSheetsAutoSync === 'function') {
      this.scheduleGoogleSheetsAutoSync();
    }

    return { success: true, student: restored };
  }

  clearTrash() {
    localStorage.removeItem(STORAGE_KEYS.TRASH);
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('trash_students', { items: [] });
    }
  }

  // Get Attendance Logs
  getLogs() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGS)) || [];
    } catch (e) {
      console.error('Error loading logs:', e);
      return [];
    }
  }

  // Add Attendance Log (Saturday & Sunday 24-Hour Check-in by default + 1 Check-in/day)
  addLog(logEntry, skipTimeCheck = false) {
    const logs = this.getLogs();

    // Validate Weekend Only & Optional Class Hours unless skipTimeCheck is true
    if (!skipTimeCheck) {
      const prefs = this.getSystemPreferences();
      const logTime = logEntry.timestamp ? new Date(logEntry.timestamp) : new Date();
      const dayOfWeek = logTime.getDay(); // 0 = Sunday, 6 = Saturday
      const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

      // Weekend Only Rule (Saturday & Sunday open 24h by default)
      if (prefs.weekendOnlyCheckin !== false && dayOfWeek !== 0 && dayOfWeek !== 6) {
        return {
          success: false,
          reason: `Check-in Locked: Attendance check-in is only permitted on Saturdays and Sundays (24 hours). Today is ${dayNames[dayOfWeek]}.`,
          outsideWeekend: true,
          currentDay: dayNames[dayOfWeek]
        };
      }

      // Optional Class Hours Window (OFF by default -> 24-hour check-in on Sat & Sun)
      if (prefs.enforceCheckinHours === true) {
        const currentMin = logTime.getHours() * 60 + logTime.getMinutes();
        const startMin = this.parseTimeToMinutes(prefs.checkinStartTime, 0);
        const endMin = this.parseTimeToMinutes(prefs.checkinEndTime, 23 * 60 + 59);

        if (currentMin < startMin || currentMin > endMin) {
          const rangeLabel = `${this.formatTime12h(prefs.checkinStartTime)} – ${this.formatTime12h(prefs.checkinEndTime)}`;
          return {
            success: false,
            reason: `Check-in Closed (Only permitted between ${rangeLabel})`,
            outsideHours: true,
            allowedHours: rangeLabel
          };
        }
      }
    }

    // Check if student has ALREADY checked in today (allow real check-in to override an Auto-Absent placeholder)
    const existingIdx = logs.findIndex(l =>
      l.studentId === logEntry.studentId &&
      l.date === logEntry.date
    );

    if (existingIdx >= 0) {
      const existingLog = logs[existingIdx];
      const isAutoAbsentPlaceholder = existingLog.status === 'Absent' &&
        existingLog.mode && String(existingLog.mode).includes('Auto-Absent');
      const isIncomingRealCheckin = logEntry.status && logEntry.status !== 'Absent';
      if (isAutoAbsentPlaceholder && isIncomingRealCheckin) {
        logs.splice(existingIdx, 1);
      } else {
        return { success: false, reason: 'Already checked in today', existingLog };
      }
    }

    logs.unshift(logEntry);
    localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
    if (window.dbManager) {
      window.dbManager.saveLog(logEntry);
    }
    if (window.pgClient && window.pgClient.isConnected) {
      window.pgClient.saveLog(logEntry);
    }
    if (window.firebaseClient) {
      window.firebaseClient.saveLog(logEntry);
    }

    // Sync with 11-week weekend matrix if applicable
    this.syncWith11WeekMatrix(logEntry.studentId, logEntry.date, logEntry.status);

    return { success: true, log: logEntry };
  }

  // Auto-mark missing students as Absent when class session finishes or ends
  autoMarkAbsenteesForDate(targetDateStr = null, targetStudyDay = null) {
    const dateStr = targetDateStr || new Date().toISOString().split('T')[0];
    const allStudents = this.getStudents();
    const logs = this.getLogs();

    // Determine study day if not explicitly passed (Day 6: Saturday, Day 0: Sunday)
    let studyDay = targetStudyDay;
    if (!studyDay) {
      const parsedDate = new Date(dateStr + 'T12:00:00');
      const dayIndex = parsedDate.getDay();
      if (dayIndex === 6) studyDay = 'Saturday';
      else if (dayIndex === 0) studyDay = 'Sunday';
      else studyDay = 'Saturday'; // Default fallback for testing on weekdays
    }

    // Filter students eligible for this study day (Saturday or Sunday)
    let eligibleStudents = allStudents;
    if (studyDay && studyDay !== 'all') {
      eligibleStudents = allStudents.filter(s => {
        const sDay = (s.department || 'Saturday').trim().toLowerCase();
        return sDay === studyDay.trim().toLowerCase();
      });
    }

    // Get IDs of students who already have an attendance record for this date
    const checkedInIds = new Set(
      logs.filter(l => l.date === dateStr).map(l => l.studentId)
    );

    const missingStudents = eligibleStudents.filter(s => !checkedInIds.has(s.id));
    const newAbsentLogs = [];
    const modeLabel = (studyDay && studyDay !== 'all') ? `Auto-Absent (${studyDay} Class Finish)` : 'Auto-Absent (Class Finish)';

    missingStudents.forEach(student => {
      const logEntry = {
        id: 'LOG-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        studentId: student.id,
        studentName: student.name,
        class: student.class,
        timestamp: new Date().toISOString(),
        date: dateStr,
        status: 'absent',
        confidence: 1.0,
        mode: modeLabel
      };

      // Skip time window check to record auto-absent entry on finish class
      const res = this.addLog(logEntry, true);
      if (res.success) {
        newAbsentLogs.push(res.log);
      }
    });

    return {
      success: true,
      studyDay: studyDay,
      totalEligible: eligibleStudents.length,
      count: newAbsentLogs.length,
      absentLogs: newAbsentLogs,
      missingCount: missingStudents.length
    };
  }

  // Generate 11-Week Saturday & Sunday Session Dates
  get11WeekSessions(startDateStr = null) {
    let start;
    if (startDateStr) {
      const parts = startDateStr.split('-').map(Number);
      start = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    } else {
      const now = new Date();
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    }

    // Find closest Saturday if start date is not Saturday
    const dayOfWeek = start.getDay(); // 0: Sun, 6: Sat
    if (dayOfWeek !== 6) {
      const diff = (6 - dayOfWeek + 7) % 7;
      start.setDate(start.getDate() + diff);
    }

    const pad = n => String(n).padStart(2, '0');
    const fmtIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    const sessions = [];
    for (let w = 1; w <= 11; w++) {
      const sat = new Date(start);
      sat.setDate(start.getDate() + (w - 1) * 7);

      const sun = new Date(sat);
      sun.setDate(sat.getDate() + 1);

      const satStr = fmtIso(sat);
      const sunStr = fmtIso(sun);

      sessions.push({ week: w, dayLabel: `W${w}-Sat`, date: satStr, dayName: 'Saturday' });
      sessions.push({ week: w, dayLabel: `W${w}-Sun`, date: sunStr, dayName: 'Sunday' });
    }
    return sessions;
  }

  // Get or Initialize 11-Week Matrix State with Saturday / Sunday Filter Switch & Branch Filter
  get11WeekMatrix(startDateStr = null, dayFilter = 'all', branchFilter = 'all') {
    let sessions = this.get11WeekSessions(startDateStr);
    let students = this.getStudents();

    if (dayFilter === 'saturday') {
      sessions = sessions.filter(s => s.dayName === 'Saturday');
      students = students.filter(s => String(s.department || 'Saturday').trim().toLowerCase() === 'saturday');
    } else if (dayFilter === 'sunday') {
      sessions = sessions.filter(s => s.dayName === 'Sunday');
      students = students.filter(s => String(s.department || 'Saturday').trim().toLowerCase() === 'sunday');
    }

    if (branchFilter && branchFilter !== 'all') {
      students = students.filter(s => (s.branch || 'Funmall').toLowerCase() === branchFilter.toLowerCase());
    }

    // Exclude students explicitly removed from session lists (kept safely in Student Management as Unassigned)
    students = students.filter(s => String(s.session || '').trim().toUpperCase() !== '__UNASSIGNED__');

    const logs = this.getLogs();
    const storedMatrix = JSON.parse(localStorage.getItem('face_attendance_11week')) || {};

    const matrixData = students.map(student => {
      const studentRecords = storedMatrix[student.id] || {};

      const cleanStId = String(student.id || '').trim().toUpperCase();
      const studentLogs = logs.filter(l =>
        String(l.studentId || '').trim().toUpperCase() === cleanStId &&
        String(l.status || '').toLowerCase() !== 'absent' &&
        !(l.mode && String(l.mode).includes('Auto-Absent'))
      );

      const sessionStatuses = sessions.map(sess => {
        // 1. Exact date match (standard Saturday/Sunday check-in)
        let matchLog = studentLogs.find(l => l.date === sess.date);
        // 2. Same-week fallback match (e.g. weekday check-in Mon-Fri mapped to that week's Sat/Sun column, or Sat/Sun swap)
        if (!matchLog && sess.date) {
          const sessMs = new Date(sess.date + 'T00:00:00').getTime();
          matchLog = studentLogs.find(l => {
            if (!l.date) return false;
            const logMs = new Date(l.date + 'T00:00:00').getTime();
            const diffDays = Math.round((logMs - sessMs) / (1000 * 60 * 60 * 24));
            return diffDays >= -5 && diffDays <= 1;
          });
        }
        let status = studentRecords[sess.date];
        if (!status) {
          status = matchLog ? matchLog.status : 'absent';
        }
        return {
          sessionDate: sess.date,
          dayLabel: sess.dayLabel,
          status: status,
          checkinTimestamp: (matchLog && matchLog.timestamp) ? matchLog.timestamp : null,
          checkinDate: (matchLog && matchLog.date) ? matchLog.date : null,
          checkinLogId: (matchLog && matchLog.id) ? matchLog.id : null
        };
      });

      const totalSessions = sessions.length || 1;
      const presentCount = sessionStatuses.filter(s => s.status === 'present').length;
      const lateCount = sessionStatuses.filter(s => s.status === 'late').length;
      const makeupCount = sessionStatuses.filter(s => s.status === 'makeup').length;
      const rate = Math.round(((presentCount + makeupCount + (lateCount * 0.5)) / totalSessions) * 100);

      return {
        student,
        sessionStatuses,
        presentCount,
        lateCount,
        rate,
        totalSessions
      };
    });

    return { sessions, matrixData };
  }

  // Update status for a specific student on a specific weekend date
  update11WeekStatus(studentId, dateStr, newStatus) {
    const storedMatrix = JSON.parse(localStorage.getItem('face_attendance_11week')) || {};
    if (!storedMatrix[studentId]) storedMatrix[studentId] = {};
    storedMatrix[studentId][dateStr] = newStatus;
    localStorage.setItem('face_attendance_11week', JSON.stringify(storedMatrix));
    if (window.firebaseClient) {
      window.firebaseClient.saveMatrixCell(studentId, dateStr, newStatus);
    }
  }

  getMatrixRemarks() {
    try {
      return JSON.parse(localStorage.getItem('face_attendance_matrix_remarks')) || {};
    } catch (e) {
      return {};
    }
  }

  saveMatrixRemark(studentId, remarkText) {
    if (!studentId) return;
    const cleanId = String(studentId).trim().toUpperCase();
    const remarks = this.getMatrixRemarks();
    const cleanText = String(remarkText || '').trim();
    if (cleanText) {
      remarks[cleanId] = cleanText;
    } else {
      delete remarks[cleanId];
    }
    try {
      localStorage.setItem('face_attendance_matrix_remarks', JSON.stringify(remarks));
    } catch (e) { }
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('matrix_overrides/REMARK_' + cleanId).set({
          studentId: cleanId,
          date: '__REMARK__',
          status: cleanText,
          updatedAt: Date.now()
        }).catch(() => { });
      } catch (e) { }
    }
  }

  // Parse & normalize any study time range (e.g. "8:30 AM - 10:00 AM" / "08:30am-10:00am") to a canonical signature (e.g. "510-600")
  normalizeStudyTimeSignature(rawLabel) {
    const raw = String(rawLabel || '').trim();
    if (!raw) return '';
    const timeRegex = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/gi;
    const matches = [];
    let m;
    while ((m = timeRegex.exec(raw)) !== null) {
      const hour = parseInt(m[1], 10);
      const min = m[2] !== undefined ? parseInt(m[2], 10) : 0;
      const meridiem = m[3] ? m[3].toUpperCase() : null;
      if (m[2] === undefined && !meridiem) continue;
      if (hour < 0 || hour > 24 || min < 0 || min > 59) continue;
      matches.push({ hour, min, meridiem });
      if (matches.length >= 2) break;
    }
    if (matches.length > 0) {
      const toMinutes = (tok, inferredMeridiem = null) => {
        let h = tok.hour;
        const mer = tok.meridiem || inferredMeridiem;
        if (mer === 'AM') {
          if (h === 12) h = 0;
        } else if (mer === 'PM') {
          if (h < 12) h += 12;
        } else if (h >= 1 && h <= 6) {
          h += 12;
        }
        return h * 60 + tok.min;
      };
      const startTok = matches[0];
      const endTok = matches[1] || null;
      let startInferred = null;
      if (!startTok.meridiem && endTok && endTok.meridiem && startTok.hour <= 12) {
        if (endTok.meridiem === 'AM') {
          startInferred = 'AM';
        } else if (endTok.meridiem === 'PM') {
          startInferred = endTok.hour === 12
            ? (startTok.hour === 12 ? 'PM' : 'AM')
            : ((startTok.hour === 12 || startTok.hour <= endTok.hour) ? 'PM' : 'AM');
        }
      }
      const startMin = toMinutes(startTok, startInferred);
      let endMin = endTok ? toMinutes(endTok, endTok.meridiem || startInferred) : (startMin + 90);
      if (endMin < startMin && endMin + 720 <= 1440) endMin += 720;
      return `T:${startMin}-${endMin}`;
    }
    return `K:${raw.toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  }

  // Resolve any session key ("Session 1", "8:30 AM - 10:00 AM", etc.) to its effective display time title
  resolveSessionDisplayTitle(sessionKey, dayKey = 'all') {
    const clean = String(sessionKey || 'Session 1').trim();
    if (!clean) return '8:30AM - 10:00AM';
    const rsCfg = this.getRollSheetConfig();
    const safeKey = clean.replace(/[^a-zA-Z0-9]/g, '_');
    if (rsCfg[`time_${safeKey}`] && rsCfg[`time_${safeKey}`].trim()) {
      return rsCfg[`time_${safeKey}`].trim();
    }
    const defaults = {
      'session 1': '8:30AM - 10:00AM',
      'session 2': '10:00AM - 11:30AM',
      'session 3': '1:30PM - 3:00PM',
      'session 4': '3:00PM - 4:30PM'
    };
    const low = clean.toLowerCase();
    if (defaults[low]) return defaults[low];

    const customLists = this.getCustomRollSheetSessions();
    const targetDay = String(dayKey || 'all').toLowerCase();
    const found = customLists.find(item =>
      item &&
      String(item.sessionKey || item.timeTitle || '').trim().toLowerCase() === low &&
      (targetDay === 'all' || String(item.day || 'saturday').toLowerCase() === targetDay)
    ) || customLists.find(item =>
      item && String(item.sessionKey || item.timeTitle || '').trim().toLowerCase() === low
    );
    if (found && found.timeTitle && found.timeTitle.trim()) return found.timeTitle.trim();
    return clean;
  }

  // Check if ANY built-in or custom Attendance list already uses the same time slot
  findExistingRollSheetByTime(timeTitle, day = 'saturday', excludeKey = '') {
    const targetSig = this.normalizeStudyTimeSignature(timeTitle);
    if (!targetSig) return null;
    const cleanDay = String(day || 'all').toLowerCase();
    const excludeLow = String(excludeKey || '').trim().toLowerCase();
    const excludeSafe = excludeLow ? String(excludeKey).trim().replace(/[^a-zA-Z0-9]/g, '_').toLowerCase() : '';

    // 1. Check built-in Session 1–4 slots (using their current effective time title)
    const builtIns = ['Session 1', 'Session 2', 'Session 3', 'Session 4'];
    for (const bKey of builtIns) {
      const bSafe = bKey.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      if (excludeLow && (bKey.toLowerCase() === excludeLow || bSafe === excludeSafe)) continue;
      const bTitle = this.resolveSessionDisplayTitle(bKey, cleanDay);
      if (this.normalizeStudyTimeSignature(bTitle) === targetSig) {
        return { sessionKey: bKey, title: bTitle, isBuiltIn: true, id: '' };
      }
    }

    // 2. Check existing custom lists (same day, or any day if day === 'all')
    const customLists = this.getCustomRollSheetSessions();
    for (const item of customLists) {
      if (!item) continue;
      const itemKey = String(item.sessionKey || item.timeTitle || '').trim();
      if (!itemKey) continue;
      const itemSafe = itemKey.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase();
      if (excludeLow && (itemKey.toLowerCase() === excludeLow || itemSafe === excludeSafe)) continue;
      const itemDay = String(item.day || 'saturday').toLowerCase();
      if (cleanDay !== 'all' && itemDay !== cleanDay) continue;
      const itemTitle = this.resolveSessionDisplayTitle(itemKey, itemDay);
      if (this.normalizeStudyTimeSignature(itemTitle) === targetSig || this.normalizeStudyTimeSignature(itemKey) === targetSig) {
        return { sessionKey: itemKey, title: itemTitle, isBuiltIn: false, id: item.id || '' };
      }
    }

    return null;
  }

  // Custom editable labels/times/dates/titles for the Student List Roll Sheet (synced to RTDB)
  getRollSheetConfig() {
    try {
      return JSON.parse(localStorage.getItem('face_attendance_rollsheet_config')) || {};
    } catch (e) {
      return {};
    }
  }

  saveRollSheetField(fieldKey, value) {
    if (!fieldKey) return;
    const safeKey = String(fieldKey).replace(/[^a-zA-Z0-9_-]/g, '_');
    const cfg = this.getRollSheetConfig();
    const cleanVal = String(value || '').trim();
    if (cleanVal) {
      cfg[safeKey] = cleanVal;
    } else {
      delete cfg[safeKey];
    }
    try {
      localStorage.setItem('face_attendance_rollsheet_config', JSON.stringify(cfg));
    } catch (e) { }
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('matrix_overrides/RS_' + safeKey).set({
          studentId: '__RS__',
          date: safeKey,
          status: cleanVal || ' ',
          updatedAt: Date.now()
        }).catch(() => { });
      } catch (e) { }
    }
  }

  // Custom Student List Session Tables (e.g. "3:30PM - 5:00PM", synced to Firebase RTDB)
  getCustomRollSheetSessions() {
    try {
      const list = JSON.parse(localStorage.getItem('face_attendance_custom_rollsheets'));
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  saveCustomRollSheetSessions(list) {
    const clean = Array.isArray(list) ? list : [];
    try {
      localStorage.setItem('face_attendance_custom_rollsheets', JSON.stringify(clean));
    } catch (e) { }
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('matrix_overrides/RS_CUSTOM_LISTS').set({
          studentId: '__RS_LISTS__',
          date: '__LISTS__',
          status: JSON.stringify(clean),
          updatedAt: Date.now()
        }).catch(() => { });
      } catch (e) { }
    }
    return clean;
  }

  addCustomRollSheetSession({ timeTitle, subtitle = 'ALL LEVELS', day = 'saturday', branch = 'all' }) {
    const cleanTitle = String(timeTitle || '').trim();
    if (!cleanTitle) return { success: false, error: 'Session time is required.' };
    const cleanSub = String(subtitle || 'ALL LEVELS').trim() || 'ALL LEVELS';
    const cleanDay = String(day || 'saturday').toLowerCase() === 'sunday' ? 'sunday' : 'saturday';
    const cleanBranch = String(branch || 'all').trim() || 'all';

    // Strict Single-List Rule: block duplicate time slots (including built-in Session 1-4 & spacing variants like "8:30 AM - 10:00 AM" vs "8:30AM - 10:00AM")
    const existingMatch = this.findExistingRollSheetByTime(cleanTitle, cleanDay);
    if (existingMatch) {
      if (typeof this.unhideRollSheetSession === 'function') {
        this.unhideRollSheetSession(cleanDay, existingMatch.sessionKey);
      }
      return {
        success: false,
        duplicate: true,
        existingKey: existingMatch.sessionKey,
        existingTitle: existingMatch.title,
        error: `A student list for "${existingMatch.title}" already exists! All students for this time belong in that single list.`
      };
    }

    const list = this.getCustomRollSheetSessions();
    const sessionKey = cleanTitle;
    const newEntry = {
      id: 'RSLIST-' + Date.now(),
      sessionKey,
      timeTitle: cleanTitle.toUpperCase(),
      subtitle: cleanSub.toUpperCase(),
      day: cleanDay,
      branch: cleanBranch,
      createdAt: new Date().toISOString()
    };
    list.push(newEntry);
    this.saveCustomRollSheetSessions(list);
    return { success: true, item: newEntry };
  }

  deleteCustomRollSheetSession(listId) {
    const list = this.getCustomRollSheetSessions();
    const next = list.filter(item => item.id !== listId);
    this.saveCustomRollSheetSessions(next);
    return { success: true };
  }

  deleteCustomRollSheetSessionByKey(sessionKey) {
    const cleanKey = String(sessionKey || '').trim().toLowerCase();
    if (!cleanKey) return { success: false };
    const list = this.getCustomRollSheetSessions();
    const next = list.filter(item => String(item.sessionKey || item.timeTitle || '').trim().toLowerCase() !== cleanKey);
    this.saveCustomRollSheetSessions(next);
    return { success: true };
  }

  updateCustomRollSheetSession(oldSessionKey, newTimeTitle) {
    const oldClean = String(oldSessionKey || '').trim();
    const newClean = String(newTimeTitle || '').trim().toUpperCase();
    if (!oldClean || !newClean) return { success: false, error: 'Study time cannot be empty.' };

    const conflict = this.findExistingRollSheetByTime(newClean, 'all', oldClean);
    if (conflict) {
      return {
        success: false,
        duplicate: true,
        existingKey: conflict.sessionKey,
        existingTitle: conflict.title,
        error: `"${conflict.title}" already exists! Cannot create two lists with the same time.`
      };
    }

    const list = this.getCustomRollSheetSessions();
    let changed = false;
    const updatedList = list.map(item => {
      if (!item) return item;
      const itemKey = String(item.sessionKey || item.timeTitle || '').trim();
      if (itemKey.toLowerCase() === oldClean.toLowerCase()) {
        changed = true;
        return {
          ...item,
          sessionKey: newClean,
          timeTitle: newClean,
          updatedAt: new Date().toISOString()
        };
      }
      return item;
    });
    if (changed) {
      this.saveCustomRollSheetSessions(updatedList);
    }

    // Also migrate any students assigned to the old study time key
    const students = this.getStudents() || [];
    students.forEach(s => {
      if (s && String(s.session || '').trim().toLowerCase() === oldClean.toLowerCase()) {
        this.updateStudentProfile(s.id, { session: newClean });
      }
    });

    return { success: true, newKey: newClean };
  }

  // Hidden / Removed Roll-Sheet Session Lists (allows removing ANY session table without deleting students)
  getHiddenRollSheetSessions() {
    try {
      const list = JSON.parse(localStorage.getItem('face_attendance_hidden_rollsheets'));
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  saveHiddenRollSheetSessions(list) {
    const clean = Array.isArray(list) ? Array.from(new Set(list)) : [];
    try {
      localStorage.setItem('face_attendance_hidden_rollsheets', JSON.stringify(clean));
    } catch (e) { }
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('matrix_overrides/RS_HIDDEN_LISTS').set({
          studentId: '__RS_HIDDEN__',
          date: '__HIDDEN__',
          status: JSON.stringify(clean),
          updatedAt: Date.now()
        }).catch(() => { });
      } catch (e) { }
    }
    return clean;
  }

  hideRollSheetSession(dayKey, sessionKey) {
    const token = `${String(dayKey || 'saturday').toLowerCase()}__${String(sessionKey || '').trim().toLowerCase()}`;
    const list = this.getHiddenRollSheetSessions();
    if (!list.includes(token)) {
      list.push(token);
      this.saveHiddenRollSheetSessions(list);
    }
    return { success: true };
  }

  unhideRollSheetSession(dayKey, sessionKey) {
    const token = `${String(dayKey || 'saturday').toLowerCase()}__${String(sessionKey || '').trim().toLowerCase()}`;
    const list = this.getHiddenRollSheetSessions().filter(x => x !== token);
    this.saveHiddenRollSheetSessions(list);
    return { success: true };
  }

  restoreAllHiddenRollSheetSessions() {
    this.saveHiddenRollSheetSessions([]);
    return { success: true };
  }

  syncWith11WeekMatrix(studentId, dateStr, status) {
    this.update11WeekStatus(studentId, dateStr, status);

    try {
      const checkDate = new Date(dateStr + 'T00:00:00');
      const student = this.getStudents().find(s => String(s.id || '').trim().toUpperCase() === String(studentId || '').trim().toUpperCase());
      const branchSched = this.getBranchTermSchedule ? this.getBranchTermSchedule((student && student.branch) || 'all') : null;
      const sessions = this.get11WeekSessions(branchSched && branchSched.startDate ? branchSched.startDate : null);
      const schedDay = (student && String(student.department || '').trim().toLowerCase() === 'sunday') ? 'Sunday' : 'Saturday';

      // Match exact session first, otherwise the same-week weekend session (Mon-Fri -> upcoming Sat/Sun, or ±1 day)
      const matchedSession = sessions.find(sess => sess.date === dateStr) || sessions.find(sess => {
        const sessDate = new Date(sess.date + 'T00:00:00');
        const diffDays = Math.round((checkDate - sessDate) / (1000 * 60 * 60 * 24));
        return sess.dayName === schedDay && diffDays >= -5 && diffDays <= 1;
      });

      if (matchedSession) {
        this.update11WeekStatus(studentId, matchedSession.date, status);
      }
    } catch (e) {
      console.error('Error syncing with 11-week matrix:', e);
    }
  }

  // Export 11-Week Matrix to CSV
  export11WeekCSV(startDateStr = null, dayFilter = 'all', branchFilter = 'all') {
    const { sessions, matrixData } = this.get11WeekMatrix(startDateStr, dayFilter, branchFilter);

    const headers = ['Student ID', 'Student Name', 'Branch', 'Class', ...sessions.map(s => `"${s.dayLabel} (${s.date})"`), 'Total Present', 'Total Late', 'Attendance Rate %'];

    const rows = matrixData.map(row => {
      const statusCols = row.sessionStatuses.map(s => s.status.toUpperCase());
      return [
        row.student.id,
        `"${row.student.name}"`,
        `"${row.student.branch || 'Funmall'}"`,
        `"${row.student.class}"`,
        ...statusCols,
        row.presentCount,
        row.lateCount,
        `${row.rate}%`
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const branchSuffix = branchFilter && branchFilter !== 'all' ? `_${branchFilter.replace(/\s+/g, '_')}` : '';
    link.setAttribute('download', `11Week_${dayFilter.toUpperCase()}${branchSuffix}_Attendance_Report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Manual Override Status
  updateLogStatus(logId, newStatus) {
    const logs = this.getLogs();
    const log = logs.find(l => l.id === logId);
    if (log) {
      log.status = newStatus;
      log.updatedAt = Date.now();
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
      this.syncWith11WeekMatrix(log.studentId, log.date, newStatus);
      if (window.dbManager && typeof window.dbManager.saveLog === 'function') {
        window.dbManager.saveLog(log);
      }
      if (window.pgClient && window.pgClient.isConnected) {
        window.pgClient.saveLog(log);
      }
      if (window.firebaseClient && typeof window.firebaseClient.saveLog === 'function') {
        window.firebaseClient.saveLog(log);
      }
    }
  }

  // Edit Check-in Time (and optional Date/Day) for an existing attendance log & sync to Firebase
  updateLogTime(logId, timeHHMM, newDateStr = null) {
    if (!logId || !timeHHMM) return { success: false, reason: 'Invalid log ID or time' };
    const m = String(timeHHMM).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
    if (!m) return { success: false, reason: 'Invalid time format (expected HH:MM)' };

    const hours = Math.min(23, Math.max(0, parseInt(m[1], 10)));
    const minutes = Math.min(59, Math.max(0, parseInt(m[2], 10)));
    const seconds = m[3] ? Math.min(59, Math.max(0, parseInt(m[3], 10))) : 0;

    const logs = this.getLogs();
    const log = logs.find(l => l.id === logId);
    if (!log) return { success: false, reason: 'Attendance log not found' };

    const targetDateStr = (newDateStr && /^\d{4}-\d{2}-\d{2}$/.test(String(newDateStr).trim()))
      ? String(newDateStr).trim()
      : (log.date && /^\d{4}-\d{2}-\d{2}$/.test(log.date) ? log.date : null);

    let nextDate;
    if (targetDateStr) {
      const [y, mo, d] = targetDateStr.split('-').map(Number);
      nextDate = new Date(y, mo - 1, d, hours, minutes, seconds, 0);
      log.date = targetDateStr;
    } else {
      const base = log.timestamp ? new Date(log.timestamp) : new Date();
      nextDate = new Date(base.getFullYear(), base.getMonth(), base.getDate(), hours, minutes, seconds, 0);
    }

    log.timestamp = nextDate.toISOString();
    log.time = nextDate.toLocaleTimeString();
    log.editedTime = true;
    log.updatedAt = Date.now();

    logs.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    try {
      localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(logs));
    } catch (e) { }

    if (log.studentId && log.date && log.status) {
      this.syncWith11WeekMatrix(log.studentId, log.date, log.status);
    }

    if (window.dbManager && typeof window.dbManager.saveLog === 'function') {
      window.dbManager.saveLog(log);
    }
    if (window.pgClient && window.pgClient.isConnected) {
      window.pgClient.saveLog(log);
    }
    if (window.firebaseClient && typeof window.firebaseClient.saveLog === 'function') {
      window.firebaseClient.saveLog(log);
      window.firebaseClient.logAdminActivity(
        'CHECKIN_TIME_EDITED',
        `Updated check-in time for ${log.studentName} (${log.studentId}) on ${log.date} to ${nextDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
        { logId: log.id, studentId: log.studentId, date: log.date, newTime: timeHHMM }
      );
    }

    return { success: true, log };
  }

  // Export Logs to CSV
  exportLogsCSV(filterDate = null) {
    let logs = this.getLogs();
    if (filterDate) {
      logs = logs.filter(l => l.date === filterDate);
    }

    if (logs.length === 0) {
      alert('No attendance records to export.');
      return;
    }

    const students = this.getStudents();
    const stMap = new Map(students.map(s => [s.id, s]));
    const headers = ['Log ID', 'Student ID', 'Student Name', 'Branch', 'Class/Grade', 'Date', 'Time', 'Status', 'Confidence %', 'Verification Method'];
    const rows = logs.map(l => {
      const st = stMap.get(l.studentId);
      return [
        l.id,
        l.studentId,
        `"${l.studentName}"`,
        `"${l.branch || (st && st.branch) || 'Funmall'}"`,
        `"${l.class}"`,
        l.date,
        new Date(l.timestamp).toLocaleTimeString(),
        l.status,
        `${Math.round((l.confidence || 1) * 100)}%`,
        l.mode || 'Face Scan'
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Attendance_Report_${filterDate || 'All'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  // Normalize student class/level name so "Level 1" and "Level 01" are counted together cleanly
  normalizeStudentLevel(rawClass) {
    const cleaned = String(rawClass || '').trim();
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
  }

  // Count all students by Level (Level 01, Level 02, Level 03, AI, 3D, etc.)
  getStudentLevelSummary(options = {}) {
    const branchFilter = options.branch || 'all';
    const dayFilter = options.day || 'all';

    let students = this.getStudents() || [];
    if (branchFilter && branchFilter !== 'all') {
      students = students.filter(s => (s.branch || 'Funmall') === branchFilter);
    }
    if (dayFilter && dayFilter !== 'all') {
      students = students.filter(s => (s.department || 'Saturday').toLowerCase() === dayFilter.toLowerCase());
    }

    const configuredBranches = this.getBranches ? this.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    const branchSet = new Set(configuredBranches);
    students.forEach(s => branchSet.add(s.branch || 'Funmall'));
    const branches = branchFilter && branchFilter !== 'all' ? [branchFilter] : Array.from(branchSet);

    // Core categories always displayed first in exact order (even when count is 0)
    const primaryOrder = ['Level 01', 'Level 02', 'Level 03', 'Level 04', 'Level 05', 'Level 06', '3D', 'AI', 'HTML', 'Python'];
    const secondaryOrder = [];

    const map = new Map();
    const ensureBucket = (label, isPrimary = false) => {
      if (!map.has(label)) {
        const byBranch = {};
        branches.forEach(b => { byBranch[b] = 0; });
        map.set(label, {
          label,
          isPrimary,
          count: 0,
          percentage: 0,
          saturdayCount: 0,
          sundayCount: 0,
          byBranch,
          students: []
        });
      }
      return map.get(label);
    };

    primaryOrder.forEach(lbl => ensureBucket(lbl, true));

    students.forEach(student => {
      const label = this.normalizeStudentLevel(student.class);
      const bucket = ensureBucket(label, primaryOrder.includes(label));
      const stBranch = student.branch || 'Funmall';
      const stDay = (student.department || 'Saturday').toLowerCase();

      bucket.count += 1;
      if (stDay === 'sunday') {
        bucket.sundayCount += 1;
      } else {
        bucket.saturdayCount += 1;
      }
      if (bucket.byBranch[stBranch] === undefined) {
        bucket.byBranch[stBranch] = 0;
      }
      bucket.byBranch[stBranch] += 1;
      bucket.students.push(student);
    });

    const totalStudents = students.length;
    const allOrder = [...primaryOrder, ...secondaryOrder];

    const categories = Array.from(map.values())
      .map(item => ({
        ...item,
        percentage: totalStudents > 0 ? Number(((item.count / totalStudents) * 100).toFixed(1)) : 0
      }))
      .sort((a, b) => {
        const ia = allOrder.indexOf(a.label);
        const ib = allOrder.indexOf(b.label);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return b.count - a.count || a.label.localeCompare(b.label);
      });

    const countsByLevel = {};
    categories.forEach(c => { countsByLevel[c.label] = c.count; });

    const totalSaturday = students.filter(s => (s.department || 'Saturday').toLowerCase() !== 'sunday').length;
    const totalSunday = students.filter(s => (s.department || 'Saturday').toLowerCase() === 'sunday').length;
    const totalsByBranch = {};
    branches.forEach(b => {
      totalsByBranch[b] = students.filter(s => (s.branch || 'Funmall') === b).length;
    });

    return {
      totalStudents,
      totalSaturday,
      totalSunday,
      totalsByBranch,
      countsByLevel,
      categories,
      branches,
      students,
      filters: { branch: branchFilter, day: dayFilter },
      generatedAt: new Date().toISOString()
    };
  }

  // Build 2D spreadsheet rows for Google Sheets / CSV / XLSX export
  buildStudentLevelSheetRows(summary, options = {}) {
    const includeStudentList = options.includeStudentList !== false;
    const todayStr = new Date().toISOString().split('T')[0];
    const branchLabel = summary.filters.branch === 'all' ? 'All Branches' : summary.filters.branch;
    const dayLabel = summary.filters.day === 'all' ? 'All Days' : summary.filters.day;

    const rows = [
      ['បញ្ជីឈ្មោះសិស្ស - AAA ROBOTICS'],
      ['Export Date', todayStr, 'Branch Filter', branchLabel, 'Schedule Day', dayLabel, 'Total Students', summary.totalStudents],
      [],
      ['Level / Program', 'Total Students', 'Share (%)', 'Saturday', 'Sunday', ...summary.branches]
    ];

    summary.categories.forEach(cat => {
      const branchCols = summary.branches.map(b => cat.byBranch[b] || 0);
      rows.push([
        cat.label,
        cat.count,
        `${cat.percentage}%`,
        cat.saturdayCount,
        cat.sundayCount,
        ...branchCols
      ]);
    });

    rows.push([
      'TOTAL',
      summary.totalStudents,
      summary.totalStudents > 0 ? '100%' : '0%',
      summary.totalSaturday,
      summary.totalSunday,
      ...summary.branches.map(b => summary.totalsByBranch[b] || 0)
    ]);

    if (includeStudentList) {
      rows.push([]);
      rows.push(['បញ្ជីឈ្មោះសិស្សលម្អិត (DETAILED STUDENT LIST)']);
      rows.push(['No.', 'Student ID', 'Student Name', 'Level / Program', 'Original Class', 'Branch', 'Schedule Day', 'Session', 'Email']);

      const orderedStudents = [];
      summary.categories.forEach(cat => {
        cat.students.forEach(s => orderedStudents.push({ student: s, normalizedLevel: cat.label }));
      });

      orderedStudents.forEach((entry, idx) => {
        const s = entry.student;
        rows.push([
          idx + 1,
          s.id || '',
          s.name || '',
          entry.normalizedLevel,
          s.class || '',
          s.branch || 'Funmall',
          s.department || 'Saturday',
          s.session || 'Session 1',
          s.email || ''
        ]);
      });
    }

    return rows;
  }

  // Convert 2D rows to TSV (plain text fallback for Google Sheets clipboard)
  serializeSheetRows(rows) {
    const escapeTsvCell = (val) => {
      return String(val === null || val === undefined ? '' : val).replace(/[\t\r\n]+/g, ' ');
    };
    const tsv = rows.map(r => r.map(escapeTsvCell).join('\t')).join('\n');
    return { tsv };
  }

  // Google Sheets Apps Script Settings Management (for 1-Click Direct Live Google Sheet Creation)
  getGoogleSheetsSettings() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.googleSheets || { webAppUrl: '' };
      }
    } catch (e) {
      console.error('Error loading Google Sheets settings:', e);
    }
    return { webAppUrl: '' };
  }

  saveGoogleSheetsSettings(googleSheetsSettings) {
    try {
      let settings = {};
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) {
        settings = JSON.parse(stored) || {};
      }
      settings.googleSheets = {
        webAppUrl: String((googleSheetsSettings && googleSheetsSettings.webAppUrl) || '').trim()
      };
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      // Sync to Firebase Realtime Database so all devices/admins share live Google Sheets auto-sync
      if (window.firebaseClient && typeof window.firebaseClient.saveGoogleSheetsConfig === 'function') {
        window.firebaseClient.saveGoogleSheetsConfig(settings.googleSheets);
      }
      // Sync to backend so all devices/browsers share the same 1-click Google Sheets endpoint
      if (typeof fetch === 'function') {
        const headers = { 'Content-Type': 'application/json' };
        try {
          const token = sessionStorage.getItem('aaa_rbt_auth_token');
          if (token) headers['Authorization'] = `Bearer ${token}`;
        } catch (e) { }
        fetch('/api/config/google-sheets', {
          method: 'POST',
          credentials: 'same-origin',
          headers,
          body: JSON.stringify({ webAppUrl: settings.googleSheets.webAppUrl })
        }).catch(() => { });
      }
      return { success: true };
    } catch (e) {
      console.error('Error saving Google Sheets settings:', e);
      return { success: false, error: e.message };
    }
  }

  async syncGoogleSheetsConfigFromServer() {
    try {
      const local = this.getGoogleSheetsSettings();
      if (local && local.webAppUrl) return local;
      // 1. Check Firebase Realtime Database first (works on Firebase Hosting & Vercel)
      if (window.firebaseClient && window.firebaseClient.db) {
        try {
          const snap = await window.firebaseClient.db.ref('admin_profile/google_sheets_config').once('value');
          const fbCfg = snap && snap.val();
          if (fbCfg && fbCfg.webAppUrl) {
            let settings = {};
            const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            if (stored) settings = JSON.parse(stored) || {};
            settings.googleSheets = { webAppUrl: String(fbCfg.webAppUrl).trim() };
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
            return settings.googleSheets;
          }
        } catch (e) { }
      }
      if (typeof fetch !== 'function') return local;
      const res = await fetch('/api/config/google-sheets');
      if (!res.ok) return local;
      const data = await res.json();
      if (data && data.webAppUrl) {
        let settings = {};
        const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
        if (stored) settings = JSON.parse(stored) || {};
        settings.googleSheets = { webAppUrl: data.webAppUrl.trim() };
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
        return settings.googleSheets;
      }
    } catch (e) { /* offline / static mode */ }
    return this.getGoogleSheetsSettings();
  }

  // Debounced automatic background sync to live Google Sheet whenever students are added/edited/deleted
  scheduleGoogleSheetsAutoSync(delayMs = 2500) {
    const gsSettings = this.getGoogleSheetsSettings();
    const webAppUrl = (gsSettings && gsSettings.webAppUrl || '').trim();
    if (!webAppUrl || !/^https:\/\/script\.google\.com\/macros\/s\//i.test(webAppUrl)) return;
    if (this._gsAutoSyncTimer) clearTimeout(this._gsAutoSyncTimer);
    this._gsAutoSyncTimer = setTimeout(() => {
      this._gsAutoSyncTimer = null;
      this.syncGoogleSheetNow({ silent: true }).catch(() => { });
    }, delayMs);
  }

  // Strip heavy base64 photos & face descriptors so Apps Script POST is tiny (~15KB) & instant
  buildCompactSheetSummary(summary) {
    if (!summary || typeof summary !== 'object') return summary;
    const slimStudent = (s) => ({
      id: (s && s.id) || '',
      name: (s && s.name) || '',
      class: (s && s.class) || '',
      branch: (s && s.branch) || 'Funmall',
      department: (s && s.department) || 'Saturday',
      session: (s && s.session) || 'Session 1',
      email: (s && s.email) || ''
    });
    return {
      ...summary,
      students: Array.isArray(summary.students) ? summary.students.map(slimStudent) : [],
      categories: Array.isArray(summary.categories)
        ? summary.categories.map(c => ({
          ...c,
          students: Array.isArray(c.students) ? c.students.map(slimStudent) : []
        }))
        : []
    };
  }

  // Push ALL current students & level counts directly into the live Google Sheet (in place!)
  async syncGoogleSheetNow(options = {}) {
    const gsSettings = this.getGoogleSheetsSettings();
    const webAppUrl = (options.webAppUrl || (gsSettings && gsSettings.webAppUrl) || '').trim();
    if (!webAppUrl || !/^https:\/\/script\.google\.com\/macros\/s\//i.test(webAppUrl)) {
      return { ok: false, error: 'Google Sheets Auto-Sync Web App URL is not configured yet.' };
    }
    const summary = this.getStudentLevelSummary({
      branch: options.branch || 'all',
      day: options.day || 'all'
    });
    const compactSummary = this.buildCompactSheetSummary(summary);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 15000) : null;
    try {
      const res = await fetch(webAppUrl, {
        method: 'POST',
        redirect: 'follow',
        signal: controller ? controller.signal : undefined,
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          title: 'បញ្ជីឈ្មោះសិស្ស',
          sheetId: '1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw',
          dateStr: new Date().toISOString().split('T')[0],
          includeStudentList: true,
          summary: compactSummary
        })
      });
      if (timeoutId) clearTimeout(timeoutId);
      const rawText = await res.text();
      let data = null;
      try { data = JSON.parse(rawText); } catch (e) { }
      if (data && data.ok) {
        console.log(`[GoogleSheets] Live sheet updated with ${summary.totalStudents} students.`);
        return { ok: true, totalStudents: summary.totalStudents, url: data.url };
      }
      if (res.status === 401 || res.status === 403 || (rawText && rawText.includes('<!DOCTYPE html>'))) {
        return { ok: false, error: 'Apps Script access must be set to "Anyone" (Deploy -> Manage deployments -> Edit -> Who has access: Anyone).' };
      }
      return { ok: false, error: (data && data.error) || 'Apps Script returned an error.' };
    } catch (err) {
      if (timeoutId) clearTimeout(timeoutId);
      if (!options.silent) console.error('[GoogleSheets] Live sync error:', err);
      return { ok: false, error: 'Could not reach Apps Script. In Apps Script -> Deploy -> Manage deployments -> Edit, set "Who has access" to "Anyone".' };
    }
  }

  // Ready-to-deploy Google Apps Script (creates a professionally styled live Google Sheet named បញ្ជីឈ្មោះសិស្ស
  // with KPI Cards, live =SUM() formulas, embedded Column Chart, and styled Student Directory)
  getGoogleAppsScriptTemplate() {
    return "/**\n * AAA Robotics - Live Google Sheets Auto-Sync (បញ្ជីឈ្មោះសិស្ស)\n * Updates the SAME live Google Sheet in place (no duplicate files!) with:\n *   - Tab 1 (\"សរុបចំនួនសិស្ស\"): Executive banner, KPI cards, live COUNTIF/COUNTIFS/SUM\n *     breakdown by Level (Level 01-06, 3D, AI, HTML, Python + custom), Branch, and Day,\n *     plus an embedded Column Chart.\n *   - Tab 2 (\"បញ្ជីឈ្មោះសិស្ស\"): Complete live student directory (ALL students from Firebase).\n *\n * ONE-TIME SETUP (~60 seconds):\n * 1. Open your Google Sheet:\n *    https://docs.google.com/spreadsheets/d/1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw/edit\n * 2. Click Extensions -> Apps Script\n * 3. Delete everything in Code.gs and paste this entire script, then click Save\n * 4. Run \"syncFromFirebase\" once (click Run -> Authorize) to pull all students immediately!\n * 5. (Optional for automatic 1-minute updates): Run \"enableAutoSyncTrigger\" once OR\n *    use the custom menu \"AAA Robotics -> Turn ON Auto-Sync (Every 1 Min)\" inside the sheet.\n * 6. (For instant updates when adding students in the web app):\n *    Click Deploy -> New deployment -> Web app -> Execute as: Me | Who has access: Anyone -> Deploy\n *    Copy the Web App URL (https://script.google.com/macros/s/.../exec) and paste it into\n *    Settings -> Telegram & Sheets -> Google Sheets Auto-Sync URL in the web app!\n */\n\nvar LIVE_SHEET_ID = '1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw';\nvar FIREBASE_STUDENTS_URL = 'https://system-300c6-default-rtdb.firebaseio.com/students.json';\nvar DEFAULT_SHEET_TITLE = 'បញ្ជីឈ្មោះសិស្ស';\nvar SUMMARY_TAB_NAME = 'សរុបចំនួនសិស្ស';\nvar ROSTER_TAB_NAME = 'បញ្ជីឈ្មោះសិស្ស';\n\nfunction onOpen() {\n  try {\n    SpreadsheetApp.getUi()\n      .createMenu('AAA Robotics')\n      .addItem('Sync All Students from Firebase Now', 'syncFromFirebase')\n      .addSeparator()\n      .addItem('Turn ON Auto-Sync (Every 1 Min)', 'enableAutoSyncTrigger')\n      .addItem('Turn OFF Auto-Sync', 'disableAutoSyncTrigger')\n      .addToUi();\n  } catch (e) { }\n}\n\nfunction enableAutoSyncTrigger() {\n  disableAutoSyncTrigger();\n  ScriptApp.newTrigger('syncFromFirebase')\n    .timeBased()\n    .everyMinutes(1)\n    .create();\n  syncFromFirebase();\n  try {\n    SpreadsheetApp.getUi().alert('Auto-Sync Enabled! This Google Sheet will now automatically sync all students from Firebase every 1 minute.');\n  } catch (e) { }\n}\n\nfunction disableAutoSyncTrigger() {\n  var triggers = ScriptApp.getProjectTriggers();\n  for (var i = 0; i < triggers.length; i++) {\n    if (triggers[i].getHandlerFunction() === 'syncFromFirebase') {\n      ScriptApp.deleteTrigger(triggers[i]);\n    }\n  }\n}\n\nfunction normalizeLevelName_(rawClass) {\n  var cleaned = String(rawClass || '').trim();\n  if (!cleaned) return 'Unassigned';\n  var compact = cleaned.toLowerCase().replace(/[\\s_-]+/g, '');\n  if (/^(level|lvl|l)0?1$/.test(compact)) return 'Level 01';\n  if (/^(level|lvl|l)0?2$/.test(compact)) return 'Level 02';\n  if (/^(level|lvl|l)0?3$/.test(compact)) return 'Level 03';\n  if (/^(level|lvl|l)0?4$/.test(compact)) return 'Level 04';\n  if (/^(level|lvl|l)0?5$/.test(compact)) return 'Level 05';\n  if (/^(level|lvl|l)0?6$/.test(compact)) return 'Level 06';\n  if (compact === '3d') return '3D';\n  if (compact === 'ai') return 'AI';\n  if (compact === 'html') return 'HTML';\n  if (compact === 'python') return 'Python';\n  return cleaned;\n}\n\nfunction buildSummaryFromStudents_(students, filters) {\n  filters = filters || { branch: 'all', day: 'all' };\n  var branchFilter = filters.branch || 'all';\n  var dayFilter = filters.day || 'all';\n\n  var filtered = (students || []).filter(function(s) {\n    if (!s || typeof s !== 'object') return false;\n    if (branchFilter !== 'all' && (s.branch || 'Funmall') !== branchFilter) return false;\n    if (dayFilter !== 'all' && String(s.department || 'Saturday').toLowerCase() !== String(dayFilter).toLowerCase()) return false;\n    return true;\n  });\n\n  // Sort cleanly by Student ID number (STU-001, STU-002, ...)\n  filtered.sort(function(a, b) {\n    var na = parseInt(String(a.id || '').replace(/\\D/g, ''), 10) || 0;\n    var nb = parseInt(String(b.id || '').replace(/\\D/g, ''), 10) || 0;\n    return na - nb || String(a.id || '').localeCompare(String(b.id || ''));\n  });\n\n  var baseBranches = ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];\n  var branchMap = {};\n  var branches = [];\n  if (branchFilter !== 'all') {\n    branches.push(branchFilter);\n    branchMap[branchFilter] = true;\n  } else {\n    baseBranches.forEach(function(b) {\n      if (!branchMap[b]) { branchMap[b] = true; branches.push(b); }\n    });\n    filtered.forEach(function(s) {\n      var b = s.branch || 'Funmall';\n      if (!branchMap[b]) { branchMap[b] = true; branches.push(b); }\n    });\n  }\n\n  var primaryOrder = ['Level 01', 'Level 02', 'Level 03', 'Level 04', 'Level 05', 'Level 06', '3D', 'AI', 'HTML', 'Python'];\n  var bucketMap = {};\n  var bucketOrder = [];\n\n  function ensureBucket(label) {\n    if (!bucketMap[label]) {\n      var byBranch = {};\n      branches.forEach(function(b) { byBranch[b] = 0; });\n      bucketMap[label] = {\n        label: label,\n        count: 0,\n        percentage: 0,\n        saturdayCount: 0,\n        sundayCount: 0,\n        byBranch: byBranch,\n        students: []\n      };\n      bucketOrder.push(label);\n    }\n    return bucketMap[label];\n  }\n\n  primaryOrder.forEach(ensureBucket);\n\n  filtered.forEach(function(s) {\n    var lvl = normalizeLevelName_(s.class);\n    var bucket = ensureBucket(lvl);\n    var br = s.branch || 'Funmall';\n    var isSun = String(s.department || 'Saturday').toLowerCase() === 'sunday';\n    bucket.count += 1;\n    if (isSun) bucket.sundayCount += 1; else bucket.saturdayCount += 1;\n    if (bucket.byBranch[br] === undefined) bucket.byBranch[br] = 0;\n    bucket.byBranch[br] += 1;\n    bucket.students.push(s);\n  });\n\n  var total = filtered.length;\n  var categories = bucketOrder.map(function(lbl) {\n    var c = bucketMap[lbl];\n    c.percentage = total > 0 ? Number(((c.count / total) * 100).toFixed(1)) : 0;\n    return c;\n  });\n\n  var countsByLevel = {};\n  categories.forEach(function(c) { countsByLevel[c.label] = c.count; });\n\n  return {\n    totalStudents: total,\n    branches: branches,\n    categories: categories,\n    countsByLevel: countsByLevel,\n    students: filtered,\n    filters: { branch: branchFilter, day: dayFilter }\n  };\n}\n\nfunction fetchStudentsFromFirebase_() {\n  var res = UrlFetchApp.fetch(FIREBASE_STUDENTS_URL, { muteHttpExceptions: true });\n  if (res.getResponseCode() < 200 || res.getResponseCode() >= 300) {\n    throw new Error('Firebase RTDB fetch failed: HTTP ' + res.getResponseCode());\n  }\n  var raw = JSON.parse(res.getContentText() || 'null');\n  if (!raw || typeof raw !== 'object') return [];\n  var list = [];\n  Object.keys(raw).forEach(function(k) {\n    var s = raw[k];\n    if (s && typeof s === 'object') {\n      if (!s.id) s.id = k;\n      list.push(s);\n    }\n  });\n  return list;\n}\n\nfunction getTargetSpreadsheet_(sheetId) {\n  var id = sheetId || LIVE_SHEET_ID;\n  if (id) {\n    try {\n      return SpreadsheetApp.openById(id);\n    } catch (e) { }\n  }\n  var active = SpreadsheetApp.getActiveSpreadsheet();\n  if (active) return active;\n  return SpreadsheetApp.create(DEFAULT_SHEET_TITLE);\n}\n\nfunction getOrCreateTab_(ss, tabName, fallbackFirst) {\n  var sheet = ss.getSheetByName(tabName);\n  if (sheet) return sheet;\n  if (fallbackFirst) {\n    var first = ss.getSheets()[0];\n    if (first && first.getName() !== ROSTER_TAB_NAME) {\n      first.setName(tabName);\n      return first;\n    }\n  }\n  return ss.insertSheet(tabName);\n}\n\nfunction colLetter_(colIdx) {\n  var n = colIdx, s = '';\n  while (n > 0) {\n    var rem = (n - 1) % 26;\n    s = String.fromCharCode(65 + rem) + s;\n    n = Math.floor((n - 1) / 26);\n  }\n  return s;\n}\n\nfunction updateLiveSpreadsheet_(summary, options) {\n  options = options || {};\n  var title = options.title || DEFAULT_SHEET_TITLE;\n  var includeStudentList = options.includeStudentList !== false;\n  var ss = getTargetSpreadsheet_(options.sheetId);\n  try {\n    if (ss.getName() !== title) ss.rename(title);\n  } catch (e) { }\n\n  var summarySheet = getOrCreateTab_(ss, SUMMARY_TAB_NAME, true);\n  var rosterSheet = getOrCreateTab_(ss, ROSTER_TAB_NAME, false);\n\n  var tz = Session.getScriptTimeZone() || 'Asia/Phnom_Penh';\n  var dateStr = options.dateStr || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd HH:mm');\n  var branches = summary.branches || ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];\n  var categories = summary.categories || [];\n  var branchLabel = (summary.filters && summary.filters.branch && summary.filters.branch !== 'all') ? summary.filters.branch : 'All Branches';\n  var dayLabel = (summary.filters && summary.filters.day && summary.filters.day !== 'all') ? summary.filters.day : 'All Days';\n\n  var levelThemes = {\n    'Level 01': { bg: '#E0E7FF', fg: '#3730A3' },\n    'Level 02': { bg: '#CCFBF1', fg: '#0F766E' },\n    'Level 03': { bg: '#ECFCCB', fg: '#3F6212' },\n    'Level 04': { bg: '#FFE4E6', fg: '#BE123C' },\n    'Level 05': { bg: '#FAE8FF', fg: '#86198F' },\n    'Level 06': { bg: '#FFEDD5', fg: '#9A3412' },\n    'AI':       { bg: '#DCFCE7', fg: '#15803D' },\n    '3D':       { bg: '#E0F2FE', fg: '#0369A1' },\n    'HTML':     { bg: '#F3E8FF', fg: '#7E22CE' },\n    'Python':   { bg: '#FEF3C7', fg: '#B45309' }\n  };\n\n  // ================================================================\n  // 1. UPDATE TAB 2 FIRST: FULL STUDENT DIRECTORY (បញ្ជីឈ្មោះសិស្ស)\n  // ================================================================\n  if (includeStudentList) {\n    var existingFilter = rosterSheet.getFilter();\n    if (existingFilter) existingFilter.remove();\n    rosterSheet.clear();\n\n    var rHeaders = ['No.', 'Student ID', 'Student Name', 'Level / Program', 'Branch', 'Schedule Day', 'Session', 'Email'];\n\n    rosterSheet.getRange(1, 1, 1, rHeaders.length).merge()\n      .setValue(title + '   •   បញ្ជីឈ្មោះសិស្សលម្អិត (LIVE STUDENT DIRECTORY)')\n      .setBackground('#0F172A').setFontColor('#FFFFFF')\n      .setFontFamily('Arial').setFontSize(14).setFontWeight('bold')\n      .setHorizontalAlignment('left').setVerticalAlignment('middle');\n    rosterSheet.setRowHeight(1, 42);\n\n    rosterSheet.getRange(2, 1, 1, rHeaders.length).merge()\n      .setValue('Total Students: ' + (summary.totalStudents || 0) + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Last Synced: ' + dateStr)\n      .setBackground('#EFF6FF').setFontColor('#1E40AF')\n      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')\n      .setHorizontalAlignment('left').setVerticalAlignment('middle');\n    rosterSheet.setRowHeight(2, 26);\n    rosterSheet.setRowHeight(3, 10);\n\n    rosterSheet.getRange(4, 1, 1, rHeaders.length).setValues([rHeaders])\n      .setBackground('#1E293B').setFontColor('#FFFFFF')\n      .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')\n      .setHorizontalAlignment('center').setVerticalAlignment('middle');\n    rosterSheet.setRowHeight(4, 32);\n\n    // Flatten all students cleanly (sorted by Student ID)\n    var flatStudents = [];\n    if (Array.isArray(summary.students) && summary.students.length > 0) {\n      flatStudents = summary.students.slice();\n    } else {\n      categories.forEach(function(cat) {\n        (cat.students || []).forEach(function(s) { flatStudents.push(s); });\n      });\n    }\n    flatStudents.sort(function(a, b) {\n      var na = parseInt(String(a.id || '').replace(/\\D/g, ''), 10) || 0;\n      var nb = parseInt(String(b.id || '').replace(/\\D/g, ''), 10) || 0;\n      return na - nb || String(a.id || '').localeCompare(String(b.id || ''));\n    });\n\n    var rosterRows = flatStudents.map(function(s, idx) {\n      return [\n        idx + 1,\n        s.id || '',\n        s.name || '',\n        normalizeLevelName_(s.class),\n        s.branch || 'Funmall',\n        s.department || 'Saturday',\n        s.session || 'Session 1',\n        s.email || ''\n      ];\n    });\n\n    if (rosterRows.length > 0) {\n      rosterSheet.getRange(5, 1, rosterRows.length, rHeaders.length).setValues(rosterRows)\n        .setFontFamily('Arial').setFontSize(10).setVerticalAlignment('middle');\n\n      var bgColors = [];\n      var fontColors = [];\n      var fontWeights = [];\n      var hAligns = [];\n      for (var j = 0; j < rosterRows.length; j++) {\n        var rowBg = (j % 2 === 1) ? '#F8FAFC' : '#FFFFFF';\n        var lvl = rosterRows[j][3];\n        var theme = levelThemes[lvl] || { bg: '#F1F5F9', fg: '#334155' };\n        var isSun = String(rosterRows[j][5]).toLowerCase() === 'sunday';\n\n        bgColors.push([rowBg, rowBg, rowBg, theme.bg, rowBg, rowBg, rowBg, rowBg]);\n        fontColors.push(['#475569', '#2563EB', '#0F172A', theme.fg, '#1E293B', isSun ? '#DB2777' : '#2563EB', '#475569', '#475569']);\n        fontWeights.push(['normal', 'bold', 'bold', 'bold', 'normal', 'bold', 'normal', 'normal']);\n        hAligns.push(['center', 'center', 'left', 'center', 'center', 'center', 'center', 'left']);\n      }\n      var bodyRange = rosterSheet.getRange(5, 1, rosterRows.length, rHeaders.length);\n      bodyRange.setBackgrounds(bgColors)\n        .setFontColors(fontColors)\n        .setFontWeights(fontWeights)\n        .setHorizontalAlignments(hAligns);\n      rosterSheet.setRowHeightsForced(5, rosterRows.length, 26);\n      rosterSheet.getRange(4, 1, rosterRows.length + 1, rHeaders.length).createFilter();\n    }\n\n    rosterSheet.getRange(4, 1, Math.max(1, rosterRows.length) + 1, rHeaders.length)\n      .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);\n    rosterSheet.setFrozenRows(4);\n    for (var m = 1; m <= rHeaders.length; m++) {\n      rosterSheet.autoResizeColumn(m);\n      rosterSheet.setColumnWidth(m, Math.max(rosterSheet.getColumnWidth(m) + 20, m === 3 ? 220 : 105));\n    }\n  }\n\n  // ================================================================\n  // 2. UPDATE TAB 1: EXECUTIVE LIVE FORMULA DASHBOARD (សរុបចំនួនសិស្ស)\n  // ================================================================\n  var oldCharts = summarySheet.getCharts();\n  for (var ch = 0; ch < oldCharts.length; ch++) {\n    summarySheet.removeChart(oldCharts[ch]);\n  }\n  summarySheet.clear();\n  try { summarySheet.clearConditionalFormatRules(); } catch (e) { }\n\n  var headers = ['Level / Program', 'Total Students', 'Share (%)', 'Saturday', 'Sunday'].concat(branches);\n  var totalCols = Math.max(headers.length, 10);\n  var rosterRef = \"'\" + ROSTER_TAB_NAME + \"'\";\n\n  // Row 1: Executive Emerald Banner (full width A1:J1)\n  summarySheet.getRange(1, 1, 1, totalCols).merge()\n    .setValue(title + '   •   AAA ROBOTICS ACADEMY')\n    .setBackground('#064E3B').setFontColor('#FFFFFF')\n    .setFontFamily('Arial').setFontSize(16).setFontWeight('bold')\n    .setHorizontalAlignment('left').setVerticalAlignment('middle');\n  summarySheet.setRowHeight(1, 50);\n\n  // Row 2: Live Metadata Strip\n  summarySheet.getRange(2, 1, 1, totalCols).merge()\n    .setValue('Last Synced: ' + dateStr + '    |    Branch: ' + branchLabel + '    |    Schedule: ' + dayLabel + '    |    Total Students: ' + (summary.totalStudents || 0) + '    |    Live Auto-Sync')\n    .setBackground('#ECFDF5').setFontColor('#065F46')\n    .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')\n    .setHorizontalAlignment('left').setVerticalAlignment('middle');\n  summarySheet.setRowHeight(2, 28);\n  summarySheet.setRowHeight(3, 12);\n\n  // Rows 4-5: Full-Width 10-Card Executive KPI Strip (A4:J5)\n  // TOTAL STUDENTS | LEVEL 01 | LEVEL 02 | LEVEL 03 | LEVEL 04 | LEVEL 05 | 3D | AI | HTML | PYTHON\n  var headerRow = 7;\n  var dataStartRow = headerRow + 1;\n  var totalRowNum = dataStartRow + categories.length;\n  var lastDataRow = Math.max(dataStartRow, totalRowNum - 1);\n\n  var kpis = [\n    { label: 'TOTAL STUDENTS', formula: '=COUNTA(' + rosterRef + '!$B$5:$B)',          labelBg: '#0F172A', labelFg: '#FFFFFF', valBg: '#1E293B', valFg: '#FFFFFF' },\n    { label: 'LEVEL 01',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Level 01\")', labelBg: '#4F46E5', labelFg: '#FFFFFF', valBg: '#EEF2FF', valFg: '#3730A3' },\n    { label: 'LEVEL 02',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Level 02\")', labelBg: '#0D9488', labelFg: '#FFFFFF', valBg: '#F0FDFA', valFg: '#0F766E' },\n    { label: 'LEVEL 03',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Level 03\")', labelBg: '#65A30D', labelFg: '#FFFFFF', valBg: '#F7FEE7', valFg: '#3F6212' },\n    { label: 'LEVEL 04',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Level 04\")', labelBg: '#E11D48', labelFg: '#FFFFFF', valBg: '#FFF1F2', valFg: '#BE123C' },\n    { label: 'LEVEL 05',       formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Level 05\")', labelBg: '#A21CAF', labelFg: '#FFFFFF', valBg: '#FDF4FF', valFg: '#86198F' },\n    { label: '3D',             formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"3D\")',       labelBg: '#0284C7', labelFg: '#FFFFFF', valBg: '#F0F9FF', valFg: '#0369A1' },\n    { label: 'AI',             formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"AI\")',       labelBg: '#16A34A', labelFg: '#FFFFFF', valBg: '#F0FDF4', valFg: '#15803D' },\n    { label: 'HTML',           formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"HTML\")',     labelBg: '#7C3AED', labelFg: '#FFFFFF', valBg: '#F5F3FF', valFg: '#6D28D9' },\n    { label: 'PYTHON',         formula: '=COUNTIF(' + rosterRef + '!$D$5:$D,\"Python\")',   labelBg: '#D97706', labelFg: '#FFFFFF', valBg: '#FFFBEB', valFg: '#B45309' }\n  ];\n  summarySheet.setRowHeight(4, 26);\n  summarySheet.setRowHeight(5, 42);\n  for (var k = 0; k < kpis.length; k++) {\n    var col = k + 1;\n    summarySheet.getRange(4, col).setValue(kpis[k].label)\n      .setBackground(kpis[k].labelBg).setFontColor(kpis[k].labelFg)\n      .setFontFamily('Arial').setFontSize(9).setFontWeight('bold')\n      .setHorizontalAlignment('center').setVerticalAlignment('middle');\n    summarySheet.getRange(5, col).setFormula(kpis[k].formula)\n      .setBackground(kpis[k].valBg).setFontColor(kpis[k].valFg)\n      .setFontFamily('Arial').setFontSize(19).setFontWeight('bold')\n      .setHorizontalAlignment('center').setVerticalAlignment('middle');\n  }\n  summarySheet.getRange(4, 1, 2, kpis.length)\n    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);\n  summarySheet.setRowHeight(6, 14);\n\n  // Row 7: Breakdown Table Header\n  summarySheet.getRange(headerRow, 1, 1, headers.length).setValues([headers])\n    .setBackground('#0F172A').setFontColor('#FFFFFF')\n    .setFontFamily('Arial').setFontSize(10).setFontWeight('bold')\n    .setHorizontalAlignment('center').setVerticalAlignment('middle');\n  summarySheet.getRange(headerRow, 1).setHorizontalAlignment('left');\n  summarySheet.setRowHeight(headerRow, 34);\n\n  // Rows 8..N: Live COUNTIF / COUNTIFS formulas per Level!\n  if (categories.length > 0) {\n    var tableRows = categories.map(function(cat, idx) {\n      var r = dataStartRow + idx;\n      var row = [\n        cat.label,\n        '=COUNTIF(' + rosterRef + '!$D$5:$D, A' + r + ')',\n        '=IF($B$' + totalRowNum + '>0, B' + r + '/$B$' + totalRowNum + ', 0)',\n        '=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$F$5:$F, \"Saturday\")',\n        '=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$F$5:$F, \"Sunday\")'\n      ];\n      for (var b = 0; b < branches.length; b++) {\n        var bColLetter = colLetter_(6 + b);\n        row.push('=COUNTIFS(' + rosterRef + '!$D$5:$D, A' + r + ', ' + rosterRef + '!$E$5:$E, ' + bColLetter + '$' + headerRow + ')');\n      }\n      return row;\n    });\n\n    var dataRange = summarySheet.getRange(dataStartRow, 1, tableRows.length, headers.length);\n    dataRange.setValues(tableRows)\n      .setFontFamily('Arial').setFontSize(10)\n      .setHorizontalAlignment('center').setVerticalAlignment('middle');\n    summarySheet.getRange(dataStartRow, 3, tableRows.length, 1).setNumberFormat('0.0%');\n\n    for (var i = 0; i < categories.length; i++) {\n      var r = dataStartRow + i;\n      summarySheet.setRowHeight(r, 30);\n      var rBg = (i % 2 === 1) ? '#F8FAFC' : '#FFFFFF';\n      summarySheet.getRange(r, 1, 1, headers.length).setBackground(rBg).setFontColor('#1E293B');\n      var t = levelThemes[categories[i].label] || { bg: '#F1F5F9', fg: '#334155' };\n      summarySheet.getRange(r, 1).setBackground(t.bg).setFontColor(t.fg).setFontWeight('bold').setHorizontalAlignment('left');\n      summarySheet.getRange(r, 2).setFontWeight('bold').setFontSize(11).setFontColor('#0F172A');\n      summarySheet.getRange(r, 3).setFontColor('#475569').setFontWeight('bold');\n      summarySheet.getRange(r, 4).setFontColor('#2563EB').setFontWeight('bold');\n      summarySheet.getRange(r, 5).setFontColor('#DB2777').setFontWeight('bold');\n      if (headers.length >= 6) {\n        summarySheet.getRange(r, 6, 1, headers.length - 5).setFontWeight('bold');\n      }\n    }\n\n    // Subtle conditional formatting: mute 0s in branch columns so real counts pop cleanly\n    if (headers.length >= 6) {\n      var branchDataRange = summarySheet.getRange(dataStartRow, 6, tableRows.length, headers.length - 5);\n      var zeroRule = SpreadsheetApp.newConditionalFormatRule()\n        .whenNumberEqualTo(0)\n        .setFontColor('#CBD5E1')\n        .setBold(false)\n        .setRanges([branchDataRange])\n        .build();\n      summarySheet.setConditionalFormatRules([zeroRule]);\n    }\n  }\n\n  // Total Row with live =SUM() formulas\n  var totalRowValues = ['TOTAL ENROLLED'];\n  for (var tc = 2; tc <= headers.length; tc++) {\n    if (tc === 3) {\n      totalRowValues.push('=IF(B' + totalRowNum + '>0, 1, 0)');\n    } else {\n      var ltr = colLetter_(tc);\n      totalRowValues.push(categories.length > 0 ? '=SUM(' + ltr + dataStartRow + ':' + ltr + lastDataRow + ')' : 0);\n    }\n  }\n  summarySheet.getRange(totalRowNum, 1, 1, headers.length).setValues([totalRowValues])\n    .setBackground('#D1FAE5').setFontColor('#064E3B')\n    .setFontFamily('Arial').setFontSize(11).setFontWeight('bold')\n    .setHorizontalAlignment('center').setVerticalAlignment('middle');\n  summarySheet.getRange(totalRowNum, 1).setHorizontalAlignment('left');\n  summarySheet.getRange(totalRowNum, 3).setNumberFormat('0%');\n  summarySheet.setRowHeight(totalRowNum, 36);\n\n  // Crisp executive borders & clean borderless canvas outside dashboard\n  summarySheet.getRange(headerRow, 1, categories.length + 2, headers.length)\n    .setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);\n  summarySheet.getRange(totalRowNum, 1, 1, headers.length)\n    .setBorder(true, true, true, true, true, true, '#059669', SpreadsheetApp.BorderStyle.SOLID_MEDIUM);\n  summarySheet.setFrozenRows(headerRow);\n  summarySheet.setHiddenGridlines(true);\n  try { rosterSheet.setHiddenGridlines(true); } catch (e) { }\n\n  // Balanced symmetrical column widths so all 10 KPI cards & table columns align edge-to-edge\n  summarySheet.setColumnWidth(1, 195);\n  for (var c = 2; c <= totalCols; c++) {\n    summarySheet.setColumnWidth(c, c === 2 ? 128 : (c === 9 ? 132 : 114));\n  }\n\n  // Full-Width Executive Column Chart aligned cleanly under the table\n  if (categories.length > 0) {\n    var chart = summarySheet.newChart()\n      .setChartType(Charts.ChartType.COLUMN)\n      .addRange(summarySheet.getRange(headerRow, 1, categories.length + 1, 2))\n      .setPosition(totalRowNum + 2, 1, 0, 0)\n      .setOption('title', title + ' — Students by Level & Program')\n      .setOption('legend', { position: 'none' })\n      .setOption('colors', ['#059669'])\n      .setOption('backgroundColor', '#FFFFFF')\n      .setOption('vAxis', { minValue: 0, format: '0', gridlines: { color: '#E2E8F0' }, textStyle: { color: '#475569' } })\n      .setOption('hAxis', { textStyle: { bold: true, color: '#0F172A', fontSize: 11 } })\n      .setOption('titleTextStyle', { color: '#064E3B', fontSize: 14, bold: true })\n      .setOption('width', 1180)\n      .setOption('height', 340)\n      .build();\n    summarySheet.insertChart(chart);\n  }\n\n  SpreadsheetApp.flush();\n  return {\n    ok: true,\n    url: ss.getUrl(),\n    id: ss.getId(),\n    title: title,\n    totalStudents: summary.totalStudents || 0\n  };\n}\n\n/**\n * Pull ALL students directly from Firebase Realtime Database and update the live sheet!\n */\nfunction syncFromFirebase() {\n  var students = fetchStudentsFromFirebase_();\n  var summary = buildSummaryFromStudents_(students, { branch: 'all', day: 'all' });\n  return updateLiveSpreadsheet_(summary, { title: DEFAULT_SHEET_TITLE, includeStudentList: true });\n}\n\nfunction doGet(e) {\n  try {\n    var result = syncFromFirebase();\n    return ContentService.createTextOutput(JSON.stringify(result))\n      .setMimeType(ContentService.MimeType.JSON);\n  } catch (err) {\n    return ContentService.createTextOutput(JSON.stringify({\n      ok: false,\n      error: String(err && err.message ? err.message : err)\n    })).setMimeType(ContentService.MimeType.JSON);\n  }\n}\n\nfunction doPost(e) {\n  try {\n    var payload = (e && e.postData && e.postData.contents) ? JSON.parse(e.postData.contents) : {};\n    var summary = payload.summary;\n    // Always prefer fresh Firebase data when requested or when summary is missing\n    if (!summary || payload.syncFromFirebase === true) {\n      var students = fetchStudentsFromFirebase_();\n      summary = buildSummaryFromStudents_(students, (summary && summary.filters) || { branch: 'all', day: 'all' });\n    }\n    var result = updateLiveSpreadsheet_(summary, {\n      title: payload.title || DEFAULT_SHEET_TITLE,\n      sheetId: payload.sheetId || LIVE_SHEET_ID,\n      dateStr: payload.dateStr,\n      includeStudentList: payload.includeStudentList !== false\n    });\n    return ContentService.createTextOutput(JSON.stringify(result))\n      .setMimeType(ContentService.MimeType.JSON);\n  } catch (err) {\n    return ContentService.createTextOutput(JSON.stringify({\n      ok: false,\n      error: String(err && err.message ? err.message : err)\n    })).setMimeType(ContentService.MimeType.JSON);\n  }\n}\n";
  }

  // Build richly styled HTML tables specifically for Google Sheets clipboard paste (preserves colors, borders, bold, alignment!)
  buildProfessionalGoogleSheetsHtml(summary, options = {}) {
    const includeStudentList = options.includeStudentList !== false;
    const title = 'បញ្ជីឈ្មោះសិស្ស';
    const todayStr = new Date().toISOString().split('T')[0];
    const branchLabel = summary.filters.branch === 'all' ? 'All Branches' : summary.filters.branch;
    const dayLabel = summary.filters.day === 'all' ? 'All Days' : summary.filters.day;

    const esc = (v) => String(v === null || v === undefined ? '' : v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const levelThemes = {
      'Level 01': { bg: '#E0E7FF', fg: '#3730A3' },
      'Level 02': { bg: '#CCFBF1', fg: '#0F766E' },
      'Level 03': { bg: '#ECFCCB', fg: '#3F6212' },
      'Level 04': { bg: '#FFE4E6', fg: '#BE123C' },
      'Level 05': { bg: '#FAE8FF', fg: '#86198F' },
      'Level 06': { bg: '#FFEDD5', fg: '#9A3412' },
      'AI': { bg: '#DCFCE7', fg: '#15803D' },
      '3D': { bg: '#E0F2FE', fg: '#0369A1' },
      'HTML': { bg: '#F3E8FF', fg: '#7E22CE' },
      'Python': { bg: '#FEF3C7', fg: '#B45309' }
    };

    const summaryCols = 5 + summary.branches.length;
    const totalCols = Math.max(summaryCols, includeStudentList ? 8 : summaryCols);
    const padCols = (n) => n > 0 ? `<td colspan="${n}" style="border:none;"></td>` : '';

    const summaryRowsHtml = summary.categories.map((cat, idx) => {
      const theme = levelThemes[cat.label] || { bg: '#F1F5F9', fg: '#334155' };
      const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const branchTds = summary.branches.map(b => {
        const val = cat.byBranch[b] || 0;
        return `<td style="background:${rowBg}; border:1px solid #CBD5E1; text-align:center; padding:6px 10px; font-weight:${val > 0 ? 'bold' : 'normal'}; color:${val > 0 ? '#0F172A' : '#94A3B8'};">${val}</td>`;
      }).join('');
      return `<tr>
        <td style="background:${theme.bg}; color:${theme.fg}; font-weight:bold; border:1px solid #CBD5E1; padding:6px 12px; text-align:left;">${esc(cat.label)}</td>
        <td style="background:${rowBg}; color:#0F172A; font-weight:bold; font-size:11pt; border:1px solid #CBD5E1; padding:6px 10px; text-align:center;">${cat.count}</td>
        <td style="background:${rowBg}; color:#334155; font-weight:bold; border:1px solid #CBD5E1; padding:6px 10px; text-align:center;">${cat.percentage}%</td>
        <td style="background:${rowBg}; color:#2563EB; font-weight:bold; border:1px solid #CBD5E1; padding:6px 10px; text-align:center;">${cat.saturdayCount}</td>
        <td style="background:${rowBg}; color:#DB2777; font-weight:bold; border:1px solid #CBD5E1; padding:6px 10px; text-align:center;">${cat.sundayCount}</td>
        ${branchTds}
        ${padCols(totalCols - summaryCols)}
      </tr>`;
    }).join('');

    const totalBranchTds = summary.branches.map(b =>
      `<td style="background:#D1FAE5; color:#064E3B; font-weight:bold; border:1px solid #059669; padding:8px 10px; text-align:center;">${summary.totalsByBranch[b] || 0}</td>`
    ).join('');

    let rosterSectionHtml = '';
    if (includeStudentList) {
      const orderedStudents = [];
      summary.categories.forEach(cat => {
        cat.students.forEach(s => orderedStudents.push({ student: s, normalizedLevel: cat.label }));
      });
      const rosterRowsHtml = orderedStudents.map((entry, idx) => {
        const s = entry.student;
        const theme = levelThemes[entry.normalizedLevel] || { bg: '#F1F5F9', fg: '#334155' };
        const rowBg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
        return `<tr>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 8px; text-align:center; color:#475569;">${idx + 1}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:center; font-weight:bold; color:#2563EB;">${esc(s.id || '')}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 12px; text-align:left; font-weight:bold; color:#0F172A;">${esc(s.name || '')}</td>
          <td style="background:${theme.bg}; color:${theme.fg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:center; font-weight:bold;">${esc(entry.normalizedLevel)}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:center; color:#1E293B;">${esc(s.branch || 'Funmall')}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:center; font-weight:bold; color:${(s.department || 'Saturday') === 'Sunday' ? '#DB2777' : '#2563EB'};">${esc(s.department || 'Saturday')}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:center; color:#334155;">${esc(s.session || 'Session 1')}</td>
          <td style="background:${rowBg}; border:1px solid #CBD5E1; padding:6px 10px; text-align:left; color:#475569;">${esc(s.email || '')}</td>
          ${padCols(totalCols - 8)}
        </tr>`;
      }).join('');

      rosterSectionHtml = `
        <tr><td colspan="${totalCols}" style="height:14px; border:none;"></td></tr>
        <tr>
          <td colspan="${totalCols}" style="background:#0F172A; color:#FFFFFF; font-weight:bold; font-size:13pt; padding:10px 14px; text-align:left;">
            ${title} • បញ្ជីឈ្មោះសិស្សលម្អិត (DETAILED STUDENT LIST)
          </td>
        </tr>
        <tr>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 8px; text-align:center;">No.</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Student ID</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 12px; text-align:left;">Student Name</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Level / Program</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Branch</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Schedule Day</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Session</th>
          <th style="background:#1E293B; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:left;">Email</th>
          ${padCols(totalCols - 8)}
        </tr>
        ${rosterRowsHtml}
      `;
    }

    const counts = summary.countsByLevel || {};
    const kpiCards = [
      { label: 'TOTAL STUDENTS', val: summary.totalStudents || 0, lBg: '#0F172A', lFg: '#FFFFFF', vBg: '#1E293B', vFg: '#FFFFFF' },
      { label: 'LEVEL 01', val: counts['Level 01'] || 0, lBg: '#4F46E5', lFg: '#FFFFFF', vBg: '#EEF2FF', vFg: '#3730A3' },
      { label: 'LEVEL 02', val: counts['Level 02'] || 0, lBg: '#0D9488', lFg: '#FFFFFF', vBg: '#F0FDFA', vFg: '#0F766E' },
      { label: 'LEVEL 03', val: counts['Level 03'] || 0, lBg: '#65A30D', lFg: '#FFFFFF', vBg: '#F7FEE7', vFg: '#3F6212' },
      { label: 'LEVEL 04', val: counts['Level 04'] || 0, lBg: '#E11D48', lFg: '#FFFFFF', vBg: '#FFF1F2', vFg: '#BE123C' },
      { label: 'LEVEL 05', val: counts['Level 05'] || 0, lBg: '#A21CAF', lFg: '#FFFFFF', vBg: '#FDF4FF', vFg: '#86198F' },
      { label: '3D', val: counts['3D'] || 0, lBg: '#0284C7', lFg: '#FFFFFF', vBg: '#F0F9FF', vFg: '#0369A1' },
      { label: 'AI', val: counts['AI'] || 0, lBg: '#16A34A', lFg: '#FFFFFF', vBg: '#F0FDF4', vFg: '#15803D' },
      { label: 'HTML', val: counts['HTML'] || 0, lBg: '#7C3AED', lFg: '#FFFFFF', vBg: '#F5F3FF', vFg: '#6D28D9' },
      { label: 'PYTHON', val: counts['Python'] || 0, lBg: '#D97706', lFg: '#FFFFFF', vBg: '#FFFBEB', vFg: '#B45309' }
    ];
    const kpiLabelTds = kpiCards.map(k => `<td style="background:${k.lBg}; color:${k.lFg}; font-weight:bold; font-size:9pt; border:1px solid #CBD5E1; padding:6px 8px; text-align:center;">${k.label}</td>`).join('');
    const kpiValTds = kpiCards.map(k => `<td style="background:${k.vBg}; color:${k.vFg}; font-weight:bold; font-size:16pt; border:1px solid #CBD5E1; padding:8px; text-align:center;">${k.val}</td>`).join('');

    return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body>
      <table style="border-collapse:collapse; font-family:Arial, 'Noto Sans Khmer', sans-serif; font-size:10pt;">
        <tr>
          <td colspan="${totalCols}" style="background:#064E3B; color:#FFFFFF; font-weight:bold; font-size:15pt; padding:12px 14px; text-align:left;">
            ${title} • AAA ROBOTICS ACADEMY
          </td>
        </tr>
        <tr>
          <td colspan="${totalCols}" style="background:#ECFDF5; color:#065F46; font-weight:bold; font-size:10pt; padding:7px 14px; text-align:left; border-bottom:2px solid #059669;">
            Export Date: ${esc(todayStr)} &nbsp;|&nbsp; Branch: ${esc(branchLabel)} &nbsp;|&nbsp; Schedule: ${esc(dayLabel)} &nbsp;|&nbsp; Total Students: ${summary.totalStudents}
          </td>
        </tr>
        <tr><td colspan="${totalCols}" style="height:10px; border:none;"></td></tr>
        <tr>${kpiLabelTds}${padCols(totalCols - kpiCards.length)}</tr>
        <tr>${kpiValTds}${padCols(totalCols - kpiCards.length)}</tr>
        <tr><td colspan="${totalCols}" style="height:12px; border:none;"></td></tr>
        <tr>
          <th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 12px; text-align:left;">Level / Program</th>
          <th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Total Students</th>
          <th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Share (%)</th>
          <th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Saturday</th>
          <th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">Sunday</th>
          ${summary.branches.map(b => `<th style="background:#0F172A; color:#FFFFFF; font-weight:bold; border:1px solid #334155; padding:8px 10px; text-align:center;">${esc(b)}</th>`).join('')}
          ${padCols(totalCols - summaryCols)}
        </tr>
        ${summaryRowsHtml}
        <tr>
          <td style="background:#D1FAE5; color:#064E3B; font-weight:bold; font-size:11pt; border:1px solid #059669; padding:8px 12px; text-align:left;">TOTAL ENROLLED</td>
          <td style="background:#D1FAE5; color:#064E3B; font-weight:bold; font-size:11pt; border:1px solid #059669; padding:8px 10px; text-align:center;">${summary.totalStudents}</td>
          <td style="background:#D1FAE5; color:#064E3B; font-weight:bold; font-size:11pt; border:1px solid #059669; padding:8px 10px; text-align:center;">${summary.totalStudents > 0 ? '100%' : '0%'}</td>
          <td style="background:#D1FAE5; color:#1D4ED8; font-weight:bold; font-size:11pt; border:1px solid #059669; padding:8px 10px; text-align:center;">${summary.totalSaturday}</td>
          <td style="background:#D1FAE5; color:#BE185D; font-weight:bold; font-size:11pt; border:1px solid #059669; padding:8px 10px; text-align:center;">${summary.totalSunday}</td>
          ${totalBranchTds}
          ${padCols(totalCols - summaryCols)}
        </tr>
        ${rosterSectionHtml}
      </table>
    </body></html>`;
  }

  // Pure Google Sheets Export Function (NO Excel):
  // 1) If Google Apps Script Web App URL is configured -> directly creates a styled live Google Sheet named "បញ្ជីឈ្មោះសិស្ស" & opens it!
  // 2) Otherwise -> copies richly styled HTML table to clipboard (keeps all colors/fonts/borders when pasted into Google Sheets) & opens Google Sheets!
  async exportStudentLevelCountGoogleSheet(options = {}) {
    const mode = options.mode || 'google_sheets'; // 'google_sheets' | 'copy'
    const title = 'បញ្ជីឈ្មោះសិស្ស';
    const summary = this.getStudentLevelSummary({
      branch: options.branch || 'all',
      day: options.day || 'all'
    });
    const includeStudentList = options.includeStudentList !== false;
    const rows = this.buildStudentLevelSheetRows(summary, { includeStudentList });
    const { tsv } = this.serializeSheetRows(rows);
    const richHtml = this.buildProfessionalGoogleSheetsHtml(summary, { includeStudentList });

    const copyRichToClipboard = async () => {
      // Method A: Modern Async Clipboard API with BOTH text/html (preserves all colors & styles in Google Sheets!) and text/plain
      try {
        if (navigator.clipboard && navigator.clipboard.write && typeof ClipboardItem !== 'undefined') {
          const item = new ClipboardItem({
            'text/html': new Blob([richHtml], { type: 'text/html' }),
            'text/plain': new Blob([tsv], { type: 'text/plain' })
          });
          await navigator.clipboard.write([item]);
          return { copied: true, rich: true };
        }
      } catch (e) {
        console.warn('Rich ClipboardItem fallback:', e);
      }

      // Method B: Offscreen rich HTML selection copy (keeps styling in Google Sheets!)
      try {
        const holder = document.createElement('div');
        holder.innerHTML = richHtml;
        holder.style.position = 'fixed';
        holder.style.left = '-99999px';
        holder.style.top = '0';
        holder.style.opacity = '0';
        document.body.appendChild(holder);
        const range = document.createRange();
        range.selectNodeContents(holder);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        const ok = document.execCommand('copy');
        sel.removeAllRanges();
        document.body.removeChild(holder);
        if (ok) return { copied: true, rich: true };
      } catch (e) {
        console.warn('Rich HTML execCommand fallback:', e);
      }

      // Method C: Plain TSV fallback
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(tsv);
          return { copied: true, rich: false };
        }
      } catch (e) {
        return { copied: false, rich: false };
      }
      return { copied: false, rich: false };
    };

    if (mode === 'copy') {
      const clip = await copyRichToClipboard();
      return {
        success: true,
        mode,
        method: 'rich_clipboard',
        title,
        summary,
        clipboardCopied: clip.copied,
        richHtmlCopied: clip.rich,
        openedGoogleSheets: false
      };
    }

    // Check if user configured Google Apps Script Web App URL for 1-click direct live Google Sheet creation
    const gsSettings = this.getGoogleSheetsSettings();
    const webAppUrl = (options.webAppUrl || (gsSettings && gsSettings.webAppUrl) || '').trim();

    const liveSheetUrl = (options.liveSheetUrl || (gsSettings && gsSettings.liveSheetUrl) || 'https://docs.google.com/spreadsheets/d/1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw/edit').trim();

    if (webAppUrl && /^https:\/\/script\.google\.com\/macros\/s\//i.test(webAppUrl)) {
      // Open tab synchronously inside click gesture so popup blocker allows it
      const sheetWin = window.open('', '_blank');
      if (sheetWin && sheetWin.document) {
        sheetWin.document.write(
          `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${title}</title></head>` +
          `<body style="margin:0; font-family:Inter,Arial,sans-serif; background:#0f172a; color:#f8fafc; display:flex; align-items:center; justify-content:center; min-height:100vh;">` +
          `<div style="text-align:center; padding:2rem; background:#1e293b; border-radius:16px; border:1px solid #334155; max-width:420px;">` +
          `<div style="font-size:2rem; margin-bottom:0.75rem;">📊</div>` +
          `<h2 style="margin:0 0 0.5rem 0; color:#34d399;">Updating Live Google Sheet...</h2>` +
          `<p style="margin:0; color:#cbd5e1; font-size:0.95rem;">Syncing all <strong>${summary.totalStudents} students</strong> into <strong>${title}</strong>...</p>` +
          `</div></body></html>`
        );
      }

      const compactSummary = this.buildCompactSheetSummary(summary);
      const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timeoutId = controller ? setTimeout(() => controller.abort(), 12000) : null;

      try {
        const res = await fetch(webAppUrl, {
          method: 'POST',
          redirect: 'follow',
          signal: controller ? controller.signal : undefined,
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            title,
            sheetId: '1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw',
            dateStr: new Date().toISOString().split('T')[0],
            includeStudentList,
            summary: compactSummary
          })
        });
        if (timeoutId) clearTimeout(timeoutId);
        const rawText = await res.text();
        let data = null;
        try { data = JSON.parse(rawText); } catch (e) { }
        if (data && data.ok && data.url) {
          if (sheetWin && !sheetWin.closed) {
            sheetWin.location.href = data.url;
          } else {
            window.open(data.url, '_blank', 'noopener');
          }
          return {
            success: true,
            mode,
            method: 'google_apps_script',
            title,
            sheetUrl: data.url,
            summary,
            openedGoogleSheets: true
          };
        } else {
          throw new Error((data && data.error) || 'Apps Script access must be set to "Anyone"');
        }
      } catch (err) {
        if (timeoutId) clearTimeout(timeoutId);
        console.error('[Google Sheets Apps Script Error]', err);
        // Always redirect the ALREADY-OPEN tab directly to the live Google Sheet (never blocked by popup blocker & never stuck on about:blank!)
        let opened = false;
        if (sheetWin && !sheetWin.closed) {
          sheetWin.location.href = liveSheetUrl;
          opened = true;
        } else {
          const win = window.open(liveSheetUrl, '_blank', 'noopener');
          opened = Boolean(win);
        }
        const clip = await copyRichToClipboard();
        return {
          success: true,
          mode,
          method: 'live_google_sheet',
          sheetUrl: liveSheetUrl,
          error: err.message,
          title,
          summary,
          clipboardCopied: clip.copied,
          richHtmlCopied: clip.rich,
          openedGoogleSheets: opened
        };
      }
    }

    // Open live pre-designed Google Sheet (បញ្ជីឈ្មោះសិស្ស with Level 01-06, 3D, AI, HTML, formulas & chart)
    const win = window.open(liveSheetUrl, '_blank', 'noopener');
    const clip = await copyRichToClipboard();
    return {
      success: true,
      mode,
      method: 'live_google_sheet',
      sheetUrl: liveSheetUrl,
      title,
      summary,
      clipboardCopied: clip.copied,
      richHtmlCopied: clip.rich,
      openedGoogleSheets: Boolean(win)
    };
  }

  // Telegram Bot Settings Management
  getTelegramSettings() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) {
        const parsed = JSON.parse(stored);
        return parsed.telegram || { enabled: false, botToken: '', chatId: '' };
      }
    } catch (e) {
      console.error('Error loading Telegram settings:', e);
    }
    return { enabled: false, botToken: '', chatId: '' };
  }

  saveTelegramSettings(telegramSettings) {
    try {
      let settings = {};
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      if (stored) {
        settings = JSON.parse(stored) || {};
      }
      settings.telegram = telegramSettings;
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
      if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
        window.firebaseClient.saveAppState('system_settings', {
          preferences: settings.preferences || this.getSystemPreferences(),
          telegram: settings.telegram
        });
      }
      return { success: true };
    } catch (e) {
      console.error('Error saving Telegram settings:', e);
      return { success: false, error: e.message };
    }
  }

  // Full Backup & System Sync (Sync data across VS Code Live Server and file:/// origins)
  exportFullBackupJSON() {
    const backupData = {
      version: '2.0',
      timestamp: new Date().toISOString(),
      students: this.getStudents(),
      logs: this.getLogs(),
      deletedStudents: this.getDeletedStudents(),
      settings: JSON.parse(localStorage.getItem(STORAGE_KEYS.SETTINGS)) || {},
      matrix: JSON.parse(localStorage.getItem('face_attendance_11week')) || {}
    };

    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `Robotics_Attendance_FullBackup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  }

  importFullBackupJSON(jsonData) {
    try {
      const parsed = typeof jsonData === 'string' ? JSON.parse(jsonData) : jsonData;
      if (!parsed || (!parsed.students && !parsed.logs)) {
        return { success: false, reason: 'Invalid backup JSON file format' };
      }

      if (parsed.students && Array.isArray(parsed.students)) {
        this.persistStudentsCache(parsed.students);
        if (window.firebaseClient && typeof window.firebaseClient.restoreAllStudents === 'function') {
          window.firebaseClient.restoreAllStudents(parsed.students);
        }
        if (typeof this.scheduleGoogleSheetsAutoSync === 'function') {
          this.scheduleGoogleSheetsAutoSync(500);
        }
      }
      if (parsed.logs && Array.isArray(parsed.logs)) {
        localStorage.setItem(STORAGE_KEYS.LOGS, JSON.stringify(parsed.logs));
      }
      if (parsed.deletedStudents && Array.isArray(parsed.deletedStudents)) {
        localStorage.setItem(STORAGE_KEYS.TRASH, JSON.stringify(parsed.deletedStudents));
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(parsed.settings));
      }
      if (parsed.matrix && typeof parsed.matrix === 'object') {
        localStorage.setItem('face_attendance_11week', JSON.stringify(parsed.matrix));
      }

      return { success: true };
    } catch (e) {
      return { success: false, reason: e.message };
    }
  }

  // Calculate Term Week from Start Date to Real Calendar Date
  calculateCurrentWeek(startDateStr, totalWeeks = 11, targetDate = new Date()) {
    if (!startDateStr) return 1;
    const parts = startDateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return 1;

    const start = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    const now = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0, 0);

    const diffMs = now.getTime() - start.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays < 0) {
      return 1; // Term has not started yet
    }

    // 7 days per academic week (Day 0-6 = Week 1, Day 7-13 = Week 2, etc.)
    const week = Math.floor(diffDays / 7) + 1;
    const maxWeeks = totalWeeks || 11;
    return Math.min(Math.max(1, week), maxWeeks);
  }

  // Get date range label for a given week number
  getWeekDateRange(startDateStr, weekNum = 1) {
    if (!startDateStr) return null;
    const parts = startDateStr.split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return null;

    const pad = n => String(n).padStart(2, '0');
    const fmtIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    const fmt = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

    const start = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    const weekStart = new Date(start);
    weekStart.setDate(start.getDate() + (weekNum - 1) * 7);

    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);

    return {
      startDate: fmtIso(weekStart),
      endDate: fmtIso(weekEnd),
      label: `${fmt(weekStart)} – ${fmt(weekEnd)}`
    };
  }

  // Academic Term Control Management - Real-Date Synced
  getTermControl() {
    try {
      const defaultTerm = {
        currentTerm: 'Term 1 (2026 - AI & Robotics)',
        currentWeek: 1,
        totalWeeks: 11,
        startDate: '2026-08-01',
        endDate: '2026-10-18',
        gracePeriodMins: 15,
        status: 'active',
        autoAbsentEnabled: true,
        sessionTimes: {
          saturday: 'Open 24 Hours (00:00 - 23:59)',
          sunday: 'Open 24 Hours (00:00 - 23:59)'
        },
        termsList: [
          { id: 'TERM-1', name: 'Term 1 (2026 - AI & Robotics)', startDate: '2026-08-01', endDate: '2026-10-18', weeks: 11, status: 'active', gracePeriodMins: 15 },
          { id: 'TERM-5', name: 'Term 5 (2026)', startDate: '2026-10-25', endDate: '2027-01-10', weeks: 11, status: 'upcoming', gracePeriodMins: 15 }
        ]
      };
      const data = JSON.parse(localStorage.getItem(STORAGE_KEYS.TERM_CONTROL)) || defaultTerm;

      // Migrate legacy "Term 2 (2026 - Advanced Automation)" to "Term 5 (2026)"
      let termMigrated = false;
      if (data && data.currentTerm === 'Term 2 (2026 - Advanced Automation)') {
        data.currentTerm = 'Term 5 (2026)';
        termMigrated = true;
      }
      if (data && Array.isArray(data.termsList)) {
        data.termsList.forEach(t => {
          if (t && t.name === 'Term 2 (2026 - Advanced Automation)') {
            t.name = 'Term 5 (2026)';
            termMigrated = true;
          }
        });
      }
      if (termMigrated) {
        try {
          localStorage.setItem(STORAGE_KEYS.TERM_CONTROL, JSON.stringify(data));
        } catch (e) { }
      }

      // Ensure branchSchedules object always exists
      if (!data.branchSchedules || typeof data.branchSchedules !== 'object') {
        data.branchSchedules = {};
      }

      // Always calculate currentWeek dynamically from real calendar date
      if (data && data.startDate) {
        const baseWeek = this.calculateCurrentWeek(data.startDate, data.totalWeeks);
        const offset = (typeof data.manualWeekOffset === 'number') ? data.manualWeekOffset : 0;
        const maxWeeks = data.totalWeeks || 11;
        data.currentWeek = Math.min(Math.max(1, baseWeek + offset), maxWeeks);
        data.currentWeekRange = this.getWeekDateRange(data.startDate, data.currentWeek);
      }
      return data;
    } catch (e) {
      const fallback = {
        currentTerm: 'Term 1 (2026 - AI & Robotics)',
        currentWeek: 1,
        totalWeeks: 11,
        startDate: '2026-08-01',
        endDate: '2026-10-18',
        gracePeriodMins: 15,
        status: 'active',
        branchSchedules: {},
        termsList: []
      };
      if (fallback.startDate) {
        fallback.currentWeek = this.calculateCurrentWeek(fallback.startDate, fallback.totalWeeks);
        fallback.currentWeekRange = this.getWeekDateRange(fallback.startDate, fallback.currentWeek);
      }
      return fallback;
    }
  }

  // Compute Term End Date from Start Date and Total Weeks (e.g. 11 weeks = 77 days span)
  calculateTermEndDate(startDateStr, totalWeeks = 11) {
    if (!startDateStr) return '';
    const parts = String(startDateStr).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return '';
    const start = new Date(parts[0], parts[1] - 1, parts[2], 0, 0, 0, 0);
    const weeks = Math.max(1, parseInt(totalWeeks, 10) || 11);
    start.setDate(start.getDate() + (weeks * 7) - 1);
    const pad = n => String(n).padStart(2, '0');
    return `${start.getFullYear()}-${pad(start.getMonth() + 1)}-${pad(start.getDate())}`;
  }

  // Resolve effective Term Start Date, End Date, and Current Week for a specific branch (or default if 'all')
  getBranchTermSchedule(branchName = 'all', termData = null) {
    const td = termData || this.getTermControl();
    const totalWeeks = td.totalWeeks || 11;
    const defaultStart = td.startDate || '2026-08-01';
    const defaultEnd = td.endDate || this.calculateTermEndDate(defaultStart, totalWeeks);
    const schedules = (td && td.branchSchedules && typeof td.branchSchedules === 'object') ? td.branchSchedules : {};

    let customEntry = null;
    let matchedKey = null;
    if (branchName && String(branchName).toLowerCase() !== 'all') {
      const targetLower = String(branchName).trim().toLowerCase();
      for (const [k, v] of Object.entries(schedules)) {
        if (String(k).trim().toLowerCase() === targetLower && v && v.startDate) {
          customEntry = v;
          matchedKey = k;
          break;
        }
      }
    }

    const startDate = (customEntry && customEntry.startDate) ? customEntry.startDate : defaultStart;
    const endDate = (customEntry && customEntry.endDate)
      ? customEntry.endDate
      : (customEntry ? this.calculateTermEndDate(startDate, totalWeeks) : defaultEnd);
    const baseWeek = this.calculateCurrentWeek(startDate, totalWeeks);
    const offset = (typeof td.manualWeekOffset === 'number') ? td.manualWeekOffset : 0;
    const currentWeek = Math.min(Math.max(1, baseWeek + offset), totalWeeks);
    const currentWeekRange = this.getWeekDateRange(startDate, currentWeek);

    return {
      branch: matchedKey || branchName || 'all',
      startDate,
      endDate,
      totalWeeks,
      currentWeek,
      currentWeekRange,
      isCustom: !!customEntry
    };
  }

  // Save or clear a custom Term Start Date for a specific branch (synced to Firebase RTDB)
  saveBranchTermStartDate(branchName, startDateStr, endDateStr = null) {
    if (!branchName || String(branchName).toLowerCase() === 'all') return null;
    const cleanBranch = String(branchName).trim();
    const current = this.getTermControl();
    const schedules = { ...(current.branchSchedules || {}) };

    // Remove any case-variant key first
    for (const k of Object.keys(schedules)) {
      if (k.trim().toLowerCase() === cleanBranch.toLowerCase()) {
        delete schedules[k];
      }
    }

    const cleanStart = String(startDateStr || '').trim();
    const totalWeeks = current.totalWeeks || 11;
    if (cleanStart && cleanStart !== current.startDate) {
      const computedEnd = (endDateStr && String(endDateStr).trim()) || this.calculateTermEndDate(cleanStart, totalWeeks);
      schedules[cleanBranch] = {
        startDate: cleanStart,
        endDate: computedEnd
      };
    }

    const updatedTermsList = Array.isArray(current.termsList)
      ? current.termsList.map(t => {
        if (t && (t.name === current.currentTerm || t.status === 'active')) {
          return { ...t, branchSchedules: schedules };
        }
        return t;
      })
      : [];

    return this.saveTermControl({
      branchSchedules: schedules,
      termsList: updatedTermsList
    });
  }

  // Clear all custom branch start dates so every branch follows the default term start date
  resetAllBranchTermDates() {
    const current = this.getTermControl();
    const updatedTermsList = Array.isArray(current.termsList)
      ? current.termsList.map(t => {
        if (t && (t.name === current.currentTerm || t.status === 'active')) {
          return { ...t, branchSchedules: {} };
        }
        return t;
      })
      : [];
    return this.saveTermControl({
      branchSchedules: {},
      termsList: updatedTermsList
    });
  }

  saveTermControl(termData) {
    const existing = this.getTermControl();
    const updated = { ...existing, ...termData };
    if (!updated.branchSchedules || typeof updated.branchSchedules !== 'object') {
      updated.branchSchedules = {};
    }
    // Keep active term in termsList synchronized with startDate, endDate, weeks, and branchSchedules
    if (Array.isArray(updated.termsList)) {
      updated.termsList = updated.termsList.map(t => {
        if (t && (t.name === updated.currentTerm || t.status === 'active')) {
          return {
            ...t,
            name: updated.currentTerm || t.name,
            startDate: updated.startDate || t.startDate,
            endDate: updated.endDate || t.endDate,
            weeks: updated.totalWeeks || t.weeks || 11,
            branchSchedules: updated.branchSchedules || t.branchSchedules || {}
          };
        }
        return t;
      });
    }
    localStorage.setItem(STORAGE_KEYS.TERM_CONTROL, JSON.stringify(updated));
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('term_control', updated);
    }
    if (window.firebaseClient && window.firebaseClient.db) {
      try {
        window.firebaseClient.db.ref('term_control').set(updated);
      } catch (e) { }
    }
    return updated;
  }

  advanceTermWeek() {
    const current = this.getTermControl();
    if (current.currentWeek < current.totalWeeks) {
      current.manualWeekOffset = (current.manualWeekOffset || 0) + 1;
      this.saveTermControl(current);
      return { success: true, week: current.currentWeek };
    }
    return { success: false, reason: 'Already at final week of term.' };
  }

  syncTermWeekWithRealDate() {
    const current = this.getTermControl();
    current.manualWeekOffset = 0;
    current.currentWeek = this.calculateCurrentWeek(current.startDate, current.totalWeeks);
    this.saveTermControl(current);
    return { success: true, week: current.currentWeek };
  }

  setActiveTerm(termId) {
    const current = this.getTermControl();
    if (current.termsList) {
      const selected = current.termsList.find(t => t.id === termId || t.name === termId);
      if (selected) {
        current.currentTerm = selected.name;
        current.startDate = selected.startDate;
        current.endDate = selected.endDate;
        current.totalWeeks = selected.weeks || 11;
        current.manualWeekOffset = 0;
        current.currentWeek = this.calculateCurrentWeek(selected.startDate, selected.weeks || 11);
        current.status = 'active';
        current.branchSchedules = (selected.branchSchedules && typeof selected.branchSchedules === 'object')
          ? { ...selected.branchSchedules }
          : {};
        current.termsList = current.termsList.map(t => ({
          ...t,
          status: (t.id === termId || t.name === termId) ? 'active' : 'completed'
        }));
        this.saveTermControl(current);
        return { success: true, term: selected };
      }
    }
    return { success: false, reason: 'Term not found.' };
  }

  deleteTerm(termId) {
    const current = this.getTermControl();
    const list = Array.isArray(current.termsList) ? [...current.termsList] : [];
    const idx = list.findIndex(t => t && (t.id === termId || t.name === termId));
    if (idx < 0) {
      return { success: false, reason: 'Term not found.' };
    }
    if (list.length <= 1) {
      return { success: false, reason: 'At least one academic term must remain in the system.' };
    }

    const removed = list[idx];
    const wasActive = removed.name === current.currentTerm || removed.status === 'active';
    list.splice(idx, 1);

    if (wasActive && list.length > 0) {
      const nextActive = list[0];
      current.currentTerm = nextActive.name;
      current.startDate = nextActive.startDate;
      current.endDate = nextActive.endDate;
      current.totalWeeks = nextActive.weeks || 11;
      current.manualWeekOffset = 0;
      current.currentWeek = this.calculateCurrentWeek(nextActive.startDate, nextActive.weeks || 11);
      current.status = 'active';
      current.branchSchedules = (nextActive.branchSchedules && typeof nextActive.branchSchedules === 'object')
        ? { ...nextActive.branchSchedules }
        : {};
      current.termsList = list.map((t, i) => ({
        ...t,
        status: i === 0 ? 'active' : 'completed'
      }));
    } else {
      current.termsList = list;
    }

    this.saveTermControl(current);
    return { success: true, removed, wasActive, nextActive: wasActive ? current.termsList[0] : null };
  }

  // Examinations & Assessments Management (Final Exam Only)
  getExams() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.EXAMS);
      if (raw !== null) {
        const stored = JSON.parse(raw);
        if (Array.isArray(stored)) {
          // Exclude any legacy mid-term exam, and NEVER resurrect deleted exams when the list is empty []
          const filtered = stored.filter(e => e && e.id !== 'EXAM-001' && !String(e.name || '').toLowerCase().includes('mid-term'));
          if (filtered.length !== stored.length) {
            localStorage.setItem(STORAGE_KEYS.EXAMS, JSON.stringify(filtered));
            if (window.firebaseClient && typeof window.firebaseClient.deleteExam === 'function') {
              window.firebaseClient.deleteExam('EXAM-001');
            }
          }
          return filtered;
        }
      }
      return [];
    } catch (e) {
      return [];
    }
  }

  saveExam(examData) {
    let exams = this.getExams();
    const existingIdx = exams.findIndex(e => String(e.id) === String(examData.id));
    if (existingIdx >= 0) {
      exams[existingIdx] = { ...exams[existingIdx], ...examData };
    } else {
      exams.unshift(examData);
    }
    this.safeSetItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
    if (window.firebaseClient && typeof window.firebaseClient.saveExam === 'function') {
      window.firebaseClient.saveExam(examData);
    }
    return examData;
  }

  deleteExam(examId) {
    if (!examId) return false;
    const targetId = String(examId).trim();
    let exams = this.getExams();
    exams = exams.filter(e => String(e.id || '').trim() !== targetId);
    this.safeSetItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
    if (window.firebaseClient && typeof window.firebaseClient.deleteExam === 'function') {
      window.firebaseClient.deleteExam(targetId);
    }
    return true;
  }

  saveGrades(examId, gradesMap) {
    let exams = this.getExams();
    const exam = exams.find(e => e.id === examId);
    if (exam) {
      exam.grades = { ...(exam.grades || {}), ...gradesMap };
      this.safeSetItem(STORAGE_KEYS.EXAMS, JSON.stringify(exams));
      if (window.firebaseClient && typeof window.firebaseClient.saveGrades === 'function') {
        window.firebaseClient.saveGrades(examId, exam.grades);
      }
      return { success: true, exam };
    }
    return { success: false, reason: 'Exam not found.' };
  }

  // Course Curriculum & 11-Session Lesson Management
  getCourses() {
    const defaultCourses = {
      levels: [
        {
          id: 'level-1',
          levelNumber: 1,
          name: 'Level 1: Foundations of Robotics & Coding',
          description: 'Introductory mechanics, electronics, block programming, and sensor basics.',
          sessions: [
            { session: 1, title: 'Welcome & Introduction to Robotics', link: 'https://www.canva.com', notes: 'Introductory presentation slides' },
            { session: 2, title: 'Electronic Components & Circuits', link: '', notes: '' },
            { session: 3, title: 'Sensors & Input Signals', link: '', notes: '' },
            { session: 4, title: 'Motors & Actuators Mechanism', link: '', notes: '' },
            { session: 5, title: 'Block-Based Programming Basics', link: '', notes: '' },
            { session: 6, title: 'Logic Control & Conditionals', link: '', notes: '' },
            { session: 7, title: 'Loops & Repeat Automation', link: '', notes: '' },
            { session: 8, title: 'Robotics Obstacle Detection', link: '', notes: '' },
            { session: 9, title: 'Line Tracking Bot Assembly', link: '', notes: '' },
            { session: 10, title: 'Troubleshooting & Code Optimization', link: '', notes: '' },
            { session: 11, title: 'Final Project Showcase & Certificate', link: '', notes: '' }
          ]
        },
        {
          id: 'level-2',
          levelNumber: 2,
          name: 'Level 2: Microcontrollers & Sensor Systems',
          description: 'Arduino microcontrollers, sensor integration, and C++ algorithm development.',
          sessions: [
            { session: 1, title: 'Microcontroller Architecture & Arduino Setup', link: '', notes: '' },
            { session: 2, title: 'Digital & Analog Pin Operations', link: '', notes: '' },
            { session: 3, title: 'Ultrasonic & Infrared Sensor Integration', link: '', notes: '' },
            { session: 4, title: 'PWM Motor Driver & Speed Control', link: '', notes: '' },
            { session: 5, title: 'Serial Monitor & Debugging Techniques', link: '', notes: '' },
            { session: 6, title: 'State Machines & Complex Decision Trees', link: '', notes: '' },
            { session: 7, title: 'Bluetooth & Wireless Robotics Control', link: '', notes: '' },
            { session: 8, title: 'Multi-Sensor Data Fusion', link: '', notes: '' },
            { session: 9, title: 'Autonomous Navigation Algorithms', link: '', notes: '' },
            { session: 10, title: 'System Integration & Stress Testing', link: '', notes: '' },
            { session: 11, title: 'Autonomous Robot Competition & Demo', link: '', notes: '' }
          ]
        }
      ]
    };

    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.COURSES));
      if (stored && stored.levels && Array.isArray(stored.levels) && stored.levels.length > 0) {
        // Guarantee each level has exactly 11 sessions
        stored.levels.forEach(lvl => {
          if (!lvl.sessions || !Array.isArray(lvl.sessions) || lvl.sessions.length < 11) {
            const existing = lvl.sessions || [];
            const completeSessions = [];
            for (let i = 1; i <= 11; i++) {
              const found = existing.find(s => s.session === i);
              completeSessions.push(found || { session: i, title: `Session ${i} Lesson`, link: '', notes: '' });
            }
            lvl.sessions = completeSessions;
          }
        });
        return stored;
      }
      return defaultCourses;
    } catch (e) {
      return defaultCourses;
    }
  }

  saveCourses(coursesData) {
    if (!coursesData || !coursesData.levels) return;
    localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(coursesData));
    if (window.firebaseClient) {
      if (typeof window.firebaseClient.saveCourses === 'function') {
        window.firebaseClient.saveCourses(coursesData);
      } else if (window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('courses').set(coursesData);
        } catch (e) { }
      }
    }
    return coursesData;
  }

  // Pull latest course levels from cloud (Cloud Firestore, RTDB admin_profile/courses, or REST API)
  async syncCoursesFromCloud() {
    const local = this.getCourses();
    const localCount = (local && local.levels) ? local.levels.length : 0;
    let cloudData = null;

    // 1. Primary: Try Cloud Firestore (bypasses RTDB rule limits)
    if (window.firebaseClient && window.firebaseClient.firestore) {
      try {
        const doc = await window.firebaseClient.firestore.collection('courses').doc('curriculum').get();
        if (doc.exists) {
          const fsData = doc.data();
          if (fsData && Array.isArray(fsData.levels) && fsData.levels.length > 0) {
            cloudData = fsData;
            console.log(`[Storage] Pulled ${fsData.levels.length} levels from Cloud Firestore.`);
          }
        }
      } catch (fErr) {
        console.warn('[Storage] Firestore courses fetch notice:', fErr.message);
      }
    }

    // 2. Secondary: Try Firebase RTDB under admin_profile/courses
    if (!cloudData && window.firebaseClient && window.firebaseClient.db) {
      try {
        const snap = await window.firebaseClient.db.ref('admin_profile/courses').once('value');
        const data = snap.val();
        if (data && Array.isArray(data.levels) && data.levels.length > 0) {
          cloudData = data;
          console.log(`[Storage] Pulled ${data.levels.length} levels from RTDB admin_profile/courses.`);
        }
      } catch (pErr) { }
    }

    // 3. Tertiary: Try root /courses
    if (!cloudData && window.firebaseClient && window.firebaseClient.db) {
      try {
        const snap = await window.firebaseClient.db.ref('courses').once('value');
        const data = snap.val();
        if (data && Array.isArray(data.levels) && data.levels.length > 0) {
          cloudData = data;
        }
      } catch (cErr) { }
    }

    // 4. Quaternary: Try REST API
    if (!cloudData) {
      try {
        const apiBase = (typeof window !== 'undefined' && window.location.origin.includes('http'))
          ? `${window.location.origin}/api`
          : 'http://localhost:5000/api';
        const res = await fetch(`${apiBase}/courses`);
        if (res.ok) {
          const apiData = await res.json();
          if (apiData && Array.isArray(apiData.levels) && apiData.levels.length > 0) {
            cloudData = apiData;
          }
        }
      } catch (aErr) { }
    }

    // Intelligent Reconciliation:
    if (cloudData && Array.isArray(cloudData.levels)) {
      const cloudCount = cloudData.levels.length;

      if (cloudCount > localCount) {
        // Cloud has MORE levels (e.g. computer uploaded 9 levels, phone had 3) -> Adopt cloud!
        console.log(`[Storage] Adopting ${cloudCount} levels from Cloud (Local has ${localCount}).`);
        localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(cloudData));
        if (window.app && typeof window.app.onRealtimeSync === 'function') {
          window.app.onRealtimeSync('courses', cloudData);
        }
        return cloudData;
      } else if (localCount > cloudCount) {
        // Local has MORE levels (e.g. computer created 9 levels, cloud only had 2 or 3) -> Upload local to cloud!
        console.log(`[Storage] Uploading ${localCount} local levels to Cloud (Cloud only had ${cloudCount}).`);
        this.saveCourses(local);
        return local;
      } else {
        // Equal count: check if local has newer links
        const hasLocalCustomLinks = local.levels.some(l => l.sessions?.some(s => s.link));
        const hasCloudCustomLinks = cloudData.levels.some(l => l.sessions?.some(s => s.link));
        if (hasLocalCustomLinks && !hasCloudCustomLinks) {
          this.saveCourses(local);
          return local;
        } else {
          localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(cloudData));
          return cloudData;
        }
      }
    } else {
      // Cloud is empty, push local if it has levels
      if (localCount > 0) {
        this.saveCourses(local);
      }
      return local;
    }
  }

  updateCourseLevel(levelId, updatedData) {
    const data = this.getCourses();
    const lvlIdx = data.levels.findIndex(l => l.id === levelId);
    if (lvlIdx >= 0) {
      data.levels[lvlIdx] = { ...data.levels[lvlIdx], ...updatedData };
      this.saveCourses(data);
      return { success: true, level: data.levels[lvlIdx] };
    }
    return { success: false, reason: 'Level not found' };
  }

  addCourseLevel(levelData) {
    const data = this.getCourses();
    const nextNum = data.levels.length + 1;
    const newId = levelData.id || `level-${nextNum}`;

    // Automatically generate 11 sessions for the new level
    const sessions = [];
    for (let i = 1; i <= 11; i++) {
      sessions.push({
        session: i,
        title: `Session ${i} Lesson`,
        link: '',
        notes: ''
      });
    }

    const newLevel = {
      id: newId,
      levelNumber: nextNum,
      name: levelData.name || `Level ${nextNum}: Advanced Robotics & AI`,
      description: levelData.description || 'Specialized curriculum and hands-on projects.',
      sessions: sessions
    };

    data.levels.push(newLevel);
    this.saveCourses(data);
    return { success: true, level: newLevel };
  }

  deleteCourseLevel(levelId) {
    const data = this.getCourses();
    if (data.levels.length <= 1) {
      return { success: false, reason: 'Cannot delete the only remaining level.' };
    }
    data.levels = data.levels.filter(l => l.id !== levelId);
    this.saveCourses(data);
    return { success: true };
  }

  // ==========================================================================
  // CLASS SESSION LOGBOOK MANAGEMENT
  // ==========================================================================

  getLogbookEntries() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.LOGBOOK));
      if (Array.isArray(stored) && stored.length > 0) {
        return stored;
      }
    } catch (e) {
      console.warn('[Storage] Error reading logbook from localStorage:', e);
    }
    // Fallback to default entries and save
    this.saveLogbookEntries(DEFAULT_LOGBOOK_ENTRIES);
    return DEFAULT_LOGBOOK_ENTRIES;
  }

  saveLogbookEntries(entries) {
    if (!Array.isArray(entries)) entries = [];
    try {
      localStorage.setItem(STORAGE_KEYS.LOGBOOK, JSON.stringify(entries));
    } catch (e) {
      console.error('[Storage] Error saving logbook to localStorage:', e);
    }

    // 1. Sync to Cloud Firestore (primary persistent multi-device database) + REST API
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('class_logbook', { entries });
    }
    fetch('/api/logbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(entries)
    }).catch(err => console.warn('[Storage] Background /api/logbook sync notice:', err.message));

    // 2. Dispatch storage event for front-end listeners
    window.dispatchEvent(new CustomEvent('logbook-updated', { detail: entries }));
    return entries;
  }

  addLogbookEntry(entry) {
    const entries = this.getLogbookEntries();
    if (!entry.id) {
      entry.id = 'log-' + Date.now();
    }
    if (!entry.createdAt) {
      entry.createdAt = new Date().toISOString();
    }
    entries.unshift(entry);
    this.saveLogbookEntries(entries);
    return { success: true, entry: entry };
  }

  updateLogbookEntry(id, updatedFields) {
    const entries = this.getLogbookEntries();
    const index = entries.findIndex(e => String(e.id) === String(id));
    if (index === -1) {
      return { success: false, reason: 'Logbook entry not found.' };
    }
    entries[index] = {
      ...entries[index],
      ...updatedFields,
      updatedAt: new Date().toISOString()
    };
    this.saveLogbookEntries(entries);
    return { success: true, entry: entries[index] };
  }

  deleteLogbookEntry(id) {
    let entries = this.getLogbookEntries();
    const initialLen = entries.length;
    entries = entries.filter(e => String(e.id) !== String(id));
    if (entries.length === initialLen) {
      return { success: false, reason: 'Logbook entry not found.' };
    }
    this.saveLogbookEntries(entries);
    return { success: true };
  }

  async syncLogbookFromCloud() {
    try {
      const res = await fetch('/api/logbook');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          localStorage.setItem(STORAGE_KEYS.LOGBOOK, JSON.stringify(data));
          return data;
        }
      }
    } catch (e) {
      console.warn('[Storage] Logbook cloud sync fallback:', e);
    }
    return this.getLogbookEntries();
  }

  // ==========================================================================
  // INDIVIDUAL STUDENT LOGBOOK (1-Student-by-1-Student)
  // ==========================================================================

  getAllStudentLogbooks() {
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEYS.STUDENT_LOGBOOK));
      if (stored && typeof stored === 'object') {
        return stored;
      }
    } catch (e) {
      console.warn('[Storage] Error reading student logbook from localStorage:', e);
    }
    // Fallback to default seed student logbooks
    this.saveAllStudentLogbooks(DEFAULT_STUDENT_LOGBOOK);
    return DEFAULT_STUDENT_LOGBOOK;
  }

  saveAllStudentLogbooks(data) {
    if (!data || typeof data !== 'object') data = {};
    try {
      localStorage.setItem(STORAGE_KEYS.STUDENT_LOGBOOK, JSON.stringify(data));
    } catch (e) {
      console.error('[Storage] Error saving student logbook to localStorage:', e);
    }

    // Sync to Cloud Firestore (primary persistent multi-device database) + REST API
    if (window.firebaseClient && typeof window.firebaseClient.saveAppState === 'function') {
      window.firebaseClient.saveAppState('student_logbook', { records: data });
    }
    fetch('/api/student-logbook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    }).catch(err => console.warn('[Storage] Background /api/student-logbook sync notice:', err.message));

    window.dispatchEvent(new CustomEvent('student-logbook-updated', { detail: data }));
    return data;
  }

  getStudentLogbook(studentId) {
    if (!studentId) return [];
    const all = this.getAllStudentLogbooks();
    const cleanId = String(studentId).trim().toUpperCase();
    return all[cleanId] || all[studentId] || [];
  }

  saveStudentLogbook(studentId, sessionsList) {
    if (!studentId) return { success: false, reason: 'Missing Student ID' };
    const all = this.getAllStudentLogbooks();
    const cleanId = String(studentId).trim().toUpperCase();
    all[cleanId] = Array.isArray(sessionsList) ? sessionsList : [];
    this.saveAllStudentLogbooks(all);
    return { success: true, sessions: all[cleanId] };
  }

  upsertStudentSessionLog(studentId, sessionData) {
    if (!studentId) return { success: false, reason: 'Missing Student ID' };
    const sessions = this.getStudentLogbook(studentId);
    const sessionNum = parseInt(sessionData.sessionNumber, 10) || 1;

    const existingIndex = sessions.findIndex(s => s.sessionNumber === sessionNum);
    const payload = {
      sessionNumber: sessionNum,
      date: sessionData.date || new Date().toISOString().split('T')[0],
      lessonTopic: sessionData.lessonTopic || `Session ${sessionNum} Lesson`,
      attendanceStatus: sessionData.attendanceStatus || 'present',
      rating: parseInt(sessionData.rating, 10) || 5,
      projectBuilt: sessionData.projectBuilt || '',
      homeworkStatus: sessionData.homeworkStatus || 'completed',
      remarks: sessionData.remarks || '',
      teacher: sessionData.teacher || 'Lead Instructor',
      updatedAt: new Date().toISOString()
    };

    if (existingIndex >= 0) {
      sessions[existingIndex] = { ...sessions[existingIndex], ...payload };
    } else {
      sessions.push(payload);
    }

    // Sort sessions in ascending order (1 to 11)
    sessions.sort((a, b) => a.sessionNumber - b.sessionNumber);

    this.saveStudentLogbook(studentId, sessions);
    return { success: true, session: payload };
  }

  deleteStudentSessionLog(studentId, sessionNumber) {
    if (!studentId) return { success: false };
    let sessions = this.getStudentLogbook(studentId);
    const num = parseInt(sessionNumber, 10);
    sessions = sessions.filter(s => s.sessionNumber !== num);
    this.saveStudentLogbook(studentId, sessions);
    return { success: true };
  }

  async syncStudentLogbookFromCloud() {
    try {
      const res = await fetch('/api/student-logbook');
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data === 'object' && Object.keys(data).length > 0) {
          this.safeSetItem(STORAGE_KEYS.STUDENT_LOGBOOK, JSON.stringify(data));
          return data;
        }
      }
    } catch (e) {
      console.warn('[Storage] Student logbook cloud sync notice:', e);
    }
    return this.getAllStudentLogbooks();
  }

  // =========================================================================
  // TEACHER PORTFOLIO STORAGE & REALTIME CLOUD SYNC
  // =========================================================================

  getTeacherPortfolios() {
    try {
      if (this._teacherPortfoliosCache && typeof this._teacherPortfoliosCache === 'object') {
        return { ...this._teacherPortfoliosCache };
      }
      const raw = localStorage.getItem(STORAGE_KEYS.TEACHER_PORTFOLIOS);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          this._teacherPortfoliosCache = parsed;
          return { ...parsed };
        }
      }
    } catch (e) { }
    return {};
  }

  buildDefaultTeacherPortfolio(teacherKey) {
    const cleanKey = String(teacherKey || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '') || 'lunraksa';
    const admins = this.getUniqueAdmins ? this.getUniqueAdmins() : this.getAdmins();
    const matched = admins.find(a => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return u === cleanKey || n === cleanKey || (Array.isArray(a.aliases) && a.aliases.includes(cleanKey));
    }) || null;

    if (cleanKey === 'lunraksa' || cleanKey === 'raksa') {
      const photo = (matched && this.isValidAdminPhoto(matched.photo)) ? matched.photo : 'assets/lun_raksa.jpg';
      return {
        key: 'lunraksa',
        firstName: 'Lun',
        lastName: 'RakSa',
        role: 'Computer Science Teacher',
        quote: 'Learn today, Lead tomorrow',
        email: (matched && matched.email && !matched.email.includes('robotics.edu')) ? matched.email : 'lun.raksa@aaa.edu.kh',
        phone: (matched && matched.phone) || '+855 12 345 678',
        location: 'Phnom Penh, Cambodia',
        photo,
        photoScale: 100,
        photoOffsetX: 0,
        photoOffsetY: 0,
        about: 'I am a dedicated and passionate Computer Science Teacher at AAA Academy. I believe in creating an engaging, supportive, and innovative learning environment where every student can explore, question, and grow.',
        qualifications: [
          'Bachelor of Computer Science',
          'Royal University of Phnom Penh (2015 – 2019)'
        ],
        experience: [
          'Computer Science Teacher – AAA Academy',
          'Robotics Instructor – AAA Academy',
          'STEM Education Facilitator'
        ],
        skills: [
          { name: 'Python', icon: 'python' },
          { name: 'Java', icon: 'java' },
          { name: 'Robotics', icon: 'robotics' },
          { name: 'Web Development', icon: 'web' }
        ],
        highlights: [
          { title: 'Robotics & AI for Kids', image: '' },
          { title: 'STEM Education', image: '' },
          { title: 'Coding & 3D Design', image: '' }
        ],
        contactText: "Let's connect! Feel free to reach out for collaboration or any inquiries.",
        contactButtonText: 'Send Message',
        contactLink: '',
        updatedAt: 0
      };
    }

    const fullName = matched ? String(matched.name || cleanKey).trim() : cleanKey;
    const toTitle = (s) => s.toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    const words = toTitle(fullName).split(/\s+/).filter(Boolean);
    const firstName = words.length > 1 ? words.slice(0, -1).join(' ') : (words[0] || 'Teacher');
    const lastName = words.length > 1 ? words[words.length - 1] : '';
    const photo = (matched && this.isValidAdminPhoto(matched.photo)) ? matched.photo : 'assets/default_robot_avatar.svg';

    return {
      key: cleanKey,
      firstName,
      lastName,
      role: (matched && matched.role && matched.role !== 'Administrator') ? matched.role : 'Robotics & STEM Teacher',
      quote: 'Inspiring young innovators every day',
      email: (matched && matched.email) || `${cleanKey}@aaa.edu.kh`,
      phone: (matched && matched.phone) || '+855 12 888 999',
      location: 'Phnom Penh, Cambodia',
      photo,
      photoScale: 100,
      photoOffsetX: 0,
      photoOffsetY: 0,
      about: `I am a dedicated Robotics & STEM Educator at AAA Academy, focused on hands-on engineering, programming, and creative problem-solving for students across all levels.`,
      qualifications: [
        'Bachelor of Computer Science / Engineering',
        'Certified STEM & Robotics Educator'
      ],
      experience: [
        'Robotics Instructor – AAA Academy',
        'STEM Education Facilitator'
      ],
      skills: [
        { name: 'Python', icon: 'python' },
        { name: 'Robotics', icon: 'robotics' },
        { name: 'Arduino / IoT', icon: 'arduino' },
        { name: 'Web Development', icon: 'web' }
      ],
      highlights: [
        { title: 'Robotics & AI for Kids', image: '' },
        { title: 'STEM Education', image: '' },
        { title: 'Coding & 3D Design', image: '' }
      ],
      contactText: "Let's connect! Feel free to reach out for collaboration or any inquiries.",
      contactButtonText: 'Send Message',
      contactLink: '',
      updatedAt: 0
    };
  }

  getTeacherPortfolio(teacherKey) {
    const cleanKey = String(teacherKey || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '') || 'lunraksa';
    const all = this.getTeacherPortfolios();
    const defaults = this.buildDefaultTeacherPortfolio(cleanKey);
    const saved = all[cleanKey];
    if (!saved || typeof saved !== 'object') return defaults;
    return {
      ...defaults,
      ...saved,
      key: cleanKey,
      qualifications: Array.isArray(saved.qualifications) ? saved.qualifications : defaults.qualifications,
      experience: Array.isArray(saved.experience) ? saved.experience : defaults.experience,
      skills: Array.isArray(saved.skills) ? saved.skills : defaults.skills,
      highlights: Array.isArray(saved.highlights) ? saved.highlights : defaults.highlights
    };
  }

  saveTeacherPortfolio(teacherKey, portfolioData) {
    const cleanKey = String(teacherKey || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '') || 'lunraksa';
    const all = this.getTeacherPortfolios();
    const record = {
      ...this.buildDefaultTeacherPortfolio(cleanKey),
      ...portfolioData,
      key: cleanKey,
      updatedAt: Date.now()
    };
    all[cleanKey] = record;
    this._teacherPortfoliosCache = all;
    this.safeSetItem(STORAGE_KEYS.TEACHER_PORTFOLIOS, JSON.stringify(all));

    if (window.firebaseClient) {
      if (typeof window.firebaseClient.saveAppState === 'function') {
        window.firebaseClient.saveAppState('teacher_portfolios', { records: all });
      }
      if (window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('admin_profile/teacher_portfolios/' + cleanKey).set(record).catch(() => { });
        } catch (e) { }
      }
    }
    return record;
  }

  deleteTeacherPortfolio(teacherKey) {
    const cleanKey = String(teacherKey || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!cleanKey) return false;
    const all = this.getTeacherPortfolios();
    delete all[cleanKey];
    this._teacherPortfoliosCache = all;
    this.safeSetItem(STORAGE_KEYS.TEACHER_PORTFOLIOS, JSON.stringify(all));
    if (window.firebaseClient) {
      if (typeof window.firebaseClient.saveAppState === 'function') {
        window.firebaseClient.saveAppState('teacher_portfolios', { records: all });
      }
      if (window.firebaseClient.db) {
        try {
          window.firebaseClient.db.ref('admin_profile/teacher_portfolios/' + cleanKey).remove().catch(() => { });
        } catch (e) { }
      }
    }
    return true;
  }
}

// Default Seed Individual Student Logbooks (1-Student-by-1-Student)
const DEFAULT_STUDENT_LOGBOOK = {
  'STU-001': [
    {
      sessionNumber: 1,
      date: '2026-08-08',
      lessonTopic: 'Welcome & Introduction to Robotics',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: 'Robotics Safety Check & Component Identification Kit',
      homeworkStatus: 'completed',
      remarks: 'Active participation. Demonstrated strong interest in mechanical engineering concepts.',
      teacher: 'LUN RAKSA',
      updatedAt: '2026-08-08T11:00:00.000Z'
    },
    {
      sessionNumber: 2,
      date: '2026-08-15',
      lessonTopic: 'Electronic Components & Circuits',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: 'Breadboard LED Circuit with Series Resistors',
      homeworkStatus: 'completed',
      remarks: 'Understood Ohm\'s Law and breadboard pin connections with zero wiring errors.',
      teacher: 'ROM PHEAKTRA',
      updatedAt: '2026-08-15T11:00:00.000Z'
    },
    {
      sessionNumber: 3,
      date: '2026-08-22',
      lessonTopic: 'Sensors & Input Signals',
      attendanceStatus: 'present',
      rating: 4,
      projectBuilt: 'Light-Dependent Resistor (LDR) Night-Light Circuit',
      homeworkStatus: 'completed',
      remarks: 'Configured analog voltage divider. Needed slight assistance calibrating threshold sensitivity.',
      teacher: 'LUN RAKSA',
      updatedAt: '2026-08-22T11:00:00.000Z'
    },
    {
      sessionNumber: 4,
      date: '2026-08-29',
      lessonTopic: 'Motors & Actuators Mechanism',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: '2-Wheel Drive DC Motor Chassis with H-Bridge Controller',
      homeworkStatus: 'completed',
      remarks: 'Outstanding assembly skills! Serey helped peer troubleshoot loose motor bracket.',
      teacher: 'LUN RAKSA',
      updatedAt: '2026-08-29T11:00:00.000Z'
    }
  ],
  'STU-002': [
    {
      sessionNumber: 1,
      date: '2026-08-08',
      lessonTopic: 'Microcontroller Architecture & Arduino Setup',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: 'Arduino Uno Setup, IDE Configuration & Blink Algorithm',
      homeworkStatus: 'completed',
      remarks: 'Dylan is very quick with coding syntax. Finished sample sketches quickly.',
      teacher: 'SEAN MONYNEATH',
      updatedAt: '2026-08-08T11:00:00.000Z'
    },
    {
      sessionNumber: 2,
      date: '2026-08-15',
      lessonTopic: 'Digital & Analog Pin Operations',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: 'Traffic Light State Machine with 3 Digital LEDs & Pushbutton',
      homeworkStatus: 'completed',
      remarks: 'Implemented debounce logic in C++ code independently. Excellent work.',
      teacher: 'SEAN MONYNEATH',
      updatedAt: '2026-08-15T11:00:00.000Z'
    },
    {
      sessionNumber: 3,
      date: '2026-08-22',
      lessonTopic: 'Ultrasonic & Infrared Sensor Integration',
      attendanceStatus: 'present',
      rating: 5,
      projectBuilt: 'Proximity Warning System with HC-SR04 & Piezo Buzzer',
      homeworkStatus: 'completed',
      remarks: 'Accurately calculated obstacle distance within 1cm precision.',
      teacher: 'CHOU KIMHUOY',
      updatedAt: '2026-08-22T11:00:00.000Z'
    }
  ]
};

// Default Seed Logbook Entries
const DEFAULT_LOGBOOK_ENTRIES = [
  {
    id: 'log-001',
    date: '2026-09-26',
    sessionTime: '08:30 AM – 10:30 AM',
    branch: 'Funmall',
    courseLevel: 'Level 1: Foundations of Robotics & Coding',
    sessionNumber: 4,
    lessonTopic: 'Motors & Actuators Mechanism',
    instructor: 'LUN RAKSA',
    assistantTeacher: 'ROM PHEAKTRA',
    roomLab: 'Robotics Lab A',
    studentsPresent: 18,
    studentsTotal: 20,
    lessonSummary: 'Explained DC motor functionality, H-bridge driver principle, and torque vs speed tradeoffs. Demonstrated pulse-width modulation (PWM) speed regulation in block programming.',
    activitiesCompleted: 'Students built a 2-wheel drive robot chassis and programmed forward, backward, pivot turns, and speed ramp-up cycles.',
    homeworkAssigned: 'Sketch a 4-wheel robot layout and review analog speed values (0-255).',
    materialsStatus: '10 TT motor pairs inspected; 1 motor gear loose - repaired on bench.',
    remarks: 'Strong student engagement. SOK SEREY and DYLAN excelled in programming smooth motor acceleration curves.',
    status: 'completed',
    createdAt: '2026-09-26T10:35:00.000Z',
    createdBy: 'lunraksa'
  },
  {
    id: 'log-002',
    date: '2026-09-27',
    sessionTime: '10:30 AM – 12:30 PM',
    branch: 'Aeon1',
    courseLevel: 'Level 2: Microcontrollers & Sensor Systems',
    sessionNumber: 3,
    lessonTopic: 'Ultrasonic & Infrared Sensor Integration',
    instructor: 'SEAN MONYNEATH',
    assistantTeacher: 'CHOU KIMHUOY',
    roomLab: 'Makerspace Studio 2',
    studentsPresent: 14,
    studentsTotal: 15,
    lessonSummary: 'Covered HC-SR04 ultrasonic sensor echo-trigger timing logic, speed of sound distance calculation, and digital obstacle threshold filtering.',
    activitiesCompleted: 'Students wired breadboards with Arduino Uno, implemented distance measurement display on serial monitor, and activated safety buzzer at <15cm obstacle proximity.',
    homeworkAssigned: 'Read chapter on PWM motor driver integration for next week\'s obstacle avoidance algorithm.',
    materialsStatus: '15 HC-SR04 sensors calibrated and returned to storage rack.',
    remarks: 'Class completed all hands-on exercises 15 minutes ahead of schedule with zero wiring errors.',
    status: 'completed',
    createdAt: '2026-09-27T12:40:00.000Z',
    createdBy: 'seanmonyneath'
  },
  {
    id: 'log-003',
    date: '2026-09-27',
    sessionTime: '01:30 PM – 03:30 PM',
    branch: 'Peng Huot',
    courseLevel: 'Level 1: Foundations of Robotics & Coding',
    sessionNumber: 5,
    lessonTopic: 'Block-Based Programming Basics',
    instructor: 'SRON SOVANNARY',
    assistantTeacher: 'UONG VOLEAK',
    roomLab: 'Innovation Room',
    studentsPresent: 12,
    studentsTotal: 12,
    lessonSummary: 'Taught conditional IF/THEN statements, sensor state evaluations, and visual flowchart mapping to robotic decision trees.',
    activitiesCompleted: 'Programmed robotic bot to navigate a mini maze by reacting to touch and light sensor input triggers.',
    homeworkAssigned: 'Create a 3-step decision flowchart on paper for automatic parking.',
    materialsStatus: 'All robotics kits intact; all battery packs recharged to 100%.',
    remarks: '100% attendance recorded. Excellent teamwork during maze navigation challenges.',
    status: 'completed',
    createdAt: '2026-09-27T15:35:00.000Z',
    createdBy: 'sronsovannary'
  }
];

window.storageManager = new StorageManager();
