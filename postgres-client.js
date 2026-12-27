/**
 * PostgreSQL API Bridge for Front-End Web Application
 * Handles API communication with server.js (http://localhost:5000/api)
 */

let PG_API_BASE = (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol))
  ? `${window.location.origin}/api`
  : 'http://localhost:5000/api';

class PostgresClient {
  constructor() {
    this.isConnected = false;
    this.checkConnection();
  }

  getAuthHeaders(extra = {}) {
    const headers = { ...extra };
    try {
      const token = sessionStorage.getItem('aaa_rbt_auth_token') || localStorage.getItem('aaa_rbt_auth_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch (e) {}
    return headers;
  }

  // Ping backend server health across current origin or local candidate ports
  async checkConnection() {
    const candidates = [];
    if (typeof window !== 'undefined' && window.location && /^https?:/i.test(window.location.protocol)) {
      candidates.push(`${window.location.origin}/api`);
    }
    candidates.push('http://localhost:5000/api', 'http://localhost:5001/api', 'http://localhost:5002/api');
    const uniqueCandidates = Array.from(new Set(candidates));

    for (const candidateUrl of uniqueCandidates) {
      try {
        const res = await fetch(`${candidateUrl}/health`, { method: 'GET', credentials: 'same-origin' });
        if (res.ok) {
          PG_API_BASE = candidateUrl;
          this.isConnected = true;
          console.log(`[PostgresClient] Connected to API server (${candidateUrl})`);
          return true;
        }
      } catch (e) {
        // try next candidate
      }
    }
    this.isConnected = false;
    console.log('[PostgresClient] Server offline. Using IndexedDB / LocalStorage fallback.');
    return false;
  }

  // Fetch all students from PostgreSQL database
  async fetchStudents() {
    try {
      const res = await fetch(`${PG_API_BASE}/students`, { credentials: 'same-origin', headers: this.getAuthHeaders() });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Fetch students failed:', e.message);
    }
    return null;
  }

  // Save student to PostgreSQL database
  async saveStudent(studentData) {
    try {
      const res = await fetch(`${PG_API_BASE}/students`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: this.getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(studentData)
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Save student failed:', e.message);
    }
    return null;
  }

  // Delete student from PostgreSQL database
  async deleteStudent(studentId) {
    try {
      const res = await fetch(`${PG_API_BASE}/students/${encodeURIComponent(studentId)}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: this.getAuthHeaders()
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Delete student failed:', e.message);
    }
    return null;
  }

  // Fetch attendance logs from PostgreSQL database
  async fetchLogs() {
    try {
      const res = await fetch(`${PG_API_BASE}/logs`, { credentials: 'same-origin', headers: this.getAuthHeaders() });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Fetch logs failed:', e.message);
    }
    return null;
  }

  // Save attendance log to PostgreSQL database
  async saveLog(logEntry) {
    try {
      const res = await fetch(`${PG_API_BASE}/logs`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: this.getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(logEntry)
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Save log failed:', e.message);
    }
    return null;
  }

  // Fetch Admin Profile from API
  async fetchProfile() {
    try {
      const res = await fetch(`${PG_API_BASE}/profile`, { credentials: 'same-origin', headers: this.getAuthHeaders() });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Fetch profile failed:', e.message);
    }
    return null;
  }

  // Save / Update Admin Profile via API
  async saveProfile(profileData) {
    try {
      const res = await fetch(`${PG_API_BASE}/profile`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: this.getAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(profileData)
      });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Save profile failed:', e.message);
    }
    return null;
  }

  // Fetch Dashboard Stats from API
  async fetchStats() {
    try {
      const res = await fetch(`${PG_API_BASE}/stats`, { credentials: 'same-origin', headers: this.getAuthHeaders() });
      if (res.ok) return await res.json();
    } catch (e) {
      console.warn('[PostgresClient] Fetch stats failed:', e.message);
    }
    return null;
  }
}

window.pgClient = new PostgresClient();
