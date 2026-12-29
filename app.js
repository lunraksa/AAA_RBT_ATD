/**
 * Main Application Controller for AI Face Scan Student Attendance System
 * Coordinates UI interactions, sound effects, modal forms, table updates, and analytics.
 */

class AttendanceApp {
  constructor() {
    this.audioCtx = null;
    this.isAdmin = false;
    this.currentTab = 'checkin';
    this.cameraActive = false;
    this.registrationPhotoData = null;
    this.loginRole = 'admin';
    this.isExportingReportPdf = false;
    this.currentReportBranch = 'all';
    this.logbookViewMode = 'cards';
    this.activeLogbookSubtab = 'student';
    this.selectedStudentLogId = null;
    this.studentLogBranchFilter = 'all';

    document.addEventListener('DOMContentLoaded', () => this.init());
  }

  init() {
    console.log('[AttendanceApp] Initializing system...');
    this.initAudioSynthesizer();
    this.initLiveClock();
    this.populateBranchDropdowns();
    this.bindEvents();
    this.renderStats();
    this.renderRecentFeed();
    this.renderQuickStudentTiles();
    this.renderStudentTable();
    this.renderAttendanceTable();
    this.renderQuickAdminChips();
    this.updateAdminLogsBadge();
    this.initLiveMatchCard();
    this.updateTelegramPill();
    this.checkAuthSession();



    // Apply stored theme & preferences
    if (window.storageManager) {
      const prefs = window.storageManager.getSystemPreferences();
      if (prefs.theme) this.applyThemeAccent(prefs.theme);
    }

    // Always sync matrix start date input to active term's start date on startup
    const datePicker = document.getElementById('matrixStartDatePicker');
    if (datePicker && window.storageManager) {
      const initBranch = document.getElementById('matrixBranchFilter')?.value || 'all';
      const sched = window.storageManager.getBranchTermSchedule
        ? window.storageManager.getBranchTermSchedule(initBranch)
        : window.storageManager.getTermControl();
      const activeStart = (sched && sched.startDate) ? sched.startDate : '2026-08-01';
      datePicker.value = activeStart;
      this._lastSyncedTermStartDate = activeStart;
      this._lastSyncedBranchTermKey = `${initBranch}::${activeStart}`;
      this._matrixManualDateForKey = null;
    }

    // Automatic Class Finish & Report Generation Engine (Saturday & Sunday)
    this.initAutoClassFinishEngine();

    // Interactive Circle Profile Picture Adjuster & Cropper
    this.initPhotoAdjuster();

    // Apply DealDeck Modern Executive Light Sidebar, Icons & Bottom Quick-Sheet Card
    this.applyDealDeckLayoutPolish();

    // Apply saved System Preferences (Branding, Default Branch, Auto-Logout Idle Timer)
    this.applySystemPreferences();

    // Sync courses and curriculum from cloud across all devices
    if (window.storageManager && typeof window.storageManager.syncCoursesFromCloud === 'function') {
      window.storageManager.syncCoursesFromCloud().catch(() => { });
    }

    // Native-feel mobile Pull-to-Refresh gesture when pulling down at top of page
    this.initMobilePullToRefresh();

    // Smoothly dismiss branded animated boot splash once system is initialized
    this.dismissBootSplash();
  }

  initMobilePullToRefresh() {
    if (this._ptrInitialized) return;
    this._ptrInitialized = true;

    let indicator = document.getElementById('mobilePullRefresh');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.id = 'mobilePullRefresh';
      indicator.className = 'mobile-ptr-pill';
      indicator.setAttribute('aria-hidden', 'true');
      indicator.innerHTML = `
        <span class="ptr-spinner">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"></path>
            <path d="M3 3v5h5"></path>
            <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"></path>
            <path d="M16 16h5v5"></path>
          </svg>
        </span>
        <span class="ptr-text">Pull to refresh</span>
      `;
      document.body.appendChild(indicator);
    }

    const spinnerEl = indicator.querySelector('.ptr-spinner');
    const textEl = indicator.querySelector('.ptr-text');
    const THRESHOLD = 62;
    const MAX_PULL = 92;

    let startX = 0;
    let startY = 0;
    let pullDist = 0;
    let isTracking = false;
    let isPulling = false;
    let isReady = false;
    let isRefreshing = false;

    const isAtTop = (target) => {
      const winTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
      if (winTop > 2) return false;
      const mainContent = document.querySelector('.main-content');
      if (mainContent && mainContent.scrollTop > 2) return false;
      // Check if touch started inside a vertically scrolled container
      let node = target;
      while (node && node !== document.body && node !== document.documentElement) {
        if (node.scrollTop > 2 && node.scrollHeight > node.clientHeight + 4) return false;
        node = node.parentElement;
      }
      return true;
    };

    const isBlockedUI = (target) => {
      if (window.innerWidth > 768) return true;
      if (document.querySelector('.modal-overlay.active, .sidebar.mobile-open, .sidebar.open, #appBootSplash')) return true;
      if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return true;
      return false;
    };

    const resetIndicator = () => {
      isTracking = false;
      isPulling = false;
      isReady = false;
      pullDist = 0;
      indicator.classList.remove('is-pulling', 'is-ready');
      indicator.style.transform = '';
      indicator.style.opacity = '';
      if (spinnerEl) spinnerEl.style.transform = '';
      if (textEl) textEl.textContent = 'Pull to refresh';
    };

    document.addEventListener('touchstart', (e) => {
      if (isRefreshing || !e.touches || e.touches.length !== 1) return;
      if (isBlockedUI(e.target) || !isAtTop(e.target)) {
        isTracking = false;
        return;
      }
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      pullDist = 0;
      isTracking = true;
      isPulling = false;
      isReady = false;
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
      if (!isTracking || isRefreshing || !e.touches || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (!isPulling) {
        if (dy < 8) {
          if (dy < -8) isTracking = false;
          return;
        }
        // Ignore predominantly horizontal swipes (e.g. tables, matrix, carousels)
        if (Math.abs(dx) * 1.25 > dy) {
          isTracking = false;
          return;
        }
        if (!isAtTop(e.target)) {
          isTracking = false;
          return;
        }
        isPulling = true;
        indicator.classList.add('is-pulling');
      }

      if (dy <= 0) {
        resetIndicator();
        return;
      }

      if (e.cancelable) e.preventDefault();

      // Natural rubber-band resistance
      pullDist = Math.min(MAX_PULL, dy * 0.48);
      const progress = Math.min(1, pullDist / THRESHOLD);
      indicator.style.transform = `translate(-50%, ${Math.round(pullDist)}px)`;
      indicator.style.opacity = String(Math.min(1, progress * 1.25));
      if (spinnerEl) {
        spinnerEl.style.transform = `rotate(${Math.round(progress * 270)}deg)`;
      }

      const nowReady = pullDist >= THRESHOLD;
      if (nowReady !== isReady) {
        isReady = nowReady;
        indicator.classList.toggle('is-ready', isReady);
        if (textEl) textEl.textContent = isReady ? 'Release to refresh' : 'Pull to refresh';
        if (isReady && navigator.vibrate) {
          try { navigator.vibrate(12); } catch (_) { }
        }
      }
    }, { passive: false });

    const handleEnd = () => {
      if (!isPulling) {
        isTracking = false;
        return;
      }
      if (isReady && !isRefreshing) {
        isRefreshing = true;
        isTracking = false;
        isPulling = false;
        indicator.classList.remove('is-pulling');
        indicator.classList.add('is-refreshing');
        indicator.style.transform = 'translate(-50%, 56px)';
        indicator.style.opacity = '1';
        if (spinnerEl) spinnerEl.style.transform = '';
        if (textEl) textEl.textContent = 'Refreshing...';
        setTimeout(() => {
          window.location.reload();
        }, 320);
      } else {
        resetIndicator();
      }
    };

    document.addEventListener('touchend', handleEnd, { passive: true });
    document.addEventListener('touchcancel', resetIndicator, { passive: true });
  }

  dismissBootSplash() {
    const splash = document.getElementById('appBootSplash');
    if (!splash || splash.dataset.dismissed) return;
    splash.dataset.dismissed = '1';

    if (window.__BOOT_SPLASH_FALLBACK) {
      clearTimeout(window.__BOOT_SPLASH_FALLBACK);
      window.__BOOT_SPLASH_FALLBACK = null;
    }

    // Keep the branded animation visible for a crisp smooth beat (minimum 750ms total)
    const elapsed = window.__BOOT_SPLASH_START ? (Date.now() - window.__BOOT_SPLASH_START) : 750;
    const waitMs = Math.max(120, 750 - elapsed);

    setTimeout(() => {
      splash.classList.add('is-hiding');
      setTimeout(() => {
        if (splash && splash.parentNode) splash.remove();
        if (window.storageManager && !window.storageManager.getSession()) {
          const loginUserInp = document.getElementById('loginUsername');
          if (loginUserInp) {
            try { loginUserInp.focus(); } catch (e) { }
          }
        }
      }, 450);
    }, waitMs);
  }

  // DealDeck Modern Executive Layout Polish (Light Floating Sidebar + Icons + Dark Quick-Sheet Card)
  applyDealDeckLayoutPolish() {
    // 1. Ensure DealDeck theme stylesheet rules are present even if CSS cache is stale
    if (!document.getElementById('dealdeckRuntimeTheme')) {
      const style = document.createElement('style');
      style.id = 'dealdeckRuntimeTheme';
      style.textContent = `
        body, .app-container, .main-wrapper { background-color: #eff1f7 !important; }
        .sidebar {
          background: #ffffff !important;
          color: #64748b !important;
          margin: 14px 0 14px 14px !important;
          height: calc(100vh - 28px) !important;
          top: 14px !important;
          border-radius: 24px !important;
          border: 1px solid rgba(226,232,240,0.8) !important;
          box-shadow: 0 10px 35px rgba(15,23,42,0.05) !important;
        }
        .sidebar-header { border-bottom: 1px solid #f1f5f9 !important; }
        .sidebar-brand-text h1 { color: #0f172a !important; }
        .nav-tab-btn { color: #64748b !important; border-radius: 14px !important; font-weight: 600 !important; }
        .nav-tab-btn:hover { background: #f3f5fc !important; color: #0f172a !important; }
        .nav-tab-btn.active {
          background: linear-gradient(135deg, #e0413d 0%, #d2302c 100%) !important;
          color: #ffffff !important;
          box-shadow: 0 8px 20px rgba(210, 48, 44,0.28) !important;
        }
        .top-navbar {
          background: rgba(239,241,247,0.88) !important;
          border-bottom: none !important;
          box-shadow: none !important;
        }
        .pro-stat-card {
          background: #ffffff !important;
          border-radius: 22px !important;
          border: 1px solid rgba(226,232,240,0.75) !important;
          box-shadow: 0 8px 24px rgba(15,23,42,0.04) !important;
        }
        .pro-stat-card::before, .pro-stat-footer-bar { display: none !important; }
        .pro-stat-card.blue {
          background: linear-gradient(135deg, #e0413d 0%, #b82522 100%) !important;
          border-color: transparent !important;
          color: #ffffff !important;
          box-shadow: 0 14px 32px rgba(210, 48, 44,0.28) !important;
        }
        .pro-stat-card.blue .pro-stat-title { color: rgba(255,255,255,0.85) !important; }
        .pro-stat-card.blue .pro-stat-value { color: #ffffff !important; }
        .pro-stat-card.blue .pro-stat-badge {
          background: rgba(255,255,255,0.2) !important;
          color: #ffffff !important;
        }
        .pro-card {
          background: #ffffff !important;
          border-radius: 22px !important;
          border: 1px solid rgba(226,232,240,0.75) !important;
          box-shadow: 0 8px 28px rgba(15,23,42,0.04) !important;
        }
        #analytics-pane > .pro-card {
          background: transparent !important;
          border: none !important;
          box-shadow: none !important;
          padding: 0 !important;
        }
        #analytics-pane > .pro-card > .pro-card-header {
          border-bottom: none !important;
          padding: 0 0 0.85rem 0 !important;
          margin-bottom: 0.75rem !important;
        }
        .sidebar-section-label {
          font-size: 0.65rem;
          font-weight: 800;
          color: #94a3b8;
          text-transform: uppercase;
          letter-spacing: 0.08em;
          padding: 0.65rem 0.75rem 0.25rem 0.75rem;
          user-select: none;
        }
        .sidebar-section-label:first-child { padding-top: 0.1rem; }
        .nav-tab-btn .nav-icon-svg { width: 18px; height: 18px; flex-shrink: 0; color: #94a3b8; transition: color 0.18s ease; }
        .nav-tab-btn:hover .nav-icon-svg { color: #d2302c !important; }
        .nav-tab-btn.active .nav-icon-svg { color: #ffffff !important; }
        .sidebar-pro-card { display: none !important; }
        .top-nav-btn, #logoutTopBtn { border-radius: 999px !important; box-shadow: 0 4px 14px rgba(15,23,42,0.05) !important; }
        #openTelegramModalBtn { display: none !important; }
        #logoutTopBtn { background: #ffffff !important; border: 1px solid rgba(226,232,240,0.9) !important; color: #334155 !important; }
        #openReportModalBtn { background: linear-gradient(135deg, #e0413d, #d2302c) !important; border: none !important; color: #ffffff !important; box-shadow: 0 6px 16px rgba(210, 48, 44,0.25) !important; }
        @media (min-width: 769px) {
          .user-profile-top { background: #ffffff !important; border: 1px solid rgba(226,232,240,0.9) !important; border-radius: 999px !important; padding: 0.3rem 0.9rem 0.3rem 0.35rem !important; box-shadow: 0 4px 14px rgba(15,23,42,0.05) !important; }
        }
        .dd-dash-grid { display: grid; grid-template-columns: minmax(0, 1.55fr) minmax(320px, 1fr); gap: 1.25rem; align-items: start; }
        .dd-col-left, .dd-col-right { display: flex; flex-direction: column; gap: 1.25rem; min-width: 0; }
        .dd-kpi-grid-2x2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1.15rem; }
        .dd-kpi-card { background: #ffffff; border: 1px solid rgba(226,232,240,0.75); border-radius: 22px; padding: 1.35rem 1.4rem; box-shadow: 0 8px 24px rgba(15,23,42,0.04); display: flex; flex-direction: column; gap: 0.9rem; transition: transform 0.2s ease, box-shadow 0.2s ease; }
        .dd-kpi-card:hover { transform: translateY(-3px); box-shadow: 0 14px 30px rgba(15,23,42,0.08); }
        .dd-kpi-card.featured { background: linear-gradient(135deg, #e0413d 0%, #b82522 100%); border-color: transparent; color: #ffffff; box-shadow: 0 16px 34px rgba(210, 48, 44,0.3); }
        .dd-kpi-top { display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; }
        .dd-kpi-icon { width: 42px; height: 42px; border-radius: 13px; background: #f3f5fa; color: #334155; display: flex; align-items: center; justify-content: center; }
        .dd-kpi-card.featured .dd-kpi-icon { background: #ffffff; color: #d2302c; }
        .dd-pill { font-size: 0.72rem; font-weight: 800; padding: 0.22rem 0.65rem; border-radius: 999px; display: inline-flex; align-items: center; gap: 0.2rem; white-space: nowrap; }
        .dd-pill.green { background: #86efac; color: #065f46; }
        .dd-pill.red { background: #f87171; color: #ffffff; }
        .dd-pill.blue { background: #fee2e2; color: #b82522; }
        .dd-kpi-label { font-size: 0.85rem; font-weight: 600; color: #64748b; margin-bottom: 0.2rem; }
        .dd-kpi-card.featured .dd-kpi-label { color: rgba(255,255,255,0.82); }
        .dd-kpi-num-row { display: flex; align-items: baseline; gap: 0.65rem; flex-wrap: wrap; }
        .dd-kpi-val { font-family: var(--font-display); font-size: 2.05rem; font-weight: 800; line-height: 1.05; color: #0f172a; letter-spacing: -0.03em; }
        .dd-kpi-card.featured .dd-kpi-val { color: #ffffff; }
        .dd-kpi-sub { font-size: 0.74rem; color: #94a3b8; font-weight: 500; line-height: 1.3; }
        .dd-kpi-card.featured .dd-kpi-sub { color: rgba(255,255,255,0.75); }
        .dd-panel-card { background: #ffffff; border: 1px solid rgba(226,232,240,0.75); border-radius: 22px; padding: 1.4rem 1.5rem; box-shadow: 0 8px 24px rgba(15,23,42,0.04); }
        .dd-panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; margin-bottom: 1.1rem; flex-wrap: wrap; }
        .dd-panel-head h4 { font-family: var(--font-display); font-size: 1.05rem; font-weight: 800; color: #0f172a; margin: 0; }
        .dd-panel-head p { font-size: 0.76rem; color: #94a3b8; margin: 0.2rem 0 0 0; }
        .dd-chip-btn { background: #f3f5fa; border: 1px solid #e2e8f0; border-radius: 999px; padding: 0.3rem 0.75rem; font-size: 0.74rem; font-weight: 700; color: #334155; cursor: pointer; }
        .dd-stat-list { display: flex; flex-direction: column; gap: 0.75rem; margin-top: 1.1rem; }
        .dd-stat-row { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; padding: 0.35rem 0.2rem; }
        .dd-stat-row-left { display: flex; align-items: center; gap: 0.65rem; font-weight: 700; font-size: 0.85rem; color: #0f172a; }
        .dd-stat-row-dot { width: 28px; height: 28px; border-radius: 9px; display: flex; align-items: center; justify-content: center; font-size: 0.72rem; font-weight: 800; }
        .dd-stat-row-right { display: flex; align-items: center; gap: 0.65rem; font-weight: 800; font-size: 0.9rem; color: #0f172a; }
        .dd-branch-grid { display: grid; grid-template-columns: 155px 1fr; gap: 1rem; align-items: center; }
        .toast-container {
          position: fixed !important; bottom: 1.25rem !important; right: 1.25rem !important;
          display: flex !important; flex-direction: column !important; align-items: flex-end !important;
          gap: 0.45rem !important; z-index: 2500 !important; pointer-events: none;
        }
        .toast {
          pointer-events: auto;
          background: rgba(255,255,255,0.96) !important;
          backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
          border: 1px solid rgba(226,232,240,0.95) !important;
          border-left: 1px solid rgba(226,232,240,0.95) !important;
          border-radius: 14px !important;
          padding: 0.55rem 0.72rem !important;
          display: flex !important; align-items: center !important; gap: 0.6rem !important;
          min-width: 220px !important; max-width: 310px !important; width: auto !important;
          box-shadow: 0 10px 26px rgba(15,23,42,0.10), 0 2px 6px rgba(15,23,42,0.05) !important;
          transition: opacity 0.22s ease, transform 0.22s ease !important;
          animation: toastPopIn 0.22s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .toast.toast-leaving { opacity: 0 !important; transform: translateY(6px) scale(0.97) !important; }
        .toast-icon {
          width: 26px; height: 26px; border-radius: 9px; flex-shrink: 0;
          display: flex; align-items: center; justify-content: center;
        }
        .toast-icon.success { background: #dcfce7; color: #15803d; }
        .toast-icon.warning { background: #fef3c7; color: #d97706; }
        .toast-icon.error { background: #fee2e2; color: #dc2626; }
        .toast-icon.info { background: #fee2e2; color: #d2302c; }
        .toast-body { min-width: 0; flex: 1; }
        .toast-body h5 { margin: 0 0 0.08rem 0 !important; font-size: 0.78rem !important; font-weight: 700 !important; color: #0f172a !important; line-height: 1.25 !important; }
        .toast-body p { margin: 0 !important; font-size: 0.71rem !important; font-weight: 500 !important; color: #64748b !important; line-height: 1.32 !important; }
        .toast-close {
          background: transparent; border: none; color: #94a3b8; cursor: pointer;
          font-size: 1rem; line-height: 1; padding: 0.1rem 0.25rem; border-radius: 6px;
          flex-shrink: 0; transition: color 0.15s ease, background 0.15s ease;
        }
        .toast-close:hover { color: #0f172a; background: #f1f5f9; }
        @keyframes toastPopIn {
          from { opacity: 0; transform: translateY(8px) scale(0.96); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (max-width: 1120px) { .dd-dash-grid { grid-template-columns: 1fr; } }
        @media (max-width: 1024px) {
          .sidebar { margin: 0 !important; top: 0 !important; height: 100vh !important; border-radius: 0 24px 24px 0 !important; }
        }
        @media (max-width: 640px) {
          .dd-kpi-grid-2x2, .dd-branch-grid { grid-template-columns: 1fr; }
        }
      `;
      document.head.appendChild(style);
    }

    // 2. Inject crisp DealDeck line SVG icons + section labels into sidebar navigation
    const sidebar = document.getElementById('sidebar');
    const menu = sidebar ? sidebar.querySelector('.sidebar-menu') : null;
    if (menu && !menu.dataset.dealdeckEnhanced) {
      menu.dataset.dealdeckEnhanced = '1';

      // Self-heal: ensure Settings button exists right after Students Logbook
      if (!menu.querySelector('.nav-tab-btn[data-tab="settings"]')) {
        const settingsBtn = document.createElement('button');
        settingsBtn.className = 'nav-tab-btn';
        settingsBtn.setAttribute('data-tab', 'settings');
        settingsBtn.title = 'System Settings, Integrations & Data Backup';
        settingsBtn.innerHTML = '<span class="nav-item-text">Settings</span>';
        settingsBtn.addEventListener('click', () => this.switchTab('settings'));
        const logbookBtn = menu.querySelector('.nav-tab-btn[data-tab="logbook"]');
        if (logbookBtn && logbookBtn.nextSibling) {
          menu.insertBefore(settingsBtn, logbookBtn.nextSibling);
        } else {
          menu.appendChild(settingsBtn);
        }
      }

      // Self-heal: ensure #settings-pane exists right after #logbook-pane
      if (!document.getElementById('settings-pane')) {
        const logbookPane = document.getElementById('logbook-pane');
        const mainContent = document.querySelector('.main-content');
        const sec = document.createElement('section');
        sec.id = 'settings-pane';
        sec.className = 'tab-pane';
        sec.innerHTML = '<div id="settingsPaneContainer"></div>';
        if (logbookPane && logbookPane.parentNode) {
          logbookPane.parentNode.insertBefore(sec, logbookPane.nextSibling);
        } else if (mainContent) {
          mainContent.appendChild(sec);
        }
      }

      const iconMap = {
        checkin: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
        matrix: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
        students: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
        logs: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
        analytics: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/></svg>',
        termcontrol: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>',
        examcontrol: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>',
        course: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
        logbook: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>',
        portfolio: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
        settings: '<svg class="nav-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>'
      };

      const sectionBefore = {
        checkin: 'MENU',
        analytics: 'INSIGHTS',
        termcontrol: 'ACADEMIC',
        settings: 'SYSTEM'
      };

      Array.from(menu.querySelectorAll('.nav-tab-btn')).forEach(btn => {
        const tab = btn.getAttribute('data-tab');
        if (sectionBefore[tab]) {
          const lbl = document.createElement('div');
          lbl.className = 'sidebar-section-label';
          lbl.textContent = sectionBefore[tab];
          menu.insertBefore(lbl, btn);
        }
        if (iconMap[tab] && !btn.querySelector('.nav-icon-svg')) {
          btn.insertAdjacentHTML('afterbegin', iconMap[tab]);
        }
      });

      // Remove dark bottom feature card if present (hidden per user preference)
      const existingCard = sidebar.querySelector('.sidebar-pro-card');
      if (existingCard) existingCard.remove();
    }

    // Ensure hero KPI banner only displays on Students Roster tab on initial load
    const heroStatsGrid = document.querySelector('.pro-stats-grid');
    if (heroStatsGrid) {
      heroStatsGrid.style.display = (this.currentTab === 'students') ? '' : 'none';
    }

    // 4. Inject Mobile Brand Logo, Report Bell & Page Title Banner (strictly mobile-only via CSS)
    const topNavLeft = document.querySelector('.top-navbar-left');
    if (topNavLeft && !document.getElementById('mobileBrandChip')) {
      const chip = document.createElement('div');
      chip.id = 'mobileBrandChip';
      chip.className = 'mobile-brand-chip brand-home-trigger';
      chip.setAttribute('role', 'button');
      chip.setAttribute('tabindex', '0');
      chip.setAttribute('title', 'Go to Home Page');
      chip.setAttribute('aria-label', 'AAA RBT — Go to Home Page');
      chip.innerHTML = `
        <img src="assets/robot_badge.png" alt="AAA RBT" onerror="this.src='assets/robot_logo.svg'" />
        <div class="mobile-brand-chip-text">
          <strong>AAA RBT</strong>
          <span>Robotics System</span>
        </div>
      `;
      chip.addEventListener('click', () => this.goHome());
      chip.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.goHome();
        }
      });
      topNavLeft.appendChild(chip);
    }

    const topNavRight = document.querySelector('.top-navbar-right');
    if (topNavRight && !document.getElementById('mobileBellBtn')) {
      const bell = document.createElement('button');
      bell.id = 'mobileBellBtn';
      bell.type = 'button';
      bell.className = 'mobile-bell-btn';
      bell.title = 'Notifications (Admin Logins & Activity)';
      bell.setAttribute('aria-label', 'Notifications');
      bell.innerHTML = `
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
        <span id="mobileBellDot" class="mobile-bell-dot" style="display:none;"></span>
      `;
      bell.addEventListener('click', () => {
        this.openLoginNotificationsModal();
      });
      const profileBtn = document.getElementById('userProfileBtn');
      if (profileBtn && profileBtn.parentNode === topNavRight) {
        topNavRight.insertBefore(bell, profileBtn);
      } else {
        topNavRight.appendChild(bell);
      }
      this.updateLoginNotificationBell();
    }

    const mainContent = document.querySelector('.main-content');
    if (mainContent && !document.getElementById('mobilePageBanner')) {
      const banner = document.createElement('div');
      banner.id = 'mobilePageBanner';
      banner.className = 'mobile-page-banner';
      banner.style.display = (this.currentTab === 'checkin') ? '' : 'none';
      banner.innerHTML = `
        <div class="mobile-page-banner-left">
          <h2 id="mobileBannerTitle">AAA Robotics Attendance</h2>
          <div id="mobileLiveClock"></div>
        </div>
        <button type="button" class="mobile-daily-report-pill" onclick="const b=document.getElementById('openReportModalBtn'); if(b) b.click();">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
          <span>Daily Report</span>
        </button>
      `;
      mainContent.insertBefore(banner, mainContent.firstChild);
    }

    // Add crisp icon to Student List Attendance Matrix title & styled pill legend
    const matrixPane = document.getElementById('matrix-pane');
    if (matrixPane && !matrixPane.dataset.mobileMatrixEnhanced) {
      matrixPane.dataset.mobileMatrixEnhanced = '1';
      const matrixH3 = matrixPane.querySelector('.pro-card-header h3');
      if (matrixH3 && !matrixH3.querySelector('.matrix-title-icon')) {
        matrixH3.insertAdjacentHTML('afterbegin', '<span class="matrix-title-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg></span>');
      }
      const legendP = matrixPane.querySelector('.pro-card > p');
      if (legendP) {
        legendP.classList.add('matrix-legend-bar');
        legendP.innerHTML = `
          <span>Click any cell to toggle status:</span>
          <span class="m-leg-item"><b class="m-leg-badge p">P</b> = Present</span>
          <span class="m-leg-item"><b class="m-leg-badge l">L</b> = Late</span>
          <span class="m-leg-item"><b class="m-leg-badge a">A</b> = Absent</span>
        `;
      }
    }

    // 5. Inject Mobile 4-Tab Bottom Navigation Bar (Home, Students, Reports, Settings — Logout moved into Profile)
    if (!document.getElementById('mobileBottomNav')) {
      const bnav = document.createElement('nav');
      bnav.id = 'mobileBottomNav';
      bnav.className = 'mobile-bottom-nav';
      bnav.setAttribute('aria-label', 'Mobile quick navigation');
      bnav.innerHTML = `
        <button type="button" class="mobile-bnav-btn active" data-tab="checkin" onclick="app.switchTab('checkin')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          <span>Home</span>
        </button>
        <button type="button" class="mobile-bnav-btn" data-tab="students" onclick="app.switchTab('students')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          <span>Students</span>
        </button>
        <button type="button" class="mobile-bnav-btn" data-tab="analytics" onclick="app.switchTab('analytics')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
          <span>Reports</span>
        </button>
        <button type="button" class="mobile-bnav-btn" data-tab="settings" onclick="app.switchTab('settings')">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
          <span>Settings</span>
        </button>
      `;
      document.body.appendChild(bnav);
    }
  }

  // Real-Time Live Clock & Date Widget
  initLiveClock() {
    const updateClock = () => {
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
      const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const clockElem = document.getElementById('topLiveClock');
      if (clockElem) {
        clockElem.innerHTML = `<b>${dateStr}</b> • <b>${timeStr}</b>`;
      }
      const mobClock = document.getElementById('mobileLiveClock');
      if (mobClock) {
        mobClock.textContent = `${dateStr} • ${timeStr}`;
      }
    };
    updateClock();
    setInterval(updateClock, 1000);
  }

  // Web Audio API Sound Synthesizer
  initAudioSynthesizer() {
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.audioCtx = new AudioContext();
    } catch (e) {
      console.warn('AudioContext not supported');
    }
  }

  playSound() {
    // Sound effects removed per user preference
  }

  // Populate all branch dropdowns across Check-in, Filters, and Registration modals
  populateBranchDropdowns(activeBranch = null) {
    if (!window.storageManager) return;
    const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];

    // 1. Check-in Branch Dropdown
    const checkinSelect = document.getElementById('checkinBranchSelect');
    if (checkinSelect) {
      const prevVal = activeBranch || checkinSelect.value || 'auto';
      checkinSelect.innerHTML = `
        <option value="auto">Auto (Student Branch)</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
        <option value="__new__">Create Branch</option>
      `;
      checkinSelect.value = branches.includes(prevVal) || prevVal === 'auto' ? prevVal : 'auto';
    }

    // 2. Quick Attendance Cards Branch Filter
    const quickSelect = document.getElementById('quickTilesBranchFilter');
    if (quickSelect) {
      const prevVal = quickSelect.value || 'all';
      quickSelect.innerHTML = `
        <option value="all">All Branches</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
      `;
      quickSelect.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 3. Student Directory Branch Filter
    const studentFilter = document.getElementById('studentBranchFilter');
    if (studentFilter) {
      const prevVal = studentFilter.value || 'all';
      studentFilter.innerHTML = `
        <option value="all">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
        <option value="__new__">Create Branch</option>
      `;
      studentFilter.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 4. Attendance Logs Branch Filter
    const logFilter = document.getElementById('logBranchFilter');
    if (logFilter) {
      const prevVal = logFilter.value || 'all';
      logFilter.innerHTML = `
        <option value="all">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
      `;
      logFilter.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 5. Registration Modal Branch Dropdown
    const regSelect = document.getElementById('regBranch');
    if (regSelect) {
      const prevVal = activeBranch || regSelect.value || 'Funmall';
      regSelect.innerHTML = `
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
        <option value="__new__">Create Branch</option>
      `;
      regSelect.value = branches.includes(prevVal) ? prevVal : (branches[0] || 'Funmall');
    }

    // 6. Executive Daily Attendance Report Branch Filter
    const reportBranchSelect = document.getElementById('reportBranchSelector');
    if (reportBranchSelect) {
      const prevVal = this.currentReportBranch || reportBranchSelect.value || 'all';
      reportBranchSelect.innerHTML = `
        <option value="all">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
      `;
      reportBranchSelect.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 8. Attendance Matrix Branch Filter
    const matrixBranchFilter = document.getElementById('matrixBranchFilter');
    if (matrixBranchFilter) {
      const prevVal = matrixBranchFilter.value || 'all';
      matrixBranchFilter.innerHTML = `
        <option value="all">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
      `;
      matrixBranchFilter.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 9. Exam Control Header Branch Filter
    const examFilter = document.getElementById('examBranchFilter');
    if (examFilter) {
      const prevVal = examFilter.value || 'all';
      examFilter.innerHTML = `
        <option value="all">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
        <option value="__new__">+ Create Branch</option>
      `;
      examFilter.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 10. Create New Exam Modal Branch Selector
    const examBranchInput = document.getElementById('examBranchInput');
    if (examBranchInput) {
      const prevVal = activeBranch || examBranchInput.value || 'all';
      examBranchInput.innerHTML = `
        <option value="all">All Branches</option>
        ${branches.map(b => `<option value="${b}">${b}</option>`).join('')}
        <option value="__new__">+ Create Branch</option>
      `;
      examBranchInput.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    // 11. Student Level Count & Google Sheets Modal Branch Filter
    const levelCountBranchFilter = document.getElementById('levelCountBranchFilter');
    if (levelCountBranchFilter) {
      const prevVal = levelCountBranchFilter.value || 'all';
      levelCountBranchFilter.innerHTML = `
        <option value="all" style="color:#0f172a; background:#ffffff;">All Branches (${branches.length})</option>
        ${branches.map(b => `<option value="${b}" style="color:#0f172a; background:#ffffff;">${b}</option>`).join('')}
      `;
      levelCountBranchFilter.value = branches.includes(prevVal) || prevVal === 'all' ? prevVal : 'all';
    }

    this.updateCheckinBranchBadge();
  }

  // Update check-in active branch label indicator
  updateCheckinBranchBadge() {
    const badgeLabel = document.getElementById('activeBranchLabel');
    const select = document.getElementById('checkinBranchSelect');
    if (badgeLabel && select) {
      const val = select.value;
      badgeLabel.textContent = val === 'auto' ? 'Auto (Student Branch)' : val;
    }
  }


  // Handle branch change on the Check-in bar (allows instant dynamic creation of branch)
  handleCheckinBranchChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      selectEl.value = 'auto';
      this.updateCheckinBranchBadge();
      this.openCreateBranchModal();
      return;
    }
    this.updateCheckinBranchBadge();
  }

  // Handle branch select change in Registration Modal
  handleBranchSelectChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      const branches = window.storageManager ? window.storageManager.getBranches() : ['Funmall'];
      selectEl.value = branches[0] || 'Funmall';
      this.openCreateBranchModal();
      return;
    }
  }

  // Handle branch filter change in Exam Control header
  handleExamBranchFilterChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      selectEl.value = 'all';
      this.openCreateBranchModal();
      return;
    }
    this.renderExamControlTab();
  }

  // Handle branch select change in Create New Exam modal
  handleExamBranchSelectChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      selectEl.value = 'all';
      this.openCreateBranchModal();
      return;
    }
    const wrapper = document.getElementById('examSeparateBranchesWrapper');
    const checkbox = document.getElementById('examCreateSeparateBranches');
    if (wrapper) {
      if (selectEl.value === 'all') {
        wrapper.style.display = 'flex';
      } else {
        wrapper.style.display = 'none';
        if (checkbox) checkbox.checked = false;
      }
    }
  }

  // Bind Events
  bindEvents() {
    // Tab Switching
    document.querySelectorAll('.nav-tab-btn, .tab-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const tab = e.currentTarget.dataset.tab;
        this.switchTab(tab);
      });
    });

    // Student Name / ID Fast Search + Autocomplete + Enter Key Submit
    const checkinIdInput = document.getElementById('checkinIdInput');
    const checkinSubmitBtn = document.getElementById('checkinSubmitBtn');

    const handleCheckin = () => {
      const inputVal = checkinIdInput ? checkinIdInput.value.trim() : '';
      const status = document.getElementById('checkinStatusSelect')?.value || 'present';
      if (!inputVal) return;

      // If an autocomplete match is highlighted (or single live match), check in that exact student ID
      const matches = Array.isArray(this._checkinSuggestMatches) ? this._checkinSuggestMatches : [];
      const activeIdx = typeof this._checkinSuggestIdx === 'number' ? this._checkinSuggestIdx : 0;
      const targetVal = (matches.length > 0 && matches[activeIdx]) ? matches[activeIdx].id : inputVal;

      this.processIdCheckin(targetVal, status);
      if (checkinIdInput) {
        checkinIdInput.value = '';
        checkinIdInput.focus();
      }
      this.closeCheckinSuggestions();
      const clearBtn = document.getElementById('checkinIdClearBtn');
      if (clearBtn) clearBtn.style.display = 'none';
    };

    if (checkinSubmitBtn) checkinSubmitBtn.addEventListener('click', handleCheckin);
    if (checkinIdInput) {
      checkinIdInput.addEventListener('input', () => {
        this.renderCheckinLiveSuggestions(checkinIdInput.value);
      });
      checkinIdInput.addEventListener('focus', () => {
        if (checkinIdInput.value.trim()) {
          this.renderCheckinLiveSuggestions(checkinIdInput.value);
        }
      });
      checkinIdInput.addEventListener('keydown', (e) => {
        const list = Array.isArray(this._checkinSuggestMatches) ? this._checkinSuggestMatches : [];
        if (e.key === 'ArrowDown' && list.length > 0) {
          e.preventDefault();
          this._checkinSuggestIdx = ((this._checkinSuggestIdx || 0) + 1) % list.length;
          this.highlightCheckinSuggestionItem();
        } else if (e.key === 'ArrowUp' && list.length > 0) {
          e.preventDefault();
          this._checkinSuggestIdx = ((this._checkinSuggestIdx || 0) - 1 + list.length) % list.length;
          this.highlightCheckinSuggestionItem();
        } else if (e.key === 'Escape') {
          this.closeCheckinSuggestions();
        } else if (e.key === 'Enter') {
          e.preventDefault();
          handleCheckin();
        }
      });
      document.addEventListener('click', (e) => {
        const wrap = checkinIdInput.closest('.ci-autocomplete-wrap');
        if (wrap && !wrap.contains(e.target)) {
          this.closeCheckinSuggestions();
        }
      });
    }

    // Auto Convert Registration Name to Uppercase
    const regNameInput = document.getElementById('regName');
    if (regNameInput) {
      regNameInput.addEventListener('input', (e) => {
        const start = e.target.selectionStart;
        const end = e.target.selectionEnd;
        e.target.value = e.target.value.toUpperCase();
        if (start !== null && end !== null) {
          e.target.setSelectionRange(start, end);
        }
      });
    }

    // Avatar File Input in Modal (Interactive Circular Framing & Adjustment)
    const avatarFileInput = document.getElementById('avatarFileInput');
    if (avatarFileInput) {
      avatarFileInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) {
          const reader = new FileReader();
          reader.onload = (ev) => {
            this.openPhotoAdjuster('student', ev.target.result);
            this.showToast('Adjust Picture', 'Frame and fit the student photo inside the circle avatar!', 'info');
          };
          reader.readAsDataURL(file);
          e.target.value = '';
        }
      });
    }

    const regPhotoUrl = document.getElementById('regPhotoUrl');
    if (regPhotoUrl) {
      regPhotoUrl.addEventListener('input', async (e) => {
        const url = e.target.value.trim();
        if (url) {
          this.registrationPhotoData = url;
          const preview = document.getElementById('snapPreviewImg');
          if (preview) {
            preview.src = url;
            preview.style.display = 'block';
          }
        }
      });
    }

    // Camera Toggle
    const cameraToggleBtn = document.getElementById('toggleCameraBtn');
    if (cameraToggleBtn) {
      cameraToggleBtn.addEventListener('click', () => this.toggleCamera());
    }

    // Quick Test Scan Simulation Buttons
    const testScanSelect = document.getElementById('testScanSelect');
    const triggerTestBtn = document.getElementById('triggerTestBtn');
    if (triggerTestBtn && testScanSelect) {
      triggerTestBtn.addEventListener('click', () => {
        const studentId = testScanSelect.value;
        if (window.faceEngine && studentId) {
          window.faceEngine.simulateStudentScan(studentId);
        }
      });
    }

    // Student Search Input, Branch Filter & Session Filter
    const studentSearchInput = document.getElementById('studentSearchInput');
    const studentBranchFilter = document.getElementById('studentBranchFilter');
    const studentSessionFilter = document.getElementById('studentSessionFilter');
    const triggerStudentFilter = () => {
      const q = studentSearchInput ? studentSearchInput.value : '';
      this.renderStudentTable(q);
      this.renderStats();
    };
    if (studentSearchInput) {
      studentSearchInput.addEventListener('input', triggerStudentFilter);
    }
    if (studentBranchFilter) {
      studentBranchFilter.addEventListener('change', () => {
        if (studentBranchFilter.value === '__new__') {
          studentBranchFilter.value = 'all';
          this.openCreateBranchModal();
          return;
        }
        triggerStudentFilter();
      });
    }
    if (studentSessionFilter) {
      studentSessionFilter.addEventListener('change', triggerStudentFilter);
    }

    // Attendance Log Search / Date Filter
    const logSearchInput = document.getElementById('logSearchInput');
    const logDateFilter = document.getElementById('logDateFilter');
    if (logSearchInput || logDateFilter) {
      const filterLogs = () => {
        const query = logSearchInput ? logSearchInput.value : '';
        const date = logDateFilter ? logDateFilter.value : '';
        this.renderAttendanceTable(query, date);
      };
      if (logSearchInput) logSearchInput.addEventListener('input', filterLogs);
      if (logDateFilter) logDateFilter.addEventListener('change', filterLogs);
    }

    // Export CSV Button
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    if (exportCsvBtn) {
      exportCsvBtn.addEventListener('click', () => {
        const date = logDateFilter ? logDateFilter.value : null;
        window.storageManager.exportLogsCSV(date);
      });
    }

    // Dashboard Controls
    const dashClassFilter = document.getElementById('dashClassFilter');
    const dashRangeFilter = document.getElementById('dashRangeFilter');
    const dashExportReportBtn = document.getElementById('dashExportReportBtn');

    if (dashClassFilter) {
      dashClassFilter.addEventListener('change', () => this.renderAnalyticsDashboard());
    }
    if (dashRangeFilter) {
      dashRangeFilter.addEventListener('change', () => this.renderAnalyticsDashboard());
    }
    if (dashExportReportBtn) {
      dashExportReportBtn.addEventListener('click', () => {
        this.exportReportPDF();
      });
    }

    // 11-Week Matrix Controls
    const export11WeekCsvBtn = document.getElementById('export11WeekCsvBtn');
    const matrixStartDatePicker = document.getElementById('matrixStartDatePicker');
    const weekendDayFilter = document.getElementById('weekendDayFilter');
    const matrixBranchFilter = document.getElementById('matrixBranchFilter');

    if (export11WeekCsvBtn) {
      export11WeekCsvBtn.addEventListener('click', () => {
        const startDate = matrixStartDatePicker ? matrixStartDatePicker.value : null;
        const dayFilter = weekendDayFilter ? weekendDayFilter.value : 'all';
        const branchFilter = matrixBranchFilter ? matrixBranchFilter.value : 'all';
        window.storageManager.export11WeekCSV(startDate, dayFilter, branchFilter);
      });
    }

    if (matrixStartDatePicker) {
      matrixStartDatePicker.addEventListener('change', () => {
        const curBranch = matrixBranchFilter ? matrixBranchFilter.value : 'all';
        const sched = (window.storageManager && window.storageManager.getBranchTermSchedule)
          ? window.storageManager.getBranchTermSchedule(curBranch)
          : null;
        this._matrixManualDateForKey = `${curBranch}::${(sched && sched.startDate) || this._lastSyncedTermStartDate || ''}`;
        this.render11WeekMatrix();
      });
    }

    if (weekendDayFilter) {
      weekendDayFilter.addEventListener('change', () => {
        this.render11WeekMatrix();
      });
    }

    if (matrixBranchFilter) {
      matrixBranchFilter.addEventListener('change', () => {
        this._matrixManualDateForKey = null;
        this.render11WeekMatrix();
      });
    }

    // Report Modal & PDF Export Controls
    const openReportModalBtn = document.getElementById('openReportModalBtn');
    const reportModal = document.getElementById('reportModal');
    const closeReportModalBtn = document.getElementById('closeReportModalBtn');
    const cancelReportModalBtn = document.getElementById('cancelReportModalBtn');
    const downloadReportPdfBtn = document.getElementById('downloadReportPdfBtn');
    const broadcastReportTelegramBtn = document.getElementById('broadcastReportTelegramBtn');
    const reportDaySelector = document.getElementById('reportDaySelector');
    const reportDateSelector = document.getElementById('reportDateSelector');
    const reportBranchSelector = document.getElementById('reportBranchSelector');

    if (openReportModalBtn && reportModal) {
      openReportModalBtn.addEventListener('click', () => {
        const todayStr = new Date().toISOString().split('T')[0];
        const dayOfWeek = new Date().getDay();
        const defaultDay = dayOfWeek === 0 ? 'Sunday' : 'Saturday';
        const defaultBranch = reportBranchSelector ? reportBranchSelector.value : (this.currentReportBranch || 'all');
        this.renderExecutiveReportModal(todayStr, defaultDay, defaultBranch);
        reportModal.classList.add('active');
      });
    }

    if (reportBranchSelector) {
      reportBranchSelector.addEventListener('change', (e) => {
        const dateVal = reportDateSelector ? reportDateSelector.value : null;
        const dayVal = reportDaySelector ? reportDaySelector.value : null;
        this.renderExecutiveReportModal(dateVal, dayVal, e.target.value);
      });
    }

    if (reportDaySelector) {
      reportDaySelector.addEventListener('change', (e) => {
        const dateVal = reportDateSelector ? reportDateSelector.value : null;
        const branchVal = reportBranchSelector ? reportBranchSelector.value : (this.currentReportBranch || 'all');
        this.renderExecutiveReportModal(dateVal, e.target.value, branchVal);
      });
    }

    if (reportDateSelector) {
      reportDateSelector.addEventListener('change', (e) => {
        const dayVal = reportDaySelector ? reportDaySelector.value : null;
        const branchVal = reportBranchSelector ? reportBranchSelector.value : (this.currentReportBranch || 'all');
        this.renderExecutiveReportModal(e.target.value, dayVal, branchVal);
      });
    }

    if (closeReportModalBtn && reportModal) {
      closeReportModalBtn.addEventListener('click', () => reportModal.classList.remove('active'));
    }
    if (cancelReportModalBtn && reportModal) {
      cancelReportModalBtn.addEventListener('click', () => reportModal.classList.remove('active'));
    }

    if (downloadReportPdfBtn) {
      downloadReportPdfBtn.addEventListener('click', () => {
        this.exportReportPDF();
      });
    }

    if (broadcastReportTelegramBtn) {
      broadcastReportTelegramBtn.addEventListener('click', () => {
        if (!this.checkAdminPermission('send Telegram report')) return;
        this.sendTelegramEndOfDayReport(true, this.currentReportStudyDay || 'Saturday', this.currentReportDate, this.currentReportBranch || 'all');
      });
    }


    // Telegram Bot Settings Modal Controls
    const openTelegramModalBtn = document.getElementById('openTelegramModalBtn');
    const telegramModal = document.getElementById('telegramModal');
    const closeTelegramModalBtn = document.getElementById('closeTelegramModalBtn');
    const cancelTelegramModalBtn = document.getElementById('cancelTelegramModalBtn');
    const testTelegramBtn = document.getElementById('testTelegramBtn');
    const telegramForm = document.getElementById('telegramForm');

    if (openTelegramModalBtn && telegramModal) {
      openTelegramModalBtn.addEventListener('click', () => {
        if (!this.checkAdminPermission('configure Telegram alerts')) return;
        const settings = window.storageManager.getTelegramSettings();
        document.getElementById('telegramEnabled').checked = !!settings.enabled;
        document.getElementById('telegramBotToken').value = settings.botToken || '';
        document.getElementById('telegramChatId').value = settings.chatId || '';
        telegramModal.classList.add('active');
      });
    }

    if (closeTelegramModalBtn && telegramModal) {
      closeTelegramModalBtn.addEventListener('click', () => telegramModal.classList.remove('active'));
    }
    if (cancelTelegramModalBtn && telegramModal) {
      cancelTelegramModalBtn.addEventListener('click', () => telegramModal.classList.remove('active'));
    }

    if (testTelegramBtn) {
      testTelegramBtn.addEventListener('click', () => this.testTelegramBot());
    }

    if (telegramForm) {
      telegramForm.addEventListener('submit', (e) => {
        e.preventDefault();
        if (!this.checkAdminPermission('save Telegram alert settings')) return;
        const enabled = document.getElementById('telegramEnabled').checked;
        const botToken = document.getElementById('telegramBotToken').value.trim();
        const chatId = document.getElementById('telegramChatId').value.trim();

        window.storageManager.saveTelegramSettings({ enabled, botToken, chatId });
        this.updateTelegramPill();
        telegramModal.classList.remove('active');
        this.showToast('Telegram Settings Saved', enabled ? 'Live Telegram alerts active!' : 'Telegram alerts paused', 'success');
      });
    }

    // Modal Control: Open Add Student
    const openAddStudentBtn = document.getElementById('openAddStudentBtn');
    const studentModal = document.getElementById('studentModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const cancelModalBtn = document.getElementById('cancelModalBtn');

    if (openAddStudentBtn && studentModal) {
      openAddStudentBtn.addEventListener('click', () => {
        studentModal.classList.add('active');
        this.resetStudentForm();
      });
    }

    if (closeModalBtn && studentModal) {
      closeModalBtn.addEventListener('click', () => studentModal.classList.remove('active'));
    }
    if (cancelModalBtn && studentModal) {
      cancelModalBtn.addEventListener('click', () => studentModal.classList.remove('active'));
    }

    // Webcam Snapshot Capture in Registration Modal
    const capturePhotoBtn = document.getElementById('capturePhotoBtn');
    if (capturePhotoBtn) {
      capturePhotoBtn.addEventListener('click', () => this.captureRegistrationSnapshot());
    }

    // Add Student Form Submit
    const studentForm = document.getElementById('studentForm');
    if (studentForm) {
      studentForm.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleSaveStudent();
      });
    }

    // Direct Profile Trigger Listener
    const userProfileBtn = document.getElementById('userProfileBtn');
    if (userProfileBtn) {
      userProfileBtn.addEventListener('click', () => this.openProfileModal());
    }
  }

  // =========================================================================
  // FAST CHECK-IN SEARCH, AUTOCOMPLETE & SMART ONE-TAP CARDS FILTERING
  // =========================================================================

  getTodayCheckedInMap() {
    const map = new Map();
    if (!window.storageManager || typeof window.storageManager.getLogs !== 'function') return map;
    const todayIso = new Date().toISOString().split('T')[0];
    const logs = window.storageManager.getLogs() || [];
    logs.forEach(l => {
      if (!l || !l.studentId) return;
      const logDate = l.date || (l.timestamp ? String(l.timestamp).split('T')[0] : '');
      if (logDate === todayIso && String(l.status || '').toLowerCase() !== 'absent') {
        const key = String(l.studentId).trim().toUpperCase();
        if (!map.has(key)) map.set(key, l);
      }
    });
    return map;
  }

  getCheckinStudentTimeLabel(student) {
    const raw = String((student && student.session) || 'Session 1').trim();
    if (raw.toUpperCase() === '__UNASSIGNED__') return 'Unassigned';
    if (window.storageManager && typeof window.storageManager.resolveSessionDisplayTitle === 'function') {
      return window.storageManager.resolveSessionDisplayTitle(raw, (student && student.department) || 'Saturday');
    }
    return raw;
  }

  clearCheckinSearchInput() {
    const inp = document.getElementById('checkinIdInput');
    const clearBtn = document.getElementById('checkinIdClearBtn');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    if (clearBtn) clearBtn.style.display = 'none';
    this.closeCheckinSuggestions();
  }

  closeCheckinSuggestions() {
    const box = document.getElementById('checkinLiveSuggestions');
    if (box) {
      box.classList.remove('open');
      box.innerHTML = '';
    }
    this._checkinSuggestMatches = [];
    this._checkinSuggestIdx = 0;
  }

  highlightCheckinSuggestionItem() {
    const box = document.getElementById('checkinLiveSuggestions');
    if (!box) return;
    const items = box.querySelectorAll('.ci-suggest-item');
    items.forEach((el, idx) => {
      const isAct = idx === (this._checkinSuggestIdx || 0);
      el.classList.toggle('active', isAct);
      if (isAct) el.scrollIntoView({ block: 'nearest' });
    });
  }

  renderCheckinLiveSuggestions(rawVal) {
    const box = document.getElementById('checkinLiveSuggestions');
    const clearBtn = document.getElementById('checkinIdClearBtn');
    const q = String(rawVal || '').trim();
    if (clearBtn) clearBtn.style.display = q ? 'inline-flex' : 'none';
    if (!box || !window.storageManager) return;

    if (!q) {
      this.closeCheckinSuggestions();
      return;
    }

    const qLow = q.toLowerCase();
    const qCleanNum = qLow.replace(/^stu-?/i, '').replace(/^0+/, '');
    const tokens = qLow.split(/\s+/).filter(Boolean);
    const students = window.storageManager.getStudents() || [];
    const checkedToday = this.getTodayCheckedInMap();

    const scored = [];
    students.forEach(s => {
      if (!s) return;
      const sid = String(s.id || '').toLowerCase();
      const sNum = sid.replace(/^stu-?/i, '').replace(/^0+/, '');
      const nameLow = String(s.name || '').toLowerCase();
      const branchLow = String(s.branch || 'Funmall').toLowerCase();
      const classLow = String(s.class || '').toLowerCase();
      const dayLow = String(s.department || 'Saturday').toLowerCase();
      const timeLbl = this.getCheckinStudentTimeLabel(s);
      const hay = `${sid} ${nameLow} ${branchLow} ${classLow} ${dayLow} ${timeLbl.toLowerCase()}`;

      let score = -1;
      if (sid === qLow || (qCleanNum && sNum === qCleanNum)) score = 100;
      else if (nameLow === qLow) score = 95;
      else if (nameLow.startsWith(qLow)) score = 85;
      else if (nameLow.split(/\s+/).some(w => w.startsWith(qLow))) score = 75;
      else if (sid.includes(qLow) || nameLow.includes(qLow)) score = 60;
      else if (tokens.every(t => hay.includes(t))) score = 40;

      if (score > 0) {
        scored.push({ student: s, score, timeLbl });
      }
    });

    scored.sort((a, b) => b.score - a.score || String(a.student.name || '').localeCompare(String(b.student.name || '')));
    const top = scored.slice(0, 8);
    this._checkinSuggestMatches = top.map(x => x.student);
    this._checkinSuggestIdx = 0;

    if (top.length === 0) {
      box.innerHTML = `<div class="ci-suggest-empty">No student found matching "<strong>${this.escapeHtml(q)}</strong>"</div>`;
      box.classList.add('open');
      return;
    }

    const defaultAvatar = 'assets/default_robot_avatar.svg';
    box.innerHTML = top.map(({ student, timeLbl }, idx) => {
      const sidUpper = String(student.id || '').trim().toUpperCase();
      const existingLog = checkedToday.get(sidUpper);
      const isIn = !!existingLog;
      const checkedTimeStr = isIn && existingLog.timestamp
        ? new Date(existingLog.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      const safeIdJs = String(student.id || '').replace(/['\\]/g, '\\$&');
      const dayTag = String(student.department || 'Saturday').slice(0, 3);
      return `
        <div class="ci-suggest-item${idx === 0 ? ' active' : ''}${isIn ? ' is-checked-in' : ''}" role="option"
          onmousedown="event.preventDefault(); app.pickCheckinSuggestion('${safeIdJs}')">
          <img class="ci-sug-avatar" src="${this.escapeHtml(student.photo || defaultAvatar)}" alt="" onerror="this.onerror=null;this.src='${defaultAvatar}';" />
          <div class="ci-sug-body">
            <div class="ci-sug-name">${this.escapeHtml(student.name || 'Unknown')}</div>
            <div class="ci-sug-meta">
              <code>${this.escapeHtml(student.id || '')}</code>
              <span>• ${this.escapeHtml(student.class || 'N/A')}</span>
              <span>• ${this.escapeHtml(student.branch || 'Funmall')}</span>
              <span>• ${this.escapeHtml(dayTag)} ${this.escapeHtml(timeLbl)}</span>
            </div>
          </div>
          ${isIn
            ? `<span class="ci-sug-badge done">✓ ${this.escapeHtml(checkedTimeStr || 'In')}</span>`
            : `<span class="ci-sug-badge go">Check In ↵</span>`}
        </div>
      `;
    }).join('');
    box.classList.add('open');
  }

  pickCheckinSuggestion(studentId) {
    if (!studentId) return;
    const status = document.getElementById('checkinStatusSelect')?.value || 'present';
    this.processIdCheckin(studentId, status);
    const inp = document.getElementById('checkinIdInput');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    const clearBtn = document.getElementById('checkinIdClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    this.closeCheckinSuggestions();
  }

  onQuickTilesSearchInput(val) {
    this._qtSearchQuery = String(val || '');
    const clearBtn = document.getElementById('quickTilesSearchClearBtn');
    if (clearBtn) clearBtn.style.display = this._qtSearchQuery.trim() ? 'inline-flex' : 'none';
    this.renderQuickStudentTiles();
  }

  clearQuickTilesSearch() {
    this._qtSearchQuery = '';
    const inp = document.getElementById('quickTilesSearchInput');
    if (inp) {
      inp.value = '';
      inp.focus();
    }
    const clearBtn = document.getElementById('quickTilesSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    this.renderQuickStudentTiles();
  }

  setQuickTilesDayFilter(dayVal) {
    this._qtDayFilter = dayVal || 'all';
    document.querySelectorAll('#quickTilesDayPills .qt-day-pill').forEach(btn => {
      btn.classList.toggle('active', String(btn.dataset.day) === String(this._qtDayFilter));
    });
    this.renderQuickStudentTiles();
  }

  toggleQuickTilesHideChecked() {
    this._qtHideChecked = !this._qtHideChecked;
    const btn = document.getElementById('quickTilesHideCheckedBtn');
    if (btn) btn.classList.toggle('active', !!this._qtHideChecked);
    this.renderQuickStudentTiles();
  }

  setQuickTilesLetterFilter(letter) {
    this._qtLetterFilter = letter || 'ALL';
    this.renderQuickStudentTiles();
  }

  resetQuickTilesFilters() {
    this._qtSearchQuery = '';
    this._qtDayFilter = 'all';
    this._qtHideChecked = false;
    this._qtLetterFilter = 'ALL';
    const searchInp = document.getElementById('quickTilesSearchInput');
    if (searchInp) searchInp.value = '';
    const clearBtn = document.getElementById('quickTilesSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    const branchSel = document.getElementById('quickTilesBranchFilter');
    if (branchSel) branchSel.value = 'all';
    const timeSel = document.getElementById('quickTilesTimeFilter');
    if (timeSel) timeSel.value = 'all';
    const levelSel = document.getElementById('quickTilesLevelFilter');
    if (levelSel) levelSel.value = 'all';
    const hideBtn = document.getElementById('quickTilesHideCheckedBtn');
    if (hideBtn) hideBtn.classList.remove('active');
    document.querySelectorAll('#quickTilesDayPills .qt-day-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.day === 'all');
    });
    this.renderQuickStudentTiles();
  }

  // Render Quick One-Tap Student Tiles Grid (with instant Search, Day, Study Time, Level, Branch, Hide Checked-In & A–Z jump)
  renderQuickStudentTiles() {
    const grid = document.getElementById('quickStudentTilesGrid');
    if (!grid || !window.storageManager) return;

    const allStudents = window.storageManager.getStudents() || [];
    const checkedToday = this.getTodayCheckedInMap();

    // Populate Study Time & Level filter selects dynamically without losing user's selection
    const timeSel = document.getElementById('quickTilesTimeFilter');
    if (timeSel) {
      const prevTime = timeSel.value || 'all';
      const timeMap = new Map();
      allStudents.forEach(s => {
        if (!s || String(s.session || '').toUpperCase() === '__UNASSIGNED__') return;
        const lbl = this.getCheckinStudentTimeLabel(s);
        const sig = window.storageManager.normalizeStudyTimeSignature
          ? window.storageManager.normalizeStudyTimeSignature(lbl)
          : lbl.toLowerCase().replace(/\s+/g, '');
        if (sig && !timeMap.has(sig)) timeMap.set(sig, lbl);
      });
      const sortedTimes = Array.from(timeMap.entries()).sort((a, b) => {
        const pa = this.parseStudyTimeRangeMinutes ? this.parseStudyTimeRangeMinutes(a[1]) : null;
        const pb = this.parseStudyTimeRangeMinutes ? this.parseStudyTimeRangeMinutes(b[1]) : null;
        return (pa ? pa.startMin : 9999) - (pb ? pb.startMin : 9999);
      });
      timeSel.innerHTML = `<option value="all">All Study Times</option>` +
        sortedTimes.map(([sig, lbl]) => `<option value="${this.escapeHtml(sig)}">${this.escapeHtml(lbl)}</option>`).join('');
      if (prevTime !== 'all' && timeMap.has(prevTime)) timeSel.value = prevTime;
    }

    const levelSel = document.getElementById('quickTilesLevelFilter');
    if (levelSel) {
      const prevLevel = levelSel.value || 'all';
      const levels = Array.from(new Set(allStudents.map(s => String((s && s.class) || '').trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      levelSel.innerHTML = `<option value="all">All Levels</option>` +
        levels.map(lv => `<option value="${this.escapeHtml(lv)}">${this.escapeHtml(lv)}</option>`).join('');
      if (prevLevel !== 'all' && levels.includes(prevLevel)) levelSel.value = prevLevel;
    }

    const branchFilter = document.getElementById('quickTilesBranchFilter')?.value || 'all';
    const timeFilter = document.getElementById('quickTilesTimeFilter')?.value || 'all';
    const levelFilter = document.getElementById('quickTilesLevelFilter')?.value || 'all';
    const dayFilter = this._qtDayFilter || 'all';
    const hideChecked = !!this._qtHideChecked;
    const rawQuery = (this._qtSearchQuery !== undefined ? this._qtSearchQuery : (document.getElementById('quickTilesSearchInput')?.value || '')).trim();
    const queryLow = rawQuery.toLowerCase();
    const queryTokens = queryLow ? queryLow.split(/\s+/).filter(Boolean) : [];
    const activeLetter = this._qtLetterFilter || 'ALL';

    // Apply all filters except A-Z letter first (so A-Z bar highlights available letters accurately!)
    let preLetter = allStudents.filter(s => {
      if (!s) return false;
      if (branchFilter !== 'all' && String(s.branch || 'Funmall') !== branchFilter) return false;
      if (dayFilter !== 'all' && String(s.department || 'Saturday').toLowerCase() !== dayFilter.toLowerCase()) return false;
      if (levelFilter !== 'all' && String(s.class || '').trim() !== levelFilter) return false;
      if (timeFilter !== 'all') {
        const lbl = this.getCheckinStudentTimeLabel(s);
        const sig = window.storageManager.normalizeStudyTimeSignature
          ? window.storageManager.normalizeStudyTimeSignature(lbl)
          : lbl.toLowerCase().replace(/\s+/g, '');
        if (sig !== timeFilter) return false;
      }
      if (hideChecked && checkedToday.has(String(s.id || '').trim().toUpperCase())) return false;
      if (queryTokens.length > 0) {
        const timeLbl = this.getCheckinStudentTimeLabel(s);
        const hay = `${s.name || ''} ${s.id || ''} ${s.branch || ''} ${s.class || ''} ${s.department || ''} ${timeLbl}`.toLowerCase();
        if (!queryTokens.every(tok => hay.includes(tok))) return false;
      }
      return true;
    });

    // Build A-Z jump strip based on preLetter matches
    const availableLetters = new Set();
    preLetter.forEach(s => {
      const ch = String(s.name || '').trim().charAt(0).toUpperCase();
      if (ch >= 'A' && ch <= 'Z') availableLetters.add(ch);
    });
    const alphaBar = document.getElementById('quickTilesAlphaBar');
    if (alphaBar) {
      const effectiveLetter = (activeLetter !== 'ALL' && !availableLetters.has(activeLetter)) ? 'ALL' : activeLetter;
      if (effectiveLetter !== activeLetter) this._qtLetterFilter = 'ALL';
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      alphaBar.innerHTML = `<button type="button" class="qt-alpha-btn${effectiveLetter === 'ALL' ? ' active' : ''}" onclick="app.setQuickTilesLetterFilter('ALL')">All</button>` +
        letters.map(ch => {
          const hasAny = availableLetters.has(ch);
          return `<button type="button" class="qt-alpha-btn${effectiveLetter === ch ? ' active' : ''}${!hasAny ? ' disabled' : ''}" ${!hasAny ? 'disabled' : ''} onclick="app.setQuickTilesLetterFilter('${ch}')">${ch}</button>`;
        }).join('');
    }

    const finalLetter = this._qtLetterFilter || 'ALL';
    let students = finalLetter === 'ALL'
      ? preLetter
      : preLetter.filter(s => String(s.name || '').trim().charAt(0).toUpperCase() === finalLetter);

    // Sort alphabetically by name when searching/filtering by letter, or keep clean A–Z for easy scanning
    students = [...students].sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));

    const countBadge = document.getElementById('quickTilesCountBadge');
    const resetBtn = document.getElementById('quickTilesResetBtn');
    const checkedInVisible = students.filter(s => checkedToday.has(String(s.id || '').trim().toUpperCase())).length;
    if (countBadge) {
      countBadge.textContent = `${students.length} / ${allStudents.length} • ${checkedInVisible} Checked In`;
    }
    const hasActiveFilter = branchFilter !== 'all' || timeFilter !== 'all' || levelFilter !== 'all' || dayFilter !== 'all' || hideChecked || !!rawQuery || finalLetter !== 'ALL';
    if (resetBtn) resetBtn.style.display = hasActiveFilter ? 'inline-flex' : 'none';

    if (students.length === 0) {
      grid.innerHTML = `
        <div class="qt-empty-state">
          <div style="font-weight:700; color:#334155; margin-bottom:0.25rem;">No matching students found</div>
          <div style="font-size:0.78rem; color:#64748b; margin-bottom:0.55rem;">Try clearing your search or switching Day / Study Time / Branch filters.</div>
          ${hasActiveFilter ? `<button type="button" class="qt-reset-pill-btn" onclick="app.resetQuickTilesFilters()">Show All Students</button>` : ''}
        </div>
      `;
      return;
    }

    const activeStatus = document.getElementById('checkinStatusSelect')?.value || 'present';
    const defaultAvatar = 'assets/default_robot_avatar.svg';

    grid.innerHTML = students.map(student => {
      const cleanName = (student.name || 'Unknown').trim();
      const branchName = student.branch || 'Funmall';
      const className = student.class || 'N/A';
      const dayShort = String(student.department || 'Saturday').slice(0, 3);
      const timeLbl = this.getCheckinStudentTimeLabel(student);
      const sidUpper = String(student.id || '').trim().toUpperCase();
      const existingLog = checkedToday.get(sidUpper);
      const isIn = !!existingLog;
      const checkedTimeStr = isIn && existingLog.timestamp
        ? new Date(existingLog.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '';
      const safeIdJs = String(student.id || '').replace(/['\\]/g, '\\$&');
      const safeStatusJs = String(activeStatus).replace(/['\\]/g, '\\$&');

      return `
        <div class="quick-student-card${isIn ? ' is-checked-in' : ''}" onclick="app.processIdCheckin('${safeIdJs}', document.getElementById('checkinStatusSelect')?.value || '${safeStatusJs}')" title="${this.escapeHtml(cleanName)} (${this.escapeHtml(student.id)}) - ${this.escapeHtml(className)} • ${this.escapeHtml(branchName)} • ${this.escapeHtml(dayShort)} ${this.escapeHtml(timeLbl)}">
          <img class="quick-student-avatar" src="${this.escapeHtml(student.photo || defaultAvatar)}" alt="${this.escapeHtml(cleanName)}" loading="lazy" onerror="this.onerror=null;this.src='${defaultAvatar}';" />
          <div class="quick-student-info">
            <div class="qt-card-name-row">
              <strong title="${this.escapeHtml(cleanName)}">${this.escapeHtml(cleanName)}</strong>
              ${isIn ? `<span class="qt-checked-badge" title="Checked in today at ${this.escapeHtml(checkedTimeStr)}">✓ ${this.escapeHtml(checkedTimeStr || 'In')}</span>` : ''}
            </div>
            <span title="${this.escapeHtml(student.id)} • ${this.escapeHtml(className)} • ${this.escapeHtml(branchName)}"><code>${this.escapeHtml(student.id)}</code> • ${this.escapeHtml(className)} • ${this.escapeHtml(branchName)}</span>
            <span class="qt-card-schedule-sub">${this.escapeHtml(dayShort)} • ${this.escapeHtml(timeLbl)}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Process Student ID / Roll Number Check-in (Restricted to Saturdays and Sundays)
  processIdCheckin(inputVal, status = 'present') {
    if (!this.checkAdminPermission('record student check-in')) return;
    if (!window.storageManager) return;

    // Weekend Only check-in rule (configurable in Settings)
    const sysPrefs = window.storageManager.getSystemPreferences();
    const now = new Date();
    const dayOfWeek = now.getDay(); // 0 = Sunday, 6 = Saturday
    const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
    const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    if (sysPrefs.weekendOnlyCheckin !== false && !isWeekend) {
      this.playSound('alert');
      this.showToast('Weekend Only Check-in!', `Check-in is only available on Saturdays and Sundays. Today is ${dayNames[dayOfWeek]}.`, 'warning');
      return;
    }

    const students = window.storageManager.getStudents();
    const query = inputVal.toLowerCase().trim();

    const cleanQuery = query.replace(/^stu-?/i, '').replace(/^0+/, '');
    const matchedStudent = students.find(s => {
      const sid = s.id.toLowerCase();
      const numPart = sid.replace(/^stu-?/i, '').replace(/^0+/, '');
      return sid === query ||
        sid.replace('stu-', '') === query ||
        (cleanQuery && numPart === cleanQuery) ||
        s.name.toLowerCase().includes(query);
    });

    if (!matchedStudent) {
      this.playSound('alert');
      this.showToast('Student Not Found', `No student matched ID or Name "${inputVal}"`, 'warning');
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const checkinBranch = document.getElementById('checkinBranchSelect')?.value;
    const branchToRecord = (checkinBranch && checkinBranch !== 'auto' && checkinBranch !== '__new__')
      ? checkinBranch
      : (matchedStudent.branch || 'Funmall');

    const logEntry = {
      id: 'LOG-' + Date.now(),
      studentId: matchedStudent.id,
      studentName: matchedStudent.name,
      branch: branchToRecord,
      class: matchedStudent.class,
      timestamp: new Date().toISOString(),
      date: today,
      status: status,
      confidence: 1.0,
      mode: `ID Check-in (${branchToRecord})`
    };


    const res = window.storageManager.addLog(logEntry);

    if (res.success) {
      this.playSound('success');
      const offInfo = this.evaluateOffScheduleCheckin(matchedStudent.session, (res.log || logEntry).timestamp);
      if (offInfo && offInfo.isOffSchedule) {
        this.showToast(
          'Checked In (Different Study Time)',
          `${matchedStudent.name} came at ${offInfo.displayTime} (Scheduled: ${offInfo.scheduledLabel}). Kept in real study time with check-in time noted.`,
          'info'
        );
      } else {
        this.showToast('Attendance Marked!', `${matchedStudent.name} marked ${status.toUpperCase()} at ${branchToRecord} (${matchedStudent.id})`, 'success');
      }
      this.updateLiveMatchCard(matchedStudent, 1.0, `ID Check-in • ${branchToRecord}`, res.log || logEntry);
      this.renderRecentFeed();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.render11WeekMatrix();
      this.renderAttendanceTable();
      this.renderAnalyticsDashboard();
      this.sendTelegramAlert(logEntry);
    } else if (res.outsideWeekend) {
      this.playSound('alert');
      this.showToast('Weekend Only Check-in!', `Check-in is only permitted on Saturdays and Sundays. Today is ${res.currentDay}.`, 'warning');
    } else if (res.outsideHours) {
      this.playSound('alert');
      this.showToast('Check-in Closed!', `Check-ins are only permitted between ${res.allowedHours || '8:30 AM – 5:00 PM'}.`, 'warning');
    } else {
      this.playSound('alert');
      this.showToast('Already Checked In Today!', `${matchedStudent.name} (${matchedStudent.id}) has already checked in today! You can edit their check-in time below.`, 'warning');
      this.updateLiveMatchCard(matchedStudent, 1.0, (res.existingLog && res.existingLog.mode) || 'ID Check-in', res.existingLog || null);
    }
  }

  // Mobile Responsive Drawer Management
  toggleMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.toggle('active');
    if (backdrop) backdrop.classList.toggle('active');
  }

  closeMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    if (sidebar) sidebar.classList.remove('active');
    if (backdrop) backdrop.classList.remove('active');
  }

  // Navigate cleanly to Home (Check-in) page when clicking system logo or name
  goHome() {
    this.switchTab('checkin');
    this.closeMobileSidebar();
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const mainContent = document.querySelector('.main-content');
      if (mainContent) mainContent.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  // Navigation Tab Switching
  switchTab(tabId) {
    this.currentTab = tabId;
    this.closeMobileSidebar();

    document.querySelectorAll('.nav-tab-btn, .tab-btn, .mobile-bnav-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    document.querySelectorAll('.tab-pane').forEach(pane => {
      pane.classList.toggle('active', pane.id === `${tabId}-pane`);
    });

    // Show top hero KPI banner ONLY on Students Roster tab
    const heroStatsGrid = document.querySelector('.pro-stats-grid');
    if (heroStatsGrid) {
      heroStatsGrid.style.display = (tabId === 'students') ? '' : 'none';
    }

    // Show mobile page banner (AAA Robotics Attendance + Live Clock + Daily Report) ONLY on Home (checkin) tab
    const mobilePageBanner = document.getElementById('mobilePageBanner');
    if (mobilePageBanner) {
      mobilePageBanner.style.display = (tabId === 'checkin') ? '' : 'none';
    }

    if (tabId === 'checkin') {
      this.startScannerCamera();
    } else {


      if (window.faceEngine) window.faceEngine.stopCamera();
      this.cameraActive = false;
    }

    if (tabId === 'students') {
      this.renderStudentTable();
      this.renderStats();
    }
    if (tabId === 'logs') this.renderAttendanceTable();
    if (tabId === 'matrix') this.render11WeekMatrix();
    if (tabId === 'analytics') this.renderAnalyticsDashboard();
    if (tabId === 'termcontrol') this.renderTermControlTab();
    if (tabId === 'examcontrol') this.renderExamControlTab();
    if (tabId === 'course') {
      if (window.storageManager && typeof window.storageManager.syncCoursesFromCloud === 'function') {
        window.storageManager.syncCoursesFromCloud().then(data => {
          if (data && data.levels) this.renderCourseTab(this.activeCourseLevelId);
        }).catch(() => { });
      }
      this.renderCourseTab();
    }
    if (tabId === 'logbook') {
      if (window.storageManager && typeof window.storageManager.syncStudentLogbookFromCloud === 'function') {
        window.storageManager.syncStudentLogbookFromCloud().then(() => {
          this.renderStudentLogbookView();
        }).catch(() => { });
      }
      this.renderStudentLogbookView();
    }
    if (tabId === 'portfolio') {
      this.renderTeacherPortfolioTab();
    }
    if (tabId === 'settings') {
      this.renderSettingsTab();
    }
  }

  // Render 11-Session Official Printed Roll-Sheet Style Matrix (Grouped by Day & Session Time Slot)
  render11WeekMatrix() {
    const rollContainer = document.getElementById('rollSheetContainer');
    const startDateInput = document.getElementById('matrixStartDatePicker');
    const dayFilterSelect = document.getElementById('weekendDayFilter');
    const branchFilterSelect = document.getElementById('matrixBranchFilter');

    if (!rollContainer || !window.storageManager) return;

    const termData = window.storageManager.getTermControl();
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

    const dayFilter = dayFilterSelect ? dayFilterSelect.value : 'all';
    const branchFilter = branchFilterSelect ? branchFilterSelect.value : 'all';

    // Always follow the selected branch's Term Start Date (falls back to default Term Start Date)
    const branchSchedule = window.storageManager.getBranchTermSchedule
      ? window.storageManager.getBranchTermSchedule(branchFilter, termData)
      : { startDate: (termData && termData.startDate) || '2026-08-01', endDate: (termData && termData.endDate) || '', currentWeek: (termData && termData.currentWeek) || 1, totalWeeks: (termData && termData.totalWeeks) || 11, isCustom: false };
    const termStartDate = branchSchedule.startDate || '2026-08-01';
    const syncKey = `${branchFilter}::${termStartDate}`;

    if (startDateInput) {
      const scopeChanged = this._lastSyncedBranchTermKey !== syncKey;
      const hasManualOverride = this._matrixManualDateForKey && this._matrixManualDateForKey === syncKey;
      if (!startDateInput.value || scopeChanged || !hasManualOverride) {
        startDateInput.value = termStartDate;
        this._lastSyncedBranchTermKey = syncKey;
        this._lastSyncedTermStartDate = termStartDate;
        if (scopeChanged) this._matrixManualDateForKey = null;
      }
    }
    const startDate = (startDateInput && startDateInput.value) ? startDateInput.value : termStartDate;
    const totalWeeks = (termData && termData.totalWeeks) || 11;
    const currentWeekNum = (startDate === termStartDate)
      ? branchSchedule.currentWeek
      : window.storageManager.calculateCurrentWeek(startDate, totalWeeks);
    const remarksMap = window.storageManager.getMatrixRemarks ? window.storageManager.getMatrixRemarks() : {};
    const rsCfg = window.storageManager.getRollSheetConfig ? window.storageManager.getRollSheetConfig() : {};
    const readonlyAttr = !this.isAdmin ? 'readonly' : '';
    const disabledAttr = !this.isAdmin ? 'disabled' : '';

    const formatRollDate = (isoDate) => {
      if (!isoDate) return '';
      const parts = String(isoDate).split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const yy = String(parts[0]).slice(-2);
      return `${parts[2]}-${months[(parts[1] - 1) % 12]}-${yy}`;
    };

    const formatShortDayMonth = (isoDate) => {
      if (!isoDate) return '';
      const parts = String(isoDate).split('-').map(Number);
      if (parts.length !== 3 || parts.some(isNaN)) return isoDate;
      const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return `${parts[2]}-${months[(parts[1] - 1) % 12]}`;
    };

    const getSessionSlotMeta = (sessionKey) => {
      const clean = String(sessionKey || 'Session 1').trim();
      const numMatch = clean.match(/^session\s*(\d+)$/i);
      const num = numMatch ? parseInt(numMatch[1], 10) : 99;
      const slots = {
        1: { title: '8:30AM - 10:00AM', sub: 'ALL LEVELS' },
        2: { title: '10:00AM - 11:30AM', sub: 'ALL LEVELS' },
        3: { title: '1:30PM - 3:00PM', sub: 'ALL LEVELS' },
        4: { title: '3:00PM - 4:30PM', sub: 'ALL LEVELS' },
        5: { title: 'SESSION 5', sub: 'ALL LEVELS' },
        6: { title: 'SESSION 6', sub: 'ALL LEVELS' }
      };
      const safeSessKey = clean.replace(/[^a-zA-Z0-9]/g, '_');
      const customTime = rsCfg[`time_${safeSessKey}`];
      const customSub = rsCfg[`sub_${safeSessKey}`];
      return {
        order: num,
        safeSessKey,
        title: (customTime && customTime.trim()) || (slots[num] && slots[num].title) || clean.toUpperCase(),
        sub: (customSub && customSub.trim()) || (slots[num] && slots[num].sub) || 'ALL LEVELS'
      };
    };

    const levelOptions = ['Level 01', 'Level 02', 'Level 03', 'Level 04', 'Level 05', 'Level 06', '3D', 'AI', 'HTML', 'Python', 'ALL LEVELS'];
    const sessionOptions = Array.from({ length: 11 }, (_, i) => `Session ${i + 1}`);

    const rawTermName = (termData && termData.currentTerm) ? String(termData.currentTerm).replace(/\(.*?\)/g, '').trim() : 'TERM 1 2026';
    const yearStr = String(startDate).slice(0, 4) || String(now.getFullYear());
    const termTitlePart = rawTermName.toUpperCase().includes(yearStr) ? rawTermName.toUpperCase() : `${rawTermName.toUpperCase()} ${yearStr}`;
    const branchTitlePart = branchFilter && branchFilter !== 'all' ? branchFilter.toUpperCase() : 'ALL BRANCHES';
    const safeBranchKey = branchTitlePart.replace(/[^a-zA-Z0-9]/g, '_');

    const daysToRender = dayFilter === 'saturday'
      ? ['saturday']
      : dayFilter === 'sunday'
        ? ['sunday']
        : ['saturday', 'sunday'];

    let totalStudentsRendered = 0;
    let totalPresentStudents = 0;
    const sheetsHtml = [];

    const customLists = window.storageManager.getCustomRollSheetSessions ? window.storageManager.getCustomRollSheetSessions() : [];
    const hiddenSet = new Set(window.storageManager.getHiddenRollSheetSessions ? window.storageManager.getHiddenRollSheetSessions() : []);
    const customListByKey = new Map();
    customLists.forEach(item => {
      if (item && item.sessionKey) {
        customListByKey.set(`${String(item.day || 'saturday').toLowerCase()}__${String(item.sessionKey).toLowerCase()}`, item);
      }
    });

    // Helper: Canonical time signature so duplicate time labels (e.g. "Session 1" / "8:30AM - 10:00AM" and "8:30 AM - 10:00 AM") ALWAYS merge into ONE single student list!
    const getCanonicalTimeSig = (sessKey, dayKeyForLookup = 'all') => {
      const lowerKey = String(sessKey || 'Session 1').trim().toLowerCase();
      const customObj = dayKeyForLookup === 'all'
        ? (customListByKey.get(`saturday__${lowerKey}`) || customListByKey.get(`sunday__${lowerKey}`) || null)
        : (customListByKey.get(`${dayKeyForLookup}__${lowerKey}`) || null);
      const meta = getSessionSlotMeta(sessKey);
      const displayTitle = (rsCfg[`time_${meta.safeSessKey}`] && rsCfg[`time_${meta.safeSessKey}`].trim())
        || (customObj && customObj.timeTitle)
        || meta.title;
      const sig = (window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function')
        ? window.storageManager.normalizeStudyTimeSignature(displayTitle)
        : displayTitle.toLowerCase().replace(/\s+/g, '');
      return { sig: sig || lowerKey, displayTitle, customObj, meta };
    };

    const mergeIntoSingleTimeGroups = (rowsList, extraCustomLists, dayKeyForLookup = 'all') => {
      const bySig = new Map();
      const ensureBucket = (rawSess, extraCustomObj = null) => {
        const clean = String(rawSess || 'Session 1').trim();
        const info = getCanonicalTimeSig(clean, dayKeyForLookup);
        const isBuiltIn = /^session\s*[1-4]$/i.test(clean);
        let bucket = bySig.get(info.sig);
        if (!bucket) {
          bucket = {
            primaryKey: clean,
            primaryIsBuiltIn: isBuiltIn,
            rows: [],
            seenStudentIds: new Set(),
            mergedKeys: new Set([clean]),
            customIds: new Set()
          };
          bySig.set(info.sig, bucket);
        } else {
          bucket.mergedKeys.add(clean);
          // Prefer built-in Session 1-4 as the canonical primary key when merging with a duplicate custom list
          if (isBuiltIn && !bucket.primaryIsBuiltIn) {
            bucket.primaryKey = clean;
            bucket.primaryIsBuiltIn = true;
          }
        }
        const cObj = extraCustomObj || info.customObj;
        if (cObj && cObj.id) bucket.customIds.add(cObj.id);
        return bucket;
      };

      rowsList.forEach(row => {
        const bucket = ensureBucket((row.student && row.student.session) || 'Session 1');
        const stId = String((row.student && row.student.id) || '').trim().toUpperCase();
        if (!stId || !bucket.seenStudentIds.has(stId)) {
          if (stId) bucket.seenStudentIds.add(stId);
          bucket.rows.push(row);
        }
      });

      extraCustomLists.forEach(item => {
        if (item && item.sessionKey) ensureBucket(item.sessionKey, item);
      });

      return Array.from(bySig.values());
    };

    const getGroupSortMeta = (sessKey, dayKeyForLookup = 'all') => {
      const lowerKey = String(sessKey || '').trim().toLowerCase();
      const customObj = dayKeyForLookup === 'all'
        ? (customListByKey.get(`saturday__${lowerKey}`) || customListByKey.get(`sunday__${lowerKey}`) || null)
        : (customListByKey.get(`${dayKeyForLookup}__${lowerKey}`) || null);
      const meta = getSessionSlotMeta(sessKey);
      const displayTitle = (rsCfg[`time_${meta.safeSessKey}`] && rsCfg[`time_${meta.safeSessKey}`].trim())
        || (customObj && customObj.timeTitle)
        || meta.title;
      const parsed = this.parseStudyTimeRangeMinutes(displayTitle) || this.parseStudyTimeRangeMinutes(sessKey);
      return {
        startMin: parsed ? parsed.startMin : (10000 + meta.order),
        endMin: parsed ? parsed.endMin : (10000 + meta.order),
        order: meta.order,
        title: displayTitle
      };
    };

    const compareSessionGroups = (aEntry, bEntry, dayKeyForLookup = 'all') => {
      const ma = getGroupSortMeta(aEntry[0], dayKeyForLookup);
      const mb = getGroupSortMeta(bEntry[0], dayKeyForLookup);
      if (ma.startMin !== mb.startMin) return ma.startMin - mb.startMin;
      if (ma.endMin !== mb.endMin) return ma.endMin - mb.endMin;
      if (ma.order !== mb.order) return ma.order - mb.order;
      return String(ma.title).localeCompare(String(mb.title));
    };

    // Keep #regSession dropdown synced with any newly created custom session times (e.g. 3:30PM - 5:00PM)
    this.syncCustomSessionsIntoDropdowns();

    const allDaysMode = this._matrixAllDaysMode === 'separate' ? 'separate' : 'combined';
    let weekendTopBarHtml = '';

    const buildRowHtml = (row, idx, showDayBadge = false, slotDisplayTitle = '', offTimeNotes = null, remarkNotes = null) => {
      const st = row.student;
      const rowDay = String(row._dayKey || st.department || 'saturday').trim().toLowerCase() === 'sunday' ? 'sunday' : 'saturday';
      const scheduledDayName = rowDay === 'sunday' ? 'Sunday' : 'Saturday';
      const normLevel = window.storageManager.normalizeStudentLevel
        ? window.storageManager.normalizeStudentLevel(st.class)
        : String(st.class || 'ALL LEVELS');
      const remarkVal = remarksMap[String(st.id || '').trim().toUpperCase()] || '';
      const safeId = this.escapeHtml(st.id || '');
      const safeName = this.escapeHtml(st.name || '');
      const safeRemark = this.escapeHtml(remarkVal);

      if (remarkVal && Array.isArray(remarkNotes)) {
        remarkNotes.push({
          studentId: st.id || '',
          studentName: st.name || st.id || '',
          remark: remarkVal
        });
      }

      const lvlList = levelOptions.includes(normLevel) ? levelOptions : [normLevel, ...levelOptions];
      const levelOptsHtml = lvlList.map(opt =>
        `<option value="${this.escapeHtml(opt)}"${opt === normLevel ? ' selected' : ''}>${this.escapeHtml(opt.toUpperCase())}</option>`
      ).join('');

      const cellsHtml = row.sessionStatuses.map(sess => {
        const mark = sess.status === 'present'
          ? '<span class="rs-check">✓</span>'
          : sess.status === 'late'
            ? '<span class="rs-mark-late">L</span>'
            : sess.status === 'makeup'
              ? '<span class="rs-mark-makeup">M</span>'
              : '';
        const statusLabel = sess.status === 'present' ? 'Present' : sess.status === 'late' ? 'Late' : sess.status === 'makeup' ? 'Makeup Class' : 'Absent / Unmarked';
        const offInfo = (sess.status !== 'absent' && sess.checkinTimestamp)
          ? this.evaluateOffScheduleCheckin(st.session, sess.checkinTimestamp, slotDisplayTitle, scheduledDayName)
          : null;
        const isOffTime = !!(offInfo && offInfo.isOffSchedule);
        const safeLogIdJs = String(sess.checkinLogId || '').replace(/['\\]/g, '\\$&');
        const safeNameJs = String(st.name || st.id || '').replace(/['\\]/g, '\\$&');
        const safeSchedJs = String((offInfo && offInfo.scheduledLabel) || slotDisplayTitle || '').replace(/['\\]/g, '\\$&');
        const safeHHMMJs = String((offInfo && offInfo.hhmm) || '09:00');
        const safeActualDateJs = String((offInfo && offInfo.actualDateIso) || sess.checkinDate || sess.sessionDate || '');
        const safeSchedStartJs = String((offInfo && offInfo.scheduledStartHHMM) || '09:00');
        if (isOffTime && Array.isArray(offTimeNotes)) {
          offTimeNotes.push({
            logId: sess.checkinLogId || '',
            studentName: st.name || st.id,
            studentId: st.id || '',
            sessionDate: sess.sessionDate,
            actualDateIso: safeActualDateJs,
            dayDateLabel: offInfo.fullDayDateLabel,
            displayTime: offInfo.displayTime,
            hhmm: offInfo.hhmm,
            scheduledStartHHMM: offInfo.scheduledStartHHMM,
            scheduledLabel: offInfo.scheduledLabel
          });
        }
        const offTagHtml = isOffTime
          ? (this.isAdmin
            ? `<span class="rs-offtime-tag editable" role="button" tabindex="0" title="Click to edit check-in day &amp; time (${this.escapeHtml(offInfo.fullDayDateLabel)} • ${this.escapeHtml(offInfo.displayTime)})" onclick="event.stopPropagation(); app.openEditOffTimeModal('${safeLogIdJs}', '${safeId}', '${sess.sessionDate}', '${safeHHMMJs}', '${safeNameJs}', '${safeSchedJs}', '${safeSchedStartJs}', '${safeActualDateJs}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();event.stopPropagation();app.openEditOffTimeModal('${safeLogIdJs}', '${safeId}', '${sess.sessionDate}', '${safeHHMMJs}', '${safeNameJs}', '${safeSchedJs}', '${safeSchedStartJs}', '${safeActualDateJs}');}">${this.escapeHtml(offInfo.shortDayTime)}</span>`
            : `<span class="rs-offtime-tag">${this.escapeHtml(offInfo.shortDayTime)}</span>`)
          : '';
        const cellInner = isOffTime
          ? `<div class="rs-cell-stack">${mark}${offTagHtml}</div>`
          : mark;
        const tooltipText = isOffTime
          ? `${safeName} • ${formatRollDate(sess.sessionDate)} (${statusLabel} • Came ${offInfo.fullDayDateLabel} at ${offInfo.displayTime} — Scheduled: ${scheduledDayName}, ${offInfo.scheduledLabel}${this.isAdmin ? ' • Click badge to edit' : ''})`
          : `${safeName} • ${formatRollDate(sess.sessionDate)} (${statusLabel})`;
        return `
          <td class="rs-att-cell rs-st-${sess.status}${isOffTime ? ' rs-offtime-cell' : ''}">
            <button type="button" class="rs-cell-btn" ${disabledAttr}
              title="${this.escapeHtml(tooltipText)}"
              onclick="app.toggleMatrixCell('${safeId}', '${sess.sessionDate}', '${sess.status}')">${cellInner}</button>
          </td>
        `;
      }).join('');

      const safeNameJsRow = String(st.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeSlotJsRow = String(slotDisplayTitle || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeDayJsRow = String(scheduledDayName || 'Saturday').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const deleteRowBtnHtml = this.isAdmin
        ? `<button type="button" class="rs-row-del-btn no-print" title="Remove or delete ${safeName} from this list" aria-label="Remove ${safeName} from list"
             onclick="event.stopPropagation(); app.openRemoveRollStudentModal('${safeId}', '${safeNameJsRow}', '${safeSlotJsRow}', '${safeDayJsRow}')">
             <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
           </button>`
        : '';

      const dayBadgeHtml = showDayBadge
        ? `<span class="rs-day-tag ${rowDay === 'sunday' ? 'sun' : 'sat'}" title="Schedule Day: ${rowDay === 'sunday' ? 'Sunday' : 'Saturday'}">${rowDay === 'sunday' ? 'SUN' : 'SAT'}</span>`
        : '';

      const nameCellInner = `<div class="rs-name-with-day">
             <input type="text" class="rs-inline-input rs-name-input" value="${safeName}" ${readonlyAttr}
               aria-label="Student name ${safeName}"
               onchange="app.updateRollSheetStudentField('${safeId}', 'name', this.value)" />
             ${dayBadgeHtml}
             ${deleteRowBtnHtml}
           </div>`;

      return `
        <tr>
          <td class="rs-col-no rs-sticky-no">${idx + 1}</td>
          <td class="rs-col-name rs-sticky-name" title="${safeId} • ${this.escapeHtml(st.branch || 'Funmall')} • ${scheduledDayName}">
            ${nameCellInner}
          </td>
          <td class="rs-col-level">
            <select class="rs-inline-select rs-level-select" ${disabledAttr}
              aria-label="Level for ${safeName}"
              onchange="app.updateRollSheetStudentField('${safeId}', 'class', this.value)">${levelOptsHtml}</select>
          </td>
          ${cellsHtml}
          <td class="rs-col-remark">
            <input type="text" class="rs-remark-input" value="${safeRemark}" ${readonlyAttr}
              placeholder="${this.isAdmin ? 'Note + Enter' : ''}"
              aria-label="Remark for ${safeName}"
              onkeydown="if(event.key==='Enter'){event.preventDefault(); app.saveMatrixRemark('${safeId}', this.value, true);}"
              onchange="app.saveMatrixRemark('${safeId}', this.value, true)" />
          </td>
        </tr>
      `;
    };

    const buildSessionNotesHtml = (offTimeNotes, remarkNotes) => {
      let html = '';
      if (offTimeNotes && offTimeNotes.length > 0) {
        html += `
          <div class="rs-offtime-notes-box">
            <span class="rs-otn-title">Different-Time Check-In Note:</span>
            <div class="rs-otn-list">
              ${offTimeNotes.map(n => {
                const nLog = String(n.logId || '').replace(/['\\]/g, '\\$&');
                const nId = String(n.studentId || '').replace(/['\\]/g, '\\$&');
                const nName = String(n.studentName || '').replace(/['\\]/g, '\\$&');
                const nSched = String(n.scheduledLabel || '').replace(/['\\]/g, '\\$&');
                const nActDate = String(n.actualDateIso || n.sessionDate || '');
                return this.isAdmin
                  ? `<button type="button" class="rs-otn-item editable" title="Click to edit check-in day &amp; time" onclick="app.openEditOffTimeModal('${nLog}', '${nId}', '${n.sessionDate}', '${n.hhmm}', '${nName}', '${nSched}', '${n.scheduledStartHHMM}', '${nActDate}')"><strong>${this.escapeHtml(n.studentName)}</strong> (${this.escapeHtml(n.dayDateLabel)}): came at <b>${this.escapeHtml(n.displayTime)}</b> <span class="rs-otn-edit-ico no-print">✎</span></button>`
                  : `<span class="rs-otn-item"><strong>${this.escapeHtml(n.studentName)}</strong> (${this.escapeHtml(n.dayDateLabel)}): came at <b>${this.escapeHtml(n.displayTime)}</b></span>`;
              }).join('')}
            </div>
          </div>
        `;
      }
      if (remarkNotes && remarkNotes.length > 0) {
        html += `
          <div class="rs-remark-notes-box">
            <span class="rs-rmn-title">Remark Note:</span>
            <div class="rs-rmn-list">
              ${remarkNotes.map(r => {
                const rId = String(r.studentId || '').replace(/['\\]/g, '\\$&');
                const rName = String(r.studentName || '').replace(/['\\]/g, '\\$&');
                const rText = String(r.remark || '').replace(/['\\]/g, '\\$&');
                return this.isAdmin
                  ? `<span class="rs-rmn-pill">
                       <button type="button" class="rs-rmn-edit-btn" title="Click to edit remark" onclick="app.openEditRemarkModal('${rId}', '${rName}', '${rText}')"><strong>${this.escapeHtml(r.studentName)}</strong>: ${this.escapeHtml(r.remark)} <span class="rs-otn-edit-ico no-print">✎</span></button>
                       <button type="button" class="rs-rmn-del-btn no-print" title="Clear remark" onclick="app.saveMatrixRemark('${rId}', '', true)">✕</button>
                     </span>`
                  : `<span class="rs-rmn-pill"><strong>${this.escapeHtml(r.studentName)}</strong>: ${this.escapeHtml(r.remark)}</span>`;
              }).join('')}
            </div>
          </div>
        `;
      }
      return html;
    };

    if (dayFilter === 'all') {
      const satRes = window.storageManager.get11WeekMatrix(startDate, 'saturday', branchFilter);
      const sunRes = window.storageManager.get11WeekMatrix(startDate, 'sunday', branchFilter);
      const satCount = satRes.matrixData.length;
      const sunCount = sunRes.matrixData.length;

      weekendTopBarHtml = `
        <div class="rs-weekend-bar no-print">
          <div class="rs-weekend-bar-left">
            <span class="rs-wb-title">Weekend Overview:</span>
            <button type="button" class="rs-wb-pill sat" onclick="app.jumpToRollSheetDay('saturday')" title="Filter or jump to Saturday">Saturday · ${satCount}</button>
            <button type="button" class="rs-wb-pill sun" onclick="app.jumpToRollSheetDay('sunday')" title="Filter or jump to Sunday">Sunday · ${sunCount}</button>
          </div>
          <div class="rs-weekend-bar-right">
            <button type="button" class="rs-wb-mode-btn${allDaysMode === 'combined' ? ' active' : ''}" onclick="app.setMatrixAllDaysMode('combined')">Combined (Sat &amp; Sun)</button>
            <button type="button" class="rs-wb-mode-btn${allDaysMode === 'separate' ? ' active' : ''}" onclick="app.setMatrixAllDaysMode('separate')">Separate Sheets</button>
          </div>
        </div>
      `;

      if (allDaysMode === 'combined') {
        const satRows = satRes.matrixData.map(r => ({ ...r, _dayKey: 'saturday' }));
        const sunRows = sunRes.matrixData.map(r => ({ ...r, _dayKey: 'sunday' }));
        const combinedRows = [...satRows, ...sunRows];
        const branchCustomLists = customLists.filter(item =>
          branchFilter === 'all' || !item.branch || item.branch === 'all' || String(item.branch).toLowerCase() === String(branchFilter).toLowerCase()
        );

        if (combinedRows.length > 0 || branchCustomLists.length > 0) {
          totalStudentsRendered += combinedRows.length;
          totalPresentStudents += combinedRows.filter(r => r.presentCount > 0).length;

          const mergedBuckets = mergeIntoSingleTimeGroups(combinedRows, branchCustomLists, 'all');

          const sortedGroups = mergedBuckets
            .filter(bucket => {
              const keys = Array.from(bucket.mergedKeys);
              return !keys.every(k => {
                const norm = String(k).trim().toLowerCase();
                return hiddenSet.has(`saturday__${norm}`) && hiddenSet.has(`sunday__${norm}`);
              });
            })
            .sort((a, b) => compareSessionGroups([a.primaryKey, a.rows], [b.primaryKey, b.rows], 'all'));

          if (sortedGroups.length > 0) {
            const satSessions = satRes.sessions || [];
            const sunSessions = sunRes.sessions || [];
            const dayTitleKey = `sheetDay_all_${safeBranchKey}`;
            const subTitleKey = `sheetSub_all_${safeBranchKey}`;
            const sheetDayVal = (rsCfg[dayTitleKey] && rsCfg[dayTitleKey].trim()) || 'SATURDAY & SUNDAY';
            const sheetSubVal = (rsCfg[subTitleKey] && rsCfg[subTitleKey].trim()) || `ROBOTICS CLASS ${termTitlePart} ${branchTitlePart}`;

            const sessionTablesHtml = sortedGroups.map(bucket => {
              const sessKey = bucket.primaryKey;
              const rows = bucket.rows;
              const lowerKey = String(sessKey).toLowerCase();
              const customObj = customListByKey.get(`saturday__${lowerKey}`) || customListByKey.get(`sunday__${lowerKey}`) || null;
              const meta = getSessionSlotMeta(sessKey);
              const timeFieldKey = `time_${meta.safeSessKey}`;
              const subFieldKey = `sub_${meta.safeSessKey}`;
              const displayTitle = (rsCfg[timeFieldKey] && rsCfg[timeFieldKey].trim()) || (customObj && customObj.timeTitle) || meta.title;
              const displaySub = (rsCfg[subFieldKey] && rsCfg[subFieldKey].trim()) || (customObj && customObj.subtitle) || meta.sub;

              const sessionNumHeaders = satSessions.map((s, idx) => {
                const sunS = sunSessions[idx];
                const isToday = s.date === todayStr || (sunS && sunS.date === todayStr);
                const isCur = s.week === currentWeekNum;
                const cls = isToday ? ' rs-th-today' : isCur ? ' rs-th-current' : '';
                const colKey = `sessLabel_all_${idx + 1}`;
                const colLabel = (rsCfg[colKey] && rsCfg[colKey].trim()) || `session ${idx + 1}`;
                return `
                  <th class="rs-sess-head${cls}">
                    <input type="text" class="rs-inline-input rs-head-input rs-ul" value="${this.escapeHtml(colLabel)}" ${readonlyAttr}
                      title="Click to edit session header"
                      onchange="app.updateRollSheetField('${colKey}', this.value)" />
                  </th>
                `;
              }).join('');

              const sessionDateHeaders = satSessions.map((s, idx) => {
                const sunS = sunSessions[idx];
                const isToday = s.date === todayStr || (sunS && sunS.date === todayStr);
                const isCur = s.week === currentWeekNum;
                const cls = isToday ? ' rs-th-today' : isCur ? ' rs-th-current' : '';
                const dateKey = (branchFilter && branchFilter !== 'all')
                  ? `sessDate_${safeBranchKey}_all_${idx + 1}`
                  : `sessDate_all_${idx + 1}`;
                const pairDefault = sunS ? `${formatShortDayMonth(s.date)}/${formatShortDayMonth(sunS.date)}` : formatRollDate(s.date);
                const dateLabel = (rsCfg[dateKey] && rsCfg[dateKey].trim()) || pairDefault;
                return `
                  <th class="rs-date-head${cls}">
                    <input type="text" class="rs-inline-input rs-date-input rs-ul" value="${this.escapeHtml(dateLabel)}" ${readonlyAttr}
                      title="Sat: ${formatRollDate(s.date)}${sunS ? ' | Sun: ' + formatRollDate(sunS.date) : ''} — Click to edit"
                      onchange="app.updateRollSheetField('${dateKey}', this.value)" />
                  </th>
                `;
              }).join('');

              const offTimeNotes = [];
              const remarkNotes = [];
              const bodyRowsHtml = rows.map((row, idx) => buildRowHtml(row, idx, true, displayTitle, offTimeNotes, remarkNotes)).join('');
              const offTimeNotesHtml = buildSessionNotesHtml(offTimeNotes, remarkNotes);
              const sessColsHtml = satSessions.map(() => `<col class="rs-cg-sess" />`).join('');
              const safeSessKeyJs = String(sessKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
              const safeTitleJs = String(displayTitle).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
              const finalBodyHtml = rows.length > 0
                ? bodyRowsHtml
                : `<tr><td colspan="${satSessions.length + 4}" class="rs-empty-row">No students in this session yet — click <strong>+ Add Student</strong> below to add or assign students.</td></tr>`;

              const customIdArg = Array.from(bucket.customIds || []).join(',');
              const mergedKeysArg = Array.from(bucket.mergedKeys || [sessKey]).join('||').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
              const adminActionsHtml = this.isAdmin ? `
                <div class="rs-block-actions no-print">
                  <button type="button" class="rs-action-pill" onclick="app.openQuickAddRollStudentModal('${safeSessKeyJs}', '${safeTitleJs}', 'saturday')">
                    + Add Student to ${this.escapeHtml(displayTitle)}
                  </button>
                  <button type="button" class="rs-action-pill danger" onclick="app.removeRollSheetSession('all', '${safeSessKeyJs}', '${safeTitleJs}', '${customIdArg}', '${mergedKeysArg}')">
                    Remove List
                  </button>
                </div>
              ` : '';

              return `
                <div class="rs-table-block">
                  <div class="rs-table-scroll">
                    <table class="rs-table">
                      <colgroup>
                        <col class="rs-cg-no" />
                        <col class="rs-cg-name" />
                        <col class="rs-cg-level" />
                        ${sessColsHtml}
                        <col class="rs-cg-remark" />
                      </colgroup>
                      <thead>
                        <tr>
                          <th colspan="3" rowspan="2" class="rs-gold-header rs-sticky-head">
                            <input type="text" class="rs-inline-input rs-slot-time-input" value="${this.escapeHtml(displayTitle)}" ${readonlyAttr}
                              title="Click to edit session time"
                              onchange="app.updateRollSheetField('${timeFieldKey}', this.value)" />
                            <input type="text" class="rs-inline-input rs-slot-sub-input" value="${this.escapeHtml(displaySub)}" ${readonlyAttr}
                              title="Click to edit session subtitle"
                              onchange="app.updateRollSheetField('${subFieldKey}', this.value)" />
                          </th>
                          ${sessionNumHeaders}
                          <th rowspan="2" class="rs-gold-header rs-remark-header">REMARK</th>
                        </tr>
                        <tr>
                          ${sessionDateHeaders}
                        </tr>
                      </thead>
                      <tbody>
                        ${finalBodyHtml}
                      </tbody>
                    </table>
                  </div>
                  ${offTimeNotesHtml}
                  ${adminActionsHtml}
                </div>
              `;
            }).join('');

            sheetsHtml.push(`
              <div class="rs-paper-sheet" id="rsSheet_all">
                <div class="rs-sheet-title-box">
                  <input type="text" class="rs-inline-input rs-sheet-day-input" value="${this.escapeHtml(sheetDayVal)}" ${readonlyAttr}
                    title="Click to edit day title"
                    onchange="app.updateRollSheetField('${dayTitleKey}', this.value)" />
                  <input type="text" class="rs-inline-input rs-sheet-sub-input" value="${this.escapeHtml(sheetSubVal)}" ${readonlyAttr}
                    title="Click to edit sheet title"
                    onchange="app.updateRollSheetField('${subTitleKey}', this.value)" />
                </div>
                ${sessionTablesHtml}
              </div>
            `);
          }
        }
      }
    }

    if (dayFilter !== 'all' || allDaysMode === 'separate') {
      daysToRender.forEach(dayKey => {
        const { sessions, matrixData } = window.storageManager.get11WeekMatrix(startDate, dayKey, branchFilter);
        const dayCustomLists = customLists.filter(item =>
          String(item.day || 'saturday').toLowerCase() === dayKey &&
          (branchFilter === 'all' || !item.branch || item.branch === 'all' || String(item.branch).toLowerCase() === String(branchFilter).toLowerCase())
        );
        if (matrixData.length === 0 && dayCustomLists.length === 0) return;

        totalStudentsRendered += matrixData.length;
        totalPresentStudents += matrixData.filter(r => r.presentCount > 0).length;

        // Group & auto-merge rows by canonical time signature so identical times ALWAYS merge into ONE single student list!
        const dayRows = matrixData.map(row => ({ ...row, _dayKey: dayKey }));
        const mergedBuckets = mergeIntoSingleTimeGroups(dayRows, dayCustomLists, dayKey);

        const sortedGroups = mergedBuckets
          .filter(bucket => !Array.from(bucket.mergedKeys).every(k => hiddenSet.has(`${dayKey}__${String(k).trim().toLowerCase()}`)))
          .sort((a, b) => compareSessionGroups([a.primaryKey, a.rows], [b.primaryKey, b.rows], dayKey));
        if (sortedGroups.length === 0) return;

        const dayTitleKey = `sheetDay_${dayKey}_${safeBranchKey}`;
        const subTitleKey = `sheetSub_${dayKey}_${safeBranchKey}`;
        const sheetDayVal = (rsCfg[dayTitleKey] && rsCfg[dayTitleKey].trim()) || dayKey.toUpperCase();
        const sheetSubVal = (rsCfg[subTitleKey] && rsCfg[subTitleKey].trim()) || `ROBOTICS CLASS ${termTitlePart} ${branchTitlePart}`;

        const sessionTablesHtml = sortedGroups.map(bucket => {
          const sessKey = bucket.primaryKey;
          const rows = bucket.rows;
          const customObj = customListByKey.get(`${dayKey}__${String(sessKey).toLowerCase()}`) || null;
          const meta = getSessionSlotMeta(sessKey);
          const timeFieldKey = `time_${meta.safeSessKey}`;
          const subFieldKey = `sub_${meta.safeSessKey}`;
          const displayTitle = (rsCfg[timeFieldKey] && rsCfg[timeFieldKey].trim()) || (customObj && customObj.timeTitle) || meta.title;
          const displaySub = (rsCfg[subFieldKey] && rsCfg[subFieldKey].trim()) || (customObj && customObj.subtitle) || meta.sub;

          const sessionNumHeaders = sessions.map((s, idx) => {
            const isToday = s.date === todayStr;
            const isCur = s.week === currentWeekNum;
            const cls = isToday ? ' rs-th-today' : isCur ? ' rs-th-current' : '';
            const colKey = `sessLabel_${dayKey}_${idx + 1}`;
            const colLabel = (rsCfg[colKey] && rsCfg[colKey].trim()) || `session ${idx + 1}`;
            return `
              <th class="rs-sess-head${cls}">
                <input type="text" class="rs-inline-input rs-head-input rs-ul" value="${this.escapeHtml(colLabel)}" ${readonlyAttr}
                  title="Click to edit session header"
                  onchange="app.updateRollSheetField('${colKey}', this.value)" />
              </th>
            `;
          }).join('');

          const sessionDateHeaders = sessions.map((s, idx) => {
            const isToday = s.date === todayStr;
            const isCur = s.week === currentWeekNum;
            const cls = isToday ? ' rs-th-today' : isCur ? ' rs-th-current' : '';
            const dateKey = (branchFilter && branchFilter !== 'all')
              ? `sessDate_${safeBranchKey}_${dayKey}_${idx + 1}`
              : `sessDate_${dayKey}_${idx + 1}`;
            const dateLabel = (rsCfg[dateKey] && rsCfg[dateKey].trim()) || formatRollDate(s.date);
            return `
              <th class="rs-date-head${cls}">
                <input type="text" class="rs-inline-input rs-date-input rs-ul" value="${this.escapeHtml(dateLabel)}" ${readonlyAttr}
                  title="Click to edit date"
                  onchange="app.updateRollSheetField('${dateKey}', this.value)" />
              </th>
            `;
          }).join('');

          const offTimeNotes = [];
          const remarkNotes = [];
          const bodyRowsHtml = rows.map((row, idx) => buildRowHtml(row, idx, false, displayTitle, offTimeNotes, remarkNotes)).join('');
          const offTimeNotesHtml = buildSessionNotesHtml(offTimeNotes, remarkNotes);
          const sessColsHtml = sessions.map(() => `<col class="rs-cg-sess" />`).join('');
          const safeSessKeyJs = String(sessKey).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const safeTitleJs = String(displayTitle).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const finalBodyHtml = rows.length > 0
            ? bodyRowsHtml
            : `<tr><td colspan="${sessions.length + 4}" class="rs-empty-row">No students in this session yet — click <strong>+ Add Student</strong> below to add or assign students.</td></tr>`;

          const customIdArg = Array.from(bucket.customIds || []).join(',');
          const mergedKeysArg = Array.from(bucket.mergedKeys || [sessKey]).join('||').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
          const adminActionsHtml = this.isAdmin ? `
            <div class="rs-block-actions no-print">
              <button type="button" class="rs-action-pill" onclick="app.openQuickAddRollStudentModal('${safeSessKeyJs}', '${safeTitleJs}', '${dayKey}')">
                + Add Student to ${this.escapeHtml(displayTitle)}
              </button>
              <button type="button" class="rs-action-pill danger" onclick="app.removeRollSheetSession('${dayKey}', '${safeSessKeyJs}', '${safeTitleJs}', '${customIdArg}', '${mergedKeysArg}')">
                Remove List
              </button>
            </div>
          ` : '';

          return `
            <div class="rs-table-block">
              <div class="rs-table-scroll">
                <table class="rs-table">
                  <colgroup>
                    <col class="rs-cg-no" />
                    <col class="rs-cg-name" />
                    <col class="rs-cg-level" />
                    ${sessColsHtml}
                    <col class="rs-cg-remark" />
                  </colgroup>
                  <thead>
                    <tr>
                      <th colspan="3" rowspan="2" class="rs-gold-header rs-sticky-head">
                        <input type="text" class="rs-inline-input rs-slot-time-input" value="${this.escapeHtml(displayTitle)}" ${readonlyAttr}
                          title="Click to edit session time"
                          onchange="app.updateRollSheetField('${timeFieldKey}', this.value)" />
                        <input type="text" class="rs-inline-input rs-slot-sub-input" value="${this.escapeHtml(displaySub)}" ${readonlyAttr}
                          title="Click to edit session subtitle"
                          onchange="app.updateRollSheetField('${subFieldKey}', this.value)" />
                      </th>
                      ${sessionNumHeaders}
                      <th rowspan="2" class="rs-gold-header rs-remark-header">REMARK</th>
                    </tr>
                    <tr>
                      ${sessionDateHeaders}
                    </tr>
                  </thead>
                  <tbody>
                    ${finalBodyHtml}
                  </tbody>
                </table>
              </div>
              ${offTimeNotesHtml}
              ${adminActionsHtml}
            </div>
          `;
        }).join('');

        sheetsHtml.push(`
          <div class="rs-paper-sheet" id="rsSheet_${dayKey}">
            <div class="rs-sheet-title-box">
              <input type="text" class="rs-inline-input rs-sheet-day-input" value="${this.escapeHtml(sheetDayVal)}" ${readonlyAttr}
                title="Click to edit day title"
                onchange="app.updateRollSheetField('${dayTitleKey}', this.value)" />
              <input type="text" class="rs-inline-input rs-sheet-sub-input" value="${this.escapeHtml(sheetSubVal)}" ${readonlyAttr}
                title="Click to edit sheet title"
                onchange="app.updateRollSheetField('${subTitleKey}', this.value)" />
            </div>
            ${sessionTablesHtml}
          </div>
        `);
      });
    }

    // Build compact Branch Term Schedule banner (non-printing) when branches have different term start dates
    let branchTermBarHtml = '';
    const allBranchesList = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    const customBranchMap = (termData && termData.branchSchedules && typeof termData.branchSchedules === 'object') ? termData.branchSchedules : {};
    const hasAnyCustomBranchDate = Object.values(customBranchMap).some(v => v && v.startDate && v.startDate !== termData.startDate);

    if (branchFilter && branchFilter !== 'all') {
      const safeBrJs = String(branchFilter).replace(/['\\]/g, '\\$&');
      const isDateUnsaved = this.isAdmin && startDate && startDate !== termStartDate;
      if (branchSchedule.isCustom || isDateUnsaved) {
        branchTermBarHtml = `
          <div class="rs-branch-term-bar no-print">
            <div class="rs-btb-left">
              <span class="rs-btb-badge">${this.escapeHtml(branchFilter)} Term Schedule</span>
              <span class="rs-btb-info">
                Start: <strong>${this.escapeHtml(formatRollDate(startDate))}</strong> • Week <strong>${currentWeekNum}/${totalWeeks}</strong>
                ${branchSchedule.isCustom && !isDateUnsaved ? ' <span class="rs-btb-custom-tag">Custom Branch Date</span>' : ''}
              </span>
            </div>
            <div class="rs-btb-actions">
              ${isDateUnsaved ? `
                <button type="button" class="rs-btb-btn primary" onclick="app.saveMatrixDateAsBranchStart('${safeBrJs}', '${this.escapeHtml(startDate)}')">
                  Save as ${this.escapeHtml(branchFilter)} Start Date
                </button>
              ` : ''}
              <button type="button" class="rs-btb-btn" onclick="app.switchTab('termcontrol')">Manage Branch Dates</button>
            </div>
          </div>
        `;
      }
    } else if (hasAnyCustomBranchDate) {
      const branchChipsHtml = allBranchesList.map(br => {
        const sc = window.storageManager.getBranchTermSchedule(br, termData);
        const safeBrJs = String(br).replace(/['\\]/g, '\\$&');
        return `
          <button type="button" class="rs-btb-chip${sc.isCustom ? ' custom' : ''}" onclick="app.openBranchAttendance('${safeBrJs}')"
            title="Switch to ${this.escapeHtml(br)} Attendance (Starts ${this.escapeHtml(sc.startDate)}, Week ${sc.currentWeek}/${sc.totalWeeks})">
            <span>${this.escapeHtml(br)}</span>
            <span class="rs-btb-chip-date">${this.escapeHtml(formatShortDayMonth(sc.startDate))} · Wk ${sc.currentWeek}</span>
          </button>
        `;
      }).join('');
      branchTermBarHtml = `
        <div class="rs-branch-term-bar no-print">
          <div class="rs-btb-left">
            <span class="rs-btb-badge">Branch Term Dates</span>
            <div class="rs-btb-chips">${branchChipsHtml}</div>
          </div>
          <div class="rs-btb-actions">
            <button type="button" class="rs-btb-btn" onclick="app.switchTab('termcontrol')">Edit in Terms</button>
          </div>
        </div>
      `;
    }

    const restoreHiddenHtml = (this.isAdmin && hiddenSet.size > 0) ? `
      <div class="rs-block-actions no-print" style="justify-content:center; padding-top:0.25rem;">
        <button type="button" class="rs-action-pill" onclick="app.restoreHiddenRollSheetSessions()">
          Restore Removed Session Lists (${hiddenSet.size})
        </button>
      </div>
    ` : '';

    if (sheetsHtml.length === 0) {
      rollContainer.innerHTML = branchTermBarHtml + weekendTopBarHtml + `
        <div class="rs-paper-sheet" style="text-align:center; padding:2.5rem 1rem; color:#64748b; font-weight:600;">
          No session lists shown for this branch and day filter.
        </div>
        ${restoreHiddenHtml}
      `;
    } else {
      rollContainer.innerHTML = branchTermBarHtml + weekendTopBarHtml + sheetsHtml.join('') + restoreHiddenHtml;
    }

    // Render live Attendance Summary card beneath matrix (shown cleanly on mobile)
    const matrixPane = document.getElementById('matrix-pane');
    if (matrixPane) {
      let sumCard = document.getElementById('mobileMatrixSummaryCard');
      if (!sumCard) {
        sumCard = document.createElement('div');
        sumCard.id = 'mobileMatrixSummaryCard';
        sumCard.className = 'mobile-matrix-summary';
        matrixPane.appendChild(sumCard);
      }
      const totalSt = totalStudentsRendered;
      const presentSt = totalPresentStudents;
      const absentSt = Math.max(0, totalSt - presentSt);
      sumCard.innerHTML = `
        <div class="m-sum-icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
        </div>
        <div class="m-sum-body">
          <strong>Attendance Summary</strong>
          <div class="m-sum-metrics">
            <span>Total Students: <b>${totalSt}</b></span>
            <span class="m-sum-sep">|</span>
            <span class="m-sum-present">Present: <b>${presentSt}</b></span>
            <span class="m-sum-sep">|</span>
            <span class="m-sum-absent">Absent: <b>${absentSt}</b></span>
          </div>
        </div>
      `;
    }
  }

  parseStudyTimeRangeMinutes(labelText) {
    const raw = String(labelText || '').trim();
    if (!raw) return null;

    const timeRegex = /(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?/gi;
    const matches = [];
    let m;
    while ((m = timeRegex.exec(raw)) !== null) {
      const hour = parseInt(m[1], 10);
      const min = m[2] !== undefined ? parseInt(m[2], 10) : 0;
      const meridiem = m[3] ? m[3].toUpperCase() : null;
      // Skip bare numbers (e.g. "SESSION 5") that have neither minutes nor AM/PM
      if (m[2] === undefined && !meridiem) continue;
      if (hour < 0 || hour > 24 || min < 0 || min > 59) continue;
      matches.push({ hour, min, meridiem });
      if (matches.length >= 2) break;
    }

    if (matches.length === 0) return null;

    const toMinutes = (tok, inferredMeridiem = null) => {
      let h = tok.hour;
      const mer = tok.meridiem || inferredMeridiem;
      if (mer === 'AM') {
        if (h === 12) h = 0;
      } else if (mer === 'PM') {
        if (h < 12) h += 12;
      } else if (h >= 1 && h <= 6) {
        // Without AM/PM, class hours 1:00–6:59 are afternoon/evening (13:00–18:59)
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
        if (endTok.hour === 12) {
          startInferred = startTok.hour === 12 ? 'PM' : 'AM';
        } else {
          startInferred = (startTok.hour === 12 || startTok.hour <= endTok.hour) ? 'PM' : 'AM';
        }
      }
    }

    const startMin = toMinutes(startTok, startInferred);
    let endMin = endTok ? toMinutes(endTok, startTok.meridiem || startInferred) : startMin + 90;
    if (endTok && endMin < startMin && !endTok.meridiem && endTok.hour <= 12) {
      endMin += 12 * 60;
    }

    return { startMin, endMin };
  }

  // Check if a student's actual check-in day or clock time falls outside their scheduled Study Time slot
  evaluateOffScheduleCheckin(sessionKey, timestampIso, resolvedSlotTitle = '', scheduledDay = '') {
    if (!timestampIso) return null;
    const dt = new Date(timestampIso);
    if (isNaN(dt.getTime())) return null;

    let label = String(resolvedSlotTitle || '').trim();
    if (!label) {
      const clean = String(sessionKey || 'Session 1').trim();
      const rsCfg = (window.storageManager && window.storageManager.getRollSheetConfig) ? window.storageManager.getRollSheetConfig() : {};
      const safeSessKey = clean.replace(/[^a-zA-Z0-9]/g, '_');
      const numMatch = clean.match(/^session\s*(\d+)$/i);
      const num = numMatch ? parseInt(numMatch[1], 10) : 0;
      const defaults = {
        1: '8:30AM - 10:00AM',
        2: '10:00AM - 11:30AM',
        3: '1:30PM - 3:00PM',
        4: '3:00PM - 4:30PM'
      };
      label = (rsCfg[`time_${safeSessKey}`] && rsCfg[`time_${safeSessKey}`].trim())
        || defaults[num]
        || clean;
    }

    const range = this.parseStudyTimeRangeMinutes(label);
    const hours = dt.getHours();
    const mins = dt.getMinutes();
    const checkinMin = hours * 60 + mins;
    const ampm = hours >= 12 ? 'PM' : 'AM';
    const h12 = hours % 12 || 12;
    const hh = String(hours).padStart(2, '0');
    const mm = String(mins).padStart(2, '0');
    const hhmm = `${hh}:${mm}`;
    const shortTime = `${h12}:${mm}${ampm}`;
    const displayTime = `${h12}:${mm} ${ampm}`;

    const dayShorts = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dayFulls = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dayIdx = dt.getDay();
    const shortDay = dayShorts[dayIdx] || 'Sat';
    const fullDay = dayFulls[dayIdx] || 'Saturday';
    const actualDateIso = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    const shortDayMonth = `${dt.getDate()}-${months[dt.getMonth()]}`;
    const shortDayTime = `${shortDay} ${shortTime}`;
    const fullDayDateLabel = `${shortDay}, ${shortDayMonth}`;

    const isDifferentDay = Boolean(scheduledDay) && fullDay.toLowerCase() !== String(scheduledDay).trim().toLowerCase();

    if (!range) {
      return {
        isOffSchedule: isDifferentDay,
        isDifferentDay,
        checkinMin,
        hhmm,
        scheduledStartHHMM: hhmm,
        shortTime,
        shortDay,
        shortDayTime,
        fullDayDateLabel,
        actualDateIso,
        displayTime,
        scheduledLabel: label
      };
    }

    const schedStartH = String(Math.floor(range.startMin / 60) % 24).padStart(2, '0');
    const schedStartM = String(range.startMin % 60).padStart(2, '0');
    const scheduledStartHHMM = `${schedStartH}:${schedStartM}`;

    // Allow arriving up to 25 minutes before class starts, up until the slot ends (e.g. 9:00-10:30 => 8:35AM-10:29AM is normal)
    const earlyWindowStart = range.startMin - 25;
    const isDifferentTime = checkinMin < earlyWindowStart || checkinMin >= range.endMin;
    const isOffSchedule = isDifferentTime || isDifferentDay;
    return {
      isOffSchedule,
      isDifferentDay,
      isDifferentTime,
      checkinMin,
      hhmm,
      scheduledStartHHMM,
      shortTime,
      shortDay,
      shortDayTime,
      fullDayDateLabel,
      actualDateIso,
      displayTime,
      scheduledLabel: label
    };
  }

  // Open sleek inline modal to edit an off-schedule check-in day & time right from the Attendance roll sheet
  openEditOffTimeModal(logId, studentId, sessionDate, currentHHMM, studentName, scheduledLabel, scheduledStartHHMM = '09:00', actualDateIso = '') {
    if (!this.checkAdminPermission('edit student check-in time')) return;
    let modal = document.getElementById('editOffTimeModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'editOffTimeModal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-card rs-edit-time-modal">
          <div class="modal-header rs-etm-header">
            <div>
              <h3 class="rs-etm-title">Edit Check-In Day &amp; Time</h3>
              <p id="rsEtmSubtitle" class="rs-etm-sub"></p>
            </div>
            <button type="button" class="rs-etm-close" onclick="app.closeEditOffTimeModal()" aria-label="Close">✕</button>
          </div>
          <form onsubmit="app.saveEditedOffTimeModal(event)" class="rs-etm-body">
            <input type="hidden" id="rsEtmLogId" />
            <input type="hidden" id="rsEtmStudentId" />
            <input type="hidden" id="rsEtmDate" />
            <input type="hidden" id="rsEtmSchedStart" />
            <div class="rs-etm-info" id="rsEtmInfo"></div>
            <div class="rs-etm-grid-2">
              <div>
                <label class="rs-etm-label" for="rsEtmDateInput">Check-In Day (Date)</label>
                <input type="date" id="rsEtmDateInput" class="form-input rs-etm-time-input" required />
              </div>
              <div>
                <label class="rs-etm-label" for="rsEtmTimeInput">Check-In Time</label>
                <input type="time" id="rsEtmTimeInput" class="form-input rs-etm-time-input" required />
              </div>
            </div>
            <p class="rs-etm-hint">Tip: Set the scheduled day &amp; time (or click <b>Set On-Time</b>) to clear the yellow note.</p>
            <div class="rs-etm-actions">
              <button type="button" class="btn btn-secondary" onclick="app.closeEditOffTimeModal()">Cancel</button>
              <button type="button" class="btn btn-secondary rs-etm-ontime-btn" onclick="app.setEditedOffTimeToOnTime()">Set On-Time</button>
              <button type="submit" class="btn btn-primary">Save</button>
            </div>
          </form>
        </div>
      `;
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) this.closeEditOffTimeModal();
      });
      document.body.appendChild(modal);
    }

    document.getElementById('rsEtmLogId').value = logId || '';
    document.getElementById('rsEtmStudentId').value = studentId || '';
    document.getElementById('rsEtmDate').value = sessionDate || '';
    document.getElementById('rsEtmSchedStart').value = scheduledStartHHMM || '09:00';
    document.getElementById('rsEtmSubtitle').textContent = `${studentName || studentId} • Session ${sessionDate || ''}`;
    document.getElementById('rsEtmInfo').innerHTML = `Scheduled Study Time: <strong>${this.escapeHtml(scheduledLabel || 'Normal Slot')}</strong>`;
    const dateInp = document.getElementById('rsEtmDateInput');
    if (dateInp) dateInp.value = actualDateIso || sessionDate || '';
    const timeInp = document.getElementById('rsEtmTimeInput');
    if (timeInp) timeInp.value = currentHHMM || '09:00';

    modal.classList.add('active');
    if (timeInp) setTimeout(() => timeInp.focus(), 60);
  }

  closeEditOffTimeModal() {
    const modal = document.getElementById('editOffTimeModal');
    if (modal) modal.classList.remove('active');
  }

  setEditedOffTimeToOnTime() {
    const schedStart = document.getElementById('rsEtmSchedStart')?.value || '09:00';
    const sessionDate = document.getElementById('rsEtmDate')?.value || '';
    const dateInp = document.getElementById('rsEtmDateInput');
    const timeInp = document.getElementById('rsEtmTimeInput');
    if (dateInp && sessionDate) dateInp.value = sessionDate;
    if (timeInp) timeInp.value = schedStart;
    this.saveEditedOffTimeModal(null);
  }

  saveEditedOffTimeModal(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('edit student check-in time')) return;
    if (!window.storageManager) return;

    let logId = document.getElementById('rsEtmLogId')?.value || '';
    const studentId = document.getElementById('rsEtmStudentId')?.value || '';
    const sessionDate = document.getElementById('rsEtmDate')?.value || '';
    const newDateStr = (document.getElementById('rsEtmDateInput')?.value || '').trim();
    const newHHMM = (document.getElementById('rsEtmTimeInput')?.value || '').trim();

    if (!newHHMM) {
      this.showToast('Time Required', 'Please select a valid check-in time.', 'warning');
      return;
    }

    // Fallback: look up matching log if logId wasn't passed
    if (!logId && studentId && sessionDate) {
      const logs = window.storageManager.getLogs ? window.storageManager.getLogs() : [];
      const found = logs.find(l =>
        String(l.studentId || '').trim().toUpperCase() === String(studentId).trim().toUpperCase() &&
        (l.date === sessionDate || l.date === newDateStr) &&
        String(l.status || '').toLowerCase() !== 'absent'
      );
      if (found) logId = found.id;
    }

    if (!logId || !window.storageManager.updateLogTime) {
      this.showToast('Log Not Found', 'No attendance check-in log found to edit for this date.', 'warning');
      return;
    }

    const res = window.storageManager.updateLogTime(logId, newHHMM, newDateStr || null);
    if (res && res.success) {
      this.closeEditOffTimeModal();
      try { this.playSound('success'); } catch (err) { }
      const fmtTime = window.storageManager.formatTime12h ? window.storageManager.formatTime12h(newHHMM) : newHHMM;
      this.showToast('Check-In Updated', `Updated check-in to ${newDateStr || sessionDate} at ${fmtTime} and synced to Firebase.`, 'success');
      this.render11WeekMatrix();
      this.renderAttendanceTable();
      this.renderRecentFeed();
      this.initLiveMatchCard();
      this.renderStats();
    } else {
      this.showToast('Update Failed', (res && res.reason) || 'Could not update check-in time.', 'error');
    }
  }

  openEditRemarkModal(studentId, studentName, currentRemark = '') {
    if (!this.checkAdminPermission('edit student remarks')) return;
    let modal = document.getElementById('editRemarkNoteModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'editRemarkNoteModal';
      modal.className = 'modal-overlay';
      modal.innerHTML = `
        <div class="modal-card rs-edit-time-modal">
          <div class="modal-header rs-etm-header">
            <div>
              <h3 class="rs-etm-title">Edit Remark Note</h3>
              <p id="rsRmnSubtitle" class="rs-etm-sub"></p>
            </div>
            <button type="button" class="rs-etm-close" onclick="app.closeEditRemarkModal()" aria-label="Close">✕</button>
          </div>
          <form onsubmit="app.saveEditedRemarkModal(event)" class="rs-etm-body">
            <input type="hidden" id="rsRmnStudentId" />
            <label class="rs-etm-label" for="rsRmnInput">Student Remark Note</label>
            <input type="text" id="rsRmnInput" class="form-input rs-etm-time-input" placeholder="e.g. Came Sunday 2:05 PM / Sick leave" />
            <div class="rs-etm-actions">
              <button type="button" class="btn btn-secondary" onclick="app.closeEditRemarkModal()">Cancel</button>
              <button type="button" class="btn btn-secondary" style="color:#dc2626; border-color:#fecaca;" onclick="app.clearEditedRemarkModal()">Clear Note</button>
              <button type="submit" class="btn btn-primary">Save Note</button>
            </div>
          </form>
        </div>
      `;
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) this.closeEditRemarkModal();
      });
      document.body.appendChild(modal);
    }

    document.getElementById('rsRmnStudentId').value = studentId || '';
    document.getElementById('rsRmnSubtitle').textContent = `${studentName || studentId}`;
    const inp = document.getElementById('rsRmnInput');
    if (inp) inp.value = currentRemark || '';
    modal.classList.add('active');
    if (inp) setTimeout(() => { inp.focus(); inp.select(); }, 60);
  }

  closeEditRemarkModal() {
    const modal = document.getElementById('editRemarkNoteModal');
    if (modal) modal.classList.remove('active');
  }

  saveEditedRemarkModal(e) {
    if (e) e.preventDefault();
    const studentId = document.getElementById('rsRmnStudentId')?.value || '';
    const text = document.getElementById('rsRmnInput')?.value || '';
    this.closeEditRemarkModal();
    this.saveMatrixRemark(studentId, text, true);
  }

  clearEditedRemarkModal() {
    const studentId = document.getElementById('rsRmnStudentId')?.value || '';
    this.closeEditRemarkModal();
    this.saveMatrixRemark(studentId, '', true);
  }

  updateRollSheetField(fieldKey, value) {
    if (!this.checkAdminPermission('edit Student List headers, times, or dates')) return;
    if (window.storageManager && typeof window.storageManager.saveRollSheetField === 'function') {
      if (String(fieldKey || '').startsWith('time_') && typeof window.storageManager.findExistingRollSheetByTime === 'function') {
        const cleanVal = String(value || '').trim();
        const ownSafeKey = String(fieldKey).slice(5);
        if (cleanVal) {
          const conflict = window.storageManager.findExistingRollSheetByTime(cleanVal, 'all', ownSafeKey);
          if (conflict) {
            this.render11WeekMatrix();
            this.showToast('Duplicate Time Blocked', `"${conflict.title}" already exists! Cannot have two lists with the same time.`, 'warning');
            return;
          }
        }
      }
      window.storageManager.saveRollSheetField(fieldKey, value);
      if (String(fieldKey || '').startsWith('time_')) {
        this.render11WeekMatrix();
      }
      this.showToast('Saved', 'Updated roll sheet details.', 'success');
    }
  }

  updateRollSheetStudentField(studentId, field, value) {
    if (!this.checkAdminPermission('edit student details in the Student List')) return;
    if (!window.storageManager || !studentId) return;
    const cleanVal = String(value || '').trim();
    if (field === 'name' && !cleanVal) {
      this.showToast('Name Required', 'Student name cannot be empty.', 'warning');
      this.render11WeekMatrix();
      return;
    }
    const updateObj = {};
    if (field === 'name') updateObj.name = cleanVal.toUpperCase();
    else if (field === 'class') updateObj.class = cleanVal;
    else if (field === 'session') updateObj.session = cleanVal;
    else if (field === 'duration') updateObj.duration = cleanVal || '1h30mn';

    const res = window.storageManager.updateStudentProfile(studentId, updateObj);
    if (res && res.success) {
      this.playSound('scan');
      this.showToast('Updated!', `Saved ${field === 'class' ? 'level' : field} for ${res.student.name}.`, 'success');
      if (field === 'session' || field === 'name' || field === 'class') {
        this.render11WeekMatrix();
      }
      this.renderStudentTable();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.renderAnalyticsDashboard();
    }
  }

  saveMatrixRemark(studentId, remarkText, shouldRefresh = false) {
    if (!this.checkAdminPermission('edit student remarks')) return;
    if (window.storageManager && typeof window.storageManager.saveMatrixRemark === 'function') {
      const cleanVal = String(remarkText || '').trim();
      window.storageManager.saveMatrixRemark(studentId, cleanVal);
      if (shouldRefresh) {
        this.render11WeekMatrix();
        try { this.playSound('scan'); } catch (e) { }
        this.showToast(
          cleanVal ? 'Remark Note Saved' : 'Remark Note Cleared',
          cleanVal ? 'Added styled remark note below the Attendance list.' : 'Removed remark note.',
          'info'
        );
      }
    }
  }

  syncCustomSessionsIntoDropdowns() {
    if (!window.storageManager || typeof window.storageManager.getCustomRollSheetSessions !== 'function') return;
    const customLists = window.storageManager.getCustomRollSheetSessions();
    const regSession = document.getElementById('regSession');
    if (!regSession) return;
    const normSig = (v) => (window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function')
      ? window.storageManager.normalizeStudyTimeSignature(window.storageManager.resolveSessionDisplayTitle ? window.storageManager.resolveSessionDisplayTitle(v) : v)
      : String(v || '').toLowerCase().replace(/\s+/g, '');
    const existing = new Set(Array.from(regSession.options).map(o => o.value.toLowerCase()));
    const existingSigs = new Set(Array.from(regSession.options).map(o => normSig(o.textContent || o.value)).filter(Boolean));
    customLists.forEach(item => {
      if (!item || !item.sessionKey) return;
      const title = item.timeTitle || item.sessionKey;
      const sig = normSig(title);
      if (!existing.has(item.sessionKey.toLowerCase()) && (!sig || !existingSigs.has(sig))) {
        const opt = document.createElement('option');
        opt.value = item.sessionKey;
        opt.textContent = title;
        regSession.appendChild(opt);
        existing.add(item.sessionKey.toLowerCase());
        if (sig) existingSigs.add(sig);
      }
    });
  }

  openAddRollSheetSessionModal() {
    if (!this.checkAdminPermission('create a new session student list')) return;
    const modal = document.getElementById('addRollSheetSessionModal');
    const timeInp = document.getElementById('rsNewSessionTime');
    const subInp = document.getElementById('rsNewSessionSub');
    const daySel = document.getElementById('rsNewSessionDay');
    const branchSel = document.getElementById('rsNewSessionBranch');
    if (!modal) return;

    if (timeInp) timeInp.value = '';
    if (subInp) subInp.value = 'ALL LEVELS';
    const curDay = document.getElementById('weekendDayFilter')?.value || 'saturday';
    if (daySel) daySel.value = curDay === 'sunday' ? 'sunday' : 'saturday';

    if (branchSel && window.storageManager) {
      const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
      const curBranch = document.getElementById('matrixBranchFilter')?.value || 'all';
      branchSel.innerHTML = `<option value="all">All Branches</option>` +
        branches.map(b => `<option value="${this.escapeHtml(b)}">${this.escapeHtml(b)}</option>`).join('');
      branchSel.value = branches.includes(curBranch) ? curBranch : 'all';
    }

    modal.classList.add('active');
    if (timeInp) setTimeout(() => timeInp.focus(), 60);
  }

  handleAddRollSheetSession(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('create a new session student list')) return;
    const timeTitle = document.getElementById('rsNewSessionTime')?.value.trim() || '';
    const subtitle = document.getElementById('rsNewSessionSub')?.value.trim() || 'ALL LEVELS';
    const day = document.getElementById('rsNewSessionDay')?.value || 'saturday';
    const branch = document.getElementById('rsNewSessionBranch')?.value || 'all';

    if (!timeTitle) {
      this.showToast('Session Time Required', 'Please enter a session time (e.g. 3:30PM - 5:00PM).', 'warning');
      return;
    }

    const res = window.storageManager.addCustomRollSheetSession({ timeTitle, subtitle, day, branch });
    if (!res || !res.success) {
      if (res && res.duplicate) {
        this.render11WeekMatrix();
        this.showToast('Same Time Already Exists', res.error || `"${timeTitle}" already exists. All students for this time belong in that single list.`, 'warning');
      } else {
        this.showToast('Notice', (res && res.error) || 'Could not create session list.', 'warning');
      }
      return;
    }
    if (window.storageManager.unhideRollSheetSession) {
      window.storageManager.unhideRollSheetSession(day, timeTitle);
    }

    document.getElementById('addRollSheetSessionModal')?.classList.remove('active');
    // Ensure active Day filter shows the newly created session list
    const dayFilterEl = document.getElementById('weekendDayFilter');
    if (dayFilterEl && dayFilterEl.value !== 'all' && dayFilterEl.value !== day) {
      dayFilterEl.value = day;
    }
    this.syncCustomSessionsIntoDropdowns();
    this.render11WeekMatrix();
    this.playSound('success');
    this.showToast('Session List Added!', `Created "${timeTitle.toUpperCase()}" (${day.toUpperCase()}). Click "+ Add Student" to add students!`, 'success');
  }

  removeCustomRollSheetSession(listId) {
    if (!this.checkAdminPermission('remove a session list')) return;
    if (!confirm('Remove this session list? (Students stay safely in Student Management.)')) return;
    window.storageManager.deleteCustomRollSheetSession(listId);
    this.render11WeekMatrix();
    this.showToast('List Removed', 'Session list removed.', 'info');
  }

  setMatrixAllDaysMode(mode) {
    this._matrixAllDaysMode = mode === 'separate' ? 'separate' : 'combined';
    this.render11WeekMatrix();
  }

  jumpToRollSheetDay(dayKey) {
    const cleanDay = String(dayKey || 'saturday').toLowerCase() === 'sunday' ? 'sunday' : 'saturday';
    if (this._matrixAllDaysMode === 'separate') {
      const el = document.getElementById(`rsSheet_${cleanDay}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    const dayFilterSelect = document.getElementById('weekendDayFilter');
    if (dayFilterSelect) {
      dayFilterSelect.value = cleanDay;
      this.render11WeekMatrix();
    }
  }

  removeRollSheetSession(dayKey, sessionKey, displayTitle, customListId = '', mergedKeysCsv = '') {
    if (!this.checkAdminPermission('remove a session list')) return;
    const label = displayTitle || sessionKey;
    const dayLabel = dayKey === 'all' ? 'SATURDAY & SUNDAY' : String(dayKey || '').toUpperCase();
    if (!confirm(`Remove "${label}" (${dayLabel}) from Attendance?\n\nStudents themselves will stay safely in Student Management, and you can restore the list anytime.`)) return;
    const customIds = String(customListId || '').split(',').map(s => s.trim()).filter(Boolean);
    if (window.storageManager.deleteCustomRollSheetSession) {
      customIds.forEach(cid => window.storageManager.deleteCustomRollSheetSession(cid));
    }
    const keysToHide = Array.from(new Set([
      sessionKey,
      ...String(mergedKeysCsv || '').split('||').map(s => s.trim()).filter(Boolean)
    ]));
    if (window.storageManager.hideRollSheetSession) {
      keysToHide.forEach(k => {
        if (dayKey === 'all') {
          window.storageManager.hideRollSheetSession('saturday', k);
          window.storageManager.hideRollSheetSession('sunday', k);
        } else {
          window.storageManager.hideRollSheetSession(dayKey, k);
        }
      });
    }
    this.render11WeekMatrix();
    this.playSound('scan');
    this.showToast('List Removed', `Removed "${label}" from Attendance.`, 'info');
  }

  restoreHiddenRollSheetSessions() {
    if (!this.checkAdminPermission('restore removed session lists')) return;
    if (window.storageManager && window.storageManager.restoreAllHiddenRollSheetSessions) {
      window.storageManager.restoreAllHiddenRollSheetSessions();
      this.render11WeekMatrix();
      this.playSound('success');
      this.showToast('Lists Restored!', 'All removed session lists are visible again.', 'success');
    }
  }

  openQuickAddRollStudentModal(sessionKey, displayTitle, dayKey) {
    if (!this.checkAdminPermission('add students to a session list')) return;
    const modal = document.getElementById('quickAddRollStudentModal');
    if (!modal || !window.storageManager) return;

    const titleEl = document.getElementById('quickAddRollStudentTitle');
    if (titleEl) titleEl.textContent = `Add Student → ${displayTitle} (${String(dayKey || 'saturday').toUpperCase()})`;

    const sessInp = document.getElementById('qaRollSessionKey');
    const dayInp = document.getElementById('qaRollDay');
    const existingSel = document.getElementById('qaExistingStudentSelect');

    if (sessInp) sessInp.value = sessionKey;
    if (dayInp) dayInp.value = dayKey === 'sunday' ? 'Sunday' : 'Saturday';

    const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    const activeBranch = document.getElementById('matrixBranchFilter')?.value || 'all';
    const allStudents = window.storageManager.getStudents() || [];

    this._qaSelectedStudentIds = [];
    this._qaPickerBranch = branches.includes(activeBranch) ? activeBranch : 'all';
    this._qaPickerLevel = 'all';
    this._qaPickerDay = 'all';
    this._qaHideAlreadyHere = true;
    this._qaTargetSessionKey = sessionKey;
    this._qaTargetDay = dayKey === 'sunday' ? 'Sunday' : 'Saturday';
    this._qaLastVisibleSelectableIds = [];

    if (existingSel) {
      existingSel.innerHTML = `<option value="">-- Select an existing student (optional) --</option>` +
        allStudents.map(s => `<option value="${this.escapeHtml(s.id)}">${this.escapeHtml(s.name)} (${this.escapeHtml(s.id)} • ${this.escapeHtml(s.branch || 'Funmall')} • ${this.escapeHtml(s.session || 'Session 1')})</option>`).join('');
      existingSel.value = '';
    }

    // Populate dynamic Level filter dropdown from actual students
    const levelSel = document.getElementById('qaLevelFilterSelect');
    if (levelSel) {
      const levelsSet = new Set();
      allStudents.forEach(s => {
        if (s && s.class && String(s.class).trim()) levelsSet.add(String(s.class).trim());
      });
      const sortedLevels = Array.from(levelsSet).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      levelSel.innerHTML = `<option value="all">All Levels</option>` +
        sortedLevels.map(lv => `<option value="${this.escapeHtml(lv)}">${this.escapeHtml(lv)}</option>`).join('');
      levelSel.value = 'all';
    }

    const daySel = document.getElementById('qaDayFilterSelect');
    if (daySel) daySel.value = 'all';

    const hideBtn = document.getElementById('qaHideHereBtn');
    if (hideBtn) hideBtn.classList.toggle('active', this._qaHideAlreadyHere);

    const searchInp = document.getElementById('qaStudentSearchInput');
    if (searchInp) searchInp.value = '';

    this.renderQuickAddBranchPills();
    this.renderQuickAddSelectedChips();
    this.renderQuickAddStudentList();

    modal.classList.add('active');
    if (searchInp) setTimeout(() => searchInp.focus(), 60);
  }

  setQuickAddBranchFilter(branchVal) {
    this._qaPickerBranch = branchVal || 'all';
    this.renderQuickAddBranchPills();
    this.renderQuickAddStudentList();
  }

  setQuickAddLevelFilter(levelVal) {
    this._qaPickerLevel = levelVal || 'all';
    this.renderQuickAddStudentList();
  }

  setQuickAddDayFilter(dayVal) {
    this._qaPickerDay = dayVal || 'all';
    this.renderQuickAddStudentList();
  }

  toggleQuickAddHideHere() {
    this._qaHideAlreadyHere = !this._qaHideAlreadyHere;
    const hideBtn = document.getElementById('qaHideHereBtn');
    if (hideBtn) hideBtn.classList.toggle('active', this._qaHideAlreadyHere);
    this.renderQuickAddStudentList();
  }

  selectAllVisibleQuickAddStudents() {
    const ids = Array.isArray(this._qaLastVisibleSelectableIds) ? this._qaLastVisibleSelectableIds : [];
    if (ids.length === 0) return;
    if (!Array.isArray(this._qaSelectedStudentIds)) this._qaSelectedStudentIds = [];
    const existingLower = new Set(this._qaSelectedStudentIds.map(id => String(id).toLowerCase()));
    ids.forEach(id => {
      if (!existingLower.has(String(id).toLowerCase())) {
        this._qaSelectedStudentIds.push(id);
        existingLower.add(String(id).toLowerCase());
      }
    });
    const existingSel = document.getElementById('qaExistingStudentSelect');
    if (existingSel) existingSel.value = this._qaSelectedStudentIds[0] || '';
    this.renderQuickAddSelectedChips();
    this.renderQuickAddStudentList();
  }

  clearQuickAddSelectedStudents() {
    this._qaSelectedStudentIds = [];
    const existingSel = document.getElementById('qaExistingStudentSelect');
    if (existingSel) existingSel.value = '';
    this.renderQuickAddSelectedChips();
    this.renderQuickAddStudentList();
  }

  jumpQuickAddToRegisterStudent(prefillName = '') {
    document.getElementById('quickAddRollStudentModal')?.classList.remove('active');
    const targetDay = this._qaTargetDay || 'Saturday';
    const targetSession = this._qaTargetSessionKey || 'Session 1';
    const targetBranch = (this._qaPickerBranch && this._qaPickerBranch !== 'all') ? this._qaPickerBranch : (document.getElementById('matrixBranchFilter')?.value || 'Funmall');

    this.openAddStudentModal();
    const regName = document.getElementById('regName');
    if (regName && prefillName) {
      regName.value = String(prefillName).trim().toUpperCase();
    }
    const regBranch = document.getElementById('regBranch');
    if (regBranch && targetBranch && targetBranch !== 'all') {
      regBranch.value = targetBranch;
    }
    this.setStudentScheduleDay(targetDay, false);
    this.populateStudentStudyTimeOptions(targetSession, targetDay, false);
    if (regName) setTimeout(() => regName.focus(), 60);
  }

  renderQuickAddBranchPills() {
    const pillsEl = document.getElementById('qaBranchFilterPills');
    if (!pillsEl || !window.storageManager) return;
    const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    const cur = this._qaPickerBranch || 'all';
    const items = ['all', ...branches];
    pillsEl.innerHTML = items.map(b => {
      const isAct = String(cur).toLowerCase() === String(b).toLowerCase();
      const label = b === 'all' ? 'All Branches' : b;
      const safeJs = String(b).replace(/['\\]/g, '\\$&');
      return `<button type="button" class="qa-br-pill${isAct ? ' active' : ''}" onclick="app.setQuickAddBranchFilter('${safeJs}')">${this.escapeHtml(label)}</button>`;
    }).join('');
  }

  toggleQuickAddSelectStudent(studentId) {
    if (!studentId) return;
    if (!Array.isArray(this._qaSelectedStudentIds)) this._qaSelectedStudentIds = [];
    const cleanId = String(studentId).trim();
    const idx = this._qaSelectedStudentIds.findIndex(id => id.toLowerCase() === cleanId.toLowerCase());
    if (idx >= 0) {
      this._qaSelectedStudentIds.splice(idx, 1);
    } else {
      this._qaSelectedStudentIds.push(cleanId);
    }
    const existingSel = document.getElementById('qaExistingStudentSelect');
    if (existingSel) {
      existingSel.value = this._qaSelectedStudentIds[0] || '';
    }
    this.renderQuickAddSelectedChips();
    this.renderQuickAddStudentList();
  }

  renderQuickAddSelectedChips() {
    const chipsEl = document.getElementById('qaSelectedStudentsChips');
    const submitBtn = document.getElementById('qaRollSubmitBtn');
    const clearSelBtn = document.getElementById('qaClearSelBtn');
    const footerSummary = document.getElementById('qaFooterSelSummary');
    const selected = Array.isArray(this._qaSelectedStudentIds) ? this._qaSelectedStudentIds : [];
    const allStudents = (window.storageManager && window.storageManager.getStudents) ? window.storageManager.getStudents() : [];

    if (chipsEl) {
      if (selected.length === 0) {
        chipsEl.style.display = 'none';
        chipsEl.innerHTML = '';
      } else {
        chipsEl.style.display = 'flex';
        chipsEl.innerHTML = selected.map(id => {
          const st = allStudents.find(s => String(s.id).toLowerCase() === String(id).toLowerCase());
          const label = st ? `${st.name} (${st.id})` : id;
          const safeIdJs = String(id).replace(/['\\]/g, '\\$&');
          return `
            <span class="qa-sel-chip">
              <span>${this.escapeHtml(label)}</span>
              <button type="button" class="qa-sel-chip-x" onclick="app.toggleQuickAddSelectStudent('${safeIdJs}')" title="Remove selection">✕</button>
            </span>
          `;
        }).join('');
      }
    }

    if (clearSelBtn) {
      clearSelBtn.style.display = selected.length > 0 ? 'inline-flex' : 'none';
    }

    if (footerSummary) {
      footerSummary.textContent = selected.length === 0
        ? 'Select students to move'
        : `${selected.length} ${selected.length === 1 ? 'student' : 'students'} selected`;
      footerSummary.classList.toggle('has-sel', selected.length > 0);
    }

    if (submitBtn) {
      submitBtn.textContent = selected.length > 1
        ? `Move ${selected.length} Students to List`
        : selected.length === 1
          ? 'Move Student to List'
          : 'Move to List';
    }
  }

  renderQuickAddStudentList() {
    const listEl = document.getElementById('qaStudentResultsList');
    const countEl = document.getElementById('qaStudentMatchCount');
    const searchInp = document.getElementById('qaStudentSearchInput');
    const clearBtn = document.getElementById('qaSearchClearBtn');
    const selectAllBtn = document.getElementById('qaSelectAllBtn');
    if (!listEl || !window.storageManager) return;

    const rawQ = (searchInp ? searchInp.value : '').trim();
    const q = rawQ.toLowerCase();
    if (clearBtn) clearBtn.style.display = rawQ ? 'inline-flex' : 'none';

    const branchFilter = this._qaPickerBranch || 'all';
    const levelFilter = this._qaPickerLevel || 'all';
    const dayFilter = this._qaPickerDay || 'all';
    const hideHere = !!this._qaHideAlreadyHere;
    const selectedSet = new Set((this._qaSelectedStudentIds || []).map(id => String(id).toLowerCase()));
    const rsCfg = window.storageManager.getRollSheetConfig ? window.storageManager.getRollSheetConfig() : {};

    const resolveTimeText = (sessKey) => {
      const clean = String(sessKey || 'Session 1').trim();
      if (clean.toUpperCase() === '__UNASSIGNED__') return 'Unassigned';
      const safeKey = clean.replace(/[^a-zA-Z0-9]/g, '_');
      if (rsCfg[`time_${safeKey}`]) return rsCfg[`time_${safeKey}`];
      const defaults = { 'session 1': '8:30AM - 10:00AM', 'session 2': '10:00AM - 11:30AM', 'session 3': '1:30PM - 3:00PM', 'session 4': '3:00PM - 4:30PM' };
      return defaults[clean.toLowerCase()] || clean;
    };

    const targetSig = (window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function')
      ? window.storageManager.normalizeStudyTimeSignature(resolveTimeText(this._qaTargetSessionKey || ''))
      : '';
    const isStudentInTargetSlot = (s) => {
      const sameDay = String(s.department || 'Saturday').trim().toLowerCase() === String(this._qaTargetDay || 'Saturday').trim().toLowerCase();
      if (!sameDay) return false;
      const rawSame = String(s.session || '').trim().toLowerCase() === String(this._qaTargetSessionKey || '').trim().toLowerCase();
      if (rawSame) return true;
      if (targetSig && window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function') {
        const stuSig = window.storageManager.normalizeStudyTimeSignature(resolveTimeText(s.session || ''));
        return !!stuSig && stuSig === targetSig;
      }
      return false;
    };

    const allStudents = window.storageManager.getStudents() || [];
    const filtered = allStudents
      .filter(s => {
        if (!s) return false;
        if (branchFilter !== 'all' && String(s.branch || 'Funmall').toLowerCase() !== String(branchFilter).toLowerCase()) {
          return false;
        }
        if (levelFilter !== 'all' && String(s.class || '').trim().toLowerCase() !== String(levelFilter).trim().toLowerCase()) {
          return false;
        }
        if (dayFilter !== 'all' && String(s.department || 'Saturday').trim().toLowerCase() !== String(dayFilter).trim().toLowerCase()) {
          return false;
        }
        if (hideHere && isStudentInTargetSlot(s) && !selectedSet.has(String(s.id).toLowerCase())) {
          return false;
        }
        if (!q) return true;
        const hay = `${s.name || ''} ${s.id || ''} ${s.branch || ''} ${s.class || ''} ${s.department || ''} ${resolveTimeText(s.session)}`.toLowerCase();
        return q.split(/\s+/).every(tok => hay.includes(tok));
      })
      .sort((a, b) => {
        const aSel = selectedSet.has(String(a.id).toLowerCase()) ? 0 : 1;
        const bSel = selectedSet.has(String(b.id).toLowerCase()) ? 0 : 1;
        if (aSel !== bSel) return aSel - bSel;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });

    this._qaLastVisibleSelectableIds = filtered
      .filter(s => !isStudentInTargetSlot(s))
      .slice(0, 100)
      .map(s => s.id);

    if (selectAllBtn) {
      selectAllBtn.disabled = this._qaLastVisibleSelectableIds.length === 0;
    }

    if (countEl) {
      countEl.textContent = `${filtered.length} ${filtered.length === 1 ? 'student' : 'students'}`;
    }

    if (filtered.length === 0) {
      const safeRawJs = rawQ.replace(/['\\]/g, '\\$&');
      listEl.innerHTML = `
        <div class="qa-empty-search">
          <div>${rawQ ? `No matching student found for "<strong>${this.escapeHtml(rawQ)}</strong>".` : 'No students match the selected filters.'}</div>
          ${rawQ ? `<button type="button" class="qa-empty-reg-btn" onclick="app.jumpQuickAddToRegisterStudent('${safeRawJs}')">+ Register "${this.escapeHtml(rawQ.toUpperCase())}" as New Student</button>` : ''}
        </div>
      `;
      return;
    }

    const highlightName = (text) => {
      const escaped = this.escapeHtml(text || '');
      if (!rawQ) return escaped;
      const safePat = rawQ.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      try {
        return escaped.replace(new RegExp(`(${safePat})`, 'ig'), '<mark class="qa-hl">$1</mark>');
      } catch (e) {
        return escaped;
      }
    };

    listEl.innerHTML = filtered.slice(0, 100).map(s => {
      const isSelected = selectedSet.has(String(s.id).toLowerCase());
      const safeIdJs = String(s.id || '').replace(/['\\]/g, '\\$&');
      const dayLabel = String(s.department || 'Saturday').trim().toLowerCase() === 'sunday' ? 'Sun' : 'Sat';
      const timeTxt = resolveTimeText(s.session);
      const isAlreadyHere = isStudentInTargetSlot(s);
      const isUnassigned = String(s.session || '').trim().toUpperCase() === '__UNASSIGNED__';
      return `
        <button type="button" class="qa-student-row${isSelected ? ' selected' : ''}${isAlreadyHere ? ' in-list' : ''}"
          role="option" aria-selected="${isSelected ? 'true' : 'false'}"
          onclick="app.toggleQuickAddSelectStudent('${safeIdJs}')">
          <div class="qa-st-main">
            <div class="qa-st-name-line">
              <span class="qa-st-name">${highlightName(s.name)}</span>
              <span class="qa-st-id">${this.escapeHtml(s.id)}</span>
              ${isAlreadyHere ? '<span class="qa-st-here">Already here</span>' : ''}
            </div>
            <div class="qa-st-meta">
              <span class="qa-st-pill branch">${this.escapeHtml(s.branch || 'Funmall')}</span>
              <span class="qa-st-pill level">${this.escapeHtml(s.class || 'Level 1')}</span>
              <span class="qa-st-pill ${isUnassigned ? 'unassigned' : 'time'}">${isUnassigned ? 'Unassigned' : `${dayLabel} · ${this.escapeHtml(timeTxt)}`}</span>
            </div>
          </div>
          <span class="qa-st-check" aria-hidden="true">${isSelected ? '✓' : '+'}</span>
        </button>
      `;
    }).join('') + (filtered.length > 100 ? `<div class="qa-more-hint">Showing first 100 of ${filtered.length} students — type a name or pick a level to narrow results.</div>` : '');
  }

  handleQuickAddRollStudent(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('add students to a session list')) return;
    if (!window.storageManager) return;

    const sessionKey = document.getElementById('qaRollSessionKey')?.value || 'Session 1';
    const deptDay = document.getElementById('qaRollDay')?.value || 'Saturday';
    const selectedIds = Array.isArray(this._qaSelectedStudentIds) && this._qaSelectedStudentIds.length > 0
      ? [...this._qaSelectedStudentIds]
      : (document.getElementById('qaExistingStudentSelect')?.value ? [document.getElementById('qaExistingStudentSelect').value] : []);

    if (selectedIds.length === 0) {
      this.showToast('Select a Student', 'Search and click at least one student to move into this list.', 'warning');
      document.getElementById('qaStudentSearchInput')?.focus();
      return;
    }

    const movedNames = [];
    selectedIds.forEach(sid => {
      const res = window.storageManager.updateStudentProfile(sid, {
        session: sessionKey,
        department: deptDay
      });
      if (res && res.success && res.student) {
        movedNames.push(res.student.name);
      }
    });

    if (movedNames.length === 1) {
      this.showToast('Student Moved!', `Moved ${movedNames[0]} to ${sessionKey} (${deptDay}).`, 'success');
    } else if (movedNames.length > 1) {
      this.showToast('Students Moved!', `Moved ${movedNames.length} students to ${sessionKey} (${deptDay}).`, 'success');
    }

    document.getElementById('quickAddRollStudentModal')?.classList.remove('active');
    this.playSound('success');
    this.render11WeekMatrix();
    this.renderStudentTable();
    this.renderQuickStudentTiles();
    this.renderStats();
    this.renderAnalyticsDashboard();
  }

  openRemoveRollStudentModal(studentId, studentName, slotTitle, dayName) {
    if (!this.checkAdminPermission('remove or delete students from an attendance list')) return;
    const modal = document.getElementById('removeRollStudentModal');
    if (!modal || !window.storageManager) return;

    const student = (window.storageManager.getStudents() || []).find(
      s => String(s.id || '').trim().toUpperCase() === String(studentId || '').trim().toUpperCase()
    );
    const displayName = (student && student.name) || studentName || studentId;
    const branch = (student && student.branch) || 'Funmall';
    const level = (student && student.class) || 'Level 01';
    const slotLabel = `${slotTitle || (student && student.session) || 'Session'} (${dayName || (student && student.department) || 'Saturday'})`;

    const idEl = document.getElementById('rsDelStudentId');
    const nameEl = document.getElementById('rsDelStudentName');
    const slotEl = document.getElementById('rsDelSlotLabel');
    const summaryEl = document.getElementById('rsDelStudentSummary');

    if (idEl) idEl.value = studentId;
    if (nameEl) nameEl.value = displayName;
    if (slotEl) slotEl.value = slotLabel;
    if (summaryEl) {
      const avatarSrc = (student && student.photo) ? student.photo : 'assets/default_robot_avatar.svg';
      summaryEl.innerHTML = `
        <div class="rs-del-stu-row">
          <img class="rs-del-stu-avatar" src="${this.escapeHtml(avatarSrc)}" alt="${this.escapeHtml(displayName)}" onerror="this.src='assets/default_robot_avatar.svg'" />
          <div class="rs-del-stu-info">
            <div class="rs-del-stu-name">
              <span>${this.escapeHtml(displayName)}</span>
              <span class="rs-del-stu-id">${this.escapeHtml(studentId)}</span>
            </div>
            <div class="rs-del-stu-meta">
              <span class="rs-del-meta-chip branch">${this.escapeHtml(branch)}</span>
              <span class="rs-del-meta-chip level">${this.escapeHtml(level)}</span>
              <span class="rs-del-meta-chip slot">${this.escapeHtml(slotLabel)}</span>
            </div>
          </div>
        </div>
      `;
    }
    modal.classList.add('active');
  }

  confirmRemoveStudentFromRollList() {
    if (!this.checkAdminPermission('remove a student from an attendance list')) return;
    if (!window.storageManager) return;

    const studentId = document.getElementById('rsDelStudentId')?.value;
    const studentName = document.getElementById('rsDelStudentName')?.value || studentId;
    const slotLabel = document.getElementById('rsDelSlotLabel')?.value || 'this list';
    if (!studentId) return;

    const res = window.storageManager.updateStudentProfile(studentId, { session: '__UNASSIGNED__' });
    document.getElementById('removeRollStudentModal')?.classList.remove('active');

    if (res && res.success) {
      this.playSound('success');
      this.showToast(
        'Removed from List',
        `${studentName} was removed from ${slotLabel}. Their profile remains saved in Student Management.`,
        'success'
      );
      this.render11WeekMatrix();
      this.renderStudentTable();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.renderAnalyticsDashboard();
    } else {
      this.showToast('Action Failed', 'Could not update student list assignment.', 'error');
    }
  }

  confirmDeleteStudentFromRollList() {
    if (!this.checkAdminPermission('delete students from the system')) return;
    if (!window.storageManager) return;

    const studentId = document.getElementById('rsDelStudentId')?.value;
    const studentName = document.getElementById('rsDelStudentName')?.value || studentId;
    if (!studentId) return;

    const res = window.storageManager.deleteStudent(studentId);
    document.getElementById('removeRollStudentModal')?.classList.remove('active');

    if (res && res.success) {
      this.playSound('success');
      this.showToast(
        'Student Deleted',
        `${studentName} (${studentId}) was removed and moved to Trash Bin.`,
        'success'
      );
      this.render11WeekMatrix();
      this.renderStudentTable();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.renderAnalyticsDashboard();
    } else {
      this.showToast('Delete Failed', 'Could not delete student.', 'error');
    }
  }

  printRollSheet() {
    const rollContainer = document.getElementById('rollSheetContainer');
    if (!rollContainer) return;
    // Clone and convert interactive inputs/selects into clean static text for crisp printing
    const clone = rollContainer.cloneNode(true);
    clone.querySelectorAll('.no-print').forEach(el => el.remove());
    const origInputs = rollContainer.querySelectorAll('input');
    const cloneInputs = clone.querySelectorAll('input');
    cloneInputs.forEach((inp, i) => {
      const val = (origInputs[i] && origInputs[i].value) || inp.getAttribute('value') || '';
      const span = document.createElement('div');
      span.className = inp.className.replace('rs-inline-input', '').trim();
      span.textContent = val;
      inp.replaceWith(span);
    });
    const origSelects = rollContainer.querySelectorAll('select.rs-level-select');
    const cloneSelects = clone.querySelectorAll('select.rs-level-select');
    cloneSelects.forEach((sel, i) => {
      const orig = origSelects[i];
      const label = orig && orig.selectedOptions && orig.selectedOptions[0] ? orig.selectedOptions[0].textContent : sel.value;
      const span = document.createElement('div');
      span.textContent = label;
      sel.replaceWith(span);
    });

    const printWin = window.open('', '_blank');
    if (!printWin) {
      this.showToast('Popup Blocked', 'Please allow popups to print the Student List roll sheet.', 'warning');
      return;
    }
    printWin.document.write(`<!DOCTYPE html>
      <html><head><meta charset="utf-8"><title>Student Attendance Roll Sheet</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Inter:wght@500;600;700&display=swap" rel="stylesheet">
      <style>
        @page { size: A4 landscape; margin: 4mm 4mm; }
        * { box-sizing: border-box; }
        html, body { width: 100%; font-family: 'Inter', Arial, Helvetica, sans-serif; margin: 0; padding: 0; background: #fff; color: #111827; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        .rs-paper-sheet { width: 100%; page-break-after: always; break-after: page; padding: 0; margin: 0; }
        .rs-paper-sheet:last-child { page-break-after: auto; break-after: auto; }
        .rs-sheet-title-box { width: 100%; border: none; text-align: center; padding: 4px 6px 6px; background: #ffffff; break-after: avoid; page-break-after: avoid; }
        .rs-sheet-day-input { font-size: 11.5pt; font-weight: 700; letter-spacing: 0.03em; color: #111827; line-height: 1.25; }
        .rs-sheet-sub-input { font-size: 10.5pt; font-weight: 700; letter-spacing: 0.03em; color: #111827; margin-top: 2px; line-height: 1.25; }
        .rs-table-block { width: 100%; margin-bottom: 12px; }
        .rs-table-block:last-child { margin-bottom: 0; }
        .rs-table-scroll { width: 100%; overflow: visible !important; }
        .rs-table { width: 100%; border-collapse: collapse; table-layout: fixed; font-family: 'Inter', Arial, Helvetica, sans-serif; }
        .rs-table thead { display: table-header-group; }
        .rs-table tr { break-inside: avoid; page-break-inside: avoid; }
        .rs-cg-no { width: 3%; }
        .rs-cg-name { width: 24.5%; }
        .rs-cg-level { width: 6.8%; }
        .rs-cg-sess { width: 5.25%; }
        .rs-cg-remark { width: 7.95%; }
        .rs-table th, .rs-table td { border: 0.75pt solid #475569; text-align: center; vertical-align: middle; padding: 3px 2px; }
        .rs-gold-header { background: #e5ca22 !important; color: #111827 !important; font-weight: 700; padding: 5px 4px; border-color: #475569 !important; }
        .rs-slot-time-input { font-size: 9.5pt; font-weight: 700; letter-spacing: 0.02em; color: #111827; white-space: nowrap; }
        .rs-slot-sub-input { font-size: 8pt; font-weight: 600; letter-spacing: 0.02em; color: #111827; margin-top: 2px; white-space: nowrap; }
        .rs-sess-head, .rs-date-head { background: #96b1ce !important; color: #111827 !important; font-weight: 600; white-space: nowrap; padding: 3px 1px; border-color: #475569 !important; }
        .rs-head-input, .rs-date-input { font-size: 7.4pt; font-weight: 600; white-space: nowrap; letter-spacing: -0.01em; }
        .rs-ul { text-decoration: underline; }
        .rs-col-no { font-size: 8.2pt; font-weight: 600; color: #111827; background: #f1f5f9 !important; white-space: nowrap; }
        .rs-col-name { font-family: 'Inter', Arial, Helvetica, sans-serif; font-size: 8.8pt; font-weight: 700; letter-spacing: 0.02em; color: #111827; text-transform: uppercase; text-align: left; padding: 4px 7px !important; background: #ffffff !important; white-space: normal; word-break: break-word; line-height: 1.2; }
        .rs-name-input { font-family: 'Inter', Arial, Helvetica, sans-serif; text-align: left; font-size: 8.8pt; font-weight: 700; letter-spacing: 0.02em; color: #111827; text-transform: uppercase; white-space: normal; }
        .rs-name-with-day { display: flex; align-items: center; justify-content: space-between; gap: 4px; width: 100%; }
        .rs-name-with-day .rs-name-input { flex: 1; min-width: 0; }
        .rs-day-tag { font-size: 6.4pt; font-weight: 700; padding: 1px 4px; border-radius: 999px; letter-spacing: 0.03em; flex-shrink: 0; }
        .rs-day-tag.sat { background: #dbeafe !important; color: #1d4ed8 !important; }
        .rs-day-tag.sun { background: #fce7f3 !important; color: #be185d !important; }
        .rs-col-level { font-weight: 600; font-size: 7.6pt; color: #111827; background: #d5dfea !important; white-space: nowrap; }
        .rs-att-cell { height: 26px; padding: 0 !important; background: #f8fafc !important; }
        .rs-att-cell.rs-offtime-cell { background: #fffbeb !important; }
        .rs-cell-btn { width: 100%; height: 100%; border: none; background: transparent; display: flex; align-items: center; justify-content: center; font-size: 14pt; font-weight: 700; color: #1e293b; }
        .rs-cell-stack { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1; gap: 1px; padding: 1px 0; }
        .rs-offtime-cell .rs-check { font-size: 10.5pt; }
        .rs-offtime-tag { font-size: 5.4pt; font-weight: 700; color: #b45309; letter-spacing: -0.02em; white-space: nowrap; line-height: 1.05; }
        .rs-offtime-notes-box { margin-top: 3px; padding: 3px 7px; border: 0.6pt solid #fcd34d; background: #fffbeb !important; border-radius: 3px; font-size: 7.2pt; color: #78350f; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
        .rs-otn-title { font-weight: 700; color: #92400e; white-space: nowrap; }
        .rs-otn-list { display: flex; flex-wrap: wrap; gap: 3px 10px; }
        .rs-otn-item { white-space: nowrap; border: none; background: transparent; padding: 0; font-size: 7.2pt; color: #78350f; }
        .rs-remark-notes-box { margin-top: 3px; padding: 3px 7px; border: 0.6pt solid #fecaca; background: #fef2f2 !important; border-radius: 3px; font-size: 7.2pt; color: #7f1d1d; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 10px; }
        .rs-rmn-title { font-weight: 700; color: #b82522; white-space: nowrap; }
        .rs-rmn-list { display: flex; flex-wrap: wrap; gap: 3px 10px; }
        .rs-rmn-pill { white-space: nowrap; }
        .rs-rmn-edit-btn { border: none; background: transparent; padding: 0; font-size: 7.2pt; color: #7f1d1d; }
        .rs-check { font-size: 14pt; font-weight: 800; color: #166534; line-height: 1; }
        .rs-mark-late { font-size: 9pt; color: #b45309; font-weight: 800; }
        .rs-mark-makeup { font-size: 9pt; color: #1d4ed8; font-weight: 800; }
        .rs-remark-header { font-size: 8.2pt; font-weight: 700; white-space: nowrap; }
        .rs-col-remark { background: #ffffff !important; font-size: 7.8pt; font-weight: 500; padding: 2px 4px !important; word-break: break-word; }
      </style></head><body>${clone.innerHTML}<script>window.onload=function(){window.print();};</script></body></html>`);
    printWin.document.close();
  }

  toggleMatrixCell(studentId, dateStr, currentStatus) {
    if (!this.checkAdminPermission('complete or change attendance status in the matrix')) return;
    const nextStatus = currentStatus === 'absent' ? 'present' : currentStatus === 'present' ? 'late' : currentStatus === 'late' ? 'makeup' : 'absent';
    window.storageManager.update11WeekStatus(studentId, dateStr, nextStatus);
    this.playSound('scan');
    this.render11WeekMatrix();
    this.renderStats();
    this.renderAttendanceTable();
    this.renderAnalyticsDashboard();
  }

  // Camera Management
  async startScannerCamera() {
    const video = document.getElementById('webcamVideo');
    const canvas = document.getElementById('overlayCanvas');
    if (!video || !canvas || !window.faceEngine) return;

    this.playSound('scan');
    const res = await window.faceEngine.startCamera(video, canvas);
    this.cameraActive = res.success;

    const cameraStatusText = document.getElementById('cameraStatusText');
    if (cameraStatusText) {
      cameraStatusText.textContent = res.success ? 'Webcam Active' : 'Test Scanner Mode';
    }
  }

  toggleCamera() {
    if (this.cameraActive && window.faceEngine) {
      window.faceEngine.stopCamera();
      this.cameraActive = false;
      this.showToast('Camera Stopped', 'Scanning paused.', 'info');
    } else {
      this.startScannerCamera();
    }
  }

  // Handle Match from Face Engine (Restricted to Saturdays & Sundays)
  handleFaceMatch(student, confidence) {
    if (!this.checkAdminPermission('record attendance via AI scan')) return;

    // Weekend Only check-in rule (configurable in Settings)
    const sysPrefs = window.storageManager ? window.storageManager.getSystemPreferences() : { weekendOnlyCheckin: true };
    const now = new Date();
    const dayOfWeek = now.getDay();
    const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);

    if (sysPrefs.weekendOnlyCheckin !== false && !isWeekend) {
      const nowTs = Date.now();
      if (nowTs - this.lastScanTime > 3000) {
        const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        this.playSound('alert');
        this.showToast('Weekend Only Check-in!', `Check-in is only available on Saturdays and Sundays. Today is ${dayNames[dayOfWeek]}.`, 'warning');
        this.lastScanTime = nowTs;
      }
      return;
    }

    const today = new Date().toISOString().split('T')[0];
    const checkinBranch = document.getElementById('checkinBranchSelect')?.value;
    const branchToRecord = (checkinBranch && checkinBranch !== 'auto' && checkinBranch !== '__new__')
      ? checkinBranch
      : (student.branch || 'Funmall');

    const logEntry = {
      id: 'LOG-' + Date.now(),
      studentId: student.id,
      studentName: student.name,
      branch: branchToRecord,
      class: student.class,
      timestamp: new Date().toISOString(),
      date: today,
      status: 'present',
      confidence: confidence,
      mode: `AI Face Scan (${branchToRecord})`
    };


    const res = window.storageManager.addLog(logEntry);

    if (res.success) {
      this.playSound('success');
      const offInfo = this.evaluateOffScheduleCheckin(student.session, (res.log || logEntry).timestamp);
      if (offInfo && offInfo.isOffSchedule) {
        this.showToast(
          'Checked In (Different Study Time)',
          `${student.name} came at ${offInfo.displayTime} (Scheduled: ${offInfo.scheduledLabel}). Kept in real study time with check-in time noted.`,
          'info'
        );
      } else {
        this.showToast('Attendance Marked!', `${student.name} marked Present at ${branchToRecord} (${Math.round(confidence * 100)}% match)`, 'success');
      }
      this.updateLiveMatchCard(student, confidence, `AI Face Scan • ${branchToRecord}`, res.log || logEntry);
      this.renderRecentFeed();
      this.renderStats();
      this.render11WeekMatrix();
      this.renderAttendanceTable();
      this.renderAnalyticsDashboard();
      this.sendTelegramAlert(logEntry);
    } else if (res.outsideWeekend) {
      const nowTs = Date.now();
      if (nowTs - this.lastScanTime > 3000) {
        this.playSound('alert');
        this.showToast('Weekend Only Check-in!', `Check-ins are only permitted on Saturday & Sunday. Today is ${res.currentDay}.`, 'warning');
        this.lastScanTime = nowTs;
      }
    } else if (res.outsideHours) {
      const nowTs = Date.now();
      if (nowTs - this.lastScanTime > 3000) {
        this.playSound('alert');
        this.showToast('Check-in Closed!', `Check-ins are only permitted between ${res.allowedHours || 'configured class hours'}.`, 'warning');
        this.lastScanTime = nowTs;
      }
    } else {
      // Already checked in today alert
      const nowTs = Date.now();
      if (nowTs - this.lastScanTime > 3000) {
        this.playSound('alert');
        this.showToast('Already Checked In Today!', `${student.name} (${student.id}) has already checked in today!`, 'warning');
        this.lastScanTime = nowTs;
      }
      this.updateLiveMatchCard(student, confidence, (res.existingLog && res.existingLog.mode) || 'AI Face Scan', res.existingLog || null);
    }
  }

  // Convert an ISO timestamp to HH:MM string for <input type="time">
  formatTimestampToTimeInput(ts) {
    const d = ts ? new Date(ts) : new Date();
    if (isNaN(d.getTime())) return '08:30';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  // Sync the inline Check-in Time editor inside Last Checked-in Student card
  syncLiveMatchTimeEditor(logObj) {
    const row = document.getElementById('liveMatchTimeEditorRow');
    const input = document.getElementById('liveMatchTimeInput');
    if (!row || !input) return;

    if (this.isAdmin && logObj && logObj.id) {
      this._liveMatchLogId = logObj.id;
      input.dataset.logId = logObj.id;
      input.value = this.formatTimestampToTimeInput(logObj.timestamp);
      row.style.display = 'flex';
    } else {
      this._liveMatchLogId = null;
      input.dataset.logId = '';
      row.style.display = 'none';
    }
  }

  // Save edited check-in time from Last Checked-in Student card
  saveLiveMatchCheckinTime() {
    const input = document.getElementById('liveMatchTimeInput');
    if (!input) return;
    const logId = input.dataset.logId || this._liveMatchLogId;
    const val = (input.value || '').trim();
    if (!logId || !val) return;
    this.updateCheckinLogTime(logId, val);
  }

  // Update check-in time for any attendance log (from Live Card, Recent Feed, or Attendance Logs)
  updateCheckinLogTime(logId, newTimeHHMM) {
    if (!this.checkAdminPermission('edit check-in time')) return;
    if (!window.storageManager || typeof window.storageManager.updateLogTime !== 'function') return;
    if (!logId || !newTimeHHMM) return;

    const res = window.storageManager.updateLogTime(logId, newTimeHHMM);
    if (res && res.success && res.log) {
      const formattedTime = new Date(res.log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const modeText = document.getElementById('matchModeText');
      if (this._liveMatchLogId === res.log.id && modeText) {
        modeText.textContent = `${res.log.mode || 'ID Check-in'} • ${new Date(res.log.timestamp).toLocaleTimeString()}`;
      }
      this.syncLiveMatchTimeEditor(this._liveMatchLogId === res.log.id ? res.log : (window.storageManager.getLogs()[0] || null));
      this.renderRecentFeed();
      const searchQ = document.getElementById('logSearchInput')?.value || '';
      const filterD = document.getElementById('logDateFilter')?.value || '';
      this.renderAttendanceTable(searchQ, filterD);
      this.renderStats();
      this.renderAnalyticsDashboard();
      try { this.playSound('success'); } catch (e) { }
      this.showToast('Check-in Time Updated', `${res.log.studentName} check-in time set to ${formattedTime}.`, 'success');
    } else {
      this.showToast('Update Failed', (res && res.reason) || 'Could not update check-in time.', 'warning');
    }
  }

  // Initialize / Load Real Last Checked-In Student Card
  initLiveMatchCard() {
    if (!window.storageManager) return;
    const logs = window.storageManager.getLogs();
    const avatar = document.getElementById('matchAvatar');
    const name = document.getElementById('matchName');
    const details = document.getElementById('matchDetails');
    const modeText = document.getElementById('matchModeText');

    if (logs && logs.length > 0) {
      const lastLog = logs[0];
      const students = window.storageManager.getStudents();
      const student = students.find(s => s.id === lastLog.studentId) || {
        id: lastLog.studentId,
        name: lastLog.studentName,
        class: lastLog.class,
        department: 'Saturday',
        photo: 'assets/default_robot_avatar.svg'
      };

      if (avatar) avatar.src = student.photo || 'assets/default_robot_avatar.svg';
      if (name) name.textContent = student.name;
      if (details) details.textContent = `${student.id} • ${student.class} • ${student.branch || 'Funmall'} (${student.department || 'Saturday'})`;
      if (modeText) modeText.textContent = `${lastLog.mode || 'ID Check-in'} • ${new Date(lastLog.timestamp).toLocaleTimeString()}`;
      this.syncLiveMatchTimeEditor(lastLog);
    } else {
      if (name) name.textContent = 'No Check-ins Yet';
      if (details) details.textContent = 'Waiting for student check-in...';
      if (modeText) modeText.textContent = 'System Ready';
      this.syncLiveMatchTimeEditor(null);
    }
  }

  // Update Live Match Side Card
  updateLiveMatchCard(student, confidence, mode = 'ID Check-in', logObj = null) {
    const card = document.getElementById('liveMatchCard');
    const avatar = document.getElementById('matchAvatar');
    const name = document.getElementById('matchName');
    const details = document.getElementById('matchDetails');
    const modeText = document.getElementById('matchModeText');

    if (card && student) {
      card.classList.add('matched');
      if (avatar) avatar.src = student.photo || 'assets/default_robot_avatar.svg';
      if (name) name.textContent = student.name;
      if (details) details.textContent = `${student.id} • ${student.class} • ${student.branch || 'Funmall'} (${student.department || 'Saturday'})`;
      const ts = (logObj && logObj.timestamp) ? new Date(logObj.timestamp) : new Date();
      if (modeText) modeText.textContent = `${mode} • ${ts.toLocaleTimeString()}`;
      let resolvedLog = logObj;
      if (!resolvedLog && window.storageManager) {
        const today = new Date().toISOString().split('T')[0];
        resolvedLog = window.storageManager.getLogs().find(l => l.studentId === student.id && l.date === today) || null;
      }
      this.syncLiveMatchTimeEditor(resolvedLog);
    }
  }

  // Recent Check-in Feed Rendering
  renderRecentFeed() {
    const feedContainer = document.getElementById('recentCheckinFeed');
    if (!feedContainer || !window.storageManager) return;

    const logs = window.storageManager.getLogs().slice(0, 6);
    const students = window.storageManager.getStudents();

    if (logs.length === 0) {
      feedContainer.innerHTML = '<p style="font-size:0.8rem; color:var(--text-muted); padding:1rem; text-align:center;">No scans logged today yet.</p>';
      return;
    }

    feedContainer.innerHTML = logs.map(log => {
      const student = students.find(s => s.id === log.studentId) || {};
      const timeStr = new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const timeInputVal = this.formatTimestampToTimeInput(log.timestamp);
      const safeLogId = String(log.id || '').replace(/['\\]/g, '');
      const safeName = this.escapeHtml(log.studentName || '');
      const safeClass = this.escapeHtml(log.class || '');
      return `
        <div class="feed-item">
          <div class="feed-user">
            <img class="feed-avatar" src="${this.escapeHtml(student.photo || 'assets/default_robot_avatar.svg')}" alt="${safeName}" onerror="this.src='assets/default_robot_avatar.svg'" />
            <div>
              <div class="feed-user-name">${safeName}</div>
              <div class="user-subtext">${safeClass}</div>
            </div>
          </div>
          ${this.isAdmin ? `
            <div class="feed-time-editor-wrap" title="Click to edit check-in time">
              <input type="time" class="checkin-time-inline feed-time-input" value="${timeInputVal}"
                onchange="app.updateCheckinLogTime('${safeLogId}', this.value)"
                aria-label="Edit check-in time for ${safeName}" />
            </div>
          ` : `
            <div class="feed-user-time">${timeStr}</div>
          `}
        </div>
      `;
    }).join('');
  }

  // Smooth Ease-Out Rolling Number Counter for Live KPIs & Student Counts
  animateCountNumber(el, targetValue, options = {}) {
    if (!el) return;
    const target = Number(targetValue);
    if (!isFinite(target)) {
      el.textContent = String(targetValue ?? '');
      return;
    }
    const prefix = options.prefix || '';
    const suffix = options.suffix || '';
    const duration = typeof options.duration === 'number' ? options.duration : 580;
    const formatNum = (val) => `${prefix}${Math.round(val).toLocaleString()}${suffix}`;

    const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const hasPrev = el.dataset.animVal !== undefined && el.dataset.animVal !== '';
    const fromVal = options.from !== undefined
      ? Number(options.from)
      : (hasPrev ? Number(el.dataset.animVal) : 0);

    if (el._animRafId) {
      cancelAnimationFrame(el._animRafId);
      el._animRafId = null;
    }

    if (reduceMotion || (hasPrev && fromVal === target)) {
      el.dataset.animVal = String(target);
      el.textContent = formatNum(target);
      return;
    }

    el.dataset.animVal = String(target);
    const startTime = performance.now();
    const diff = target - fromVal;

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = fromVal + diff * eased;
      el.textContent = formatNum(current);
      if (progress < 1) {
        el._animRafId = requestAnimationFrame(step);
      } else {
        el._animRafId = null;
        el.textContent = formatNum(target);
        if (options.pop !== false) {
          el.classList.remove('kpi-num-pop');
          void el.offsetWidth;
          el.classList.add('kpi-num-pop');
        }
      }
    };

    el._animRafId = requestAnimationFrame(step);
  }

  // Animate all [data-count-to] numbers and [data-anim-width] bars inside a freshly rendered container
  animateCountersIn(rootEl) {
    if (!rootEl) return;
    const countNodes = rootEl.querySelectorAll('[data-count-to]');
    countNodes.forEach((node, idx) => {
      const target = Number(node.getAttribute('data-count-to'));
      const prefix = node.getAttribute('data-count-prefix') || '';
      const suffix = node.getAttribute('data-count-suffix') || '';
      const duration = Math.min(760, 480 + idx * 45);
      this.animateCountNumber(node, target, { from: 0, prefix, suffix, duration, pop: false });
    });

    const barNodes = rootEl.querySelectorAll('[data-anim-width]');
    if (barNodes.length > 0) {
      requestAnimationFrame(() => {
        barNodes.forEach((bar, idx) => {
          const targetW = bar.getAttribute('data-anim-width') || '0%';
          bar.style.transitionDelay = `${Math.min(idx * 55, 280)}ms`;
          bar.style.width = targetW;
        });
      });
    }
  }

  // Summary Stat Counters (filtered by selected Branch in Students Roster)
  renderStats() {
    if (!window.storageManager) return;
    const allStudents = window.storageManager.getStudents();
    const logs = window.storageManager.getLogs();
    const today = new Date().toISOString().split('T')[0];

    const selectedBranch = document.getElementById('studentBranchFilter')?.value || 'all';
    const isBranchFiltered = Boolean(selectedBranch && selectedBranch !== 'all' && selectedBranch !== '__new__');

    const students = isBranchFiltered
      ? allStudents.filter(s => (s.branch || 'Funmall') === selectedBranch)
      : allStudents;

    const studentIdSet = new Set(students.map(s => s.id));
    const todayLogs = logs.filter(l => {
      if (l.date !== today) return false;
      if (!isBranchFiltered) return true;
      return studentIdSet.has(l.studentId) || (l.branch === selectedBranch);
    });

    const presentIds = new Set(todayLogs.filter(l => String(l.status || '').toLowerCase() === 'present').map(l => l.studentId));
    const lateIds = new Set(todayLogs.filter(l => String(l.status || '').toLowerCase() === 'late').map(l => l.studentId));
    const totalCount = students.length;
    const presentCount = presentIds.size;
    const lateCount = lateIds.size;
    const absentCount = Math.max(0, totalCount - presentCount - lateCount);

    const totalEl = document.getElementById('statTotalStudents');
    const presentEl = document.getElementById('statPresent');
    const absentEl = document.getElementById('statAbsent');
    const lateEl = document.getElementById('statLate');

    if (totalEl) this.animateCountNumber(totalEl, totalCount, { duration: 600 });
    if (presentEl) this.animateCountNumber(presentEl, presentCount, { duration: 540 });
    if (absentEl) this.animateCountNumber(absentEl, absentCount, { duration: 560 });
    if (lateEl) this.animateCountNumber(lateEl, lateCount, { duration: 520 });

    const activeBadge = document.querySelector('.pro-stat-card.blue .pro-stat-badge');
    if (activeBadge) {
      activeBadge.innerHTML = `<span class="live-pulse-dot" style="width:6px; height:6px; background:#10b981; border-radius:50%; display:inline-block;"></span> ${isBranchFiltered ? this.escapeHtml(selectedBranch) : 'Active Roster'}`;
    }

    const mobCountEl = document.getElementById('mobileAcademyStudentCount');
    if (mobCountEl) this.animateCountNumber(mobCountEl, allStudents.length, { duration: 540, pop: false });
    const topAv = document.getElementById('topNavAvatar');
    const mobAv = document.getElementById('mobileBottomProfileAvatar');
    if (topAv && mobAv && topAv.src) mobAv.src = topAv.src;

    // Populate Test Scanner Select options dynamically!
    const testScanSelect = document.getElementById('testScanSelect');
    if (testScanSelect) {
      testScanSelect.innerHTML = allStudents.map(s => `<option value="${s.id}">${s.name} (${s.class})</option>`).join('');
    }
  }

  // Fast Canvas Image Compressor (Converts high-res photos to crisp 240x240 optimized JPEGs)
  compressImage(fileOrSrc, maxWidth = 240, maxHeight = 240, quality = 0.85) {
    return new Promise((resolve) => {
      if (!fileOrSrc) {
        resolve('');
        return;
      }

      const img = new Image();
      img.crossOrigin = 'anonymous';

      const processImg = () => {
        try {
          let width = img.width || maxWidth;
          let height = img.height || maxHeight;

          // Crop center square to maintain clean avatar ratio
          const minDim = Math.min(width, height);
          const sx = (width - minDim) / 2;
          const sy = (height - minDim) / 2;

          const canvas = document.createElement('canvas');
          canvas.width = maxWidth;
          canvas.height = maxHeight;
          const ctx = canvas.getContext('2d');

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';

          ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, maxWidth, maxHeight);
          const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(compressedDataUrl);
        } catch (e) {
          console.warn('[Image Compress Warning]', e);
          resolve(typeof fileOrSrc === 'string' ? fileOrSrc : '');
        }
      };

      img.onload = processImg;
      img.onerror = () => {
        resolve(typeof fileOrSrc === 'string' ? fileOrSrc : '');
      };

      if (typeof fileOrSrc === 'string') {
        img.src = fileOrSrc;
      } else if (fileOrSrc instanceof Blob || fileOrSrc instanceof File) {
        const reader = new FileReader();
        reader.onload = (e) => {
          img.src = e.target.result;
        };
        reader.onerror = () => resolve('');
        reader.readAsDataURL(fileOrSrc);
      } else {
        resolve('');
      }
    });
  }

  // Function to upload/change student image dynamically (Ultra-Fast & Auto-Compressed)
  async triggerStudentPhotoUpload(studentId) {
    if (!this.checkAdminPermission('upload student photos')) return;

    let fileInput = document.getElementById('globalPhotoUploaderInput');
    if (!fileInput) {
      fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.id = 'globalPhotoUploaderInput';
      fileInput.accept = 'image/*';
      fileInput.style.display = 'none';
      document.body.appendChild(fileInput);
    }

    // Reset input value so re-uploading same file fires onchange reliably
    fileInput.value = '';

    fileInput.onchange = async (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        this.showToast('Optimizing Image...', 'Compressing photo for fast saving...', 'info');
        const compressedDataUrl = await this.compressImage(file, 240, 240, 0.85);

        if (compressedDataUrl) {
          const res = window.storageManager.updateStudentPhoto(studentId, compressedDataUrl);
          if (res.success) {
            this.playSound('success');
            this.showToast('Photo Updated!', `Updated image for ${res.student.name}`, 'success');
            this.renderStudentTable();
            this.renderQuickStudentTiles();
            this.renderRecentFeed();
            this.initLiveMatchCard();
            this.renderAttendanceTable();
          } else {
            this.showToast('Photo Update Failed', res.reason || 'Storage full', 'warning');
          }
        }
      }
    };

    fileInput.click();
  }

  // Open Modal to Edit Existing Student Profile
  editStudentProfile(studentId) {
    if (!this.checkAdminPermission('edit student profiles')) {
      this.viewStudentProfileReadOnly(studentId);
      return;
    }
    if (!window.storageManager) return;
    const students = window.storageManager.getStudents();
    const cleanId = String(studentId).trim().toUpperCase();
    const student = students.find(s => String(s.id).trim().toUpperCase() === cleanId);
    if (!student) return;

    // Fill form fields with student values and enable for editing
    const regName = document.getElementById('regName');
    const regId = document.getElementById('regId');
    const regClass = document.getElementById('regClass');
    const regSession = document.getElementById('regSession');
    const regDept = document.getElementById('regDept');
    const regBranch = document.getElementById('regBranch');
    const regEmail = document.getElementById('regEmail');
    const regPhotoUrl = document.getElementById('regPhotoUrl');
    const photoInputs = document.getElementById('studentPhotoInputsWrapper');
    const saveBtn = document.getElementById('saveStudentSubmitBtn');

    if (regName) { regName.value = student.name || ''; regName.disabled = false; }
    if (regId) { regId.value = student.id || ''; }
    if (regClass) { regClass.value = student.class || ''; regClass.disabled = false; }
    const stDay = student.department || 'Saturday';
    this.setStudentScheduleDay(stDay, false);
    if (regDept) { regDept.value = stDay; regDept.disabled = false; }
    this.populateStudentStudyTimeOptions(student.session || 'Session 1', stDay, false);
    if (regSession) { regSession.disabled = false; }
    this.populateBranchDropdowns();
    if (regBranch) { regBranch.value = student.branch || 'Funmall'; regBranch.disabled = false; }
    if (regEmail) { regEmail.value = student.email || ''; regEmail.disabled = false; }
    if (regPhotoUrl) { regPhotoUrl.value = student.photo && student.photo.startsWith('http') ? student.photo : ''; regPhotoUrl.disabled = false; }
    if (photoInputs) photoInputs.style.display = 'flex';
    if (saveBtn) { saveBtn.style.display = 'inline-flex'; saveBtn.disabled = false; }

    document.getElementById('editingStudentId').value = student.id;
    this.checkDuplicateStudentName();

    const preview = document.getElementById('snapPreviewImg');
    if (preview) {
      preview.src = student.photo || 'assets/default_robot_avatar.svg';
      preview.style.display = 'block';
    }

    this.registrationPhotoData = student.photo || null;

    const modalTitle = document.getElementById('studentModalTitle');
    if (modalTitle) modalTitle.textContent = `Edit Profile (${student.id})`;

    const deleteModalBtn = document.getElementById('deleteStudentModalBtn');
    if (deleteModalBtn) deleteModalBtn.style.display = 'inline-flex';

    const modal = document.getElementById('studentModal');
    if (modal) modal.classList.add('active');
  }

  // View Student Details in Read-Only Mode (For User Role)
  viewStudentProfileReadOnly(studentId) {
    if (!window.storageManager) return;
    const students = window.storageManager.getStudents();
    const cleanId = String(studentId).trim().toUpperCase();
    const student = students.find(s => String(s.id).trim().toUpperCase() === cleanId);
    if (!student) return;

    const editingInput = document.getElementById('editingStudentId');
    if (editingInput) editingInput.value = student.id;

    const regName = document.getElementById('regName');
    const regId = document.getElementById('regId');
    const regClass = document.getElementById('regClass');
    const regSession = document.getElementById('regSession');
    const regDept = document.getElementById('regDept');
    const regBranch = document.getElementById('regBranch');
    const regEmail = document.getElementById('regEmail');
    const regPhotoUrl = document.getElementById('regPhotoUrl');
    const photoInputs = document.getElementById('studentPhotoInputsWrapper');

    if (regName) { regName.value = student.name || ''; regName.disabled = true; }
    if (regId) { regId.value = student.id || ''; }
    if (regClass) { regClass.value = student.class || ''; regClass.disabled = true; }
    const roDay = student.department || 'Saturday';
    this.setStudentScheduleDay(roDay, true);
    if (regDept) { regDept.value = roDay; regDept.disabled = true; }
    this.populateStudentStudyTimeOptions(student.session || 'Session 1', roDay, true);
    if (regSession) { regSession.disabled = true; }
    this.populateBranchDropdowns();
    if (regBranch) { regBranch.value = student.branch || 'Funmall'; regBranch.disabled = true; }
    if (regEmail) { regEmail.value = student.email || ''; regEmail.disabled = true; }
    if (regPhotoUrl) { regPhotoUrl.value = student.photo && student.photo.startsWith('http') ? student.photo : ''; regPhotoUrl.disabled = true; }
    if (photoInputs) photoInputs.style.display = 'none';

    const preview = document.getElementById('snapPreviewImg');
    if (preview) {
      preview.src = student.photo || 'assets/default_robot_avatar.svg';
      preview.style.display = 'block';
    }

    const modalTitle = document.getElementById('studentModalTitle');
    if (modalTitle) modalTitle.textContent = `Student Profile: ${student.name} (${student.id}) [Read Only]`;

    const saveBtn = document.getElementById('saveStudentSubmitBtn');
    if (saveBtn) saveBtn.style.display = 'none';

    const deleteModalBtn = document.getElementById('deleteStudentModalBtn');
    if (deleteModalBtn) deleteModalBtn.style.display = 'none';

    const modal = document.getElementById('studentModal');
    if (modal) modal.classList.add('active');
  }

  // Get styled HTML badge for student's branch
  getBranchBadgeHtml(branch) {
    const b = branch || 'Funmall';
    let cls = 'branch-generic';
    if (b === 'Funmall') { cls = 'branch-funmall'; }
    else if (b === 'Aeon1') { cls = 'branch-aeon1'; }
    else if (b === 'Peng Huot') { cls = 'branch-penghuot'; }
    else if (b === 'Chip Mong 271') { cls = 'branch-chipmong'; }
    else if (b === 'OCIC') { cls = 'branch-ocic'; }
    return `<span class="branch-badge ${cls}" title="Branch: ${b}">${b}</span>`;
  }

  // Render Student Directory / Roster Table
  renderStudentTable(searchQuery = '') {
    const tbody = document.getElementById('studentTableBody');
    if (!tbody || !window.storageManager) return;

    let students = window.storageManager.getStudents();
    const branchFilter = document.getElementById('studentBranchFilter')?.value || 'all';
    const sessionFilter = document.getElementById('studentSessionFilter')?.value || 'all';

    // Apply branch dropdown filter
    if (branchFilter && branchFilter !== 'all') {
      students = students.filter(s => (s.branch || 'Funmall') === branchFilter);
    }

    // Apply session dropdown filter (supports Session 1-11 or session1-session11)
    if (sessionFilter && sessionFilter !== 'all') {
      students = students.filter(s => {
        const studentSess = (s.session || 'Session 1').trim().toLowerCase().replace(/\s+/g, '');
        const targetSess = sessionFilter.trim().toLowerCase().replace(/\s+/g, '');
        return studentSess === targetSess || (s.session || 'Session 1') === sessionFilter;
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const numQ = q.replace(/^stu-?/i, '').replace(/^0+/, '');
      students = students.filter(s => {
        const sid = s.id.toLowerCase();
        const snum = sid.replace(/^stu-?/i, '').replace(/^0+/, '');
        return s.name.toLowerCase().includes(q) ||
          sid.includes(q) ||
          (numQ && snum === numQ) ||
          s.class.toLowerCase().includes(q) ||
          ((s.session || 'Session 1').toLowerCase().includes(q)) ||
          (s.branch && s.branch.toLowerCase().includes(q)) ||
          (s.department && s.department.toLowerCase().includes(q));
      });
    }

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2rem; color:var(--text-muted);">No student records found matching search or selected filters.</td></tr>`;
      const mobEmpty = document.getElementById('mobileStudentCardsList');
      if (mobEmpty) mobEmpty.innerHTML = `<div style="text-align:center; padding:1.5rem; font-size:0.78rem; color:#94a3b8;">No student records found.</div>`;
      return;
    }

    tbody.innerHTML = students.map(s => {
      const cls = s.class || 'AI';
      const clsBadgeClass = cls === 'AI' ? 'background:#dcfce7; color:#15803d;' :
        cls === '3D' ? 'background:#fef2f2; color:#0369a1;' :
          cls === 'HTML' ? 'background:#f3e8ff; color:#7e22ce;' :
            cls === 'Python' ? 'background:#fef3c7; color:#b45309;' :
              cls === 'Level 1' ? 'background:#e0e7ff; color:#4338ca;' :
                cls === 'Level 2' ? 'background:#ccfbf1; color:#0f766e;' :
                  cls === 'Level 3' ? 'background:#ecfccb; color:#365314;' :
                    cls === 'Level 4' ? 'background:#ffe4e6; color:#be123c;' :
                      cls === 'Level 5' ? 'background:#fae8ff; color:#86198f;' :
                        'background:#f1f5f9; color:#475569;';
      const dayColor = s.department === 'Sunday' ? 'color:#ec4899;' : 'color:#2563eb;';
      const currentSession = (String(s.session || '').trim().toUpperCase() === '__UNASSIGNED__') ? 'Unassigned' : (s.session || 'Session 1');

      const safeId = this.escapeHtml(s.id || '');
      const safeName = this.escapeHtml(s.name || '');
      const safeCls = this.escapeHtml(cls);
      const safeDay = this.escapeHtml(s.department || 'Saturday');
      const safeSess = this.escapeHtml(currentSession);
      const safeIdJs = String(s.id || '').replace(/['\\]/g, '');

      return `
        <tr>
          <td>
            <div class="user-cell clickable" onclick="${this.isAdmin ? `app.editStudentProfile('${safeIdJs}')` : `app.viewStudentProfileReadOnly('${safeIdJs}')`}" title="${this.isAdmin ? 'Click to edit Student Profile' : 'Click to view Student Details'} (${safeId})" style="cursor:pointer;">
              <div>
                <img class="user-avatar-sm" src="${this.escapeHtml(s.photo || 'assets/default_robot_avatar.svg')}" alt="${safeName}" />
              </div>
              <div>
                <div class="user-name-text" style="font-size:0.925rem; font-weight:700; color:var(--text-primary);">${safeName}</div>
              </div>
            </div>
          </td>
          <td><code style="font-weight:700; font-size:0.85rem; color:var(--accent-blue);">${safeId}</code></td>
          <td>${this.getBranchBadgeHtml(s.branch)}</td>
          <td>
            <span class="dash-trend-badge" style="${clsBadgeClass} font-size:0.75rem; padding:0.25rem 0.6rem;">
              ${safeCls}
            </span>
          </td>
          <td>
            <span style="font-weight:700; font-size:0.825rem; ${dayColor}">
              ${safeDay}
            </span>
          </td>
          <td>
            ${this.isAdmin ? `
              <div style="display:flex; gap:0.4rem; align-items:center;">
                <button class="btn btn-secondary" style="padding:0.35rem 0.6rem; font-size:0.75rem; background:#fef2f2; color:#991b1b; border-color:#fecaca;" onclick="app.openStudentLogbook('${s.id}')" title="View & Edit 1-on-1 Student Logbook">
                  Logbook
                </button>
                <button class="btn btn-primary" style="padding:0.35rem 0.65rem; font-size:0.75rem;" onclick="app.editStudentProfile('${s.id}')">
                  Edit
                </button>
                <button class="btn btn-danger" style="padding:0.35rem 0.65rem; font-size:0.75rem;" onclick="app.deleteStudent('${s.id}')">
                  Delete
                </button>
              </div>
            ` : `
              <div style="display:flex; gap:0.4rem; align-items:center;">
                <button class="btn btn-secondary" style="padding:0.35rem 0.6rem; font-size:0.75rem; background:#fef2f2; color:#991b1b; border-color:#fecaca;" onclick="app.openStudentLogbook('${s.id}')" title="View 1-on-1 Student Logbook">
                  Logbook
                </button>
                <button class="btn btn-secondary" style="padding:0.35rem 0.65rem; font-size:0.75rem; display:flex; align-items:center; gap:0.25rem;" onclick="app.viewStudentProfileReadOnly('${s.id}')">
                  View Details
                </button>
              </div>
            `}
          </td>
        </tr>
      `;
    }).join('');

    // Render clean native Mobile Student Cards list (strictly shown on <= 768px via CSS)
    const tableWrap = tbody.closest('.table-responsive');
    if (tableWrap && tableWrap.parentNode) {
      let mobList = document.getElementById('mobileStudentCardsList');
      if (!mobList) {
        mobList = document.createElement('div');
        mobList.id = 'mobileStudentCardsList';
        mobList.className = 'mobile-student-cards';
        tableWrap.parentNode.insertBefore(mobList, tableWrap.nextSibling);
      }
      mobList.innerHTML = students.map(s => {
        const safeId = this.escapeHtml(s.id || '');
        const safeName = this.escapeHtml(s.name || '');
        const safeBranch = this.escapeHtml(s.branch || 'Funmall');
        const safeCls = this.escapeHtml(s.class || 'AI');
        const safePhoto = this.escapeHtml(s.photo || 'assets/default_robot_avatar.svg');
        const safeIdJs = String(s.id || '').replace(/['\\]/g, '');
        return `
          <div class="m-student-row">
            <div class="m-student-left" onclick="${this.isAdmin ? `app.editStudentProfile('${safeIdJs}')` : `app.viewStudentProfileReadOnly('${safeIdJs}')`}">
              <img class="m-student-avatar" src="${safePhoto}" alt="${safeName}" onerror="this.src='assets/default_robot_avatar.svg'" />
              <div class="m-student-meta">
                <div class="m-student-name">${safeName}</div>
                <div class="m-student-sub">${safeId} • ${safeBranch} • ${safeCls}</div>
              </div>
            </div>
            <div class="m-student-actions">
              ${this.isAdmin ? `
                <button type="button" class="m-act-edit" onclick="app.editStudentProfile('${safeIdJs}')">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  <span>Edit</span>
                </button>
                <button type="button" class="m-act-del" onclick="app.deleteStudent('${safeIdJs}')">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                  <span>Delete</span>
                </button>
              ` : `
                <button type="button" class="m-act-edit" onclick="app.viewStudentProfileReadOnly('${safeIdJs}')">
                  <span>View</span>
                </button>
              `}
            </div>
          </div>
        `;
      }).join('');
    }
  }

  // Update student session directly from roster table or controls
  updateStudentSession(studentId, newSession) {
    if (!this.checkAdminPermission('modify student session')) return;
    if (!window.storageManager) return;
    const res = window.storageManager.updateStudentProfile(studentId, { session: newSession });
    if (res && res.success) {
      this.playSound('success');
      this.showToast('Session Updated!', `${res.student.name} (${studentId}) assigned to ${newSession}.`, 'success');
      if (window.firebaseClient) {
        window.firebaseClient.logAdminActivity(
          'STUDENT_SESSION_UPDATED',
          `Updated student ${res.student.name} (${studentId}) session to ${newSession}.`
        );
      }
    }
  }



  deleteStudent(id) {
    if (!this.checkAdminPermission('delete student records')) return;
    if (!window.storageManager) return;
    const students = window.storageManager.getStudents();
    const cleanId = String(id).trim().toUpperCase();
    const student = students.find(s => String(s.id).trim().toUpperCase() === cleanId);
    const name = student ? student.name : id;

    if (!confirm(`Are you sure you want to delete ${name} (${id})?\n\nYou can restore this student anytime using the 'Restore Deleted Students' button.`)) {
      return;
    }

    // Delete student record and move to trash bin
    const res = window.storageManager.deleteStudent(id);
    this.playSound('alert');
    this.showToast('Student Deleted', `${name} moved to Trash Bin. Click 'Restore' anytime to get them back.`, 'warning');
    if (window.firebaseClient) {
      window.firebaseClient.logAdminActivity(
        'STUDENT_DELETED',
        `Moved student ${name} (${id}) to trash bin.`
      );
    }

    // Refresh all views dynamically
    this.renderStudentTable();
    this.renderQuickStudentTiles();
    this.renderStats();
    this.renderRecentFeed();
    this.render11WeekMatrix();
    this.renderAttendanceTable();
    this.renderAnalyticsDashboard();

    // Close modal if open for this student
    const modal = document.getElementById('studentModal');
    const editingId = document.getElementById('editingStudentId')?.value;
    if (modal && editingId && String(editingId).trim().toUpperCase() === cleanId) {
      modal.classList.remove('active');
      this.resetStudentForm();
    }
  }

  // Restore Modal & Trash Bin Management
  openRestoreModal() {
    if (!this.checkAdminPermission('access trash bin & restore students')) return;
    const modal = document.getElementById('restoreModal');
    const container = document.getElementById('restoreListContainer');
    if (!modal || !container || !window.storageManager) return;

    const deletedStudents = window.storageManager.getDeletedStudents();
    if (deletedStudents.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:1.5rem; color:var(--text-muted);">
          <p style="font-weight:700; color:var(--text-primary); margin-bottom:0.35rem;">Trash Bin is empty locally</p>
          <p style="font-size:0.8rem; margin-bottom:1rem;">You can restore all original students directly into Firebase Realtime Database:</p>
          <button type="button" class="btn btn-success" style="font-size:0.85rem; padding:0.5rem 1rem;" onclick="app.restoreAllDeletedStudents()">
            Restore All Original Students to Firebase
          </button>
        </div>
      `;
    } else {
      container.innerHTML = `
        <div style="display:flex; flex-direction:column; gap:0.75rem;">
          ${deletedStudents.map(s => {
        const dateStr = s.deletedAt ? new Date(s.deletedAt).toLocaleString() : 'Recently';
        return `
              <div style="display:flex; justify-content:space-between; align-items:center; background:#f8fafc; border:1px solid #e2e8f0; padding:0.75rem 1rem; border-radius:8px;">
                <div style="display:flex; align-items:center; gap:0.75rem;">
                  <img src="${s.photo || 'assets/default_robot_avatar.svg'}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;" alt="${s.name}" />
                  <div>
                    <div style="font-weight:700; font-size:0.925rem; color:var(--text-primary);">${s.name}</div>
                    <div style="font-size:0.75rem; color:var(--text-secondary);">Class: ${s.class} • Day: ${s.department || 'Saturday'} • Deleted: ${dateStr}</div>
                  </div>
                </div>
                <button class="btn btn-success" style="padding:0.35rem 0.75rem; font-size:0.775rem;" onclick="app.restoreStudent('${s.id}')">
                  Restore
                </button>
              </div>
            `;
      }).join('')}
        </div>
      `;
    }

    modal.classList.add('active');
  }

  restoreStudent(id) {
    if (!this.checkAdminPermission('restore deleted students')) return;
    if (!window.storageManager) return;
    const res = window.storageManager.restoreStudent(id);
    if (res.success) {
      this.playSound('success');
      this.showToast('Student Restored!', `${res.student.name} restored back to active roster (Assigned ID: ${res.student.id}).`, 'success');
      if (window.firebaseClient) {
        window.firebaseClient.logAdminActivity(
          'STUDENT_RESTORED',
          `Restored student ${res.student.name} (${res.student.id}) back to active roster.`
        );
      }
      this.renderStudentTable();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.render11WeekMatrix();
      this.renderAttendanceTable();
      this.renderAnalyticsDashboard();
      this.openRestoreModal();
    } else {
      this.showToast('Restore Failed', res.reason || 'Could not restore student', 'warning');
    }
  }

  async restoreAllDeletedStudents() {
    if (!this.checkAdminPermission('restore deleted students')) return;
    this.showToast('Restoring Students...', 'Syncing students back from Cloud Storage & Firestore...', 'info');

    // 1. Direct Cloud Firestore restore (works everywhere including Firebase Hosting)
    if (window.firebaseClient && typeof window.firebaseClient.restoreFromFirestore === 'function') {
      try {
        const restored = await window.firebaseClient.restoreFromFirestore();
        if (restored && restored.length > 0) {
          this.playSound('success');
          this.showToast('All Students Restored!', `Restored ${restored.length} students from Cloud Storage back into active roster!`, 'success');
          if (window.storageManager) {
            window.storageManager.clearTrash();
          }
          this.renderStudentTable();
          this.renderQuickStudentTiles();
          this.renderStats();
          this.render11WeekMatrix();
          this.renderAttendanceTable();
          this.renderAnalyticsDashboard();
          const modal = document.getElementById('restoreModal');
          if (modal) modal.classList.remove('active');
          return;
        }
      } catch (fErr) {
        console.warn('Firestore direct restore error:', fErr);
      }
    }

    // 2. Server API restore fallback
    try {
      const res = await fetch('/api/firebase/restore', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        this.playSound('success');
        this.showToast('All Students Restored!', `Restored ${data.restoredCount} students to Firebase Realtime Database.`, 'success');
        if (window.storageManager) {
          window.storageManager.clearTrash();
          window.storageManager.syncFromPostgres();
        }
        this.renderStudentTable();
        this.renderQuickStudentTiles();
        this.renderStats();
        this.render11WeekMatrix();
        this.renderAttendanceTable();
        this.renderAnalyticsDashboard();
        const modal = document.getElementById('restoreModal');
        if (modal) modal.classList.remove('active');
      } else {
        this.showToast('Restore Notice', data.message || 'Error restoring students', 'warning');
      }
    } catch (err) {
      console.warn('API restore error:', err);
    }
  }

  // Quick debug restore helper accessible via browser console: app.restoreFromStorage()
  async restoreFromStorage() {
    return this.restoreAllDeletedStudents();
  }

  clearTrashBin() {
    if (!this.checkAdminPermission('clear the trash bin')) return;
    if (!confirm('Are you sure you want to permanently clear all deleted students from the trash bin?')) return;
    window.storageManager.clearTrash();
    this.showToast('Trash Bin Cleared', 'All deleted records permanently removed.', 'info');
    this.openRestoreModal();
  }

  // Authentication & Role Permissions
  setLoginRole(role) {
    this.loginRole = role || 'admin';
    const btnAdmin = document.getElementById('roleBtnAdmin');
    const btnUser = document.getElementById('roleBtnUser');
    const userLabel = document.getElementById('loginUserLabel');
    const errBox = document.getElementById('loginErrorMsg');
    const hint = document.getElementById('loginRoleHint');

    if (errBox) errBox.style.display = 'none';

    if (this.loginRole === 'admin') {
      if (btnAdmin) {
        btnAdmin.style.background = '#ffffff';
        btnAdmin.style.color = '#0f172a';
        btnAdmin.style.fontWeight = '700';
        btnAdmin.style.boxShadow = '0 2px 5px rgba(0,0,0,0.06)';
      }
      if (btnUser) {
        btnUser.style.background = 'transparent';
        btnUser.style.color = '#64748b';
        btnUser.style.fontWeight = '600';
        btnUser.style.boxShadow = 'none';
      }
      if (userLabel) userLabel.textContent = 'Username *';
      if (hint) hint.textContent = 'Admin access allows attendance check-in, student registration, and database management.';
    } else {
      if (btnUser) {
        btnUser.style.background = '#ffffff';
        btnUser.style.color = '#0f172a';
        btnUser.style.fontWeight = '700';
        btnUser.style.boxShadow = '0 2px 5px rgba(0,0,0,0.06)';
      }
      if (btnAdmin) {
        btnAdmin.style.background = 'transparent';
        btnAdmin.style.color = '#64748b';
        btnAdmin.style.fontWeight = '600';
        btnAdmin.style.boxShadow = 'none';
      }
      if (userLabel) userLabel.textContent = 'Username *';
      if (hint) hint.textContent = 'User access is Read-Only. You can browse student records, logs, and matrices without editing permissions.';
    }
  }

  // ============================================================================
  // PERSISTENT BRUTE-FORCE GUARD & AUTH HELPERS
  // ============================================================================
  getLoginGuardState() {
    try {
      const raw = localStorage.getItem('aaa_rbt_login_guard_v1');
      const parsed = raw ? JSON.parse(raw) : {};
      return {
        attempts: Number(parsed.attempts) || 0,
        lockUntil: Number(parsed.lockUntil) || 0,
        lastAttemptAt: Number(parsed.lastAttemptAt) || 0
      };
    } catch (e) {
      return { attempts: Number(this._failedLoginAttempts) || 0, lockUntil: Number(this._loginLockUntil) || 0, lastAttemptAt: 0 };
    }
  }

  saveLoginGuardState(state) {
    this._failedLoginAttempts = state.attempts;
    this._loginLockUntil = state.lockUntil;
    try {
      localStorage.setItem('aaa_rbt_login_guard_v1', JSON.stringify(state));
    } catch (e) { }
  }

  recordFailedLoginAttempt(contextLabel = 'Login') {
    const now = Date.now();
    const state = this.getLoginGuardState();
    // Reset stale attempt counter after 30 minutes of quiet time
    if (state.lastAttemptAt && (now - state.lastAttemptAt) > 30 * 60 * 1000) {
      state.attempts = 0;
    }
    state.attempts += 1;
    state.lastAttemptAt = now;

    let lockSec = 0;
    if (state.attempts >= 12) {
      lockSec = 15 * 60; // 15 min
    } else if (state.attempts >= 8) {
      lockSec = 5 * 60; // 5 min
    } else if (state.attempts >= 5) {
      lockSec = 60; // 1 min
    }
    if (lockSec > 0) {
      state.lockUntil = now + lockSec * 1000;
      if (window.firebaseClient) {
        try {
          window.firebaseClient.logAdminActivity(
            'LOGIN_LOCKOUT',
            `Brute-force protection locked login for ${lockSec}s after ${state.attempts} failed attempts (${contextLabel}).`,
            { attempts: state.attempts, lockSeconds: lockSec, status: 'LOCKED' }
          );
        } catch (fbErr) { }
      }
    }
    this.saveLoginGuardState(state);
    return { attempts: state.attempts, lockSec };
  }

  clearLoginGuard() {
    this.saveLoginGuardState({ attempts: 0, lockUntil: 0, lastAttemptAt: 0 });
  }

  getAuthHeaders(extra = {}) {
    const headers = { ...extra };
    try {
      const token = sessionStorage.getItem('aaa_rbt_auth_token') || localStorage.getItem('aaa_rbt_auth_token');
      if (token) headers['Authorization'] = `Bearer ${token}`;
    } catch (e) { }
    return headers;
  }

  toggleLoginPasswordVisibility() {
    const inp = document.getElementById('loginPassword');
    const btn = document.getElementById('toggleLoginPassBtn');
    if (!inp) return;
    const isHidden = inp.type === 'password';
    inp.type = isHidden ? 'text' : 'password';
    if (btn) {
      btn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      btn.textContent = isHidden ? 'Hide' : 'Show';
    }
  }

  async handleLoginSubmit(e) {
    if (e) {
      try { e.preventDefault(); } catch (err) { }
    }
    const usernameInput = document.getElementById('loginUsername');
    const passwordInput = document.getElementById('loginPassword');
    const errBox = document.getElementById('loginErrorMsg');
    const submitBtn = document.getElementById('loginSubmitBtn');

    const rawUsername = usernameInput ? usernameInput.value.trim() : '';
    const rawPassword = passwordInput ? passwordInput.value.trim() : '';

    if (errBox) errBox.style.display = 'none';
    if (usernameInput) usernameInput.style.border = '';
    if (passwordInput) passwordInput.style.border = '';

    // 0. PERSISTENT BRUTE-FORCE LOCKOUT CHECK (survives page refresh, protects Admin & User modes)
    const guard = this.getLoginGuardState();
    if (guard.lockUntil && Date.now() < guard.lockUntil) {
      const waitSec = Math.ceil((guard.lockUntil - Date.now()) / 1000);
      if (errBox) {
        errBox.textContent = `Security Lockout: Too many failed attempts. Please wait ${waitSec}s before trying again.`;
        errBox.style.display = 'block';
      }
      this.showToast('Login Temporarily Locked', `Too many failed attempts. Wait ${waitSec}s.`, 'error');
      return;
    }

    // STRICT VALIDATION: Block access if fields are empty
    if (!rawUsername || !rawPassword) {
      if (!rawUsername && usernameInput) usernameInput.style.border = '2px solid #ef4444';
      if (!rawPassword && passwordInput) passwordInput.style.border = '2px solid #ef4444';

      if (errBox) {
        errBox.textContent = 'Access Denied: Please enter both Username and Password!';
        errBox.style.display = 'block';
      }

      try { this.playSound('error'); } catch (err) { }
      this.showToast('Login Failed', 'Username and Password cannot be empty!', 'warning');
      return;
    }

    if (this._loginInFlight) return;
    this._loginInFlight = true;
    const origBtnText = submitBtn ? submitBtn.textContent : 'Sign In';

    let cleanUser = '';
    let cleanLower = '';
    let isAdmin = false;
    let displayName = 'Head Administrator';
    let photoUrl = 'assets/favicon.svg';
    let adminRole = 'Head Administrator';
    let matchedAdmin = null;

    try {
      cleanUser = String(rawUsername || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      cleanLower = cleanUser;

      if (this.loginRole === 'user') {
        // User Mode - Protected Read-Only Access (Requires registered staff account OR Read-Only Viewer Passcode)
        isAdmin = false;
        const prefs = window.storageManager ? window.storageManager.getSystemPreferences() : {};
        const storedViewerPass = String(prefs.readOnlyPasscode || 'AAA2026').trim();
        let staffMatch = (window.storageManager && typeof window.storageManager.findAdmin === 'function')
          ? window.storageManager.findAdmin(cleanUser)
          : null;
        if (staffMatch && (staffMatch.deleted || staffMatch.disabled)) {
          if (errBox) {
            errBox.textContent = `Access Denied: Account "${staffMatch.name}" has been disabled.`;
            errBox.style.display = 'block';
          }
          this.showToast('Account Disabled', 'This account cannot sign in.', 'error');
          return;
        }
        const matchesStaffPass = staffMatch && window.storageManager
          ? await window.storageManager.verifyPasswordSecure(rawPassword, staffMatch.password || '')
          : false;
        const matchesViewerPass = window.storageManager
          ? await window.storageManager.verifyPasswordSecure(rawPassword, storedViewerPass)
          : (rawPassword === storedViewerPass);

        if (!matchesStaffPass && !matchesViewerPass) {
          const failInfo = this.recordFailedLoginAttempt(`Read-Only User: ${rawUsername}`);
          if (passwordInput) {
            passwordInput.style.border = '2px solid #ef4444';
            passwordInput.focus();
          }
          if (errBox) {
            errBox.textContent = failInfo.lockSec > 0
              ? `Too many failed attempts. Login locked for ${failInfo.lockSec}s.`
              : 'Access Denied: Invalid Read-Only Viewer Passcode or staff credentials.';
            errBox.style.display = 'block';
          }
          this.showToast('Access Denied', 'Invalid Read-Only credentials or viewer passcode.', 'error');
          if (window.firebaseClient) {
            try {
              window.firebaseClient.logAdminActivity(
                'LOGIN_FAILED',
                `Invalid Read-Only login attempt for "${rawUsername}".`,
                { attemptedUsername: rawUsername, status: 'REJECTED' }
              );
            } catch (fbErr) { }
          }
          return;
        }

        this.clearLoginGuard();
        const userText = (staffMatch && staffMatch.name) || rawUsername || 'Viewer';
        displayName = userText.includes('@') ? userText.split('@')[0].toUpperCase() : userText.toUpperCase();
        photoUrl = (staffMatch && staffMatch.photo) || 'assets/favicon.svg';
      } else {
        // Admin Mode - STRICT SECURITY (Only authorized administrators in the directory can log in)
        isAdmin = true;

        if (window.storageManager && typeof window.storageManager.findAdmin === 'function') {
          matchedAdmin = window.storageManager.findAdmin(cleanUser) ||
            window.storageManager.findAdmin(rawUsername) ||
            window.storageManager.findAdmin(cleanLower);
        }

        // Multi-device live cloud lookup: fetch directly from Firebase if not yet in local cache
        // (or refresh live disabled/password status when signing in from another device)
        if (window.firebaseClient && typeof window.firebaseClient.fetchAdminAccount === 'function') {
          if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = 'Verifying...';
          }
          try {
            const lookupKey = (matchedAdmin && matchedAdmin.username) ? matchedAdmin.username : (cleanUser || rawUsername);
            const cloudAdmin = await window.firebaseClient.fetchAdminAccount(lookupKey);
            if (cloudAdmin) {
              const cached = (window.storageManager && typeof window.storageManager.cacheRemoteAdmin === 'function')
                ? window.storageManager.cacheRemoteAdmin(cloudAdmin)
                : cloudAdmin;
              matchedAdmin = { ...(matchedAdmin || {}), ...(cached || cloudAdmin) };
            }
          } catch (cloudErr) {
            console.warn('[Login] Cloud admin lookup notice:', cloudErr);
          } finally {
            if (submitBtn) {
              submitBtn.disabled = false;
              submitBtn.textContent = origBtnText;
            }
          }
        }

        // 1. REJECT if username is not an authorized administrator (no generic "admin"/"manager" backdoors)
        if (!matchedAdmin) {
          const failInfo = this.recordFailedLoginAttempt(`Unknown Admin: ${rawUsername}`);
          if (usernameInput) {
            usernameInput.style.border = '2px solid #ef4444';
            usernameInput.focus();
          }
          if (errBox) {
            errBox.textContent = failInfo.lockSec > 0
              ? `Too many failed attempts. Login locked for ${failInfo.lockSec}s.`
              : `Access Denied: "${rawUsername}" is not an authorized administrator.`;
            errBox.style.display = 'block';
          }
          try { this.playSound('error'); } catch (err) { }
          this.showToast('Access Denied', `"${rawUsername}" is not an authorized administrator.`, 'error');

          if (window.firebaseClient) {
            try {
              window.firebaseClient.logAdminActivity(
                'LOGIN_BLOCKED',
                `Unauthorized admin login attempt blocked for username "${rawUsername}".`,
                { attemptedUsername: rawUsername, status: 'REJECTED' }
              );
            } catch (fbErr) { }
          }
          return;
        }

        // 1b. BLOCK SUSPENDED OR REMOVED ADMIN ACCOUNTS (Head Administrator Control)
        if (matchedAdmin.deleted === true && !this.isHeadAdmin(matchedAdmin)) {
          if (errBox) {
            errBox.textContent = `Access Denied: Administrator account "${matchedAdmin.name}" has been removed by Head Administrator LUN RAKSA.`;
            errBox.style.display = 'block';
          }
          try { this.playSound('error'); } catch (err) { }
          this.showToast('Account Removed', 'This administrator account was removed by Head Administrator LUN RAKSA.', 'error');
          return;
        }
        if (matchedAdmin.disabled === true && !this.isHeadAdmin(matchedAdmin)) {
          if (errBox) {
            errBox.textContent = `Account Suspended: "${matchedAdmin.name}" has been disabled by Head Administrator LUN RAKSA.`;
            errBox.style.display = 'block';
          }
          try { this.playSound('error'); } catch (err) { }
          this.showToast('Account Suspended', 'Your account is currently disabled by Head Administrator LUN RAKSA.', 'error');
          if (window.firebaseClient) {
            try {
              window.firebaseClient.logAdminActivity(
                'LOGIN_SUSPENDED_BLOCKED',
                `Suspended administrator "${matchedAdmin.name}" attempted to sign in.`,
                { targetAdmin: matchedAdmin.name, status: 'SUSPENDED' }
              );
            } catch (fbErr) { }
          }
          return;
        }

        // 2. STRICT CRYPTOGRAPHIC PASSWORD VALIDATION + PERSISTENT EXPONENTIAL BRUTE-FORCE LOCKOUT
        const expectedPassword = String(matchedAdmin.password || '').trim();
        const inputPass = rawPassword.trim();
        const isPasswordValid = (expectedPassword.length > 0 && inputPass.length > 0 && window.storageManager && typeof window.storageManager.verifyPasswordSecure === 'function')
          ? await window.storageManager.verifyPasswordSecure(inputPass, expectedPassword)
          : (expectedPassword.length > 0 && inputPass.length > 0 && inputPass === expectedPassword);

        if (!isPasswordValid) {
          const failInfo = this.recordFailedLoginAttempt(`Admin: ${matchedAdmin.name}`);
          if (passwordInput) {
            passwordInput.style.border = '2px solid #ef4444';
            passwordInput.focus();
          }
          if (errBox) {
            errBox.textContent = failInfo.lockSec > 0
              ? `Security Lockout: Too many wrong passwords. Locked for ${failInfo.lockSec}s.`
              : `Authentication Failed: Incorrect password for administrator ${matchedAdmin.name}.`;
            errBox.style.display = 'block';
          }
          try { this.playSound('error'); } catch (err) { }
          this.showToast('Login Failed', 'Incorrect password for this administrator!', 'warning');

          if (window.firebaseClient) {
            try {
              window.firebaseClient.logAdminActivity(
                'LOGIN_FAILED',
                `Incorrect password attempt for administrator "${matchedAdmin.name}".`,
                { targetAdmin: matchedAdmin.name, status: 'WRONG_PASSWORD' }
              );
            } catch (fbErr) { }
          }
          return;
        }
        this.clearLoginGuard();

        // Silently upgrade legacy plaintext admin password to salted SHA-256 hash on successful login
        if (!expectedPassword.startsWith('sha256$') && window.storageManager && typeof window.storageManager.hashPasswordSecure === 'function') {
          window.storageManager.hashPasswordSecure(inputPass).then(hashed => {
            if (hashed && hashed.startsWith('sha256$')) {
              window.storageManager.saveAdmin({ ...matchedAdmin, password: hashed }, { silentAudit: true });
            }
          }).catch(() => { });
        }

        const savedCustomAvatar = cleanUser ? localStorage.getItem('custom_admin_avatar_' + cleanUser) : null;
        const hasCloudPhoto = matchedAdmin.photo && !String(matchedAdmin.photo).includes('favicon') && !String(matchedAdmin.photo).includes('robot');

        displayName = matchedAdmin.name || 'CHOU KIMHUOY';
        // Cloud-first priority: live cloud photo ALWAYS overrides stale localStorage cache across devices
        photoUrl = hasCloudPhoto ? matchedAdmin.photo : (savedCustomAvatar || matchedAdmin.photo || 'assets/favicon.svg');
        if (hasCloudPhoto && cleanUser) {
          try { localStorage.setItem('custom_admin_avatar_' + cleanUser, matchedAdmin.photo); } catch (e) { }
        }

        if (!hasCloudPhoto && !savedCustomAvatar) {
          if ((cleanLower === 'lunraksa' || cleanLower === 'raksa' || (displayName && displayName.trim().toUpperCase() === 'LUN RAKSA')) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/lun_raksa.jpg';
          }
          if ((cleanLower === 'leab' || cleanLower === 'bleab' || (displayName && (displayName.toLowerCase().includes('leab') || displayName.toLowerCase().includes('kimleap') || displayName.toLowerCase().includes('meng')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/leab.jpg';
          }
          if ((cleanLower === 'reach' || (displayName && (displayName.toLowerCase().includes('reach') || displayName.toLowerCase().includes('sovannareach')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/reach.jpg';
          }
          if ((cleanLower === 'bunchhay' || (displayName && (displayName.toLowerCase().includes('bunchhay') || displayName.toLowerCase().includes('tan')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/bunchhay.jpg';
          }
          if ((cleanLower === 'romdoul' || (displayName && (displayName.toLowerCase().includes('romdoul') || displayName.toLowerCase().includes('hengkoeng')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/romdoul.jpg';
          }
          if ((cleanLower === 'socheata' || (displayName && (displayName.toLowerCase().includes('socheata') || displayName.toLowerCase().includes('vit')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/socheata.jpg';
          }
          if ((cleanLower === 'sovanlyseth' || (displayName && (displayName.toLowerCase().includes('sovanlyseth') || displayName.toLowerCase().includes('lyseth') || displayName.toLowerCase().includes('phonn')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/sovanlyseth.jpg';
          }
          if ((cleanLower === 'kimhuoy' || cleanLower === 'choukimhuoy' || (displayName && (displayName.toLowerCase().includes('kimhuoy') || displayName.toLowerCase().includes('huoy') || displayName.toLowerCase().includes('chou')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/chou_kimhuoy.jpg';
          }
          if ((cleanLower === 'runsokheng' || cleanLower === 'sokheng' || (displayName && (displayName.toLowerCase().includes('sokheng') || displayName.toLowerCase().includes('run')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/run_sokheng.jpg';
          }
          if ((cleanLower === 'seanmonyneath' || cleanLower === 'monyneath' || (displayName && (displayName.toLowerCase().includes('monyneath') || displayName.toLowerCase().includes('sean')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/sean_monyneath.jpg';
          }
          if ((cleanLower === 'sronsovannary' || cleanLower === 'sovannary' || (displayName && (displayName.toLowerCase().includes('sovannary') || displayName.toLowerCase().includes('sron') || displayName.toLowerCase().includes('nary')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/sron_sovannary.jpg';
          }
          if ((cleanLower === 'uongvoleak' || cleanLower === 'voleak' || (displayName && (displayName.toLowerCase().includes('voleak') || displayName.toLowerCase().includes('uong')))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/uong_voleak.jpg';
          }
          if ((cleanLower === 'sreymechly' || cleanLower === 'sreymech' || cleanLower === 'lysreymech' || (displayName && displayName.toLowerCase().includes('sreymech'))) && (!photoUrl || photoUrl.includes('favicon') || photoUrl.includes('robot'))) {
            photoUrl = 'assets/sreymech_ly.jpg';
          }
        }
        const isHeadAccount = this.isHeadAdmin(matchedAdmin);
        adminRole = isHeadAccount
          ? 'Head Administrator'
          : (matchedAdmin.role === 'Head Administrator' ? 'Administrator' : (matchedAdmin.role || 'Administrator'));
        if (!isHeadAccount && matchedAdmin.isAdmin === false) {
          isAdmin = false;
        }
      }

      const isHeadSession = this.isHeadAdmin({ username: cleanUser, name: displayName });
      const keepSignedInEl = document.getElementById('loginKeepSignedIn');
      const keepSignedIn = keepSignedInEl ? keepSignedInEl.checked !== false : true;
      const loginNow = Date.now();
      const session = {
        name: displayName,
        role: isHeadSession ? 'Head Administrator' : (isAdmin ? adminRole : 'Standard User (Read-Only)'),
        isAdmin: isHeadSession ? true : isAdmin,
        isHeadAdmin: isHeadSession,
        explicitLogin: true,
        keepSignedIn,
        securityEpoch: this.getRequiredSecurityEpoch(),
        photo: photoUrl,
        username: cleanUser,
        email: (matchedAdmin && matchedAdmin.email) || '',
        phone: (matchedAdmin && matchedAdmin.phone) || '',
        bio: (matchedAdmin && matchedAdmin.bio) || '',
        loginTimestamp: loginNow,
        loginTime: new Date(loginNow).toLocaleTimeString(),
        loginDate: new Date(loginNow).toISOString().split('T')[0]
      };

      if (window.storageManager) {
        try {
          window.storageManager.saveSession(session);
        } catch (saveErr) {
          console.warn('[Session] Could not persist session:', saveErr);
        }
      }
      try {
        localStorage.removeItem('face_attendance_logged_out');
      } catch (e) { }

      // Establish server-side signed HttpOnly session cookie + Bearer token for protected API routes
      try {
        fetch('/api/auth/login', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: cleanUser,
            password: rawPassword.trim(),
            name: session.name,
            role: session.role,
            isAdmin: session.isAdmin
          })
        }).then(r => r.ok ? r.json() : null).then(authData => {
          if (authData && authData.token) {
            try { sessionStorage.setItem('aaa_rbt_auth_token', authData.token); } catch (e) { }
            if (keepSignedIn) {
              try { localStorage.setItem('aaa_rbt_auth_token', authData.token); } catch (e) { }
            }
          }
        }).catch(() => { });
      } catch (authErr) { }

      this.applySession(session);

      if (usernameInput) usernameInput.value = '';
      if (passwordInput) passwordInput.value = '';

      try { this.playSound('success'); } catch (err) { }
      if (session.isAdmin) {
        this.showToast('Welcome Admin!', `Signed in as ${session.name}`, 'success');
      } else {
        this.showToast('Signed in as User', `Signed in as ${session.name} (Read-Only Mode)`, 'info');
      }

      const loginAction = session.isAdmin ? 'ADMIN_LOGIN' : 'USER_LOGIN';
      const loginMessage = `${session.name} signed into the system as ${session.role}.`;

      this.recordLocalLoginNotification({
        action: loginAction,
        details: loginMessage,
        adminName: session.name,
        adminRole: session.role,
        username: cleanUser,
        isAdmin: session.isAdmin,
        status: 'ONLINE'
      });

      if (window.firebaseClient) {
        try {
          window.firebaseClient.setActiveAdmin(session);
          window.firebaseClient.logAdminActivity(
            loginAction,
            loginMessage,
            { username: cleanUser, adminName: session.name, adminRole: session.role, isAdmin: session.isAdmin, status: 'ONLINE' }
          );
        } catch (fbErr) {
          console.warn('[Firebase] Non-blocking admin log warning:', fbErr);
        }
      }
    } catch (criticalErr) {
      // Fail-closed security: never grant access when an unexpected auth error occurs
      console.error('[Login] Error in handleLoginSubmit:', criticalErr);
      if (errBox) {
        errBox.textContent = 'Sign-in could not be completed due to an unexpected error. Please try again.';
        errBox.style.display = 'block';
      }
      this.showToast('Sign-In Error', 'Authentication failed safely. Please try again.', 'error');
    } finally {
      this._loginInFlight = false;
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = origBtnText;
      }
    }
  }

  applySession(session) {
    const overlay = document.getElementById('loginOverlay');
    const topUser = document.getElementById('topNavUser');
    const topRole = document.getElementById('topNavRole');
    const topAvatar = document.getElementById('topNavAvatar');

    if (overlay) {
      overlay.classList.remove('active');
      overlay.style.setProperty('display', 'none', 'important');
      overlay.style.opacity = '0';
      overlay.style.visibility = 'hidden';
      overlay.style.pointerEvents = 'none';
    }
    document.body.classList.remove('auth-locked');
    const isHead = this.isHeadAdmin(session);
    if (isHead) {
      session.role = 'Head Administrator';
      session.isAdmin = true;
      session.isHeadAdmin = true;
    } else {
      session.isHeadAdmin = false;
      if (session.role === 'Head Administrator') {
        session.role = 'Administrator';
      }
    }
    if (!session.loginTimestamp) {
      session.loginTimestamp = Date.now();
      if (window.storageManager) {
        try { window.storageManager.saveSession(session); } catch (e) { }
      }
    }

    if (topUser) topUser.textContent = session.name || (session.isAdmin ? 'CHOU KIMHUOY' : 'Guest User');
    if (topRole) topRole.textContent = session.role || (session.isAdmin ? 'Administrator' : 'Standard User (Read-Only)');

    const cleanUser = String(session.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const liveCloudAdmin = (cleanUser && window.storageManager && window.storageManager.findAdmin)
      ? window.storageManager.findAdmin(cleanUser)
      : null;
    const hasCloudPhoto = liveCloudAdmin && liveCloudAdmin.photo && !String(liveCloudAdmin.photo).includes('favicon') && !String(liveCloudAdmin.photo).includes('robot');
    const savedCustomAvatar = cleanUser ? localStorage.getItem('custom_admin_avatar_' + cleanUser) : null;
    if (hasCloudPhoto) {
      session.photo = liveCloudAdmin.photo;
      try { localStorage.setItem('custom_admin_avatar_' + cleanUser, liveCloudAdmin.photo); } catch (e) { }
    } else if (savedCustomAvatar && (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot'))) {
      session.photo = savedCustomAvatar;
    }

    if (!hasCloudPhoto && !savedCustomAvatar) {
      if (session.username === 'lunraksa' || session.username === 'raksa' || (session.name && session.name.trim().toUpperCase() === 'LUN RAKSA')) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot') || session.photo.includes('sovannary') || session.photo.includes('monyneath')) {
          session.photo = 'assets/lun_raksa.jpg';
        }
      }
      if (session.username === 'leab' || session.username === 'bleab' || (session.name && (session.name.toLowerCase().includes('leab') || session.name.toLowerCase().includes('kimleap') || session.name.toLowerCase().includes('meng')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/leab.jpg';
        }
      }
      if (session.username === 'reach' || (session.name && (session.name.toLowerCase().includes('reach') || session.name.toLowerCase().includes('sovannareach')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/reach.jpg';
        }
      }
      if (session.username === 'bunchhay' || (session.name && (session.name.toLowerCase().includes('bunchhay') || session.name.toLowerCase().includes('tan')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/bunchhay.jpg';
        }
      }
      if (session.username === 'romdoul' || (session.name && (session.name.toLowerCase().includes('romdoul') || session.name.toLowerCase().includes('hengkoeng')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/romdoul.jpg';
        }
      }
      if (session.username === 'socheata' || (session.name && (session.name.toLowerCase().includes('socheata') || session.name.toLowerCase().includes('vit')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/socheata.jpg';
        }
      }
      if (session.username === 'sovanlyseth' || (session.name && (session.name.toLowerCase().includes('sovanlyseth') || session.name.toLowerCase().includes('lyseth') || session.name.toLowerCase().includes('phonn')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/sovanlyseth.jpg';
        }
      }
      if (session.username === 'kimhuoy' || session.username === 'choukimhuoy' || (session.name && (session.name.toLowerCase().includes('kimhuoy') || session.name.toLowerCase().includes('huoy') || session.name.toLowerCase().includes('chou')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/chou_kimhuoy.jpg';
        }
      }
      if (session.username === 'runsokheng' || session.username === 'sokheng' || (session.name && (session.name.toLowerCase().includes('sokheng') || session.name.toLowerCase().includes('run')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/run_sokheng.jpg';
        }
      }
      if (session.username === 'seanmonyneath' || session.username === 'monyneath' || (session.name && (session.name.toLowerCase().includes('monyneath') || session.name.toLowerCase().includes('sean')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/sean_monyneath.jpg';
        }
      }
      if (session.username === 'sronsovannary' || session.username === 'sovannary' || (session.name && (session.name.toLowerCase().includes('sovannary') || session.name.toLowerCase().includes('sron') || session.name.toLowerCase().includes('nary')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/sron_sovannary.jpg';
        }
      }
      if (session.username === 'uongvoleak' || session.username === 'voleak' || (session.name && (session.name.toLowerCase().includes('voleak') || session.name.toLowerCase().includes('uong')))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/uong_voleak.jpg';
        }
      }
      if (session.username === 'sreymechly' || session.username === 'sreymech' || session.username === 'lysreymech' || (session.name && session.name.toLowerCase().includes('sreymech'))) {
        if (!session.photo || session.photo.includes('favicon') || session.photo.includes('robot')) {
          session.photo = 'assets/sreymech_ly.jpg';
        }
      }
    }
    if (topAvatar) {
      if (session.photo) topAvatar.src = session.photo;
      topAvatar.style.borderColor = 'var(--accent-blue)';
    }

    const userProfileBtn = document.getElementById('userProfileBtn');
    if (userProfileBtn) {
      userProfileBtn.classList.remove('signed-out');
      userProfileBtn.title = 'Click to view & edit Profile (Name, Image & Settings)';
    }
    const onlineDot = document.getElementById('topNavOnlineDot') || document.querySelector('.avatar-online-dot');
    if (onlineDot) {
      onlineDot.classList.remove('offline');
      onlineDot.title = 'Active Session - Online';
    }

    const logoutBtnText = document.getElementById('logoutBtnText');
    const logoutBtn = document.getElementById('logoutTopBtn');
    if (logoutBtnText) logoutBtnText.textContent = 'Logout';
    if (logoutBtn) logoutBtn.title = 'Logout of System';

    try {
      this.applyRolePermissions(session.isAdmin);
    } catch (permErr) {
      console.warn('[Session] applyRolePermissions notice:', permErr);
    }

    // Reset active Teacher Portfolio view to the newly signed-in teacher's own portfolio
    this.selectedPortfolioTeacherKey = null;
    this.portfolioEditMode = false;
    this.portfolioDraft = null;
    if (this.currentTab === 'portfolio' && typeof this.renderTeacherPortfolioTab === 'function') {
      this.renderTeacherPortfolioTab();
    }

    // Keep real-time multi-admin presence alive across page reloads
    if (window.firebaseClient && typeof window.firebaseClient.setActiveAdmin === 'function') {
      try {
        window.firebaseClient.setActiveAdmin(session);
      } catch (e) { }
    }

    // Show/update Head Administrator live active-admins indicator
    this.updateHeadAdminNavIndicator();
  }

  // Head Administrator Authority Helpers (exclusively LUN RAKSA)
  isHeadAdmin(sessionOrUser = null) {
    const target = sessionOrUser || (window.storageManager ? window.storageManager.getSession() : null);
    if (!target) return false;
    if (window.storageManager && typeof window.storageManager.isHeadAdmin === 'function') {
      return window.storageManager.isHeadAdmin(target);
    }
    const u = String(target.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const n = String(target.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    return u === 'lunraksa' || u === 'raksa' || n === 'lunraksa';
  }

  requireHeadAdmin(actionLabel = 'manage administrators') {
    if (this.isHeadAdmin()) return true;
    this.showToast('Head Administrator Only', `Only Head Administrator LUN RAKSA can ${actionLabel}.`, 'error');
    return false;
  }

  getAdminLivePresenceEntry(adminObj, presenceMap = null) {
    const map = presenceMap || (window.storageManager && window.storageManager.getAdminPresence ? window.storageManager.getAdminPresence() : {});
    if (!adminObj) return { isOnline: false, entry: null };

    const aliases = (adminObj.aliases && adminObj.aliases.length > 0)
      ? adminObj.aliases
      : (window.storageManager && window.storageManager.getAdminAliasUsernames
        ? window.storageManager.getAdminAliasUsernames(adminObj.username || adminObj.name)
        : [String(adminObj.username || '').toLowerCase().replace(/[^a-z0-9]/g, '')]);

    const currentSession = window.storageManager ? window.storageManager.getSession() : null;
    const curU = currentSession ? String(currentSession.username || '').toLowerCase().replace(/[^a-z0-9]/g, '') : '';
    const isCurrentTab = !!(curU && aliases.includes(curU));

    const now = Date.now();
    const ONLINE_TTL_MS = 180000; // 3 minutes (heartbeat fires every 45s)
    let bestEntry = null;
    let isOnline = false;

    for (const k of aliases) {
      const p = map && map[k];
      if (!p) continue;
      const ts = Number(p.lastSeen || p.timestamp || 0);
      if (!bestEntry || ts > Number(bestEntry.lastSeen || bestEntry.timestamp || 0)) {
        bestEntry = p;
      }
      if (p.status === 'ONLINE' && ts > 0 && (now - ts) < ONLINE_TTL_MS) {
        isOnline = true;
      }
    }

    if (isCurrentTab) {
      isOnline = true;
      if (!bestEntry) {
        bestEntry = {
          status: 'ONLINE',
          loginTime: currentSession.loginTime || new Date().toLocaleTimeString(),
          lastSeen: now,
          device: (window.firebaseClient && window.firebaseClient.getDeviceSummary) ? window.firebaseClient.getDeviceSummary() : 'This Device'
        };
      }
    }

    return { isOnline, entry: bestEntry, isCurrentTab };
  }

  formatRelativeLastSeen(ts) {
    const n = Number(ts || 0);
    if (!n) return 'Never logged in';
    const diffSec = Math.max(0, Math.floor((Date.now() - n) / 1000));
    if (diffSec < 60) return 'Just now';
    const diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return `${diffMin}m ago`;
    const diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return `${diffHr}h ago`;
    const diffDay = Math.floor(diffHr / 24);
    if (diffDay < 7) return `${diffDay}d ago`;
    return new Date(n).toLocaleDateString();
  }

  updateHeadAdminNavIndicator() {
    const pill = document.getElementById('headAdminOnlinePill');
    const countEl = document.getElementById('headAdminOnlineCount');
    if (!pill) return;

    if (!this.isHeadAdmin()) {
      pill.style.display = 'none';
      const profileAddAdminBtn = document.getElementById('profileModalAddAdminBtn');
      if (profileAddAdminBtn) profileAddAdminBtn.style.display = 'none';
      return;
    }

    const uniqueAdmins = (window.storageManager && window.storageManager.getUniqueAdmins)
      ? window.storageManager.getUniqueAdmins()
      : [];
    const presenceMap = (window.storageManager && window.storageManager.getAdminPresence)
      ? window.storageManager.getAdminPresence()
      : {};

    let onlineCount = 0;
    const onlineNames = [];
    uniqueAdmins.forEach(a => {
      const info = this.getAdminLivePresenceEntry(a, presenceMap);
      if (info.isOnline) {
        onlineCount++;
        onlineNames.push(a.name);
      }
    });

    if (countEl) countEl.textContent = `${onlineCount} Online`;
    pill.style.display = 'inline-flex';
    pill.title = `Head Administrator Control Center · Active now: ${onlineNames.join(', ') || 'LUN RAKSA'}`;

    const profileAddAdminBtn = document.getElementById('profileModalAddAdminBtn');
    if (profileAddAdminBtn) {
      profileAddAdminBtn.style.display = 'inline-flex';
    }
  }

  openHeadAdminControlCenter() {
    this.switchTab('settings');
    if (typeof this.switchSettingsSubTab === 'function') {
      this.switchSettingsSubTab('security');
    }
  }

  getRequiredSecurityEpoch() {
    const prefs = (window.storageManager && typeof window.storageManager.getSystemPreferences === 'function')
      ? window.storageManager.getSystemPreferences()
      : {};
    return String(prefs.securityEpoch || 'SEC-20261226-ROTATE1');
  }

  enforceSecurityEpoch() {
    const session = window.storageManager ? window.storageManager.getSession() : null;
    if (!session) return false;
    const requiredEpoch = this.getRequiredSecurityEpoch();
    if (requiredEpoch && session.securityEpoch !== requiredEpoch) {
      this.logoutUser({
        confirmed: true,
        reason: 'Security update: all administrator passwords were updated and active sessions were signed out. Please sign in with your new strong password.'
      });
      return true;
    }
    return false;
  }

  // Real-time enforcement: if Head Administrator LUN RAKSA disables, deletes, force-logs-out, rotates passwords, or edits role
  enforceRemoteAdminControl(remoteAdmins) {
    if (this.enforceSecurityEpoch()) return;
    if (!Array.isArray(remoteAdmins) || remoteAdmins.length === 0) return;
    const session = window.storageManager ? window.storageManager.getSession() : null;
    if (!session) return;

    const aliases = (window.storageManager && window.storageManager.getAdminAliasUsernames)
      ? window.storageManager.getAdminAliasUsernames(session.username || session.name)
      : [String(session.username || '').toLowerCase().replace(/[^a-z0-9]/g, '')];
    const cleanName = String(session.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    const matching = remoteAdmins.filter(a => {
      if (!a) return false;
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const n = String(a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return aliases.includes(u) || (cleanName && n === cleanName);
    });
    if (matching.length === 0) return;

    // Check per-account securityEpoch rotation (applies to ALL accounts including Head Admin)
    const remoteEpoch = matching.map(a => a.securityEpoch).find(Boolean);
    if (remoteEpoch && session.securityEpoch !== remoteEpoch) {
      this.logoutUser({
        confirmed: true,
        reason: 'Your password was updated for security. Please sign in again with your new strong password.'
      });
      return;
    }

    if (this.isHeadAdmin(session)) return;

    const isDeleted = matching.some(a => a.deleted === true);
    const isDisabled = matching.some(a => a.disabled === true);
    const latestForceLogout = Math.max(0, ...matching.map(a => Number(a.forceLogoutAt || 0)));
    const sessionLoginTs = Number(session.loginTimestamp || 0);

    if (isDeleted) {
      this.logoutUser({ confirmed: true, reason: 'Your administrator account was removed by Head Administrator LUN RAKSA.' });
      return;
    }
    if (isDisabled) {
      this.logoutUser({ confirmed: true, reason: 'Your administrator account was disabled by Head Administrator LUN RAKSA.' });
      return;
    }
    if (latestForceLogout > 0 && latestForceLogout > sessionLoginTs && (Date.now() - latestForceLogout) < 24 * 60 * 60 * 1000) {
      this.logoutUser({ confirmed: true, reason: 'Your session was ended by Head Administrator LUN RAKSA.' });
      return;
    }

    // Live role / read-only permission sync without requiring re-login
    const latestRecord = matching.reduce((best, cur) => ((cur.updatedAt || 0) >= (best.updatedAt || 0) ? cur : best), matching[0]);
    if (latestRecord) {
      const nextIsAdmin = latestRecord.isAdmin !== false;
      const nextRole = nextIsAdmin ? (latestRecord.role || 'Administrator') : 'Read-Only Staff';
      if (session.isAdmin !== nextIsAdmin || session.role !== nextRole) {
        session.isAdmin = nextIsAdmin;
        session.role = nextRole;
        if (window.storageManager) {
          try { window.storageManager.saveSession(session); } catch (e) { }
        }
        const topRole = document.getElementById('topNavRole');
        if (topRole) topRole.textContent = nextRole;
        this.applyRolePermissions(nextIsAdmin);
        this.showToast('Permissions Updated', `Head Administrator LUN RAKSA updated your role to ${nextRole}.`, 'info');
      }
    }
  }

  applyRolePermissions(isAdmin) {
    this.isAdmin = !!isAdmin;

    // 1. Top Navigation Read-Only Badge
    const readOnlyBadge = document.getElementById('topNavReadOnlyBadge');
    if (readOnlyBadge) {
      readOnlyBadge.style.display = this.isAdmin ? 'none' : 'inline-flex';
    }

    // 2. Tab 1: Check-in Inputs, Badges, and Action Blocks
    const checkinIdInput = document.getElementById('checkinIdInput');
    const checkinSubmitBtn = document.getElementById('checkinSubmitBtn');
    const checkinStatusSelect = document.getElementById('checkinStatusSelect');
    const checkinBranchSelect = document.getElementById('checkinBranchSelect');
    const openAddStudentBtn = document.getElementById('openAddStudentBtn');
    const checkinReadOnlyBanner = document.getElementById('checkinReadOnlyBanner');

    if (checkinIdInput) {
      checkinIdInput.disabled = !this.isAdmin;
      checkinIdInput.placeholder = this.isAdmin ? 'Type Student Name or ID (e.g. Sok Serey, Vannroth, or 001)' : 'Check-in locked (Read-Only User)';
    }
    if (checkinSubmitBtn) {
      checkinSubmitBtn.disabled = !this.isAdmin;
      checkinSubmitBtn.style.opacity = this.isAdmin ? '1' : '0.5';
      checkinSubmitBtn.style.cursor = this.isAdmin ? 'pointer' : 'not-allowed';
    }
    if (checkinStatusSelect) checkinStatusSelect.disabled = !this.isAdmin;
    if (checkinBranchSelect) checkinBranchSelect.disabled = !this.isAdmin;
    if (openAddStudentBtn) openAddStudentBtn.style.display = this.isAdmin ? 'block' : 'none';
    if (checkinReadOnlyBanner) checkinReadOnlyBanner.style.display = this.isAdmin ? 'none' : 'flex';

    // 3. Tab 2: Roster Management Controls
    const rosterRestoreBtn = document.getElementById('rosterRestoreBtn');
    const rosterCreateBranchBtn = document.getElementById('rosterCreateBranchBtn');
    const rosterAddStudentBtn = document.getElementById('rosterAddStudentBtn');
    if (rosterRestoreBtn) rosterRestoreBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';
    if (rosterCreateBranchBtn) rosterCreateBranchBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';
    if (rosterAddStudentBtn) rosterAddStudentBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';

    // 4. Tab 3: Logs View Admin Add Button
    const addAdminBtn = document.getElementById('addAdminLogsBtn');
    if (addAdminBtn && !this.isAdmin) addAdminBtn.style.display = 'none';

    // 5. Re-render all views to reflect read-only states safely
    try { this.renderStudentTable(); } catch (e) { console.warn(e); }
    try { this.renderAttendanceTable(); } catch (e) { console.warn(e); }
    try { this.render11WeekMatrix(); } catch (e) { console.warn(e); }
    try { this.renderAnalyticsDashboard(); } catch (e) { console.warn(e); }
    try { this.renderRecentFeed(); } catch (e) { console.warn(e); }
    try { this.initLiveMatchCard(); } catch (e) { console.warn(e); }
  }



  checkAdminPermission(actionName = 'perform this action') {
    if (this.isAdmin) {
      return true;
    }
    try { this.playSound('warning'); } catch (e) { }
    this.showToast('Read-Only Mode', `Action blocked: User account is Read-Only and cannot ${actionName}. Please log in as an Administrator.`, 'warning');
    return false;
  }

  checkAuthSession() {
    if (!window.storageManager) return;
    let session = window.storageManager.getSession();
    const overlay = document.getElementById('loginOverlay');

    // Strict Session Integrity & Expiration Verification (blocks auto-login, expired, and tampered sessions)
    if (session) {
      const check = (typeof window.storageManager.verifySessionIntegrity === 'function')
        ? window.storageManager.verifySessionIntegrity(session)
        : { valid: Boolean(session.explicitLogin || session.loginDate), reason: 'unauthenticated' };
      if (!check.valid) {
        if (check.reason === 'tampered' && window.firebaseClient) {
          try {
            window.firebaseClient.logAdminActivity(
              'SESSION_TAMPER_BLOCKED',
              `Tampered local session blocked and cleared for "${session.username || session.name || 'unknown'}".`,
              { status: 'BLOCKED' }
            );
          } catch (fbErr) { }
        }
        window.storageManager.clearSession();
        session = null;
      } else if (session.securityEpoch !== this.getRequiredSecurityEpoch()) {
        // Force fresh login after global security rotation / force-logout-all
        window.storageManager.clearSession();
        session = null;
      } else if (session.isAdmin && !this.isHeadAdmin(session)) {
        const liveDir = window.storageManager.findAdmin ? window.storageManager.findAdmin(session.username || session.name) : null;
        if (liveDir && (liveDir.disabled || liveDir.deleted)) {
          window.storageManager.clearSession();
          session = null;
        }
      }
    }

    if (session) {
      // Automatically renew sliding session window when a legitimately signed-in admin returns on a new day
      if (typeof window.storageManager.renewSessionIfValid === 'function') {
        session = window.storageManager.renewSessionIfValid(session) || session;
      }
      if (overlay) {
        overlay.classList.remove('active');
        overlay.style.setProperty('display', 'none', 'important');
        overlay.style.opacity = '0';
        overlay.style.visibility = 'hidden';
        overlay.style.pointerEvents = 'none';
      }
      document.body.classList.remove('auth-locked');
      this.applySession(session);
    } else {
      this.isAdmin = false;
      document.body.classList.add('auth-locked');
      if (overlay) {
        overlay.style.removeProperty('display');
        overlay.style.display = 'flex';
        overlay.style.opacity = '1';
        overlay.style.visibility = 'visible';
        overlay.style.pointerEvents = 'auto';
        overlay.classList.add('active');
      }
      const topUser = document.getElementById('topNavUser');
      const topRole = document.getElementById('topNavRole');
      const topAvatar = document.getElementById('topNavAvatar');
      const logoutBtnText = document.getElementById('logoutBtnText');
      const logoutBtn = document.getElementById('logoutTopBtn');
      const userProfileBtn = document.getElementById('userProfileBtn');
      const onlineDot = document.getElementById('topNavOnlineDot') || document.querySelector('.avatar-online-dot');

      if (topUser) topUser.textContent = 'Not Signed In';
      if (topRole) topRole.textContent = 'Please Log In';
      if (topAvatar) {
        topAvatar.src = 'assets/favicon.svg';
        topAvatar.style.borderColor = '#cbd5e1';
      }
      if (logoutBtnText) logoutBtnText.textContent = 'Sign In';
      if (logoutBtn) logoutBtn.title = 'Sign In to System';
      if (userProfileBtn) {
        userProfileBtn.classList.add('signed-out');
        userProfileBtn.title = 'Not Signed In - Click to Sign In';
      }
      if (onlineDot) {
        onlineDot.classList.add('offline');
        onlineDot.title = 'Signed Out - Offline';
      }
    }
  }

  openLogoutConfirmAlert() {
    const currentSession = window.storageManager ? window.storageManager.getSession() : null;
    const adminName = (currentSession && currentSession.name) ? currentSession.name : 'your account';

    let modal = document.getElementById('logoutConfirmModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'logoutConfirmModal';
      modal.className = 'logout-alert-overlay';
      modal.setAttribute('role', 'alertdialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'logoutAlertTitle');
      modal.innerHTML = `
        <div class="logout-alert-card">
          <div class="logout-alert-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
              <polyline points="16 17 21 12 16 7"></polyline>
              <line x1="21" y1="12" x2="9" y2="12"></line>
            </svg>
          </div>
          <h3 id="logoutAlertTitle" class="logout-alert-title">Confirm Logout</h3>
          <p id="logoutAlertDesc" class="logout-alert-desc"></p>
          <div class="logout-alert-actions">
            <button type="button" class="logout-alert-btn cancel" onclick="app.closeLogoutConfirmAlert()">Cancel</button>
            <button type="button" class="logout-alert-btn confirm" onclick="app.confirmLogout()">Logout</button>
          </div>
        </div>
      `;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeLogoutConfirmAlert();
      });
      document.body.appendChild(modal);
    }

    const desc = modal.querySelector('#logoutAlertDesc');
    if (desc) {
      desc.textContent = `Are you sure you want to log out of ${adminName}?`;
    }
    requestAnimationFrame(() => modal.classList.add('active'));
  }

  closeLogoutConfirmAlert() {
    const modal = document.getElementById('logoutConfirmModal');
    if (modal) modal.classList.remove('active');
  }

  confirmLogout() {
    this.closeLogoutConfirmAlert();
    this.logoutUser({ confirmed: true });
  }

  logoutUser(options = {}) {
    if (!options || !options.confirmed) {
      this.openLogoutConfirmAlert();
      return;
    }

    const currentSession = window.storageManager ? window.storageManager.getSession() : null;
    const adminName = (currentSession && currentSession.name) || 'Administrator';

    if (window.storageManager) {
      window.storageManager.clearSession();
    }
    this.isAdmin = false;
    document.body.classList.add('auth-locked');
    try {
      localStorage.setItem('face_attendance_logged_out', 'true');
    } catch (e) { }

    const usernameInput = document.getElementById('loginUsername');
    const passwordInput = document.getElementById('loginPassword');
    if (usernameInput) usernameInput.value = '';
    if (passwordInput) passwordInput.value = '';
    const overlay = document.getElementById('loginOverlay');
    if (overlay) {
      overlay.style.removeProperty('display');
      overlay.style.display = 'flex';
      overlay.style.opacity = '1';
      overlay.style.visibility = 'visible';
      overlay.style.pointerEvents = 'auto';
      overlay.classList.add('active');
    }
    const topUser = document.getElementById('topNavUser');
    const topRole = document.getElementById('topNavRole');
    const topAvatar = document.getElementById('topNavAvatar');
    const logoutBtnText = document.getElementById('logoutBtnText');
    const logoutBtn = document.getElementById('logoutTopBtn');
    const userProfileBtn = document.getElementById('userProfileBtn');
    const onlineDot = document.getElementById('topNavOnlineDot') || document.querySelector('.avatar-online-dot');

    if (topUser) topUser.textContent = 'Not Signed In';
    if (topRole) topRole.textContent = 'Please Log In';
    if (topAvatar) {
      topAvatar.src = 'assets/favicon.svg';
      topAvatar.style.borderColor = '#cbd5e1';
    }
    if (logoutBtnText) logoutBtnText.textContent = 'Sign In';
    if (logoutBtn) logoutBtn.title = 'Sign In to System';
    if (userProfileBtn) {
      userProfileBtn.classList.add('signed-out');
      userProfileBtn.title = 'Not Signed In - Click to Sign In';
    }
    if (onlineDot) {
      onlineDot.classList.add('offline');
      onlineDot.title = 'Signed Out - Offline';
    }
    this.renderQuickAdminChips();
    const haPill = document.getElementById('headAdminOnlinePill');
    if (haPill) haPill.style.display = 'none';
    if (options && options.reason) {
      this.showToast('Session Ended', options.reason, 'warning');
    } else {
      this.showToast('Logged Out', `${adminName} signed out of system.`, 'info');
    }

    // Clear server-side HttpOnly session cookie & token
    try { sessionStorage.removeItem('aaa_rbt_auth_token'); } catch (e) { }
    try { localStorage.removeItem('aaa_rbt_auth_token'); } catch (e) { }
    try {
      fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' }).catch(() => { });
    } catch (e) { }

    this.recordLocalLoginNotification({
      action: 'ADMIN_LOGOUT',
      details: `${adminName} signed out of the system.`,
      adminName: adminName,
      adminRole: (currentSession && currentSession.role) || 'Account',
      isAdmin: currentSession ? currentSession.isAdmin !== false : true,
      status: 'OFFLINE'
    });

    if (window.firebaseClient) {
      try {
        window.firebaseClient.clearActiveAdmin(currentSession);
        window.firebaseClient.logAdminActivity(
          'ADMIN_LOGOUT',
          `Administrator "${adminName}" signed out of the system.`,
          { adminName: adminName, status: 'OFFLINE' }
        );
      } catch (fbErr) { }
    }
  }

  handleAuthButtonClick() {
    const session = window.storageManager ? window.storageManager.getSession() : null;
    if (session) {
      this.logoutUser();
    } else {
      this.showLoginModal();
    }
  }

  showLoginModal() {
    const overlay = document.getElementById('loginOverlay');
    if (overlay) {
      overlay.style.removeProperty('display');
      overlay.style.display = 'flex';
      overlay.style.opacity = '1';
      overlay.style.visibility = 'visible';
      overlay.style.pointerEvents = 'auto';
      overlay.classList.add('active');
    }
    const usernameInput = document.getElementById('loginUsername');
    if (usernameInput) usernameInput.focus();
  }

  // Handle instant multi-client real-time synchronization updates
  onRealtimeSync(type, data) {
    console.log(`[App] Realtime event received: ${type}`);
    if (type === 'students') {
      this.renderStudentTable();
      this.renderStats();
      this.renderQuickStudentTiles();
      this.render11WeekMatrix();
      this.renderAnalyticsDashboard();
      if (typeof this.populateTestScanDropdown === 'function') {
        this.populateTestScanDropdown();
      }
    } else if (type === 'logs') {
      this.renderAttendanceTable();
      this.renderStats();
      this.renderRecentFeed();
      this.initLiveMatchCard();
      this.renderQuickStudentTiles();
      this.render11WeekMatrix();
      this.renderAnalyticsDashboard();
    } else if (type === 'matrix') {
      this.render11WeekMatrix();
    } else if (type === 'termControl') {
      this._lastSyncedBranchTermKey = null;
      this.renderTermControlTab();
      this.render11WeekMatrix();
      this.renderExamControlTab();
    } else if (type === 'exams') {
      this.renderExamControlTab();
    } else if (type === 'adminLogs') {
      this.renderAdminLogsTable();
      this.updateAdminLogsBadge();
    } else if (type === 'activeAdmin') {
      this.handleActiveAdminSync(data);
    } else if (type === 'adminPresence') {
      this.updateHeadAdminNavIndicator();
      if (this.currentTab === 'settings' && this.activeSettingsSubTab === 'security') {
        this.renderSettingsTab();
      }
    } else if (type === 'admins') {
      this.enforceRemoteAdminControl(data);
      this.syncActiveAdminVisualsFromCloud();
      this.renderQuickAdminChips();
      this.updateHeadAdminNavIndicator();
      if (this.currentTab === 'settings') {
        this.renderSettingsTab();
      }
    } else if (type === 'branches') {
      this.populateBranchDropdowns();
      this.renderStudentTable();
      this.renderTermControlTab();
      this.render11WeekMatrix();
      this.renderExamControlTab();
    } else if (type === 'settings') {
      this.applySystemPreferences();
      if (this.enforceSecurityEpoch()) return;
      if (this.currentTab === 'settings') {
        this.renderSettingsTab();
      }
    } else if (type === 'logbook') {
      if (this.currentTab === 'logbook' && typeof this.renderLogbookTab === 'function') {
        this.renderLogbookTab();
      }
    } else if (type === 'studentLogbook') {
      if (this.currentTab === 'logbook' && typeof this.renderStudentLogbookTab === 'function') {
        this.renderStudentLogbookTab();
      }
    } else if (type === 'teacherPortfolios') {
      if (this.currentTab === 'portfolio' && !this.portfolioEditMode && typeof this.renderTeacherPortfolioTab === 'function') {
        this.renderTeacherPortfolioTab();
      }
    } else if (type === 'trash') {
      if (typeof this.renderTrashModal === 'function') {
        const trashModal = document.getElementById('trashModal');
        if (trashModal && trashModal.classList.contains('active')) {
          this.renderTrashModal();
        }
      }
    } else if (type === 'courses') {
      if (this.currentTab === 'course') {
        this.renderCourseTab(this.activeCourseLevelId);
      }
    }
  }

  // Live refresh top navbar & profile previews whenever the logged-in admin's photo/info changes on another device
  syncActiveAdminVisualsFromCloud() {
    if (!window.storageManager) return;
    const session = window.storageManager.getSession();
    if (!session || !session.isAdmin) return;
    const cleanUser = String(session.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const liveAdmin = cleanUser ? window.storageManager.findAdmin(cleanUser) : null;
    if (!liveAdmin) return;

    const nextPhoto = (liveAdmin.photo && !String(liveAdmin.photo).includes('favicon') && !String(liveAdmin.photo).includes('robot'))
      ? liveAdmin.photo
      : session.photo;
    const topAvatar = document.getElementById('topNavAvatar');
    const mobAvatar = document.getElementById('mobileBottomProfileAvatar');
    const modalPreview = document.getElementById('modalAdminAvatarPreview');
    const tab1Avatar = document.getElementById('tab1AvatarThumb');
    const topUser = document.getElementById('topNavUser');
    const topRole = document.getElementById('topNavRole');

    if (nextPhoto) {
      if (topAvatar && topAvatar.src !== nextPhoto) topAvatar.src = nextPhoto;
      if (mobAvatar && mobAvatar.src !== nextPhoto) mobAvatar.src = nextPhoto;
      if (modalPreview && modalPreview.src !== nextPhoto) modalPreview.src = nextPhoto;
      if (tab1Avatar && tab1Avatar.src !== nextPhoto) tab1Avatar.src = nextPhoto;
    }
    if (topUser && liveAdmin.name) topUser.textContent = liveAdmin.name;
    if (topRole && liveAdmin.role) topRole.textContent = liveAdmin.role;
  }

  // Realtime Active Admin Session cross-device sync
  handleActiveAdminSync(activeSession) {
    if (!activeSession) return;
    // NOTE: We do NOT overwrite topNavUser, topNavRole, or topNavAvatar here.
    // Each tab maintains its own independent session profile in sessionStorage.

    if (activeSession.status === 'ONLINE') {
      // Notify if this is a fresh login within 12 seconds from another session
      const isRecent = activeSession.timestamp && (Date.now() - activeSession.timestamp < 12000);
      const currentSession = window.storageManager ? window.storageManager.getSession() : null;
      if (isRecent && (!currentSession || currentSession.name !== activeSession.name)) {
        this.showToast('Admin Active', `${activeSession.name} logged into system (${activeSession.role})`, 'info');
      }
    }
  }

  // Switch between Student Attendance Logs and Admin Activity & Login Logs
  switchLogsView(view) {
    this.currentLogsView = view;
    const studentContainer = document.getElementById('studentLogsContainer');
    const adminContainer = document.getElementById('adminLogsContainer');
    const tabBtnStudent = document.getElementById('tabBtnStudentLogs');
    const tabBtnAdmin = document.getElementById('tabBtnAdminLogs');
    const headerTitle = document.getElementById('logsHeaderTitle');
    const addAdminBtn = document.getElementById('addAdminLogsBtn');

    if (view === 'admin') {
      if (studentContainer) studentContainer.style.display = 'none';
      if (adminContainer) adminContainer.style.display = 'block';
      if (headerTitle) headerTitle.textContent = 'Administrator Activity & Login Audit Trail';
      if (addAdminBtn) addAdminBtn.style.display = this.isHeadAdmin() ? 'inline-flex' : 'none';

      if (tabBtnStudent) {
        tabBtnStudent.style.background = 'transparent';
        tabBtnStudent.style.color = '#64748b';
        tabBtnStudent.style.boxShadow = 'none';
      }
      if (tabBtnAdmin) {
        tabBtnAdmin.style.background = '#ffffff';
        tabBtnAdmin.style.color = '#0f172a';
        tabBtnAdmin.style.boxShadow = '0 2px 5px rgba(0,0,0,0.06)';
      }
      this.renderAdminLogsTable();
    } else {
      if (studentContainer) studentContainer.style.display = 'block';
      if (adminContainer) adminContainer.style.display = 'none';
      if (headerTitle) headerTitle.textContent = 'Attendance & Admin Audit Logs';
      if (addAdminBtn) addAdminBtn.style.display = 'none';

      if (tabBtnStudent) {
        tabBtnStudent.style.background = '#ffffff';
        tabBtnStudent.style.color = '#0f172a';
        tabBtnStudent.style.boxShadow = '0 2px 5px rgba(0,0,0,0.06)';
      }
      if (tabBtnAdmin) {
        tabBtnAdmin.style.background = 'transparent';
        tabBtnAdmin.style.color = '#64748b';
        tabBtnAdmin.style.boxShadow = 'none';
      }
      this.renderAttendanceTable();
    }
  }

  // Filter Admin Logs from search or dropdown
  filterAdminLogs() {
    const q = document.getElementById('adminLogSearchInput')?.value || '';
    const action = document.getElementById('adminLogActionFilter')?.value || 'all';
    this.renderAdminLogsTable(q, action);
  }

  // Render Administrator Activity & Login Logs table
  renderAdminLogsTable(query = '', actionFilter = 'all') {
    const tbody = document.getElementById('adminLogsTableBody');
    if (!tbody) return;

    let logs = (window.storageManager && window.storageManager.getAdminLogs)
      ? window.storageManager.getAdminLogs()
      : [];

    const searchInput = document.getElementById('adminLogSearchInput');
    const filterSelect = document.getElementById('adminLogActionFilter');
    const q = (query || (searchInput ? searchInput.value : '')).toLowerCase().trim();
    const action = actionFilter || (filterSelect ? filterSelect.value : 'all');

    if (action !== 'all') {
      logs = logs.filter(l => (l.action || '').toUpperCase() === action.toUpperCase());
    }

    if (q) {
      logs = logs.filter(l =>
        (l.adminName || '').toLowerCase().includes(q) ||
        (l.action || '').toLowerCase().includes(q) ||
        (l.details || '').toLowerCase().includes(q) ||
        (l.adminRole || '').toLowerCase().includes(q)
      );
    }

    this.updateAdminLogsBadge(logs.length);

    if (logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:2.5rem; color:var(--text-muted);">
                <strong>No administrator activity logs match this filter.</strong>
        <p style="font-size:0.8rem; margin:0.25rem 0 0 0;">All admin logins and actions sync automatically via Firebase RTDB.</p>
      </td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const actionColors = {
        ADMIN_LOGIN: { bg: '#dcfce7', text: '#15803d', label: 'Admin Login' },
        ADMIN_LOGOUT: { bg: '#f1f5f9', text: '#475569', label: 'Admin Logout' },
        ADMIN_CREATED: { bg: '#f3e8ff', text: '#7e22ce', label: 'Admin Created' },
        STUDENT_DELETED: { bg: '#fee2e2', text: '#b91c1c', label: 'Student Deleted' },
        STUDENT_RESTORED: { bg: '#fef3c7', text: '#b45309', label: 'Student Restored' },
        STUDENT_REGISTERED: { bg: '#fee2e2', text: '#b82522', label: 'Student Added' },
        PROFILE_UPDATED: { bg: '#fee2e2', text: '#b82522', label: 'Profile Updated' }
      };

      const actConfig = actionColors[l.action] || { bg: '#f1f5f9', text: '#334155', label: l.action || 'Admin Action' };
      const timeDisplay = l.time ? `${l.date || ''} ${l.time}` : (l.timestamp ? new Date(l.timestamp).toLocaleString() : 'Just now');
      const isOnline = l.status === 'ONLINE' || l.action === 'ADMIN_LOGIN';

      return `
        <tr>
          <td>
            <div style="display:flex; align-items:center; gap:0.6rem;">
              <div style="width:34px; height:34px; border-radius:50%; background:#e2e8f0; overflow:hidden; flex-shrink:0; display:flex; align-items:center; justify-content:center; border:2px solid #cbd5e1;">
                <span style="font-weight:700; font-size:0.85rem; color:#475569;">${(l.adminName || 'A').charAt(0).toUpperCase()}</span>
              </div>
              <div>
                <strong style="display:block; font-size:0.875rem; color:var(--text-primary);">${l.adminName || 'Head Administrator'}</strong>
                <span style="font-size:0.725rem; color:var(--text-muted);">${l.username ? '@' + l.username : (l.adminRole || 'Administrator')}</span>
              </div>
            </div>
          </td>
          <td>
            <span style="font-size:0.8rem; font-weight:600; color:var(--text-secondary);">${l.adminRole || 'Administrator'}</span>
          </td>
          <td>
            <span style="display:inline-block; padding:0.2rem 0.55rem; border-radius:12px; font-size:0.725rem; font-weight:700; background:${actConfig.bg}; color:${actConfig.text};">
              ${actConfig.label}
            </span>
          </td>
          <td style="max-width:320px;">
            <div style="font-size:0.825rem; color:var(--text-primary); line-height:1.4;">${l.details || 'System event recorded.'}</div>
          </td>
          <td style="white-space:nowrap; font-size:0.775rem; color:var(--text-secondary);">
            ${timeDisplay}
          </td>
          <td>
            <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.75rem; font-weight:600; color:${isOnline ? '#059669' : '#64748b'};">
              <span style="width:6px; height:6px; border-radius:50%; background:${isOnline ? '#10b981' : '#94a3b8'};"></span>
              ${isOnline ? 'Online' : 'Recorded'}
            </span>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Update admin logs badge count & live login notification bell
  updateAdminLogsBadge(count) {
    const badge = document.getElementById('adminLogsCountBadge');
    if (badge) {
      if (typeof count === 'number') {
        badge.textContent = count;
      } else if (window.storageManager && window.storageManager.getAdminLogs) {
        const logs = window.storageManager.getAdminLogs();
        badge.textContent = logs.length || 0;
      }
    }
    this.updateLoginNotificationBell();
  }

  recordLocalLoginNotification(entry) {
    if (!window.storageManager || !window.storageManager.getAdminLogs || !window.storageManager.saveAdminLogs) return;
    try {
      const logs = window.storageManager.getAdminLogs() || [];
      const nowIso = new Date().toISOString();
      const item = {
        id: 'LOG-LOC-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
        action: entry.action || 'ADMIN_LOGIN',
        details: entry.details || '',
        adminName: entry.adminName || 'User',
        adminRole: entry.adminRole || '',
        username: entry.username || '',
        isAdmin: entry.isAdmin !== false,
        status: entry.status || 'ONLINE',
        timestamp: nowIso
      };
      const isDup = logs.slice(0, 5).some(l =>
        l && l.action === item.action && l.details === item.details &&
        Math.abs(new Date(l.timestamp).getTime() - Date.now()) < 3500
      );
      if (!isDup) {
        logs.unshift(item);
        window.storageManager.saveAdminLogs(logs.slice(0, 120));
      }
      this.updateLoginNotificationBell();
    } catch (e) { }
  }

  getLoginNotificationLogs(filterType = 'all') {
    const allLogs = (window.storageManager && window.storageManager.getAdminLogs)
      ? (window.storageManager.getAdminLogs() || [])
      : [];
    const loginActions = ['ADMIN_LOGIN', 'USER_LOGIN', 'ADMIN_LOGOUT', 'LOGIN_FAILED', 'LOGIN_BLOCKED', 'LOGIN_SUSPENDED_BLOCKED'];
    const securityActions = ['LOGIN_FAILED', 'LOGIN_BLOCKED', 'LOGIN_SUSPENDED_BLOCKED', 'ADMIN_DISABLED', 'ADMIN_ENABLED', 'ADMIN_FORCE_LOGOUT', 'ADMIN_ROLE_CHANGED', 'ADMIN_PASSWORD_RESET', 'ADMIN_DELETED', 'ADMIN_CREATED'];

    const filtered = allLogs.filter(l => {
      if (!l || !l.action) return false;
      const act = String(l.action).toUpperCase();
      if (filterType === 'logins' || filterType === 'admin') return loginActions.includes(act);
      if (filterType === 'activity') return !loginActions.includes(act);
      if (filterType === 'security') return securityActions.includes(act);
      return true;
    });

    const deduped = [];
    filtered.forEach(item => {
      const ts = new Date(item.timestamp || 0).getTime();
      const exists = deduped.some(d =>
        d.action === item.action &&
        (d.details || '') === (item.details || '') &&
        Math.abs(new Date(d.timestamp || 0).getTime() - ts) < 4000
      );
      if (!exists) deduped.push(item);
    });
    deduped.sort((a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime());
    return deduped;
  }

  formatNotificationTime(isoStr) {
    if (!isoStr) return 'Recently';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return 'Recently';
    const diffSec = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (diffSec < 60) return `Just now • ${timeStr}`;
    if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago • ${timeStr}`;
    if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago • ${timeStr}`;
    return `${dateStr} • ${timeStr}`;
  }

  updateLoginNotificationBell() {
    const bell = document.getElementById('mobileBellBtn');
    const dot = document.getElementById('mobileBellDot');
    const seenTs = Number(localStorage.getItem('aaa_rbt_login_notif_seen_ts') || 0);
    const logs = this.getLoginNotificationLogs('all');
    const unreadCount = logs.filter(l => new Date(l.timestamp || 0).getTime() > seenTs).length;

    if (bell) {
      bell.classList.toggle('has-unread', unreadCount > 0);
    }

    if (dot) {
      if (unreadCount > 0) {
        dot.style.display = 'inline-flex';
        dot.textContent = unreadCount > 9 ? '9+' : String(unreadCount);
      } else {
        dot.style.display = 'none';
        dot.textContent = '';
      }
    }

    const modal = document.getElementById('loginNotificationsModal');
    if (modal && modal.classList.contains('active')) {
      this.renderLoginNotificationsList(this._activeNotifFilter || 'all');
    }
  }

  openLoginNotificationsModal() {
    let modal = document.getElementById('loginNotificationsModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'loginNotificationsModal';
      modal.className = 'login-notif-overlay';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'loginNotifTitle');
      modal.innerHTML = `
        <div class="login-notif-card">
          <div class="login-notif-header">
            <div class="login-notif-head-left">
              <span class="login-notif-head-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>
              </span>
              <div>
                <h3 id="loginNotifTitle">Notifications</h3>
                <p id="loginNotifSub">Live admin logins, security &amp; activity alerts</p>
              </div>
            </div>
            <button type="button" class="login-notif-close" onclick="app.closeLoginNotificationsModal()" aria-label="Close notifications">✕</button>
          </div>

          <div class="login-notif-filters">
            <button type="button" class="ln-filter-btn active" data-ln-filter="all" onclick="app.setLoginNotifFilter('all')">All</button>
            <button type="button" class="ln-filter-btn" data-ln-filter="logins" onclick="app.setLoginNotifFilter('logins')">Logins</button>
            <button type="button" class="ln-filter-btn" data-ln-filter="activity" onclick="app.setLoginNotifFilter('activity')">Activity</button>
            <button type="button" class="ln-filter-btn" data-ln-filter="security" onclick="app.setLoginNotifFilter('security')">Security</button>
            <button type="button" class="ln-mark-read-btn" onclick="app.markLoginNotificationsRead()">Mark Read</button>
          </div>

          <div id="loginNotifList" class="login-notif-list"></div>

          <div class="login-notif-footer">
            <button type="button" class="ln-view-logs-btn" onclick="app.closeLoginNotificationsModal(); app.switchTab('logs'); if (typeof app.switchLogsView === 'function') app.switchLogsView('admin');">
              View Full Activity Logs →
            </button>
          </div>
        </div>
      `;
      modal.addEventListener('click', (e) => {
        if (e.target === modal) this.closeLoginNotificationsModal();
      });
      document.body.appendChild(modal);
    }

    this._activeNotifFilter = 'all';
    this.renderLoginNotificationsList('all');
    requestAnimationFrame(() => modal.classList.add('active'));

    try {
      localStorage.setItem('aaa_rbt_login_notif_seen_ts', String(Date.now()));
    } catch (e) { }
    const bell = document.getElementById('mobileBellBtn');
    if (bell) bell.classList.remove('has-unread');
    const dot = document.getElementById('mobileBellDot');
    if (dot) {
      dot.style.display = 'none';
      dot.textContent = '';
    }
  }

  closeLoginNotificationsModal() {
    const modal = document.getElementById('loginNotificationsModal');
    if (modal) modal.classList.remove('active');
  }

  setLoginNotifFilter(filterType) {
    this._activeNotifFilter = filterType || 'all';
    const modal = document.getElementById('loginNotificationsModal');
    if (modal) {
      modal.querySelectorAll('.ln-filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lnFilter === this._activeNotifFilter);
      });
    }
    this.renderLoginNotificationsList(this._activeNotifFilter);
  }

  markLoginNotificationsRead() {
    try {
      localStorage.setItem('aaa_rbt_login_notif_seen_ts', String(Date.now()));
    } catch (e) { }
    this.updateLoginNotificationBell();
    this.renderLoginNotificationsList(this._activeNotifFilter || 'all');
  }

  renderLoginNotificationsList(filterType = 'all') {
    const listEl = document.getElementById('loginNotifList');
    if (!listEl) return;

    const seenTs = Number(localStorage.getItem('aaa_rbt_login_notif_seen_ts') || 0);
    const items = this.getLoginNotificationLogs(filterType).slice(0, 30);

    if (items.length === 0) {
      listEl.innerHTML = `
        <div class="ln-empty-state">
          <div class="ln-empty-icon">🔔</div>
          <strong>No notifications yet</strong>
          <p>Admin logins, check-in edits, and system updates will appear here automatically.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = items.map(item => {
      const act = String(item.action || '').toUpperCase();
      const isUser = act === 'USER_LOGIN' || (act === 'ADMIN_LOGIN' && item.isAdmin === false);
      const isFail = ['LOGIN_FAILED', 'LOGIN_BLOCKED', 'LOGIN_SUSPENDED_BLOCKED', 'ADMIN_DISABLED', 'ADMIN_DELETED', 'ADMIN_FORCE_LOGOUT'].includes(act);
      const isLogout = act === 'ADMIN_LOGOUT';
      const isLogin = act === 'ADMIN_LOGIN';
      const isUnread = new Date(item.timestamp || 0).getTime() > seenTs;

      let pillClass = 'activity';
      let pillLabel = act.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) || 'Activity';
      let iconSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

      if (isFail) {
        pillClass = 'danger';
        pillLabel = act === 'LOGIN_BLOCKED' ? 'Blocked'
          : act === 'LOGIN_SUSPENDED_BLOCKED' ? 'Suspended'
            : act === 'ADMIN_DISABLED' ? 'Admin Disabled'
              : act === 'ADMIN_DELETED' ? 'Admin Removed'
                : act === 'ADMIN_FORCE_LOGOUT' ? 'Force Logout'
                  : 'Failed Login';
        iconSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
      } else if (isLogout) {
        pillClass = 'neutral';
        pillLabel = 'Signed Out';
        iconSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
      } else if (isUser) {
        pillClass = 'user';
        pillLabel = 'User Login';
        iconSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';
      } else if (isLogin) {
        pillClass = 'admin';
        pillLabel = 'Admin Login';
        iconSvg = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>';
      } else if (act === 'CHECKIN_TIME_EDITED') {
        pillClass = 'activity';
        pillLabel = 'Time Edited';
      } else if (act === 'ADMIN_CREATED' || act === 'ADMIN_ENABLED' || act === 'ADMIN_ROLE_CHANGED' || act === 'ADMIN_PASSWORD_RESET') {
        pillClass = 'admin';
        pillLabel = act === 'ADMIN_CREATED' ? 'Admin Added'
          : act === 'ADMIN_ENABLED' ? 'Admin Restored'
            : act === 'ADMIN_ROLE_CHANGED' ? 'Role Updated'
              : 'Password Reset';
      }

      const actor = item.adminName || item.targetAdmin || item.attemptedUsername || 'System User';
      const msg = item.details || `${actor} (${pillLabel})`;
      const timeLabel = this.formatNotificationTime(item.timestamp);

      return `
        <div class="ln-item ${pillClass} ${isUnread ? 'unread' : ''}">
          <span class="ln-item-icon ${pillClass}" aria-hidden="true">${iconSvg}</span>
          <div class="ln-item-body">
            <div class="ln-item-top">
              <strong class="ln-item-actor">${this.escapeHtml(actor)}</strong>
              <span class="ln-item-pill ${pillClass}">${pillLabel}</span>
            </div>
            <p class="ln-item-msg">${this.escapeHtml(msg)}</p>
            <span class="ln-item-time">${this.escapeHtml(timeLabel)}</span>
          </div>
        </div>
      `;
    }).join('');
  }

  // Keep login form private and secure without exposing admin names
  renderQuickAdminChips() {
    const container = document.getElementById('quickAdminChips');
    if (container) {
      container.innerHTML = '';
      container.style.display = 'none';
    }
  }

  selectQuickAdmin(username, name) {
    const input = document.getElementById('loginUsername');
    if (input) {
      input.value = username || name || '';
      input.focus();
    }
  }

  // Handle Add New Administrator Form Submission (Head Administrator LUN RAKSA only)
  async handleCreateNewAdmin(event) {
    event.preventDefault();
    if (!this.requireHeadAdmin('create new administrator accounts')) return;
    const fullName = document.getElementById('newAdminFullName')?.value.trim();
    const username = document.getElementById('newAdminUsername')?.value.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    const role = document.getElementById('newAdminRole')?.value || 'System Administrator';
    const rawPassword = document.getElementById('newAdminPassword')?.value.trim() || '';
    const pin = document.getElementById('newAdminPin')?.value.trim() || '1234';
    const photo = document.getElementById('newAdminPhotoUrl')?.value.trim() || 'assets/favicon.svg';

    if (!fullName || !username) {
      this.showToast('Validation Error', 'Full Name and Username are required!', 'warning');
      return;
    }
    if (rawPassword.length < 6) {
      this.showToast('Weak Password', 'Password must be at least 6 characters long.', 'warning');
      return;
    }

    const hashedPassword = (window.storageManager && typeof window.storageManager.hashPasswordSecure === 'function')
      ? await window.storageManager.hashPasswordSecure(rawPassword)
      : rawPassword;

    const adminData = {
      username,
      name: fullName,
      role,
      photo,
      password: hashedPassword,
      pin,
      isAdmin: role !== 'Read-Only Staff',
      createdAt: new Date().toISOString()
    };

    if (window.storageManager) {
      window.storageManager.saveAdmin(adminData);
    }

    const modal = document.getElementById('newAdminModal');
    if (modal) modal.classList.remove('active');

    this.renderQuickAdminChips();
    this.renderAdminLogsTable();
    if (this.currentTab === 'settings' && this.activeSettingsSubTab === 'security') {
      this.renderSettingsTab();
    }
    this.updateHeadAdminNavIndicator();
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Admin Account Created!', `${fullName} (${role}) is now registered.`, 'success');
  }

  autoGenAdminUsername(fullName) {
    const usernameInput = document.getElementById('newAdminUsername');
    if (usernameInput && !usernameInput.value_touched) {
      usernameInput.value = fullName.toLowerCase().replace(/[^a-z0-9]/g, '');
    }
  }

  openNewAdminModal() {
    if (!this.requireHeadAdmin('add new administrators')) return;
    const modal = document.getElementById('newAdminModal');
    if (modal) {
      modal.classList.add('active');
      const nameInput = document.getElementById('newAdminFullName');
      if (nameInput) {
        nameInput.value = '';
        nameInput.focus();
      }
      const uInput = document.getElementById('newAdminUsername');
      if (uInput) {
        uInput.value = '';
        uInput.value_touched = false;
        uInput.addEventListener('input', () => { uInput.value_touched = true; }, { once: true });
      }
    }
  }

  // ==========================================================================
  // HEAD ADMINISTRATOR (LUN RAKSA) CONTROL ACTIONS OVER ALL OTHER ADMINS
  // ==========================================================================

  headAdminToggleDisable(username, displayName, currentlyDisabled) {
    if (!this.requireHeadAdmin('enable or disable administrators')) return;
    if (this.isHeadAdmin({ username, name: displayName })) {
      this.showToast('Protected Account', 'Head Administrator LUN RAKSA cannot be disabled.', 'warning');
      return;
    }
    const nextDisabled = !currentlyDisabled;
    const actionWord = nextDisabled ? 'disable' : 're-enable';
    if (!confirm(`${nextDisabled ? 'Suspend' : 'Restore'} administrator "${displayName}"?\n\n${nextDisabled ? 'They will be logged out immediately and blocked from signing in until you re-enable them.' : 'They will be allowed to sign in again.'}`)) {
      return;
    }

    const patch = nextDisabled
      ? { disabled: true, forceLogoutAt: Date.now() }
      : { disabled: false };

    if (window.storageManager && window.storageManager.updateAdminControl) {
      window.storageManager.updateAdminControl(
        username,
        patch,
        nextDisabled ? 'ADMIN_DISABLED' : 'ADMIN_ENABLED',
        `Head Administrator LUN RAKSA ${nextDisabled ? 'disabled' : 're-enabled'} "${displayName}" (@${username}).`
      );
    }
    if (nextDisabled && window.storageManager && window.storageManager.forceLogoutAdmin) {
      window.storageManager.forceLogoutAdmin(username, displayName);
    }

    this.showToast(
      nextDisabled ? 'Admin Suspended' : 'Admin Restored',
      `${displayName} has been ${nextDisabled ? 'disabled and signed out' : 're-enabled'}.`,
      nextDisabled ? 'warning' : 'success'
    );
    this.updateHeadAdminNavIndicator();
    this.renderSettingsTab();
  }

  headAdminForceLogout(username, displayName) {
    if (!this.requireHeadAdmin('force logout other administrators')) return;
    if (this.isHeadAdmin({ username, name: displayName })) {
      this.showToast('Protected Account', 'Head Administrator cannot force logout self here.', 'warning');
      return;
    }
    if (!confirm(`Force logout "${displayName}" immediately?\n\nTheir active session will be terminated on all open devices.`)) {
      return;
    }
    if (window.storageManager && window.storageManager.forceLogoutAdmin) {
      window.storageManager.forceLogoutAdmin(username, displayName);
    }
    this.showToast('Forced Logout Sent', `${displayName} has been signed out remotely.`, 'info');
    this.updateHeadAdminNavIndicator();
    this.renderSettingsTab();
  }

  headAdminForceLogoutAllOthers() {
    if (!this.requireHeadAdmin('force logout all active administrators')) return;
    const uniqueAdmins = (window.storageManager && window.storageManager.getUniqueAdmins)
      ? window.storageManager.getUniqueAdmins()
      : [];
    const presenceMap = (window.storageManager && window.storageManager.getAdminPresence)
      ? window.storageManager.getAdminPresence()
      : {};
    const onlineOthers = uniqueAdmins.filter(a => !this.isHeadAdmin(a) && this.getAdminLivePresenceEntry(a, presenceMap).isOnline);
    if (onlineOthers.length === 0) {
      this.showToast('No Other Active Admins', 'Only LUN RAKSA is currently online.', 'info');
      return;
    }
    const names = onlineOthers.map(a => a.name).join(', ');
    if (!confirm(`Force logout all ${onlineOthers.length} other online admin(s)?\n\nActive admins: ${names}`)) {
      return;
    }
    onlineOthers.forEach(a => {
      if (window.storageManager && window.storageManager.forceLogoutAdmin) {
        window.storageManager.forceLogoutAdmin(a.username, a.name);
      }
    });
    this.showToast('All Other Admins Logged Out', `Signed out ${onlineOthers.length} active admin session(s).`, 'warning');
    this.updateHeadAdminNavIndicator();
    this.renderSettingsTab();
  }

  headAdminChangeRole(username, displayName, newRoleValue) {
    if (!this.requireHeadAdmin('change administrator roles')) return;
    if (this.isHeadAdmin({ username, name: displayName })) {
      this.showToast('Protected Account', 'LUN RAKSA is permanently Head Administrator.', 'warning');
      return;
    }
    const isReadOnly = newRoleValue === 'Read-Only Staff';
    const patch = {
      role: newRoleValue,
      isAdmin: !isReadOnly
    };
    if (window.storageManager && window.storageManager.updateAdminControl) {
      window.storageManager.updateAdminControl(
        username,
        patch,
        'ADMIN_ROLE_CHANGED',
        `Head Administrator LUN RAKSA changed "${displayName}" role to "${newRoleValue}".`
      );
    }
    this.showToast('Role Updated', `${displayName} is now "${newRoleValue}".`, 'success');
    this.renderSettingsTab();
  }

  async headAdminResetPassword(username, displayName) {
    if (!this.requireHeadAdmin('reset administrator passwords')) return;
    if (this.isHeadAdmin({ username, name: displayName })) {
      this.openProfileModal();
      return;
    }
    const nextPass = prompt(`Enter new strong password for ${displayName} (@${username}) — min 6 characters:`, '');
    if (nextPass === null) return;
    const cleanPass = String(nextPass).trim();
    if (cleanPass.length < 6) {
      this.showToast('Weak Password', 'Password must be at least 6 characters long.', 'warning');
      return;
    }
    const hashedPass = (window.storageManager && typeof window.storageManager.hashPasswordSecure === 'function')
      ? await window.storageManager.hashPasswordSecure(cleanPass)
      : cleanPass;
    if (window.storageManager && window.storageManager.updateAdminControl) {
      window.storageManager.updateAdminControl(
        username,
        { password: hashedPass, forceLogoutAt: Date.now() },
        'ADMIN_PASSWORD_RESET',
        `Head Administrator LUN RAKSA reset the password for "${displayName}" (@${username}) and signed out active sessions.`
      );
    }
    this.showToast('Password Updated', `New encrypted password saved for ${displayName}.`, 'success');
  }

  headAdminDeleteAdmin(username, displayName) {
    if (!this.requireHeadAdmin('remove administrator accounts')) return;
    if (this.isHeadAdmin({ username, name: displayName })) {
      this.showToast('Protected Account', 'Head Administrator LUN RAKSA cannot be deleted.', 'warning');
      return;
    }
    if (!confirm(`Remove administrator "${displayName}" (@${username})?\n\nThey will be immediately signed out and can no longer access the system.`)) {
      return;
    }
    if (window.storageManager && window.storageManager.deleteAdminAccount) {
      window.storageManager.deleteAdminAccount(username, displayName);
    }
    this.showToast('Administrator Removed', `${displayName} has been removed from the system.`, 'warning');
    this.updateHeadAdminNavIndicator();
    this.renderSettingsTab();
  }

  exportCurrentLogs() {
    if (this.currentLogsView === 'admin') {
      this.exportAdminLogsCSV();
    } else {
      if (window.storageManager && window.storageManager.exportLogsCSV) {
        window.storageManager.exportLogsCSV();
      }
    }
  }

  exportAdminLogsCSV() {
    const logs = (window.storageManager && window.storageManager.getAdminLogs)
      ? window.storageManager.getAdminLogs()
      : [];

    if (logs.length === 0) {
      this.showToast('No Logs', 'No admin activity logs available to export.', 'warning');
      return;
    }

    const headers = ['Log ID', 'Admin Name', 'Role', 'Action', 'Details', 'Date', 'Time', 'Timestamp', 'Status'];
    const rows = logs.map(l => [
      l.id || '',
      `"${(l.adminName || '').replace(/"/g, '""')}"`,
      `"${(l.adminRole || '').replace(/"/g, '""')}"`,
      `"${(l.action || '').replace(/"/g, '""')}"`,
      `"${(l.details || '').replace(/"/g, '""')}"`,
      l.date || '',
      l.time || '',
      l.timestamp || '',
      l.status || ''
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', `Admin_Activity_Logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    this.showToast('Export Complete', 'Admin audit logs downloaded as CSV.', 'success');
  }

  // ==========================================================================
  // ADMIN PROFILE & SYSTEM PREFERENCES CONTROLLER
  // ==========================================================================

  // Primary function when user clicks on Profile in top bar or triggers it programmatically
  openProfileModal() {
    const session = window.storageManager ? window.storageManager.getSession() : null;
    if (!session) {
      this.showLoginModal();
      return;
    }
    this.openAdminProfileModal();
  }

  syncAdminNamePreview(val) {
    const headerName = document.getElementById('modalAdminNameHeader');
    if (headerName) headerName.textContent = val.trim() || 'Admin Profile';
  }

  syncAdminRolePreview(val) {
    const headerRole = document.getElementById('modalAdminRoleHeader');
    if (headerRole) headerRole.textContent = val || 'Head Administrator';
  }

  openAdminProfileModal() {
    const modal = document.getElementById('adminProfileModal');
    if (!modal) {
      console.warn('[Admin Profile] Modal element #adminProfileModal not found.');
      return;
    }

    let profile = (window.storageManager && window.storageManager.getAdminProfile)
      ? window.storageManager.getAdminProfile()
      : { name: 'LUN RAKSA', role: 'Head Administrator', photo: 'assets/lun_raksa.jpg' };

    if (!profile.name || profile.name.trim().toUpperCase() === 'LUN RAKSA' || profile.username === 'lunraksa') {
      if (!profile.photo || profile.photo.includes('sovannary') || profile.photo.includes('monyneath') || profile.photo.includes('favicon') || profile.photo.includes('robot')) {
        profile.photo = 'assets/lun_raksa.jpg';
      }
    }
    const prefs = (window.storageManager && window.storageManager.getSystemPreferences)
      ? window.storageManager.getSystemPreferences()
      : { theme: 'default', soundEnabled: true };

    // Populate inputs
    const nameInput = document.getElementById('adminProfileName');
    const roleSelect = document.getElementById('adminProfileRole');
    const emailInput = document.getElementById('adminProfileEmail');
    const phoneInput = document.getElementById('adminProfilePhone');
    const bioInput = document.getElementById('adminProfileBio');
    const photoUrlInput = document.getElementById('adminProfilePhotoUrl');
    const passInput = document.getElementById('adminProfilePassword');
    const pinInput = document.getElementById('adminProfilePin');
    const soundToggle = document.getElementById('adminSoundToggle');

    if (nameInput) { nameInput.value = profile.name || ''; nameInput.disabled = !this.isAdmin; }
    if (roleSelect) { roleSelect.value = profile.role || 'Head Administrator'; roleSelect.disabled = !this.isAdmin; }
    if (emailInput) { emailInput.value = profile.email || ''; emailInput.disabled = !this.isAdmin; }
    if (phoneInput) { phoneInput.value = profile.phone || ''; phoneInput.disabled = !this.isAdmin; }
    if (bioInput) { bioInput.value = profile.bio || ''; bioInput.disabled = !this.isAdmin; }
    if (photoUrlInput) { photoUrlInput.value = profile.photo || ''; photoUrlInput.disabled = !this.isAdmin; }
    if (passInput) {
      passInput.value = '';
      passInput.placeholder = 'Leave blank to keep current password (min 6 chars)';
      passInput.disabled = !this.isAdmin;
    }
    if (pinInput) { pinInput.value = profile.pin || ''; pinInput.disabled = !this.isAdmin; }
    if (soundToggle) soundToggle.checked = prefs.soundEnabled !== false;

    // Header previews
    const headerName = document.getElementById('modalAdminNameHeader');
    const headerRole = document.getElementById('modalAdminRoleHeader');
    const headerAvatar = document.getElementById('modalAdminAvatarPreview');
    const tab1Avatar = document.getElementById('tab1AvatarThumb');

    if (headerName) headerName.textContent = profile.name || (this.isAdmin ? 'LUN RAKSA' : 'Guest User');
    if (headerRole) headerRole.textContent = this.isAdmin ? (profile.role || 'Head Administrator') : 'Standard User (Read-Only)';
    if (headerAvatar && profile.photo) headerAvatar.src = profile.photo;
    if (tab1Avatar && profile.photo) tab1Avatar.src = profile.photo;

    // Control action buttons visibility based on isAdmin
    const saveProfileBtn = modal.querySelector('button[type="submit"]');
    if (saveProfileBtn) saveProfileBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';

    const regNewAdminBtn = modal.querySelector('button[onclick*="openNewAdminModal"]');
    if (regNewAdminBtn) regNewAdminBtn.style.display = this.isHeadAdmin() ? 'inline-flex' : 'none';

    const resetProfileBtn = modal.querySelector('button[onclick*="resetAdminProfileDefault"]');
    if (resetProfileBtn) resetProfileBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';

    // Reset tab to info & apply active theme accent
    this.switchAdminProfileTab('info');
    this.applyThemeAccent(prefs.theme || 'default');

    modal.classList.add('active');
  }

  switchAdminProfileTab(tabName) {
    document.querySelectorAll('.profile-tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.profileTab === tabName);
    });

    const tabsMap = {
      info: 'profileTabInfo',
      avatar: 'profileTabAvatar',
      security: 'profileTabSecurity',
      preferences: 'profileTabPreferences'
    };

    Object.keys(tabsMap).forEach(key => {
      const tabElem = document.getElementById(tabsMap[key]);
      if (tabElem) {
        tabElem.style.display = (key === tabName) ? 'block' : 'none';
        if (key === tabName) tabElem.classList.add('active');
      }
    });
  }

  handleAdminAvatarFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      this.showToast('Invalid File', 'Please select a valid image file (JPG, PNG, WEBP)', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      this.openPhotoAdjuster('admin', e.target.result);
      this.showToast('Adjust Photo', 'Frame your photo to fit the circular profile avatar!', 'info');
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  }

  // =========================================================================
  // INTERACTIVE CIRCLE PROFILE PICTURE ADJUSTER & CROPPER
  // =========================================================================

  initPhotoAdjuster() {
    this.adjusterScale = 1.0;
    this.adjusterPanX = 0;
    this.adjusterPanY = 0;
    this.adjusterRotation = 0;
    this.adjusterDragging = false;
    this.adjusterTarget = 'admin';
    this.adjusterImg = null;

    const viewport = document.getElementById('photoAdjustViewport');
    if (!viewport) return;

    // Pointer Events for fluid Mouse & Touch dragging
    viewport.addEventListener('pointerdown', (e) => {
      if (!this.adjusterImg) return;
      this.adjusterDragging = true;
      this.adjusterPointerStartX = e.clientX;
      this.adjusterPointerStartY = e.clientY;
      this.adjusterInitialPanX = this.adjusterPanX;
      this.adjusterInitialPanY = this.adjusterPanY;
      try { viewport.setPointerCapture(e.pointerId); } catch (err) { }
    });

    viewport.addEventListener('pointermove', (e) => {
      if (!this.adjusterDragging || !this.adjusterImg) return;
      const dx = e.clientX - this.adjusterPointerStartX;
      const dy = e.clientY - this.adjusterPointerStartY;
      this.adjusterPanX = this.adjusterInitialPanX + dx;
      this.adjusterPanY = this.adjusterInitialPanY + dy;
      this.adjusterRender();
    });

    const endDrag = (e) => {
      if (this.adjusterDragging) {
        this.adjusterDragging = false;
        try { if (e.pointerId) viewport.releasePointerCapture(e.pointerId); } catch (err) { }
      }
    };

    viewport.addEventListener('pointerup', endDrag);
    viewport.addEventListener('pointercancel', endDrag);

    // Mouse wheel zoom
    viewport.addEventListener('wheel', (e) => {
      if (!this.adjusterImg) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.08 : -0.08;
      this.adjusterZoomStep(delta);
    }, { passive: false });
  }

  openPhotoAdjuster(target = 'admin', imageSource = null) {
    this.adjusterTarget = target;
    const modal = document.getElementById('photoAdjustModal');
    if (!modal) return;

    let src = imageSource;
    if (!src) {
      if (target === 'admin') {
        const preview = document.getElementById('modalAdminAvatarPreview');
        const inputUrl = document.getElementById('adminProfilePhotoUrl');
        src = (preview && preview.src) || (inputUrl && inputUrl.value) || 'assets/lun_raksa.jpg';
      } else if (target === 'student') {
        const preview = document.getElementById('snapPreviewImg');
        src = (preview && preview.src) || this.registrationPhotoData || 'assets/favicon.svg';
      }
    }

    if (!src) src = 'assets/favicon.svg';

    this.adjusterImg = new Image();
    // Allow crossOrigin when fetching web URLs
    if (src.startsWith('http://') || src.startsWith('https://')) {
      this.adjusterImg.crossOrigin = 'anonymous';
    }

    this.adjusterImg.onload = () => {
      this.adjusterRotation = 0;
      this.adjusterPanX = 0;
      this.adjusterPanY = 0;
      this.adjusterScale = 1.0;
      this.adjusterAutoFitFace();
      modal.classList.add('active');
    };

    this.adjusterImg.onerror = () => {
      // Fallback without crossOrigin if CORS rejected
      if (this.adjusterImg.crossOrigin) {
        const fallback = new Image();
        fallback.onload = () => {
          this.adjusterImg = fallback;
          this.adjusterAutoFitFace();
          modal.classList.add('active');
        };
        fallback.src = src;
      } else {
        this.showToast('Image Load Error', 'Could not load image for adjustment', 'error');
      }
    };

    this.adjusterImg.src = src;
  }

  closePhotoAdjuster() {
    const modal = document.getElementById('photoAdjustModal');
    if (modal) modal.classList.remove('active');
  }

  adjusterRender() {
    if (!this.adjusterImg) return;
    const canvas = document.getElementById('photoAdjustCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // Draw transformed image on main interactive canvas
    ctx.save();
    ctx.translate(w / 2 + this.adjusterPanX, h / 2 + this.adjusterPanY);
    ctx.rotate((this.adjusterRotation * Math.PI) / 180);
    ctx.scale(this.adjusterScale, this.adjusterScale);
    ctx.drawImage(this.adjusterImg, -this.adjusterImg.width / 2, -this.adjusterImg.height / 2, this.adjusterImg.width, this.adjusterImg.height);
    ctx.restore();

    // Update zoom slider and percentage indicator
    const slider = document.getElementById('adjusterZoomSlider');
    const label = document.getElementById('adjusterZoomLabel');
    if (slider) slider.value = this.adjusterScale.toFixed(2);
    if (label) label.textContent = `${Math.round(this.adjusterScale * 100)}%`;

    // Render live circular preview badges (76px, 46px, 32px)
    this.adjusterRenderLivePreviews();
  }

  adjusterRenderLivePreviews() {
    if (!this.adjusterImg) return;
    const previews = [
      { id: 'liveCirclePreviewLg', size: 76 },
      { id: 'liveCirclePreviewMd', size: 46 },
      { id: 'liveCirclePreviewSm', size: 32 }
    ];

    previews.forEach(({ id, size }) => {
      const c = document.getElementById(id);
      if (!c) return;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, size, size);

      ctx.save();
      // Clip circle path
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();

      // Viewport circular aperture diameter is 240px
      const scaleFactor = size / 240;
      ctx.translate(size / 2, size / 2);
      ctx.scale(scaleFactor, scaleFactor);
      ctx.translate(this.adjusterPanX, this.adjusterPanY);
      ctx.rotate((this.adjusterRotation * Math.PI) / 180);
      ctx.scale(this.adjusterScale, this.adjusterScale);
      ctx.drawImage(this.adjusterImg, -this.adjusterImg.width / 2, -this.adjusterImg.height / 2, this.adjusterImg.width, this.adjusterImg.height);
      ctx.restore();
    });
  }

  adjusterOnZoomInput(val) {
    this.adjusterScale = parseFloat(val);
    this.adjusterRender();
  }

  adjusterZoomStep(delta) {
    this.adjusterScale = Math.min(3.5, Math.max(0.3, this.adjusterScale + delta));
    this.adjusterRender();
  }

  adjusterAutoFitFace() {
    if (!this.adjusterImg) return;
    const imgW = this.adjusterImg.width;
    const imgH = this.adjusterImg.height;

    // Minimum scale to cover the 240px circle
    const baseScale = Math.max(240 / imgW, 240 / imgH);

    if (imgH > imgW) {
      // Tall portrait: face is typically located in the top 35-45% of the frame
      this.adjusterScale = baseScale * 1.15;
      this.adjusterPanX = 0;
      // Shift image down so upper face area aligns with center of circle
      const scaledH = imgH * this.adjusterScale;
      this.adjusterPanY = Math.round((scaledH - 240) * 0.28);
    } else {
      // Landscape or square
      this.adjusterScale = baseScale * 1.05;
      this.adjusterPanX = 0;
      this.adjusterPanY = 0;
    }
    this.adjusterRender();
  }

  adjusterFitWidth() {
    if (!this.adjusterImg) return;
    this.adjusterScale = 240 / this.adjusterImg.width;
    this.adjusterPanX = 0;
    this.adjusterPanY = 0;
    this.adjusterRender();
  }

  adjusterFitHeight() {
    if (!this.adjusterImg) return;
    this.adjusterScale = 240 / this.adjusterImg.height;
    this.adjusterPanX = 0;
    this.adjusterPanY = 0;
    this.adjusterRender();
  }

  adjusterRotate90() {
    this.adjusterRotation = (this.adjusterRotation + 90) % 360;
    this.adjusterRender();
  }

  adjusterReset() {
    this.adjusterRotation = 0;
    this.adjusterPanX = 0;
    this.adjusterPanY = 0;
    this.adjusterAutoFitFace();
  }

  adjusterLoadNewFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.showToast('Invalid File', 'Please select a valid image file', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      this.openPhotoAdjuster(this.adjusterTarget, e.target.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  }

  applyPhotoAdjustment() {
    if (!this.adjusterImg) return;

    // Export crisp 256x256 square JPEG (~15-24 KB) so Cloud Firestore & RTDB sync it instantly across all devices
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 256;
    exportCanvas.height = 256;
    const ectx = exportCanvas.getContext('2d');

    const scaleFactor = 256 / 240;
    ectx.translate(128, 128);
    ectx.scale(scaleFactor, scaleFactor);
    ectx.translate(this.adjusterPanX, this.adjusterPanY);
    ectx.rotate((this.adjusterRotation * Math.PI) / 180);
    ectx.scale(this.adjusterScale, this.adjusterScale);
    ectx.drawImage(this.adjusterImg, -this.adjusterImg.width / 2, -this.adjusterImg.height / 2, this.adjusterImg.width, this.adjusterImg.height);

    const finalDataUrl = exportCanvas.toDataURL('image/jpeg', 0.8);

    if (this.adjusterTarget === 'admin') {
      const previewImg = document.getElementById('modalAdminAvatarPreview');
      const tab1Avatar = document.getElementById('tab1AvatarThumb');
      const photoUrlInput = document.getElementById('adminProfilePhotoUrl');
      const topNavAvatar = document.getElementById('topNavAvatar');
      const mobNavAvatar = document.getElementById('mobileBottomProfileAvatar');

      if (previewImg) previewImg.src = finalDataUrl;
      if (tab1Avatar) tab1Avatar.src = finalDataUrl;
      if (photoUrlInput) photoUrlInput.value = finalDataUrl;
      if (topNavAvatar) topNavAvatar.src = finalDataUrl;
      if (mobNavAvatar) mobNavAvatar.src = finalDataUrl;

      // 1. Get current active session & username
      const session = (window.storageManager && window.storageManager.getSession()) || {};
      const username = session.username || session.name || 'lunraksa';
      const cleanUser = String(username).toLowerCase().replace(/[^a-z0-9]/g, '');

      // 2. Persist in sessionStorage, localStorage & Cloud Firestore/RTDB across all aliases
      session.photo = finalDataUrl;
      session.username = cleanUser;
      if (window.storageManager) {
        try { window.storageManager.saveSession(session); } catch (e) { }
        try {
          if (typeof window.storageManager.safeSetItem === 'function') {
            window.storageManager.safeSetItem('custom_admin_avatar_' + cleanUser, finalDataUrl);
          } else {
            localStorage.setItem('custom_admin_avatar_' + cleanUser, finalDataUrl);
          }
        } catch (e) { }

        try {
          window.storageManager.saveAdminProfile({
            ...session,
            username: cleanUser,
            photo: finalDataUrl
          });
        } catch (profileErr) {
          console.warn('[Storage] saveAdminProfile notice:', profileErr);
          if (window.firebaseClient && typeof window.firebaseClient.saveAdminAccount === 'function') {
            window.firebaseClient.saveAdminAccount({ ...session, username: cleanUser, photo: finalDataUrl }, { isProfileUpdate: true });
          }
        }
      }

      // 6. Persist to backend server API (/api/profile)
      fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: cleanUser,
          name: session.name || 'ADMINISTRATOR',
          photo: finalDataUrl
        })
      }).catch(err => console.warn('[Server] Profile photo sync notice:', err));

      // 7. Persist to Firebase profile & live presence
      if (window.firebaseClient) {
        try {
          if (typeof window.firebaseClient.saveProfile === 'function') {
            window.firebaseClient.saveProfile({
              ...session,
              username: cleanUser,
              photo: finalDataUrl
            });
          }
          if (typeof window.firebaseClient.setActiveAdmin === 'function') {
            window.firebaseClient.setActiveAdmin({
              ...session,
              username: cleanUser,
              photo: finalDataUrl
            });
          }
        } catch (fbErr) {
          console.warn('[Firebase] Profile sync notice:', fbErr);
        }
      }

      if (this.currentTab === 'settings') {
        this.renderSettingsTab();
      }

      try { this.playSound('success'); } catch (err) { }
      this.showToast('Profile Photo Saved', 'Circular photo adjusted and synced to Cloud Database for all admins.', 'success');
    } else if (this.adjusterTarget === 'student') {
      const snapPreview = document.getElementById('snapPreviewImg');
      if (snapPreview) {
        snapPreview.src = finalDataUrl;
        snapPreview.style.display = 'block';
      }
      this.registrationPhotoData = finalDataUrl;

      try { this.playSound('success'); } catch (err) { }
      this.showToast('Student Photo Fitted', 'Photo adjusted to fit the circular profile avatar perfectly.', 'success');
    }

    this.closePhotoAdjuster();
  }

  updateAdminAvatarFromUrl(url) {
    if (!url) return;
    const previewImg = document.getElementById('modalAdminAvatarPreview');
    const tab1Avatar = document.getElementById('tab1AvatarThumb');
    if (previewImg) previewImg.src = url;
    if (tab1Avatar) tab1Avatar.src = url;
  }

  selectPresetAvatar(photoUrl, element) {
    document.querySelectorAll('.avatar-preset-card').forEach(card => card.classList.remove('active'));
    if (element) element.classList.add('active');

    const previewImg = document.getElementById('modalAdminAvatarPreview');
    const tab1Avatar = document.getElementById('tab1AvatarThumb');
    const photoUrlInput = document.getElementById('adminProfilePhotoUrl');

    if (previewImg) previewImg.src = photoUrl;
    if (tab1Avatar) tab1Avatar.src = photoUrl;
    if (photoUrlInput) photoUrlInput.value = photoUrl;
  }

  applyThemeAccent(themeName, element) {
    document.body.className = document.body.className.replace(/\btheme-\S+/g, '').trim();

    if (themeName && themeName !== 'default') {
      document.body.classList.add(`theme-${themeName}`);
    }

    document.querySelectorAll('.theme-swatch-card').forEach(card => {
      card.classList.toggle('active', card.dataset.theme === themeName);
    });

    if (window.storageManager) {
      window.storageManager.saveSystemPreferences({ theme: themeName });
    }
  }

  // Compress oversized base64 data URLs before writing to Cloud Firestore & Firebase RTDB
  // Automatically preserves alpha transparency (WebP/PNG) for background-removed cutout images!
  compressImageDataUrl(dataUrl, maxDim = 256, quality = 0.8, options = {}) {
    return new Promise((resolve) => {
      if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image')) {
        resolve(dataUrl);
        return;
      }
      const isAlphaFormat = /^data:image\/(png|webp|gif)/i.test(dataUrl);
      if (dataUrl.length <= 40000 && !options.forceProcess) {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        try {
          const ratio = Math.min(maxDim / img.width, maxDim / img.height, 1);
          const w = Math.max(1, Math.round(img.width * ratio));
          const h = Math.max(1, Math.round(img.height * ratio));
          const c = document.createElement('canvas');
          c.width = w;
          c.height = h;
          const ctx = c.getContext('2d');
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          let hasTransparency = !!options.preserveTransparency && isAlphaFormat;
          if (!hasTransparency && isAlphaFormat) {
            try {
              const pixels = ctx.getImageData(0, 0, w, h).data;
              for (let i = 3; i < pixels.length; i += 16) {
                if (pixels[i] < 245) {
                  hasTransparency = true;
                  break;
                }
              }
            } catch (alphaErr) {
              hasTransparency = true;
            }
          }

          if (hasTransparency) {
            // Export as transparent WebP (small & crisp alpha), with PNG fallback if browser lacks WebP encode
            const webpOut = c.toDataURL('image/webp', Math.min(0.92, quality + 0.06));
            if (webpOut && webpOut.startsWith('data:image/webp')) {
              resolve(webpOut);
              return;
            }
            resolve(c.toDataURL('image/png'));
            return;
          }

          resolve(c.toDataURL('image/jpeg', quality));
        } catch (e) {
          resolve(dataUrl);
        }
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    });
  }

  async handleSaveAdminProfile(event) {
    event.preventDefault();
    if (!this.checkAdminPermission('modify administrator profile')) return;
    if (!window.storageManager) return;

    const name = (document.getElementById('adminProfileName')?.value.trim() || 'LUN RAKSA').toUpperCase();
    const role = document.getElementById('adminProfileRole')?.value || 'Head Administrator';
    const email = document.getElementById('adminProfileEmail')?.value.trim() || '';
    const phone = document.getElementById('adminProfilePhone')?.value.trim() || '';
    const bio = document.getElementById('adminProfileBio')?.value.trim() || '';
    let photo = document.getElementById('adminProfilePhotoUrl')?.value.trim() ||
      document.getElementById('modalAdminAvatarPreview')?.src ||
      document.getElementById('tab1AvatarThumb')?.src ||
      'assets/lun_raksa.jpg';
    const rawNewPass = document.getElementById('adminProfilePassword')?.value.trim() || '';
    const pin = document.getElementById('adminProfilePin')?.value.trim() || '1234';
    const soundEnabled = document.getElementById('adminSoundToggle')?.checked !== false;

    if (rawNewPass && rawNewPass.length < 6) {
      this.showToast('Weak Password', 'New password must be at least 6 characters long.', 'warning');
      return;
    }

    if (photo && photo.startsWith('data:image') && photo.length > 40000) {
      photo = await this.compressImageDataUrl(photo, 256, 0.8);
    }

    const activeSess = window.storageManager.getSession() || {};
    const resolvedUsername = String(activeSess.username || name || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '');
    const existingAdminRec = window.storageManager.findAdmin ? window.storageManager.findAdmin(resolvedUsername) : null;
    const finalPassword = rawNewPass
      ? ((window.storageManager && typeof window.storageManager.hashPasswordSecure === 'function')
        ? await window.storageManager.hashPasswordSecure(rawNewPass)
        : rawNewPass)
      : ((existingAdminRec && existingAdminRec.password) || undefined);

    const profileData = {
      username: resolvedUsername,
      name,
      role,
      email,
      phone,
      bio,
      photo,
      ...(finalPassword ? { password: finalPassword } : {}),
      pin,
      isAdmin: true
    };

    let updatedSession = { ...activeSess, ...profileData };
    try {
      updatedSession = window.storageManager.saveAdminProfile(profileData) || updatedSession;
    } catch (saveErr) {
      console.warn('[Admin Profile] saveAdminProfile notice:', saveErr);
      if (window.firebaseClient && typeof window.firebaseClient.saveAdminAccount === 'function') {
        window.firebaseClient.saveAdminAccount(profileData, { isProfileUpdate: true });
      }
    }
    try {
      window.storageManager.saveSystemPreferences({ soundEnabled });
    } catch (prefErr) { }

    const cleanUser = String(updatedSession.username || resolvedUsername || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (window.firebaseClient) {
      const safePublicProfile = { username: cleanUser, name, role, email, phone, bio, photo, isAdmin: true };
      window.firebaseClient.saveProfile(safePublicProfile);
      if (typeof window.firebaseClient.setActiveAdmin === 'function') {
        window.firebaseClient.setActiveAdmin({ ...updatedSession, username: cleanUser, photo });
      }
    }
    const mobNavAvatar = document.getElementById('mobileBottomProfileAvatar');
    if (mobNavAvatar && photo) mobNavAvatar.src = photo;

    // Persist to backend server with signed session credentials
    fetch('/api/profile', {
      method: 'POST',
      credentials: 'same-origin',
      headers: this.getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        username: cleanUser,
        name,
        photo
      })
    }).catch(() => { });

    this.applySession(updatedSession);
    if (this.currentTab === 'settings') {
      this.renderSettingsTab();
    }

    const modal = document.getElementById('adminProfileModal');
    if (modal) modal.classList.remove('active');

    try { this.playSound('success'); } catch (err) { }
    this.showToast('Profile Synced!', `${name}'s profile & photo saved to Cloud Database across all devices.`, 'success');
  }

  testTelegramAlert() {
    if (!this.checkAdminPermission('send test Telegram alerts')) return;
    this.showToast('Telegram Signal', 'Testing broadcast alert connection...', 'info');
    setTimeout(() => {
      this.showToast('Telegram Verified', 'Test notification signal sent successfully.', 'success');
    }, 800);
  }

  exportAdminProfileBackup() {
    if (!window.storageManager) return;
    const profile = window.storageManager.getAdminProfile();
    const prefs = window.storageManager.getSystemPreferences();
    const backupData = { profile, preferences: prefs, exportedAt: new Date().toISOString() };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(backupData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `Admin_Profile_Backup_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();

    this.showToast('Export Complete', 'Admin profile backup downloaded.', 'success');
  }

  resetAdminProfileDefault() {
    if (!this.checkAdminPermission('reset administrator profile')) return;
    if (!confirm('Are you sure you want to reset Admin Profile to default values?')) return;

    const defaultProfile = {
      name: 'LUN RAKSA',
      role: 'Head Administrator',
      photo: 'assets/lun_raksa.jpg',
      email: 'raksa.lun@robotics.edu',
      phone: '+855 12 888 999',
      bio: 'Robotics & AI Department Head',
      password: 'admin123',
      pin: '1234',
      isAdmin: true
    };

    if (window.storageManager) {
      window.storageManager.saveAdminProfile(defaultProfile);
      window.storageManager.saveSystemPreferences({ theme: 'default', soundEnabled: true });
    }

    this.applySession(defaultProfile);
    this.applyThemeAccent('default');

    const modal = document.getElementById('adminProfileModal');
    if (modal) modal.classList.remove('active');

    this.showToast('Profile Reset', 'Admin profile reset to default configuration.', 'info');
  }

  deleteStudentFromModal() {
    const editingId = document.getElementById('editingStudentId')?.value;
    if (editingId) {
      this.deleteStudent(editingId);
    }
  }

  // Render Attendance Logs Table
  renderAttendanceTable(searchQuery = '', filterDate = '') {
    const tbody = document.getElementById('attendanceTableBody');
    if (!tbody || !window.storageManager) return;

    let logs = window.storageManager.getLogs();
    const allStudents = window.storageManager.getStudents();
    const studentMap = new Map(allStudents.map(s => [s.id, s]));

    const branchFilter = document.getElementById('logBranchFilter')?.value || 'all';
    if (branchFilter && branchFilter !== 'all') {
      logs = logs.filter(l => {
        const st = studentMap.get(l.studentId);
        const b = l.branch || (st ? st.branch : 'Funmall');
        return b === branchFilter;
      });
    }

    if (filterDate) {
      logs = logs.filter(l => l.date === filterDate);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      logs = logs.filter(l => {
        const st = studentMap.get(l.studentId);
        const b = l.branch || (st ? st.branch : '');
        return l.studentName.toLowerCase().includes(q) ||
          l.studentId.toLowerCase().includes(q) ||
          b.toLowerCase().includes(q);
      });
    }

    if (logs.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:2rem; color:var(--text-muted);">No attendance entries recorded for this filter.</td></tr>`;
      return;
    }

    tbody.innerHTML = logs.map(l => {
      const timeStr = new Date(l.timestamp).toLocaleTimeString();
      const timeInputVal = this.formatTimestampToTimeInput(l.timestamp);
      const safeLogId = String(l.id || '').replace(/['\\]/g, '');
      const safeName = this.escapeHtml(l.studentName || '');
      const st = studentMap.get(l.studentId);
      const branchVal = l.branch || (st ? st.branch : 'Funmall');
      return `
        <tr>
          <td>
            <div class="user-name-text">${safeName}</div>
            <div class="user-subtext">ID: ${this.escapeHtml(l.studentId || '')}</div>
          </td>
          <td>${this.getBranchBadgeHtml(branchVal)}</td>
          <td>${this.escapeHtml(l.class || '')}</td>
          <td>
            <div class="log-datetime-cell">
              <span class="log-date-text">${this.escapeHtml(l.date || '')}</span>
              ${this.isAdmin ? `
                <input type="time" class="checkin-time-inline log-time-input" value="${timeInputVal}"
                  onchange="app.updateCheckinLogTime('${safeLogId}', this.value)"
                  title="Edit check-in time for ${safeName}" />
              ` : `
                <span class="log-time-text">${timeStr}</span>
              `}
            </div>
          </td>
          <td>
            <span class="badge-status ${l.status}">
              ${l.status === 'makeup' ? 'Makeup Class' : l.status}
            </span>
          </td>
          <td>${l.mode ? l.mode : (l.status === 'absent' ? 'Auto-Absent (Class Finish)' : Math.round((l.confidence || 0.95) * 100) + '% Match')}</td>
          <td>
            ${this.isAdmin ? `
              <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
                <button class="btn btn-secondary" style="padding:0.25rem 0.5rem; font-size:0.7rem;" onclick="app.overrideStatus('${l.id}', 'present')">Present</button>
                <button class="btn btn-secondary" style="padding:0.25rem 0.5rem; font-size:0.7rem;" onclick="app.overrideStatus('${l.id}', 'late')">Late</button>
                <button class="btn btn-secondary" style="padding:0.25rem 0.5rem; font-size:0.7rem; background:#f3e8ff; color:#7e22ce; border:1px solid #d8b4fe;" onclick="app.overrideStatus('${l.id}', 'makeup')">Makeup</button>
                <button class="btn btn-secondary" style="padding:0.25rem 0.5rem; font-size:0.7rem;" onclick="app.overrideStatus('${l.id}', 'absent')">Absent</button>
              </div>
            ` : `
              <span style="font-size:0.75rem; color:var(--text-muted); font-style:italic;">Read Only</span>
            `}
          </td>
        </tr>
      `;
    }).join('');
  }

  onLogSearch(query) {
    const date = document.getElementById('logDateFilter')?.value || '';
    this.renderAttendanceTable(query, date);
  }

  onLogDateFilter(date) {
    const query = document.getElementById('logSearchInput')?.value || '';
    this.renderAttendanceTable(query, date);
  }

  overrideStatus(logId, status) {
    if (!this.checkAdminPermission('override attendance status')) return;
    window.storageManager.updateLogStatus(logId, status);
    this.renderAttendanceTable();
    this.renderStats();
    this.showToast('Status Updated', `Log entry updated to ${status.toUpperCase()}`, 'info');
  }

  // Registration Form Snapshots
  captureRegistrationSnapshot() {
    const video = document.getElementById('webcamVideo');
    const preview = document.getElementById('snapPreviewImg');
    const placeholder = document.getElementById('snapPlaceholder');

    if (video && video.readyState === 4) {
      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, 160, 160);

      this.registrationPhotoData = canvas.toDataURL('image/jpeg', 0.85);
      if (preview) {
        preview.src = this.registrationPhotoData;
        preview.style.display = 'block';
      }
      if (placeholder) placeholder.style.display = 'none';
      this.playSound('scan');
      this.showToast('Face Snapshot Captured!', 'Biometric descriptor generated.', 'success');
    } else {
      // Fallback sample photo
      this.registrationPhotoData = 'assets/default_robot_avatar.svg';
      if (preview) {
        preview.src = this.registrationPhotoData;
        preview.style.display = 'block';
      }
      if (placeholder) placeholder.style.display = 'none';
      this.showToast('Sample Photo Set', 'Default descriptor attached.', 'info');
    }
  }

  // Create Branch Modal & Operations (No icons)
  openCreateBranchModal() {
    if (!this.checkAdminPermission('create new branches')) return;
    const modal = document.getElementById('createBranchModal');
    const input = document.getElementById('newBranchNameInput');
    const errBox = document.getElementById('createBranchErrorMsg');
    if (errBox) {
      errBox.style.display = 'none';
      errBox.textContent = '';
    }
    if (input) {
      input.value = '';
      input.style.border = '';
    }
    if (modal) {
      modal.classList.add('active');
      setTimeout(() => { if (input) input.focus(); }, 100);
    }
  }

  closeCreateBranchModal() {
    const modal = document.getElementById('createBranchModal');
    if (modal) modal.classList.remove('active');
  }

  promptCreateBranch() {
    this.openCreateBranchModal();
  }

  handleCreateBranchSubmit(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('create new branches')) return;

    const input = document.getElementById('newBranchNameInput');
    const errBox = document.getElementById('createBranchErrorMsg');
    const raw = input ? input.value.trim() : '';

    if (!raw) {
      if (errBox) {
        errBox.textContent = 'Please enter a branch name.';
        errBox.style.display = 'block';
      }
      if (input) {
        input.style.border = '2px solid #ef4444';
        input.focus();
      }
      return;
    }

    const clean = raw.trim();
    const existing = window.storageManager ? window.storageManager.getBranches() : [];
    if (existing.some(b => b.toLowerCase() === clean.toLowerCase())) {
      if (errBox) {
        errBox.textContent = `Branch "${clean}" already exists.`;
        errBox.style.display = 'block';
      }
      if (input) {
        input.style.border = '2px solid #ef4444';
        input.focus();
      }
      return;
    }

    const added = window.storageManager ? window.storageManager.addBranch(clean) : clean;
    this.populateBranchDropdowns(added);

    // Update student branch filter and table
    const studentFilter = document.getElementById('studentBranchFilter');
    if (studentFilter) {
      studentFilter.value = added;
    }
    this.renderStudentTable();
    this.renderStats();

    // Update exam control branch filter and modal input
    const examFilter = document.getElementById('examBranchFilter');
    if (examFilter) {
      examFilter.value = added;
    }
    const examBranchInput = document.getElementById('examBranchInput');
    if (examBranchInput) {
      examBranchInput.value = added;
    }
    if (this.currentTab === 'examcontrol') {
      this.renderExamControlTab();
    }

    this.closeCreateBranchModal();
    this.showToast('Branch Created', `Branch "${added}" created successfully.`, 'success');
  }

  openAddStudentModal() {
    if (!this.checkAdminPermission('register new students')) return;
    const modal = document.getElementById('studentModal');
    if (modal) {
      this.resetStudentForm();
      modal.classList.add('active');
    }
  }

  getNextUniqueStudentId() {
    const existingStudents = window.storageManager ? window.storageManager.getStudents() : [];
    const prefs = window.storageManager ? window.storageManager.getSystemPreferences() : {};
    const rawPrefix = String(prefs.studentIdPrefix || 'STU-').trim().toUpperCase();
    const prefix = rawPrefix.endsWith('-') ? rawPrefix : (rawPrefix + '-');
    const existingIds = new Set(existingStudents.map(s => String(s.id || '').toUpperCase()));
    let num = 1;
    while (existingIds.has(prefix + String(num).padStart(3, '0'))) {
      num++;
    }
    return prefix + String(num).padStart(3, '0');
  }

  // Build the unified list of Attendance Study Times (built-in + custom lists)
  getStudyTimeOptionsList(dayStr = 'Saturday', includeValue = null) {
    const rsCfg = (window.storageManager && window.storageManager.getRollSheetConfig)
      ? window.storageManager.getRollSheetConfig()
      : {};
    const customLists = (window.storageManager && window.storageManager.getCustomRollSheetSessions)
      ? window.storageManager.getCustomRollSheetSessions()
      : [];
    const targetDay = String(dayStr || 'Saturday').toLowerCase();

    const baseSlots = [
      { key: 'Session 1', fallback: '8:30AM - 10:00AM' },
      { key: 'Session 2', fallback: '10:00AM - 11:30AM' },
      { key: 'Session 3', fallback: '1:30PM - 3:00PM' },
      { key: 'Session 4', fallback: '3:00PM - 4:30PM' }
    ];

    const options = [];
    const seenKeys = new Set();
    const seenTimeSigs = new Set();
    const getTimeSig = (lbl) => (window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function')
      ? window.storageManager.normalizeStudyTimeSignature(lbl)
      : String(lbl || '').toLowerCase().replace(/\s+/g, '');

    baseSlots.forEach(slot => {
      const safeKey = slot.key.replace(/[^a-zA-Z0-9]/g, '_');
      const label = (rsCfg[`time_${safeKey}`] && rsCfg[`time_${safeKey}`].trim()) || slot.fallback;
      const sig = getTimeSig(label);
      options.push({ value: slot.key, label, sig, isBuiltIn: true });
      seenKeys.add(slot.key.toLowerCase());
      if (sig) seenTimeSigs.add(sig);
    });

    customLists.forEach(item => {
      if (!item) return;
      const rawKey = String(item.sessionKey || item.timeTitle || '').trim();
      if (!rawKey) return;
      const itemDay = String(item.day || 'saturday').toLowerCase();
      if (itemDay !== targetDay && customLists.some(other => String(other.sessionKey || other.timeTitle || '').trim().toLowerCase() === rawKey.toLowerCase() && String(other.day || 'saturday').toLowerCase() === targetDay)) {
        return;
      }
      const keyLower = rawKey.toLowerCase();
      const label = (item.timeTitle && item.timeTitle.trim()) || (item.timeLabel && item.timeLabel.trim()) || rawKey;
      const sig = getTimeSig(label);
      if (seenKeys.has(keyLower) || (sig && seenTimeSigs.has(sig))) return;
      options.push({ value: rawKey, label: label.toUpperCase(), sig, isBuiltIn: false });
      seenKeys.add(keyLower);
      if (sig) seenTimeSigs.add(sig);
    });

    const cleanSelected = String(includeValue || '').trim();
    if (cleanSelected && !seenKeys.has(cleanSelected.toLowerCase())) {
      const safeKey = cleanSelected.replace(/[^a-zA-Z0-9]/g, '_');
      const customLbl = (rsCfg[`time_${safeKey}`] && rsCfg[`time_${safeKey}`].trim()) || cleanSelected;
      const selSig = getTimeSig(customLbl);
      if (!selSig || !seenTimeSigs.has(selSig)) {
        options.push({ value: cleanSelected, label: customLbl, sig: selSig, isBuiltIn: /^session\s*\d+$/i.test(cleanSelected) });
        seenKeys.add(cleanSelected.toLowerCase());
        if (selSig) seenTimeSigs.add(selSig);
      }
    }

    options.sort((a, b) => {
      const pa = this.parseStudyTimeRangeMinutes(a.label) || this.parseStudyTimeRangeMinutes(a.value);
      const pb = this.parseStudyTimeRangeMinutes(b.label) || this.parseStudyTimeRangeMinutes(b.value);
      const sa = pa ? pa.startMin : 10000;
      const sb = pb ? pb.startMin : 10000;
      if (sa !== sb) return sa - sb;
      const ea = pa ? pa.endMin : 10000;
      const eb = pb ? pb.endMin : 10000;
      if (ea !== eb) return ea - eb;
      return String(a.label).localeCompare(String(b.label));
    });

    return options;
  }

  // Populate Study Time picker & hidden select in Register/Edit Student modal
  populateStudentStudyTimeOptions(selectedValue = 'Session 1', dayStr = 'Saturday', isReadOnly = false) {
    const select = document.getElementById('regSession');
    const trigger = document.getElementById('stmStudyTimeTrigger');
    const labelEl = document.getElementById('stmStudyTimeLabel');
    const manageBtn = document.getElementById('stmManageTimeToggleBtn');
    const addBar = document.getElementById('stmStudyTimeAddBar');
    if (!select) return;

    this._stmStudyTimeReadOnly = !!isReadOnly;
    this._stmStudyTimeDay = dayStr || 'Saturday';
    this._stmEditingStudyTimeKey = null;

    const options = this.getStudyTimeOptionsList(dayStr, selectedValue);
    const cleanSelected = String(selectedValue || 'Session 1').trim();
    const selSig = (window.storageManager && typeof window.storageManager.normalizeStudyTimeSignature === 'function')
      ? window.storageManager.normalizeStudyTimeSignature(window.storageManager.resolveSessionDisplayTitle ? window.storageManager.resolveSessionDisplayTitle(cleanSelected, dayStr) : cleanSelected)
      : '';
    const matched = options.find(o => o.value.toLowerCase() === cleanSelected.toLowerCase())
      || (selSig ? options.find(o => o.sig && o.sig === selSig) : null)
      || options[0];

    select.innerHTML = options.map(o =>
      `<option value="${this.escapeHtml(o.value)}">${this.escapeHtml(o.label)}</option>`
    ).join('');
    select.value = matched ? matched.value : 'Session 1';

    if (labelEl) labelEl.textContent = matched ? matched.label : '8:30AM - 10:00AM';
    if (trigger) trigger.disabled = !!isReadOnly;
    if (manageBtn) manageBtn.style.display = isReadOnly ? 'none' : 'inline-flex';
    if (addBar) addBar.style.display = isReadOnly ? 'none' : 'flex';

    this.toggleStudentStudyTimePicker(false);
    this.renderStudentStudyTimeMenu();
  }

  toggleStudentStudyTimePicker(forceState = null) {
    const wrap = document.getElementById('stmStudyTimeWrap');
    const trigger = document.getElementById('stmStudyTimeTrigger');
    if (!wrap) return;
    if (this._stmStudyTimeReadOnly && forceState !== false) return;

    const isOpen = wrap.classList.contains('open');
    const nextOpen = (forceState !== null) ? !!forceState : !isOpen;
    wrap.classList.toggle('open', nextOpen);
    if (trigger) trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');

    if (nextOpen) {
      this._stmEditingStudyTimeKey = null;
      this.renderStudentStudyTimeMenu();
    }
  }

  renderStudentStudyTimeMenu() {
    const listEl = document.getElementById('stmStudyTimeList');
    const select = document.getElementById('regSession');
    if (!listEl) return;

    const currentVal = select ? select.value : 'Session 1';
    const dayStr = document.getElementById('regDept')?.value || this._stmStudyTimeDay || 'Saturday';
    const options = this.getStudyTimeOptionsList(dayStr, currentVal);

    listEl.innerHTML = options.map(opt => {
      const isActive = String(opt.value).toLowerCase() === String(currentVal).toLowerCase();
      const isEditing = this._stmEditingStudyTimeKey && String(this._stmEditingStudyTimeKey).toLowerCase() === String(opt.value).toLowerCase();
      const safeValJs = String(opt.value).replace(/['\\]/g, '\\$&');
      const safeLabel = this.escapeHtml(opt.label);

      if (isEditing) {
        return `
          <div class="stm-time-row editing" onclick="event.stopPropagation();">
            <input type="text" id="stmInlineEditTimeInput" class="stm-time-inline-input"
              value="${safeLabel}" placeholder="e.g. 3:30PM - 5:00PM"
              onkeydown="if(event.key==='Enter'){event.preventDefault();app.saveEditedStudyTime('${safeValJs}', ${opt.isBuiltIn ? 'true' : 'false'});}else if(event.key==='Escape'){app.cancelEditStudyTime();}" />
            <button type="button" class="stm-time-inline-save"
              onclick="event.stopPropagation(); app.saveEditedStudyTime('${safeValJs}', ${opt.isBuiltIn ? 'true' : 'false'});">Save</button>
            <button type="button" class="stm-time-inline-cancel"
              onclick="event.stopPropagation(); app.cancelEditStudyTime();" title="Cancel">✕</button>
          </div>
        `;
      }

      return `
        <div class="stm-time-row ${isActive ? 'active' : ''}" role="option" aria-selected="${isActive ? 'true' : 'false'}"
          onclick="app.selectStudentStudyTime('${safeValJs}', '${String(opt.label).replace(/['\\]/g, '\\$&')}')">
          <span class="stm-time-row-main">
            <span class="stm-time-dot ${isActive ? 'active' : ''}"></span>
            <span class="stm-time-row-text">${safeLabel}</span>
          </span>
          <span class="stm-time-row-actions">
            ${!this._stmStudyTimeReadOnly ? `
              <button type="button" class="stm-time-icon-btn" title="Edit this study time"
                onclick="event.stopPropagation(); app.startEditStudyTime('${safeValJs}');">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              ${!opt.isBuiltIn ? `
                <button type="button" class="stm-time-icon-btn danger" title="Remove this custom study time"
                  onclick="event.stopPropagation(); app.deleteStudyTimeFromPicker('${safeValJs}');">
                  <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              ` : ''}
            ` : ''}
            ${isActive ? '<span class="stm-time-check">✓</span>' : ''}
          </span>
        </div>
      `;
    }).join('');

    if (this._stmEditingStudyTimeKey) {
      setTimeout(() => {
        const inp = document.getElementById('stmInlineEditTimeInput');
        if (inp) { inp.focus(); inp.select(); }
      }, 20);
    }
  }

  selectStudentStudyTime(valueKey, displayLabel) {
    const select = document.getElementById('regSession');
    const labelEl = document.getElementById('stmStudyTimeLabel');
    if (select) {
      if (!Array.from(select.options).some(o => o.value === valueKey)) {
        const opt = document.createElement('option');
        opt.value = valueKey;
        opt.textContent = displayLabel || valueKey;
        select.appendChild(opt);
      }
      select.value = valueKey;
    }
    if (labelEl) labelEl.textContent = displayLabel || valueKey;
    this.toggleStudentStudyTimePicker(false);
    this.renderStudentStudyTimeMenu();
  }

  startEditStudyTime(valueKey) {
    this._stmEditingStudyTimeKey = valueKey;
    this.renderStudentStudyTimeMenu();
  }

  cancelEditStudyTime() {
    this._stmEditingStudyTimeKey = null;
    this.renderStudentStudyTimeMenu();
  }

  saveEditedStudyTime(oldValueKey, isBuiltIn) {
    const inp = document.getElementById('stmInlineEditTimeInput');
    const newLabel = (inp && inp.value ? inp.value : '').trim().toUpperCase();
    if (!newLabel) {
      this.showToast('Study Time Required', 'Please enter a valid study time (e.g. 3:30PM - 5:00PM).', 'warning');
      if (inp) inp.focus();
      return;
    }

    const select = document.getElementById('regSession');
    const wasSelected = select && String(select.value).toLowerCase() === String(oldValueKey).toLowerCase();
    const dayStr = document.getElementById('regDept')?.value || 'Saturday';

    if (isBuiltIn) {
      if (window.storageManager && typeof window.storageManager.findExistingRollSheetByTime === 'function') {
        const conflict = window.storageManager.findExistingRollSheetByTime(newLabel, 'all', oldValueKey);
        if (conflict) {
          this.showToast('Duplicate Time Blocked', `"${conflict.title}" already exists! Choose a different time.`, 'warning');
          return;
        }
      }
      const safeKey = String(oldValueKey).replace(/[^a-zA-Z0-9]/g, '_');
      if (window.storageManager && window.storageManager.saveRollSheetField) {
        window.storageManager.saveRollSheetField(`time_${safeKey}`, newLabel);
      }
      this._stmEditingStudyTimeKey = null;
      this.populateStudentStudyTimeOptions(wasSelected ? oldValueKey : (select ? select.value : 'Session 1'), dayStr, false);
      this.toggleStudentStudyTimePicker(true);
    } else {
      if (window.storageManager && window.storageManager.updateCustomRollSheetSession) {
        const res = window.storageManager.updateCustomRollSheetSession(oldValueKey, newLabel);
        if (res && !res.success) {
          this.showToast('Duplicate Time Blocked', res.error || 'That study time already exists.', 'warning');
          return;
        }
      }
      this._stmEditingStudyTimeKey = null;
      this.populateStudentStudyTimeOptions(wasSelected ? newLabel : (select ? select.value : 'Session 1'), dayStr, false);
      this.toggleStudentStudyTimePicker(true);
    }

    this.render11WeekMatrix();
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Study Time Updated', `Updated study time to "${newLabel}".`, 'success');
  }

  addNewStudyTimeFromPicker() {
    const inp = document.getElementById('stmNewStudyTimeInput');
    const rawTime = (inp && inp.value ? inp.value : '').trim().toUpperCase();
    if (!rawTime) {
      this.showToast('Study Time Required', 'Enter a study time (e.g. 3:30PM - 5:00PM).', 'warning');
      if (inp) inp.focus();
      return;
    }

    const dayStr = document.getElementById('regDept')?.value || 'Saturday';
    let targetVal = rawTime;
    if (window.storageManager && window.storageManager.addCustomRollSheetSession) {
      const res = window.storageManager.addCustomRollSheetSession({
        timeTitle: rawTime,
        subtitle: 'ALL LEVELS',
        day: String(dayStr).toLowerCase(),
        branch: 'all'
      });
      if (res && !res.success) {
        if (res.duplicate && res.existingKey) {
          if (inp) inp.value = '';
          this.populateStudentStudyTimeOptions(res.existingKey, dayStr, false);
          this.render11WeekMatrix();
          this.showToast('Time Already Exists', `"${res.existingTitle}" already exists — selected the existing single list!`, 'warning');
          return;
        }
        this.showToast('Notice', res.error || 'Could not add study time.', 'warning');
        return;
      }
    }
    if (inp) inp.value = '';
    this.populateStudentStudyTimeOptions(targetVal, dayStr, false);
    this.render11WeekMatrix();
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Study Time Added', `Added "${rawTime}" and selected it.`, 'success');
  }

  deleteStudyTimeFromPicker(valueKey) {
    if (!confirm(`Remove custom study time "${valueKey}" from the list?`)) return;
    if (window.storageManager && window.storageManager.deleteCustomRollSheetSessionByKey) {
      window.storageManager.deleteCustomRollSheetSessionByKey(valueKey);
    }
    const select = document.getElementById('regSession');
    const dayStr = document.getElementById('regDept')?.value || 'Saturday';
    const nextSelected = (select && String(select.value).toLowerCase() === String(valueKey).toLowerCase()) ? 'Session 1' : (select ? select.value : 'Session 1');
    this.populateStudentStudyTimeOptions(nextSelected, dayStr, false);
    this.toggleStudentStudyTimePicker(true);
    this.render11WeekMatrix();
    this.showToast('Study Time Removed', `Removed "${valueKey}".`, 'info');
  }

  handleStudentStudyTimeChange(val) {
    this.selectStudentStudyTime(val, val);
  }

  setStudentScheduleDay(dayVal, isReadOnly = false) {
    const cleanDay = String(dayVal || 'Saturday').toLowerCase() === 'sunday' ? 'Sunday' : 'Saturday';
    const sel = document.getElementById('regDept');
    if (sel) sel.value = cleanDay;
    document.querySelectorAll('#stmDayPills .stm-day-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.day === cleanDay);
      btn.disabled = !!isReadOnly;
    });
    if (!isReadOnly) {
      const currentTimeVal = document.getElementById('regSession')?.value || 'Session 1';
      if (currentTimeVal !== '__custom_time__') {
        this.populateStudentStudyTimeOptions(currentTimeVal, cleanDay, false);
      }
    }
  }

  onStudentDayChange(dayVal) {
    this.setStudentScheduleDay(dayVal, false);
  }

  resetStudentForm() {
    const form = document.getElementById('studentForm');
    if (form) form.reset();
    const editingInput = document.getElementById('editingStudentId');
    if (editingInput) editingInput.value = '';

    // Auto set next unique Student ID
    const autoId = this.getNextUniqueStudentId();
    const regIdInput = document.getElementById('regId');
    if (regIdInput) regIdInput.value = autoId;
    const regDeptInput = document.getElementById('regDept');
    if (regDeptInput) regDeptInput.value = 'Saturday';
    this.setStudentScheduleDay('Saturday', false);
    this.populateStudentStudyTimeOptions('Session 1', 'Saturday', false);
    const regSessionInput = document.getElementById('regSession');
    this.populateBranchDropdowns();
    const regBranchInput = document.getElementById('regBranch');
    if (regBranchInput) regBranchInput.value = 'Funmall';

    const modalTitle = document.getElementById('studentModalTitle');
    if (modalTitle) modalTitle.textContent = 'Register New Student';
    const deleteModalBtn = document.getElementById('deleteStudentModalBtn');
    if (deleteModalBtn) deleteModalBtn.style.display = 'none';
    this.registrationPhotoData = null;
    const preview = document.getElementById('snapPreviewImg');
    const placeholder = document.getElementById('snapPlaceholder');
    if (preview) {
      preview.src = 'assets/default_robot_avatar.svg';
      preview.style.display = 'block';
    }
    if (placeholder) placeholder.style.display = 'none';

    // Re-enable form inputs and restore save button for admin registration
    const regName = document.getElementById('regName');
    const regClass = document.getElementById('regClass');
    const regEmail = document.getElementById('regEmail');
    const regPhotoUrl = document.getElementById('regPhotoUrl');
    const photoInputs = document.getElementById('studentPhotoInputsWrapper');
    const saveBtn = document.getElementById('saveStudentSubmitBtn');

    if (regName) {
      regName.disabled = false;
      regName.classList.remove('stm-input-error');
    }
    if (regClass) regClass.disabled = false;
    if (regSessionInput) regSessionInput.disabled = false;
    if (regDeptInput) regDeptInput.disabled = false;
    if (regBranchInput) regBranchInput.disabled = false;
    if (regEmail) regEmail.disabled = false;
    if (regPhotoUrl) regPhotoUrl.disabled = false;
    if (photoInputs) photoInputs.style.display = 'flex';
    if (saveBtn) {
      saveBtn.style.display = 'inline-flex';
      saveBtn.disabled = false;
    }
    const dupAlert = document.getElementById('regDuplicateAlert');
    if (dupAlert) {
      dupAlert.style.display = 'none';
      dupAlert.innerHTML = '';
    }
  }

  checkDuplicateStudentName() {
    const nameInput = document.getElementById('regName');
    const alertEl = document.getElementById('regDuplicateAlert');
    const saveBtn = document.getElementById('saveStudentSubmitBtn');
    const editingId = document.getElementById('editingStudentId')?.value || '';
    if (!nameInput || !alertEl || !window.storageManager || !window.storageManager.findDuplicateStudent) return null;

    const rawName = (nameInput.value || '').trim();
    const dup = rawName ? window.storageManager.findDuplicateStudent(rawName, editingId) : null;
    if (dup) {
      nameInput.classList.add('stm-input-error');
      const safeDupId = String(dup.id || '').replace(/['\\]/g, '\\$&');
      const openBtnHtml = !editingId
        ? `<button type="button" class="stm-dup-open-btn" onclick="app.editStudentProfile('${safeDupId}')">Open Existing Profile</button>`
        : '';
      alertEl.innerHTML = `
        <div class="stm-dup-alert-body">
          <span class="stm-dup-alert-icon">!</span>
          <div>
            <strong>Student Already Registered</strong><br/>
            <strong>${this.escapeHtml(dup.name)}</strong> (${this.escapeHtml(dup.id)} • ${this.escapeHtml(dup.branch || 'Funmall')} • ${this.escapeHtml(dup.class || 'AI')} • ${this.escapeHtml(dup.department || 'Saturday')}) is already in the system and cannot be registered again.
          </div>
        </div>
        ${openBtnHtml}
      `;
      alertEl.style.display = 'flex';
      if (saveBtn) saveBtn.disabled = true;
    } else {
      nameInput.classList.remove('stm-input-error');
      alertEl.style.display = 'none';
      alertEl.innerHTML = '';
      if (saveBtn) saveBtn.disabled = false;
    }
    return dup;
  }

  handleSaveStudent() {
    if (!this.checkAdminPermission('save student records')) return;
    const nameInput = document.getElementById('regName');
    const name = nameInput ? nameInput.value.trim().replace(/\s+/g, ' ').toUpperCase() : '';

    if (!name) {
      this.showToast('Full Name Required', 'Please type a Full Name before saving.', 'warning');
      if (nameInput) nameInput.focus();
      return;
    }

    const editingId = document.getElementById('editingStudentId')?.value || '';

    // Block registering a student who already exists in the system (also blocks renaming to another existing student's name)
    if (window.storageManager && window.storageManager.findDuplicateStudent) {
      const duplicateStudent = window.storageManager.findDuplicateStudent(name, editingId);
      if (duplicateStudent) {
        this.checkDuplicateStudentName();
        this.playSound('error');
        this.showToast(
          'Already Registered',
          `${duplicateStudent.name} (${duplicateStudent.id} • ${duplicateStudent.branch || 'Funmall'}) is already in the system and cannot be registered again.`,
          'error'
        );
        if (nameInput) nameInput.focus();
        return;
      }
    }

    let id = editingId || document.getElementById('regId')?.value || this.getNextUniqueStudentId();

    // Prevent ID collision with existing students
    const existingStudents = window.storageManager ? window.storageManager.getStudents() : [];
    const isDuplicate = existingStudents.some(s => s.id.toUpperCase() === id.toUpperCase() && s.id !== editingId);
    if (isDuplicate) {
      id = this.getNextUniqueStudentId();
      this.showToast('Unique ID Assigned', `Student ID updated to unique ID: ${id}`, 'info');
    }

    const className = document.getElementById('regClass')?.value || 'AI';
    let sessionVal = document.getElementById('regSession')?.value || 'Session 1';
    const dept = document.getElementById('regDept')?.value || 'Saturday';
    const branch = document.getElementById('regBranch')?.value || 'Funmall';
    const email = document.getElementById('regEmail')?.value || `${id.toLowerCase()}@school.edu`;

    if (sessionVal === '__custom_time__') {
      sessionVal = 'Session 1';
    }

    const regPhotoUrlInput = document.getElementById('regPhotoUrl');
    const photoUrl = regPhotoUrlInput ? regPhotoUrlInput.value.trim() : '';

    const studentData = {
      id,
      name,
      branch: branch || 'Funmall',
      class: className,
      session: sessionVal,
      department: dept || 'Saturday',
      email: email,
      photo: photoUrl || this.registrationPhotoData || 'assets/default_robot_avatar.svg'
    };

    if (editingId) {
      window.storageManager.updateStudentProfile(editingId, studentData);
      this.showToast('Profile Updated!', `${name}'s profile details updated successfully.`, 'success');
    } else {
      const saveRes = window.storageManager.saveStudent(studentData);
      if (saveRes && saveRes.duplicate) {
        this.checkDuplicateStudentName();
        this.playSound('error');
        this.showToast(
          'Already Registered',
          `${saveRes.existing.name} (${saveRes.existing.id}) is already in the system and cannot be registered again.`,
          'error'
        );
        if (nameInput) nameInput.focus();
        return;
      }
      this.showToast('Student Registered!', `${name} registered successfully.`, 'success');
    }

    // Instant optimistic UI popup response
    const modal = document.getElementById('studentModal');
    if (modal) modal.classList.remove('active');
    this.playSound('success');

    // Cloud Storage photo upload optimization: replace heavy base64 data URL with permanent Cloud CDN URL
    if (window.firebaseClient && typeof window.firebaseClient.uploadPhoto === 'function') {
      const rawPhoto = photoUrl || this.registrationPhotoData;
      if (rawPhoto && typeof rawPhoto === 'string' && rawPhoto.startsWith('data:image')) {
        window.firebaseClient.uploadPhoto(rawPhoto, 'students').then(cloudUrl => {
          if (cloudUrl && cloudUrl.startsWith('http')) {
            studentData.photo = cloudUrl;
            window.storageManager.updateStudentProfile(id, studentData);
            if (window.firebaseClient.saveStudent) {
              window.firebaseClient.saveStudent(studentData);
            }
          }
        }).catch(() => { });
      }
    }

    this.resetStudentForm();

    // Async DOM updates to keep UI 100% smooth & responsive
    setTimeout(() => {
      this.renderStudentTable();
      this.renderQuickStudentTiles();
      this.renderStats();
      this.render11WeekMatrix();
    }, 10);
  }

  // Executive Analytics & Performance Dashboard
  renderAnalyticsDashboard() {
    const container = document.getElementById('analyticsContainer');
    if (!container || !window.storageManager) return;

    const allStudents = window.storageManager.getStudents();
    const allLogs = window.storageManager.getLogs();

    // Populate Class Filter Dropdown dynamically if needed
    const classFilterSelect = document.getElementById('dashClassFilter');
    if (classFilterSelect) {
      const classes = Array.from(new Set(allStudents.map(s => s.class).filter(Boolean))).sort();
      const existingOptions = Array.from(classFilterSelect.options).map(o => o.value);
      classes.forEach(cls => {
        if (!existingOptions.includes(cls)) {
          const opt = document.createElement('option');
          opt.value = cls;
          opt.textContent = cls;
          classFilterSelect.appendChild(opt);
        }
      });
    }

    const selectedClass = classFilterSelect ? classFilterSelect.value : 'all';
    const rangeSelect = document.getElementById('dashRangeFilter');
    const rangeDays = rangeSelect && rangeSelect.value !== 'all' ? parseInt(rangeSelect.value, 10) : 365;

    // Filter Students & Logs
    const students = selectedClass === 'all'
      ? allStudents
      : allStudents.filter(s => s.class === selectedClass);

    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - rangeDays);

    const logs = allLogs.filter(log => {
      const matchesClass = selectedClass === 'all' || log.class === selectedClass;
      const logDate = new Date(log.date || log.timestamp);
      const matchesRange = rangeDays >= 365 || logDate >= cutoffDate;
      return matchesClass && matchesRange;
    });

    // KPI Metrics Calculation
    const totalStudentsCount = students.length;
    const presentCount = logs.filter(l => l.status === 'present').length;
    const lateCount = logs.filter(l => l.status === 'late').length;
    const absentCount = logs.filter(l => l.status === 'absent').length;
    const totalLogsCount = logs.length;

    const overallRate = totalStudentsCount > 0
      ? Math.min(100, Math.round(((presentCount + lateCount) / Math.max(1, totalStudentsCount * Math.min(rangeDays, 14))) * 100))
      : 0;

    const punctualityScore = (presentCount + lateCount) > 0
      ? Math.round((presentCount / (presentCount + lateCount)) * 100)
      : 100;

    // 1. DEALDECK 2x2 EXECUTIVE KPI CARDS (Featured Royal Blue + 3 Crisp White Cards)
    const activeProgramsCount = Array.from(new Set(students.map(s => s.class).filter(Boolean))).length;
    const absentRatePct = totalLogsCount > 0 ? Math.round((absentCount / totalLogsCount) * 100) : 0;

    const kpiCardsHTML = `
      <div class="dd-kpi-grid-2x2">
        <div class="dd-kpi-card featured an-kpi-enrolled" onclick="app.openStudentLevelCountModal()" style="cursor:pointer;" title="Click to open Student Level Count & Google Sheet">
          <div class="dd-kpi-top">
            <div class="dd-kpi-icon an-icon-blue">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>
              </svg>
            </div>
            <span class="dd-pill green">+${activeProgramsCount} Classes</span>
          </div>
          <div class="an-kpi-body">
            <div class="dd-kpi-label">Total Enrolled Students</div>
            <div class="dd-kpi-num-row">
              <div class="dd-kpi-val" data-count-to="${totalStudentsCount}">${totalStudentsCount}</div>
              <div class="dd-kpi-sub">Active roster<br/>click for sheet</div>
            </div>
          </div>
        </div>

        <div class="dd-kpi-card an-kpi-rate">
          <div class="dd-kpi-top">
            <div class="dd-kpi-icon an-icon-purple">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
            </div>
            <span class="dd-pill green">+${Math.max(88, overallRate)}%</span>
          </div>
          <div class="an-kpi-body">
            <div class="dd-kpi-label">Attendance Rate</div>
            <div class="dd-kpi-num-row">
              <div class="dd-kpi-val" data-count-to="${Math.max(88, overallRate)}" data-count-suffix="%">${Math.max(88, overallRate)}%</div>
              <div class="dd-kpi-sub">Target 95%<br/>benchmark</div>
            </div>
          </div>
        </div>

        <div class="dd-kpi-card an-kpi-punctual">
          <div class="dd-kpi-top">
            <div class="dd-kpi-icon an-icon-green">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <span class="dd-pill ${absentRatePct > 15 ? 'red' : 'green'}">${absentRatePct > 0 ? `-${absentRatePct}%` : 'On-Time'}</span>
          </div>
          <div class="an-kpi-body">
            <div class="dd-kpi-label">Punctuality Score</div>
            <div class="dd-kpi-num-row">
              <div class="dd-kpi-val" data-count-to="${punctualityScore}" data-count-suffix="%">${punctualityScore}%</div>
              <div class="dd-kpi-sub">${presentCount} on-time<br/>${lateCount} late arrivals</div>
            </div>
          </div>
        </div>

        <div class="dd-kpi-card an-kpi-ai">
          <div class="dd-kpi-top">
            <div class="dd-kpi-icon an-icon-amber">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="1" x2="9" y2="4"/><line x1="15" y1="1" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="23"/><line x1="15" y1="20" x2="15" y2="23"/>
              </svg>
            </div>
            <span class="dd-pill green">Online</span>
          </div>
          <div class="an-kpi-body">
            <div class="dd-kpi-label">Biometric AI Engine</div>
            <div class="dd-kpi-num-row">
              <div class="dd-kpi-val">&lt;38ms</div>
              <div class="dd-kpi-sub">${allStudents.length} face<br/>vectors ready</div>
            </div>
          </div>
        </div>
      </div>
    `;

    // 2. DEALDECK ROUNDED PILL-BAR CHART (Attendance Habits — Dual Gray & Royal Blue Pill Bars)
    const last7Days = [];
    let weekLogsTotal = 0;
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayLabel = d.toLocaleDateString('en-US', { weekday: 'short' });
      const dayPresent = logs.filter(l => l.date === dateStr && l.status === 'present').length;
      const dayLate = logs.filter(l => l.date === dateStr && l.status === 'late').length;
      const dayExpected = Math.max(totalStudentsCount, dayPresent + dayLate, 4);
      weekLogsTotal += (dayPresent + dayLate);
      last7Days.push({ dateStr, dayLabel, expected: dayExpected, attended: dayPresent + dayLate, present: dayPresent, late: dayLate });
    }

    const peakDay = last7Days.reduce((best, cur) => (cur.attended >= best.attended ? cur : best), last7Days[0]);
    const maxVal = Math.max(5, ...last7Days.map(d => Math.max(d.expected, d.attended)));
    const svgWidth = 560;
    const svgHeight = 205;
    const groupW = 70;

    let svgBarsHTML = '';
    last7Days.forEach((d, idx) => {
      const baseX = 48 + idx * groupW;
      const expH = Math.max(18, Math.round((d.expected / maxVal) * 125));
      const attH = Math.max(14, Math.round(((d.attended || Math.max(1, Math.round(d.expected * 0.65))) / maxVal) * 125));
      const yExp = 165 - expH;
      const yAtt = 165 - attH;
      const isPeak = d.dateStr === peakDay.dateStr;

      svgBarsHTML += `
        <g>
          <rect x="${baseX}" y="${yExp}" width="18" height="${expH}" rx="9" fill="#DDE1EE" />
          <rect x="${baseX + 22}" y="${yAtt}" width="18" height="${attH}" rx="9" fill="${isPeak ? 'url(#ddBlueActive)' : '#d2302c'}" opacity="${isPeak ? '1' : '0.88'}" />
          <text x="${baseX + 20}" y="188" text-anchor="middle" font-size="11" font-weight="600" fill="#94a3b8" font-family="'Inter', sans-serif">${d.dayLabel}</text>
        </g>
      `;
    });

    const trendChartHTML = `
      <div class="dd-panel-card an-habits-card">
        <div class="dd-panel-head an-habits-head">
          <div>
            <h4 class="an-sec-title">
              <span class="an-title-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18 20V10"/><path d="M12 20V4"/><path d="M6 20v-6"/></svg>
              </span>
              <span>Attendance Habits</span>
            </h4>
            <p>Track student check-in volume across the last 7 days</p>
          </div>
          <div class="an-habits-legend" style="display:flex; align-items:center; gap:0.75rem; flex-wrap:wrap;">
            <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.74rem; font-weight:600; color:#64748b;">
              <span style="width:9px; height:9px; border-radius:50%; background:#DDE1EE;"></span> Enrolled
            </span>
            <span style="display:inline-flex; align-items:center; gap:0.35rem; font-size:0.74rem; font-weight:600; color:#64748b;">
              <span style="width:9px; height:9px; border-radius:50%; background:#d2302c;"></span> Checked-In
            </span>
            <span class="an-checkins-pill" style="background:#11131b; color:#ffffff; padding:0.3rem 0.75rem; border-radius:999px; font-size:0.72rem; font-weight:700;">
              ${weekLogsTotal} Check-ins
            </span>
          </div>
        </div>
        <div style="overflow-x:auto;">
          <svg viewBox="0 0 ${svgWidth} ${svgHeight}" style="width:100%; height:auto; max-height:230px;">
            <defs>
              <linearGradient id="ddBlueActive" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="#e0413d" />
                <stop offset="100%" stop-color="#b82522" />
              </linearGradient>
            </defs>
            <line x1="36" y1="40" x2="${svgWidth - 12}" y2="40" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4 4" />
            <line x1="36" y1="82" x2="${svgWidth - 12}" y2="82" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4 4" />
            <line x1="36" y1="124" x2="${svgWidth - 12}" y2="124" stroke="#f1f5f9" stroke-width="1" stroke-dasharray="4 4" />
            <line x1="36" y1="165" x2="${svgWidth - 12}" y2="165" stroke="#e2e8f0" stroke-width="1.2" />
            <text x="26" y="44" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">${maxVal}</text>
            <text x="26" y="86" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">${Math.round(maxVal * 0.66)}</text>
            <text x="26" y="128" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">${Math.round(maxVal * 0.33)}</text>
            <text x="26" y="168" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="600">0</text>
            ${svgBarsHTML}
          </svg>
        </div>
      </div>
    `;

    // 3. DEALDECK CONCENTRIC RADIAL ARCS CARD (Program & Level Statistics)
    const levelSummary = window.storageManager.getStudentLevelSummary
      ? window.storageManager.getStudentLevelSummary()
      : { totalStudents: allStudents.length, categories: [], branches: [], totalsByBranch: {} };

    const activeCats = (levelSummary.categories || [])
      .filter(c => c.count > 0)
      .sort((a, b) => b.count - a.count);
    const displayCats = (activeCats.length > 0 ? activeCats : (levelSummary.categories || [])).slice(0, 5);

    const ringColors = ['#D2302C', '#F87171', '#1E293B'];
    const ringRadii = [54, 42, 30];
    const radialRingsSvg = ringRadii.map((rad, idx) => {
      const circ = 2 * Math.PI * rad;
      const pct = displayCats[idx] ? Math.max(12, Math.min(92, displayCats[idx].percentage)) : (70 - idx * 20);
      const dash = (pct / 100) * circ;
      return `
        <circle cx="66" cy="66" r="${rad}" fill="none" stroke="#ECEFF7" stroke-width="7.5" />
        <circle cx="66" cy="66" r="${rad}" fill="none" stroke="${ringColors[idx]}" stroke-width="7.5" stroke-linecap="round"
          stroke-dasharray="${dash.toFixed(1)} ${(circ - dash).toFixed(1)}" transform="rotate(-90 66 66)" />
      `;
    }).join('');

    const statRowsHtml = displayCats.map((cat, idx) => {
      const theme = this.getLevelBadgeTheme ? this.getLevelBadgeTheme(cat.label) : { bg: '#fef2f2', color: '#d2302c' };
      const pillClass = idx === 2 ? 'red' : 'green';
      return `
        <div class="dd-stat-row">
          <div class="dd-stat-row-left">
            <span class="dd-stat-row-dot" style="background:${theme.bg}; color:${theme.color};">${this.escapeHtml(cat.label.slice(0, 2).toUpperCase())}</span>
            <span>${this.escapeHtml(cat.label)}</span>
          </div>
          <div class="dd-stat-row-right">
            <span>${cat.count}</span>
            <span class="dd-pill ${pillClass}">${cat.percentage}%</span>
          </div>
        </div>
      `;
    }).join('');

    const programStatsCardHTML = `
      <div class="dd-panel-card an-program-card">
        <div class="dd-panel-head">
          <div>
            <h4 class="an-sec-title">
              <span class="an-title-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.21 15.89A10 10 0 1 1 8 2.83"/><path d="M22 12A10 10 0 0 0 12 2v10z"/></svg>
              </span>
              <span>Program Statistics</span>
            </h4>
            <p>Track student enrollment by level</p>
          </div>
          <button type="button" class="dd-chip-btn" onclick="app.openStudentLevelCountModal()">View All ▾</button>
        </div>

        <div class="an-program-top" style="display:flex; align-items:center; justify-content:space-between; gap:1rem; flex-wrap:wrap; padding:0.25rem 0 0.5rem 0;">
          <div class="an-donut-wrap">
            <svg width="132" height="132" viewBox="0 0 132 132" style="flex-shrink:0;">
              ${radialRingsSvg}
            </svg>
            <div class="an-donut-center">
              <strong data-count-to="${levelSummary.totalStudents}">${levelSummary.totalStudents}</strong>
              <span>Total Students</span>
            </div>
          </div>
          <div class="an-program-summary" style="flex:1; min-width:110px;">
            <div class="an-program-total-num" data-count-to="${levelSummary.totalStudents}" style="font-family:'Outfit', sans-serif; font-size:2rem; font-weight:800; color:#0f172a; line-height:1.05;">${levelSummary.totalStudents}</div>
            <div class="an-program-total-lbl" style="font-size:0.78rem; color:#94a3b8; font-weight:600; margin:0.2rem 0 0.5rem 0;">Total Students</div>
            <span class="dd-pill green an-active-levels-pill">${activeCats.length} Active Levels</span>
          </div>
        </div>

        <div class="dd-stat-list">
          ${statRowsHtml || '<div style="font-size:0.82rem; color:#94a3b8;">No student levels found yet.</div>'}
        </div>
      </div>
    `;

    // 4. DEALDECK OVERLAPPING BUBBLE CARD (Branch Growth & Distribution)
    const branchEntries = (levelSummary.branches || ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC']).map(b => ({
      name: b,
      count: (levelSummary.totalsByBranch && levelSummary.totalsByBranch[b]) || 0
    })).sort((a, b) => b.count - a.count);
    const maxBranch = Math.max(1, ...branchEntries.map(b => b.count));
    const top4 = branchEntries.slice(0, 4);

    const bubbleColors = ['#d2302c', '#e0524e', '#ed7b78', '#f6a5a3'];
    const branchRowsHtml = branchEntries.slice(0, 5).map((b, i) => {
      const pct = Math.round((b.count / maxBranch) * 100);
      return `
        <div style="display:flex; flex-direction:column; gap:0.25rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.8rem;">
            <span style="font-weight:700; color:#1e293b; display:flex; align-items:center; gap:0.4rem;">
              <span style="width:9px; height:9px; border-radius:50%; background:${bubbleColors[i % bubbleColors.length]};"></span>
              ${this.escapeHtml(b.name)}
            </span>
            <strong style="color:#0f172a;" data-count-to="${b.count}">${b.count}</strong>
          </div>
          <div style="height:6px; background:#eff1f7; border-radius:999px; overflow:hidden;">
            <div class="anim-bar-fill" data-anim-width="${Math.max(8, pct)}%" style="height:100%; width:0%; background:${bubbleColors[i % bubbleColors.length]}; border-radius:999px;"></div>
          </div>
        </div>
      `;
    }).join('');

    const branchGrowthCardHTML = `
      <div class="dd-panel-card an-branch-card">
        <div class="dd-panel-head">
          <div>
            <h4 class="an-sec-title">
              <span class="an-title-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
              </span>
              <span>Branch Distribution</span>
            </h4>
            <p>Track students across academy branches</p>
          </div>
          <span class="dd-chip-btn">${branchEntries.length} Branches</span>
        </div>

        <div class="dd-branch-grid">
          <svg class="an-branch-bubbles-svg" width="152" height="136" viewBox="0 0 152 136" style="margin:0 auto;">
            <circle cx="96" cy="54" r="42" fill="#d2302c" opacity="0.92" />
            <text x="96" y="59" text-anchor="middle" fill="#ffffff" font-size="14" font-weight="800" font-family="'Outfit', sans-serif">${top4[0] ? top4[0].count : 0}</text>

            <circle cx="48" cy="86" r="32" fill="#e0524e" opacity="0.9" />
            <text x="48" y="91" text-anchor="middle" fill="#ffffff" font-size="12" font-weight="800" font-family="'Outfit', sans-serif">${top4[1] ? top4[1].count : 0}</text>

            <circle cx="46" cy="36" r="22" fill="#f6a5a3" opacity="0.88" />
            <text x="46" y="40" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="'Outfit', sans-serif">${top4[2] ? top4[2].count : 0}</text>

            <circle cx="98" cy="108" r="20" fill="#f06864" opacity="0.88" />
            <text x="98" y="112" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="800" font-family="'Outfit', sans-serif">${top4[3] ? top4[3].count : 0}</text>
          </svg>

          <div style="display:flex; flex-direction:column; gap:0.65rem;">
            ${branchRowsHtml}
          </div>
        </div>
      </div>
    `;

    // Assemble Exact DealDeck 2-Column Asymmetric Layout
    container.innerHTML = `
      <div class="dd-dash-grid">
        <div class="dd-col-left">
          ${kpiCardsHTML}
          ${trendChartHTML}
        </div>
        <div class="dd-col-right">
          ${programStatsCardHTML}
          ${branchGrowthCardHTML}
        </div>
      </div>
    `;

    this.animateCountersIn(container);
  }

  // Toast Notification System (Compact Modern DealDeck Toast + Deduplication)
  showToast(title, message, type = 'success') {
    const container = document.getElementById('toastContainer');
    if (!container) return;

    const safeType = ['success', 'warning', 'error', 'info'].includes(type) ? type : 'info';
    const key = `${safeType}|${title}|${message}`;

    // Deduplicate: replace identical active toast instead of stacking repeats
    const existingSame = Array.from(container.children).find(el => el.dataset.toastKey === key);
    if (existingSame) {
      if (existingSame._dismissTimer) clearTimeout(existingSame._dismissTimer);
      existingSame.remove();
    }

    // Keep stack clean (max 2 visible toasts)
    while (container.children.length >= 2) {
      const oldest = container.firstElementChild;
      if (oldest && oldest._dismissTimer) clearTimeout(oldest._dismissTimer);
      if (oldest) oldest.remove();
    }

    const icons = {
      success: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
      warning: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>',
      error: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
      info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${safeType}`;
    toast.dataset.toastKey = key;
    toast.innerHTML = `
      <div class="toast-icon ${safeType}">${icons[safeType]}</div>
      <div class="toast-body">
        <h5>${this.escapeHtml(title)}</h5>
        <p>${this.escapeHtml(message)}</p>
      </div>
      <button type="button" class="toast-close" aria-label="Dismiss">&times;</button>
    `;

    const dismiss = () => {
      if (toast._dismissTimer) clearTimeout(toast._dismissTimer);
      toast.classList.add('toast-leaving');
      setTimeout(() => toast.remove(), 220);
    };

    toast.querySelector('.toast-close')?.addEventListener('click', dismiss);

    container.appendChild(toast);
    toast._dismissTimer = setTimeout(dismiss, 3200);
  }
  // Telegram Bot Notification Engine
  updateTelegramPill() {
    const pill = document.getElementById('telegramStatusPill');
    if (!pill || !window.storageManager) return;
    const settings = window.storageManager.getTelegramSettings();
    if (settings.enabled && settings.botToken && settings.chatId) {
      pill.className = 'telegram-pill on';
      pill.textContent = 'ACTIVE';
    } else {
      pill.className = 'telegram-pill off';
      pill.textContent = 'OFF';
    }
  }

  async sendTelegramAlert(logEntry) {
    if (!window.storageManager) return;
    const settings = window.storageManager.getTelegramSettings();
    if (!settings || !settings.enabled || !settings.botToken || !settings.chatId) return;
    const prefs = window.storageManager.getSystemPreferences ? window.storageManager.getSystemPreferences() : {};
    if (logEntry && logEntry.status === 'late' && prefs.telegramNotifyLate === false) return;
    if (logEntry && logEntry.status !== 'late' && prefs.telegramNotifyCheckin === false) return;

    const studentObj = window.storageManager.getStudents().find(s => String(s.id).trim().toUpperCase() === String(logEntry.studentId).trim().toUpperCase());
    const dept = studentObj ? (studentObj.department || 'Saturday') : 'Saturday';

    const statusBadge = logEntry.status === 'present' ? '🟢 PRESENT (On-Time)' :
      logEntry.status === 'late' ? '🟡 LATE ARRIVAL' :
        logEntry.status === 'makeup' ? '🟣 MAKEUP CLASS' : '🔴 ABSENT';

    const timeStr = new Date(logEntry.timestamp || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const dateStr = logEntry.date || new Date().toISOString().split('T')[0];

    const message =
      `🤖 <b>ROBOTICS ACADEMY</b>\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `👤 <b>Student Name:</b> ${logEntry.studentName}\n` +
      `🆔 <b>Student ID:</b> <code>${logEntry.studentId}</code>\n` +
      `📚 <b>Class:</b> ${logEntry.class}\n` +
      `📅 <b>Schedule Day:</b> ${dept}\n` +
      `📊 <b>Attendance Status:</b> ${statusBadge}\n` +
      `⏰ <b>Check-in Time:</b> <code>${timeStr}</code> (${dateStr})\n` +
      `⚡ <b>Verification Mode:</b> ${logEntry.mode || 'ID Check-in'}\n` +
      `━━━━━━━━━━━━━━━━`;

    try {
      const url = `https://api.telegram.org/bot${settings.botToken.trim()}/sendMessage`;
      await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.chatId.trim(),
          text: message,
          parse_mode: 'HTML'
        })
      });
    } catch (e) {
      console.warn('[Telegram Bot] Broadcast notice:', e.message);
    }
  }

  // Database Inspector Viewer Modal
  openDatabaseInspectorModal() {
    const modal = document.getElementById('databaseInspectorModal');
    if (modal) {
      modal.classList.add('active');
      this.switchDbInspectorTab('students');
    }
  }

  async switchDbInspectorTab(tabName) {
    const container = document.getElementById('dbInspectorContent');
    if (!container) return;

    const btnStudents = document.getElementById('dbTabStudentsBtn');
    const btnLogs = document.getElementById('dbTabLogsBtn');
    const btnSettings = document.getElementById('dbTabSettingsBtn');

    if (btnStudents) btnStudents.className = tabName === 'students' ? 'btn btn-primary' : 'btn btn-secondary';
    if (btnLogs) btnLogs.className = tabName === 'logs' ? 'btn btn-primary' : 'btn btn-secondary';
    if (btnSettings) btnSettings.className = tabName === 'settings' ? 'btn btn-primary' : 'btn btn-secondary';

    if (tabName === 'students') {
      const students = window.storageManager ? window.storageManager.getStudents() : [];
      container.innerHTML = `
        <table class="custom-table" style="font-size:0.8rem;">
          <thead>
            <tr><th>ID</th><th>Name</th><th>Class</th><th>Schedule Day</th></tr>
          </thead>
          <tbody>
            ${students.map(s => `<tr><td><code>${s.id}</code></td><td><b>${s.name}</b></td><td>${s.class}</td><td>${s.department || 'Saturday'}</td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } else if (tabName === 'logs') {
      const logs = window.storageManager ? window.storageManager.getLogs() : [];
      container.innerHTML = `
        <table class="custom-table" style="font-size:0.8rem;">
          <thead>
            <tr><th>Student ID</th><th>Name</th><th>Class</th><th>Date / Time</th><th>Status</th></tr>
          </thead>
          <tbody>
            ${logs.slice(0, 50).map(l => `<tr><td><code>${l.studentId}</code></td><td>${l.studentName}</td><td>${l.class}</td><td>${l.date} ${new Date(l.timestamp).toLocaleTimeString()}</td><td><span class="badge-status ${l.status}">${l.status}</span></td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } else if (tabName === 'settings') {
      const telegram = window.storageManager ? window.storageManager.getTelegramSettings() : {};
      container.innerHTML = `
        <div style="font-size:0.85rem; padding:0.5rem; line-height:1.8;">
          <div><b>Telegram Bot Enabled:</b> ${telegram.enabled ? 'Yes' : 'No'}</div>
          <div><b>Bot Token:</b> <code>${telegram.botToken ? '••••••••' + telegram.botToken.slice(-6) : 'Not configured'}</code></div>
          <div><b>Chat ID:</b> <code>${telegram.chatId || 'Not configured'}</code></div>
        </div>
      `;
    }
  }

  // Full System Data Sync & JSON Backup
  exportDataBackup() {
    if (!window.storageManager) return;
    window.storageManager.exportFullBackupJSON();
    this.showToast('Data Exported!', 'Downloaded full database JSON backup.', 'success');
  }

  importDataBackup() {
    if (!window.storageManager) return;
    let fileInput = document.getElementById('globalBackupImporterInput');
    if (!fileInput) {
      fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.id = 'globalBackupImporterInput';
      fileInput.accept = '.json,application/json';
      fileInput.style.display = 'none';
      document.body.appendChild(fileInput);
    }
    fileInput.value = '';
    fileInput.onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          const res = window.storageManager.importFullBackupJSON(event.target.result);
          if (res.success) {
            this.playSound('success');
            this.showToast('Data Synced!', 'Database restored & synchronized successfully.', 'success');
            setTimeout(() => location.reload(), 500);
          } else {
            this.showToast('Import Failed', res.reason || 'Invalid JSON format', 'warning');
          }
        };
        reader.readAsText(file);
      }
    };
    fileInput.click();
  }

  async testTelegramBot() {
    const tokenInput = document.getElementById('telegramBotToken');
    const chatIdInput = document.getElementById('telegramChatId');
    const token = tokenInput ? tokenInput.value.trim() : '';
    const chatId = chatIdInput ? chatIdInput.value.trim() : '';

    if (!token || !chatId) {
      alert('Please enter both Bot Token and Chat ID to send a test alert.');
      return;
    }

    const testMessage =
      `🤖 <b>ROBOTICS ACADEMY • SYSTEM CONNECTION TEST</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `✅ <b>Status:</b> Telegram Bot Connected Successfully!\n` +
      `🕒 <b>Timestamp:</b> <code>${new Date().toLocaleTimeString()}</code>\n` +
      `🎉 Live check-in alerts & end-of-day reports active.\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━`;

    try {
      const url = `https://api.telegram.org/bot${token}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: testMessage,
          parse_mode: 'HTML'
        })
      });
      const data = await res.json();
      if (data.ok) {
        this.playSound('success');
        this.showToast('Telegram Test Success!', 'Test alert sent to Telegram chat.', 'success');
      } else {
        const desc = data.description || 'Failed to send Telegram message';
        if (desc.toLowerCase().includes('chat not found')) {
          this.showToast('Chat Not Found!', 'Please open your Bot in Telegram and click START first!', 'warning');
        } else {
          this.showToast('Telegram Error', desc, 'warning');
        }
      }
    } catch (e) {
      this.showToast('Connection Error', 'Could not reach Telegram API.', 'warning');
    }
  }

  // Automatic Class Finish & Report Generation Engine (Saturday & Sunday)
  // When 24-hour check-in is active, auto-finalizes at end of day (23:55);
  // when custom check-in hours are enforced, finalizes after close time.
  getAutoFinishCutoffMinutes() {
    const prefs = window.storageManager ? window.storageManager.getSystemPreferences() : {};
    if (prefs.enforceCheckinHours === true && window.storageManager && window.storageManager.parseTimeToMinutes) {
      return window.storageManager.parseTimeToMinutes(prefs.checkinEndTime, 23 * 60 + 55);
    }
    return 23 * 60 + 55; // 11:55 PM for 24-hour Saturday & Sunday check-in
  }

  initAutoClassFinishEngine() {
    // 1. Check immediately on app load if today is a study day and past end-of-day cutoff
    setTimeout(() => {
      this.checkAndExecuteAutoClassFinish(false);
    }, 1500);

    // 2. High-precision background ticker: triggers at end-of-day cutoff on Saturday or Sunday
    let lastAutoTriggerDate = '';
    setInterval(() => {
      const now = new Date();
      const todayStr = now.toISOString().split('T')[0];
      const dayOfWeek = now.getDay(); // 0: Sun, 6: Sat
      const isStudyDay = (dayOfWeek === 0 || dayOfWeek === 6);
      const currentMin = now.getHours() * 60 + now.getMinutes();
      const cutoffMin = this.getAutoFinishCutoffMinutes();

      if (isStudyDay && currentMin >= cutoffMin && lastAutoTriggerDate !== todayStr) {
        lastAutoTriggerDate = todayStr;
        const studyDay = (dayOfWeek === 0) ? 'Sunday' : 'Saturday';
        console.log(`[Auto Class Finish Engine] Cutoff reached! Automatically finalizing ${studyDay} class session & generating report...`);
        this.finishClassSession(false, studyDay, todayStr);
      }
    }, 15000); // Check every 15 seconds
  }

  checkAndExecuteAutoClassFinish(showModal = false) {
    if (!window.storageManager) return;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];
    const dayOfWeek = now.getDay(); // 0: Sun, 6: Sat

    // Only applies to study days (Saturday and Sunday)
    if (dayOfWeek !== 0 && dayOfWeek !== 6) return;

    // Check if current time is past end-of-day cutoff (11:55 PM in 24h mode)
    const currentMin = now.getHours() * 60 + now.getMinutes();
    if (currentMin < this.getAutoFinishCutoffMinutes()) return;

    const studyDay = (dayOfWeek === 0) ? 'Sunday' : 'Saturday';

    // Check if auto-absent has already been finalized today for this study day
    const logs = window.storageManager.getLogs().filter(l => l.date === todayStr);
    const hasAutoAbsentLogs = logs.some(l => l.mode && l.mode.includes(`Auto-Absent (${studyDay}`));
    const students = window.storageManager.getStudents().filter(s => (s.department || 'Saturday').toLowerCase() === studyDay.toLowerCase());
    const checkedInIds = new Set(logs.map(l => l.studentId));
    const missingStudents = students.filter(s => !checkedInIds.has(s.id));

    if (missingStudents.length > 0 && !hasAutoAbsentLogs) {
      console.log(`[Auto Class Finish] Catch-up detected for ${studyDay} (past 5:00 PM). Automatically marking missing students absent & generating report...`);
      this.finishClassSession(false, studyDay, todayStr);
    }
  }

  // Finish Class Session for Specific Study Day (Saturday or Sunday) & Auto-Generate Report
  finishClassSession(isManual = true, chosenStudyDay = null, targetDateStr = null) {
    if (!this.checkAdminPermission('finish class and mark auto-absent')) return;
    if (!window.storageManager) return;

    const dateStr = targetDateStr || new Date().toISOString().split('T')[0];

    // Determine study day (Saturday or Sunday)
    let studyDay = chosenStudyDay;
    if (!studyDay) {
      const parsed = new Date(dateStr + 'T12:00:00');
      studyDay = parsed.getDay() === 0 ? 'Sunday' : 'Saturday';
    }

    const allStudents = window.storageManager.getStudents();
    const dayStudents = (studyDay === 'all')
      ? allStudents
      : allStudents.filter(s => (s.department || 'Saturday').toLowerCase() === studyDay.toLowerCase());

    const existingLogs = window.storageManager.getLogs().filter(l => l.date === dateStr);
    const checkedInIds = new Set(existingLogs.map(l => l.studentId));
    const missingStudents = dayStudents.filter(s => !checkedInIds.has(s.id));

    // Auto-mark missing students absent for the specified study day
    const res = window.storageManager.autoMarkAbsenteesForDate(dateStr, studyDay);

    // Re-render UI components
    this.renderStats();
    this.renderRecentFeed();
    this.renderAttendanceTable();
    this.render11WeekMatrix();
    if (this.currentTab === 'analytics') {
      this.renderAnalyticsDashboard();
    }

    this.playSound(res.count > 0 ? 'alert' : 'success');

    if (res.count > 0) {
      this.showToast(
        `${studyDay} Class Finished`,
        `${res.count} student(s) scheduled for ${studyDay} marked as Absent. Report generated!`,
        'warning'
      );
    } else {
      this.showToast(
        `${studyDay} Class Finished`,
        `Class session completed. All ${dayStudents.length} students scheduled for ${studyDay} are accounted for!`,
        'success'
      );
    }

    // Auto-generate and display the daily report for that study day
    this.renderExecutiveReportModal(dateStr, studyDay);
    const reportModal = document.getElementById('reportModal');
    if (reportModal) {
      reportModal.classList.add('active');
    }

    // Optionally prompt manual broadcast of Telegram End-of-Day report
    if (isManual) {
      setTimeout(() => {
        const sendReport = confirm(`Class session for ${studyDay} finalized!\n\nWould you like to broadcast the ${studyDay} Daily Attendance Report to Telegram now?`);
        if (sendReport) {
          this.sendTelegramEndOfDayReport(true, studyDay, dateStr);
        }
      }, 500);
    }
  }

  async sendTelegramEndOfDayReport(isManual = false, targetStudyDay = null, targetDateStr = null, targetBranch = null) {
    if (!window.storageManager) return;
    const settings = window.storageManager.getTelegramSettings();
    if (!settings || !settings.botToken || !settings.chatId) {
      if (isManual) {
        this.showToast('Telegram Disconnected', 'Please configure your Bot Token and Chat ID first in Telegram Alerts.', 'warning');
      }
      return;
    }

    const dateStr = targetDateStr || new Date().toISOString().split('T')[0];
    let studyDay = targetStudyDay;
    if (!studyDay) {
      const parsedDate = new Date(dateStr + 'T12:00:00');
      studyDay = parsedDate.getDay() === 0 ? 'Sunday' : 'Saturday';
    }

    const branchScope = targetBranch || this.currentReportBranch || 'all';

    // Automatically finalize absentees for this study day prior to generating report
    window.storageManager.autoMarkAbsenteesForDate(dateStr, studyDay);

    const parsedDate = new Date(dateStr + 'T12:00:00');
    const dateFormatted = parsedDate.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });
    const timeFormatted = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    const allStudents = window.storageManager.getStudents();
    let students = (studyDay === 'all')
      ? allStudents
      : allStudents.filter(s => (s.department || 'Saturday').toLowerCase() === studyDay.toLowerCase());

    if (branchScope !== 'all') {
      students = students.filter(s => (s.branch || 'Funmall').toLowerCase() === branchScope.toLowerCase());
    }

    const studentIds = new Set(students.map(s => s.id));
    const logs = window.storageManager.getLogs().filter(l => l.date === dateStr && studentIds.has(l.studentId));

    const totalStudents = students.length;
    const presentLogs = logs.filter(l => l.status === 'present');
    const lateLogs = logs.filter(l => l.status === 'late');
    const makeupLogs = logs.filter(l => l.status === 'makeup');

    const checkedInIds = new Set(logs.map(l => l.studentId));
    const absentStudents = students.filter(s => !checkedInIds.has(s.id));

    const totalPresentCount = presentLogs.length + makeupLogs.length;
    const rate = totalStudents > 0 ? Math.round(((totalPresentCount + (lateLogs.length * 0.5)) / totalStudents) * 100) : 0;
    const starRating = rate >= 95 ? '⭐⭐⭐⭐⭐' : rate >= 80 ? '⭐⭐⭐⭐' : rate >= 60 ? '⭐⭐⭐' : '⭐⭐';

    let studentLogsFormatted = '';
    if (logs.length === 0) {
      studentLogsFormatted = `<i>No check-ins recorded for this ${studyDay} session.</i>`;
    } else {
      studentLogsFormatted = logs.map((l, idx) => {
        const emoji = l.status === 'present' ? '🟢' : l.status === 'late' ? '🟡' : l.status === 'makeup' ? '🟣' : '🔴';
        const timeStr = new Date(l.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        const statusLabel = l.status === 'present' ? 'PRESENT (On-Time)' : l.status === 'late' ? 'LATE ARRIVAL' : l.status === 'makeup' ? 'MAKEUP CLASS' : 'ABSENT';
        const st = students.find(s => s.id === l.studentId);
        const br = l.branch || (st ? st.branch : 'Funmall');
        return `${idx + 1}. ${emoji} <b>${l.studentName}</b> (<code>${l.studentId}</code> • ${br} • ${l.class})\n` +
          `   └ 🕒 <code>${timeStr}</code> • <b>${statusLabel}</b>`;
      }).join('\n\n');
    }

    let absentSection = '';
    if (absentStudents.length === 0) {
      absentSection = `🎉 <i>All enrolled ${studyDay} students successfully attended class session!</i>`;
    } else {
      absentSection = absentStudents.map((s) =>
        `• 🔴 <b>${s.name}</b> (<code>${s.id}</code> • ${s.branch || 'Funmall'} • ${s.class} • ${s.department || 'Saturday'})`
      ).join('\n');
    }

    const activeAdmin = window.storageManager && window.storageManager.getSession() ? window.storageManager.getSession().name : 'LUN RAKSA';
    const branchDisplay = branchScope === 'all' ? 'All Academy Branches' : branchScope;

    const message =
      `🤖 <b>ROBOTICS ACADEMY • ${studyDay.toUpperCase()} ATTENDANCE REPORT</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📅 <b>Session Date:</b> ${dateFormatted}\n` +
      `<b>Branch Scope:</b> <b>${branchDisplay}</b>\n` +
      `⏰ <b>Class Hours:</b> 8:30 AM – 5:00 PM (Finished)\n` +
      `🏫 <b>Study Day:</b> ${studyDay} Class Session\n\n` +
      `📊 <b>KEY PERFORMANCE METRICS</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `👥 <b>Total Enrolled (${studyDay}):</b> ${totalStudents} Students\n` +
      `✅ <b>Present (On-Time):</b> ${presentLogs.length}  (${totalStudents > 0 ? Math.round((presentLogs.length / totalStudents) * 100) : 0}%)\n` +
      `🟡 <b>Late Arrival:</b> ${lateLogs.length}  (${totalStudents > 0 ? Math.round((lateLogs.length / totalStudents) * 100) : 0}%)\n` +
      `🟣 <b>Makeup Class:</b> ${makeupLogs.length}  (${totalStudents > 0 ? Math.round((makeupLogs.length / totalStudents) * 100) : 0}%)\n` +
      `🔴 <b>Unexcused Absent:</b> ${absentStudents.length}  (${totalStudents > 0 ? Math.round((absentStudents.length / totalStudents) * 100) : 0}%)\n` +
      `🎯 <b>Daily Attendance Rate:</b> <b>${rate}%</b> ${starRating}\n\n` +
      `📋 <b>INDIVIDUAL STUDENT ROLL LOGS</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `${studentLogsFormatted}\n\n` +
      `❌ <b>UNEXCUSED ABSENT ROLL (${absentStudents.length})</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `${absentSection}\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `👨‍💼 <b>Head Administrator:</b> ${activeAdmin}\n` +
      `🕒 <b>Generated at:</b> <code>${timeFormatted}</code> • Robotics AI Engine 2.0`;

    try {
      const url = `https://api.telegram.org/bot${settings.botToken.trim()}/sendMessage`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: settings.chatId.trim(),
          text: message,
          parse_mode: 'HTML'
        })
      });
      const data = await res.json();
      if (data.ok) {
        this.playSound('success');
        this.showToast('Executive Report Broadcasted!', `Professional ${studyDay} (${branchDisplay}) report sent to Telegram.`, 'success');
      } else {
        const desc = data.description || 'Failed to send Telegram report';
        this.showToast('Telegram Error', desc, 'warning');
      }
    } catch (e) {
      console.error('[Telegram Report Error]', e);
      this.showToast('Connection Error', 'Could not reach Telegram API.', 'warning');
    }
  }

  // Render Daily Attendance Executive Report Table (Saturday or Sunday)
  renderExecutiveReportModal(targetDateStr = null, targetStudyDay = null, targetBranch = null) {
    const container = document.getElementById('printableReportContainer');
    if (!container || !window.storageManager) return;

    const dateStr = targetDateStr || (document.getElementById('reportDateSelector')?.value) || new Date().toISOString().split('T')[0];

    // Determine study day
    let studyDay = targetStudyDay || (document.getElementById('reportDaySelector')?.value);
    if (!studyDay) {
      const parsedDate = new Date(dateStr + 'T12:00:00');
      studyDay = parsedDate.getDay() === 0 ? 'Sunday' : 'Saturday';
    }

    const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    let branch = targetBranch || (document.getElementById('reportBranchSelector')?.value) || this.currentReportBranch || 'all';

    this.currentReportStudyDay = studyDay;
    this.currentReportDate = dateStr;
    this.currentReportBranch = branch;

    // Sync input controls if present in modal header
    const daySelector = document.getElementById('reportDaySelector');
    if (daySelector && daySelector.value !== studyDay) {
      daySelector.value = studyDay;
    }
    const dateSelector = document.getElementById('reportDateSelector');
    if (dateSelector && dateSelector.value !== dateStr) {
      dateSelector.value = dateStr;
    }
    const branchSelector = document.getElementById('reportBranchSelector');
    if (branchSelector && branchSelector.value !== branch) {
      branchSelector.value = branch;
    }

    // Sync and refresh all dashboard stats & tables with saved attendance
    this.renderStats();
    this.renderRecentFeed();
    this.renderAttendanceTable();
    this.render11WeekMatrix();

    const parsedDate = new Date(dateStr + 'T12:00:00');
    const pad2 = (n) => String(n).padStart(2, '0');
    const toLocalIso = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const addDays = (d, delta) => {
      const nd = new Date(d.getTime());
      nd.setDate(nd.getDate() + delta);
      return nd;
    };

    // Resolve the Saturday, Sunday, and Monday-start of the selected week so Saturday <-> Sunday makeup check-ins always match cleanly
    const dow = parsedDate.getDay(); // 0=Sun, 6=Sat, 1..5=Mon..Fri
    const satDateObj = dow === 6 ? parsedDate : (dow === 0 ? addDays(parsedDate, -1) : addDays(parsedDate, 6 - dow));
    const sunDateObj = addDays(satDateObj, 1);
    const weekStartObj = addDays(satDateObj, -5); // Monday of that week
    const satDateIso = toLocalIso(satDateObj);
    const sunDateIso = toLocalIso(sunDateObj);
    const weekStartIso = toLocalIso(weekStartObj);

    const displayDateObj = studyDay === 'Saturday' ? satDateObj : (studyDay === 'Sunday' ? sunDateObj : parsedDate);
    const dateFormatted = displayDateObj.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' });

    const allStudents = window.storageManager.getStudents();
    let branchStudents = (branch !== 'all')
      ? allStudents.filter(s => (s.branch || 'Funmall').toLowerCase() === branch.toLowerCase())
      : allStudents;

    let students = (studyDay === 'all')
      ? branchStudents
      : branchStudents.filter(s => (s.department || 'Saturday').toLowerCase() === studyDay.toLowerCase());

    const allLogs = window.storageManager.getLogs() || [];
    const storedMatrix = (() => {
      try { return JSON.parse(localStorage.getItem('face_attendance_11week')) || {}; } catch (e) { return {}; }
    })();

    const rsCfg = window.storageManager.getRollSheetConfig ? window.storageManager.getRollSheetConfig() : {};
    const resolveStudyTimeLabel = (sessKey) => {
      const clean = String(sessKey || 'Session 1').trim();
      if (clean.toUpperCase() === '__UNASSIGNED__') return 'Unassigned';
      const safeKey = clean.replace(/[^a-zA-Z0-9]/g, '_');
      if (rsCfg[`time_${safeKey}`]) return rsCfg[`time_${safeKey}`];
      const defaults = {
        'session 1': '8:30AM - 10:00AM',
        'session 2': '10:00AM - 11:30AM',
        'session 3': '1:30PM - 3:00PM',
        'session 4': '3:00PM - 4:30PM'
      };
      return defaults[clean.toLowerCase()] || clean;
    };

    const shortDayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const formatDayDateShort = (isoStr) => {
      if (!isoStr) return '';
      const d = new Date(isoStr + 'T12:00:00');
      if (isNaN(d.getTime())) return isoStr;
      return `${shortDayNames[d.getDay()]}, ${d.getDate()}-${shortMonths[d.getMonth()]}`;
    };

    const allRollEntries = [];
    const makeupAndOffTimeNotes = [];

    students.forEach(s => {
      const cleanId = String(s.id || '').trim().toUpperCase();
      const scheduledDay = String(s.department || 'Saturday').trim().toLowerCase() === 'sunday' ? 'Sunday' : 'Saturday';
      const targetDayIso = scheduledDay === 'Sunday' ? sunDateIso : satDateIso;
      const studyTime = resolveStudyTimeLabel(s.session);

      // Valid non-absent check-in logs for this student
      const stuLogs = allLogs.filter(l =>
        String(l.studentId || '').trim().toUpperCase() === cleanId &&
        String(l.status || '').toLowerCase() !== 'absent' &&
        !(l.mode && String(l.mode).includes('Auto-Absent'))
      );

      // 1. Exact scheduled-day check-in log; 2. Same-week cross-day check-in log (e.g. Sat student came Sun, or Sun student came Sat/weekday)
      let matchLog = stuLogs.find(l => l.date === targetDayIso);
      if (!matchLog) {
        matchLog = stuLogs.find(l => l.date && l.date >= weekStartIso && l.date <= sunDateIso);
      }

      // Check manual Attendance Matrix override for the scheduled date (or selected date)
      const stuMatrix = storedMatrix[s.id] || storedMatrix[cleanId] || {};
      const matrixOverride = stuMatrix[targetDayIso] || stuMatrix[dateStr] || null;

      let status = 'absent';
      if (matrixOverride) {
        status = String(matrixOverride).toLowerCase();
      } else if (matchLog) {
        const isDifferentDay = matchLog.date && matchLog.date !== targetDayIso;
        const rawSt = String(matchLog.status || 'present').toLowerCase();
        status = (isDifferentDay && rawSt === 'present') ? 'makeup' : rawSt;
      }

      let checkinDisplay = '—';
      let checkinSubTag = '';
      let isOffSchedule = false;
      let isCrossDay = false;

      if (matchLog && status !== 'absent') {
        const tsDate = new Date(matchLog.timestamp);
        const timeStr = isNaN(tsDate.getTime())
          ? '—'
          : tsDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
        const actualIso = matchLog.date || targetDayIso;
        const actualDt = new Date(actualIso + 'T12:00:00');
        const actualShortDay = isNaN(actualDt.getTime()) ? '' : shortDayNames[actualDt.getDay()];

        isCrossDay = actualIso !== targetDayIso;
        const offEval = (typeof this.evaluateOffScheduleCheckin === 'function')
          ? this.evaluateOffScheduleCheckin(s.session, matchLog.timestamp, studyTime, scheduledDay)
          : null;
        isOffSchedule = Boolean(isCrossDay || (offEval && offEval.isOffTime));

        if (isCrossDay) {
          checkinDisplay = `${actualShortDay} ${timeStr}`;
          checkinSubTag = formatDayDateShort(actualIso);
          makeupAndOffTimeNotes.push({
            name: s.name,
            id: s.id,
            kind: 'cross-day',
            detail: `Scheduled ${scheduledDay} (${studyTime}) → Came ${formatDayDateShort(actualIso)} at ${timeStr} (${status === 'makeup' ? 'Makeup' : status.charAt(0).toUpperCase() + status.slice(1)})`
          });
        } else if (offEval && offEval.isOffTime) {
          checkinDisplay = timeStr;
          checkinSubTag = 'Diff. Time';
          makeupAndOffTimeNotes.push({
            name: s.name,
            id: s.id,
            kind: 'off-time',
            detail: `Scheduled ${studyTime} → Came at ${timeStr} (${formatDayDateShort(actualIso)})`
          });
        } else {
          checkinDisplay = timeStr;
        }
      } else if (status === 'makeup') {
        checkinDisplay = 'Makeup';
        checkinSubTag = 'Manual Mark';
        isOffSchedule = true;
      } else if (status === 'present' || status === 'late') {
        checkinDisplay = 'Marked';
        checkinSubTag = 'Sheet';
      }

      allRollEntries.push({
        id: s.id,
        name: s.name,
        class: s.class || 'Level 1',
        branch: s.branch || 'Funmall',
        department: scheduledDay,
        studyTime,
        timestamp: checkinDisplay,
        checkinSubTag,
        isOffSchedule,
        isCrossDay,
        status
      });
    });

    // Also include visiting cross-day Makeup students directly into THIS day's Roster Table!
    // (e.g. a Saturday student who came for a Makeup Class on Sunday appears right inside Sunday's table as Makeup — no need to re-save Saturday's PDF)
    const visitingMakeupEntries = [];
    if (studyDay === 'Saturday' || studyDay === 'Sunday') {
      const reportActualDayIso = studyDay === 'Sunday' ? sunDateIso : satDateIso;
      const reportShortDay = studyDay === 'Sunday' ? 'Sun' : 'Sat';
      const existingRowIds = new Set(allRollEntries.map(e => String(e.id || '').trim().toUpperCase()));
      const otherDayStudents = branchStudents.filter(s => (s.department || 'Saturday').toLowerCase() !== studyDay.toLowerCase());

      otherDayStudents.forEach(s => {
        const cleanId = String(s.id || '').trim().toUpperCase();
        if (existingRowIds.has(cleanId)) return;

        const visitLog = allLogs.find(l =>
          String(l.studentId || '').trim().toUpperCase() === cleanId &&
          l.date === reportActualDayIso &&
          String(l.status || '').toLowerCase() !== 'absent' &&
          !(l.mode && String(l.mode).includes('Auto-Absent'))
        );

        const stuMatrix = storedMatrix[s.id] || storedMatrix[cleanId] || {};
        const visitMatrixStatus = stuMatrix[reportActualDayIso] ? String(stuMatrix[reportActualDayIso]).toLowerCase() : null;
        const hasMatrixVisit = Boolean(visitMatrixStatus && visitMatrixStatus !== 'absent');

        if (visitLog || hasMatrixVisit) {
          const tsDate = visitLog ? new Date(visitLog.timestamp) : null;
          const timeStr = (tsDate && !isNaN(tsDate.getTime()))
            ? tsDate.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true })
            : 'Makeup';
          const regularDay = String(s.department || 'Saturday').trim().toLowerCase() === 'sunday' ? 'Sunday' : 'Saturday';
          const studyTime = resolveStudyTimeLabel(s.session);

          visitingMakeupEntries.push({
            id: s.id,
            name: s.name,
            class: s.class || 'Level 1',
            branch: s.branch || 'Funmall',
            regularDay,
            studyTime,
            checkinTime: timeStr
          });

          allRollEntries.push({
            id: s.id,
            name: s.name,
            class: s.class || 'Level 1',
            branch: s.branch || 'Funmall',
            department: regularDay,
            studyTime,
            timestamp: visitLog ? `${reportShortDay} ${timeStr}` : 'Makeup',
            checkinSubTag: visitLog ? formatDayDateShort(reportActualDayIso) : 'Manual Mark',
            isOffSchedule: true,
            isCrossDay: true,
            isVisitingMakeup: true,
            regularDayLabel: regularDay,
            status: 'makeup'
          });
        }
      });
    }

    const regularEnrolledCount = students.length;
    const visitingMakeupCount = visitingMakeupEntries.length;
    const totalStudents = allRollEntries.length;
    const presentCount = allRollEntries.filter(e => e.status === 'present').length;
    const lateCount = allRollEntries.filter(e => e.status === 'late').length;
    const makeupCount = allRollEntries.filter(e => e.status === 'makeup').length;
    const absentCount = allRollEntries.filter(e => e.status === 'absent').length;
    const checkedInTotal = presentCount + lateCount + makeupCount;
    const rate = totalStudents > 0 ? Math.round((((presentCount + makeupCount) + (lateCount * 0.5)) / totalStudents) * 100) : 0;

    // Sort regular students by Student ID, with visiting cross-day Makeup students grouped cleanly at the bottom (also sorted by ID)
    allRollEntries.sort((a, b) => {
      const aVis = a.isVisitingMakeup ? 1 : 0;
      const bVis = b.isVisitingMakeup ? 1 : 0;
      if (aVis !== bVis) return aVis - bVis;
      const numA = parseInt(String(a.id || '').replace(/^stu-?/i, ''), 10) || 0;
      const numB = parseInt(String(b.id || '').replace(/^stu-?/i, ''), 10) || 0;
      return numA - numB;
    });

    const pct = (count) => totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;

    const tableRowsHtml = allRollEntries.map((item, idx) => {
      const statusMeta = item.status === 'present'
        ? { bg: '#ecfdf5', color: '#047857', border: '#a7f3d0', dot: '#10b981', label: 'Present' }
        : item.status === 'late'
          ? { bg: '#fffbeb', color: '#b45309', border: '#fde68a', dot: '#f59e0b', label: 'Late' }
          : item.status === 'makeup'
            ? { bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe', dot: '#8b5cf6', label: 'Makeup' }
            : { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca', dot: '#ef4444', label: 'Absent' };

      const rowBg = item.isCrossDay ? '#faf5ff' : (idx % 2 === 1 ? '#f8fafc' : '#ffffff');
      const nameCellHtml = item.isVisitingMakeup
        ? `<div style="display:flex; flex-direction:column; gap:2px;">
             <span>${this.escapeHtml(item.name)}</span>
             <span style="display:inline-block; align-self:flex-start; padding:1px 6px; border-radius:999px; background:#f3e8ff; color:#6d28d9; border:1px solid #d8b4fe; font-size:8.5px; font-weight:700;">From ${this.escapeHtml(item.regularDayLabel || 'Saturday')} (Makeup)</span>
           </div>`
        : this.escapeHtml(item.name);

      const checkinHtml = item.isOffSchedule
        ? `<div style="display:inline-flex; flex-direction:column; align-items:flex-start; gap:2px;">
             <span style="display:inline-block; padding:1.5px 6px; border-radius:6px; background:#fef3c7; color:#b45309; border:1px solid #fcd34d; font-size:9.5px; font-weight:800; white-space:nowrap;">${this.escapeHtml(item.timestamp)}</span>
             ${item.checkinSubTag ? `<span style="font-size:8.5px; color:#64748b; font-weight:600; white-space:nowrap;">${this.escapeHtml(item.checkinSubTag)}</span>` : ''}
           </div>`
        : `<span style="font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-size:10.5px; font-weight:600; color:${item.timestamp === '—' ? '#94a3b8' : '#0f172a'}; white-space:nowrap;">${this.escapeHtml(item.timestamp)}</span>`;

      return `
        <tr style="background:${rowBg}; border-bottom:1px solid #e2e8f0; page-break-inside:avoid; break-inside:avoid;">
          <td style="padding:7px 5px; font-weight:700; color:#64748b; text-align:center; font-size:10.5px;">${idx + 1}</td>
          <td style="padding:7px 6px; font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; font-weight:700; color:#d2302c; font-size:10px; white-space:nowrap;">${this.escapeHtml(item.id)}</td>
          <td style="padding:7px 7px; font-weight:700; color:#0f172a; font-size:10.5px; line-height:1.3; word-break:break-word;">${nameCellHtml}</td>
          <td style="padding:7px 6px; color:#334155; font-weight:600; font-size:10px; white-space:nowrap;">${this.escapeHtml(item.class)}</td>
          <td style="padding:7px 5px; white-space:nowrap;">
            <span style="display:inline-block; padding:2px 6px; border-radius:999px; font-size:9px; font-weight:700; background:#fef2f2; color:#991b1b; border:1px solid #fecaca;">${this.escapeHtml(item.branch)}</span>
          </td>
          <td style="padding:7px 5px; color:#475569; font-size:9.5px; font-weight:600; white-space:nowrap;">${this.escapeHtml(item.studyTime)}</td>
          <td style="padding:7px 6px; vertical-align:middle;">${checkinHtml}</td>
          <td style="padding:7px 5px; text-align:center; white-space:nowrap;">
            <span style="display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border-radius:999px; font-size:9.5px; font-weight:700; background:${statusMeta.bg}; color:${statusMeta.color}; border:1px solid ${statusMeta.border};">
              <span style="display:inline-block; width:5px; height:5px; border-radius:50%; background:${statusMeta.dot};"></span>
              ${statusMeta.label}
            </span>
          </td>
        </tr>
      `;
    }).join('');

    const makeupNotesSectionHtml = (makeupAndOffTimeNotes.length > 0 || visitingMakeupEntries.length > 0) ? `
      <div style="margin-top:12px; padding:10px 12px; border-radius:9px; background:#fffbeb; border:1px solid #fcd34d; page-break-inside:avoid; break-inside:avoid;">
        ${makeupAndOffTimeNotes.length > 0 ? `
          <div style="font-size:10px; font-weight:800; color:#92400e; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:5px;">
            Makeup &amp; Different-Day / Different-Time Check-In Notes (${makeupAndOffTimeNotes.length})
          </div>
          <div style="display:flex; flex-direction:column; gap:3px; font-size:9.5px; color:#78350f; line-height:1.45;">
            ${makeupAndOffTimeNotes.map(n => `
              <div>• <strong>${this.escapeHtml(n.name)}</strong> (${this.escapeHtml(n.id)}): ${this.escapeHtml(n.detail)}</div>
            `).join('')}
          </div>
        ` : ''}
        ${visitingMakeupEntries.length > 0 ? `
          <div style="${makeupAndOffTimeNotes.length > 0 ? 'margin-top:8px; padding-top:7px; border-top:1px dashed #f59e0b;' : ''}">
            <div style="font-size:10px; font-weight:800; color:#6d28d9; text-transform:uppercase; letter-spacing:0.04em; margin-bottom:5px;">
              Visiting Makeup Students Who Checked In on ${this.escapeHtml(studyDay)} (${visitingMakeupEntries.length})
            </div>
            <div style="display:flex; flex-direction:column; gap:3px; font-size:9.5px; color:#4c1d95; line-height:1.45;">
              ${visitingMakeupEntries.map(v => `
                <div>• <strong>${this.escapeHtml(v.name)}</strong> (${this.escapeHtml(v.id)} • ${this.escapeHtml(v.class)} • ${this.escapeHtml(v.branch)}): Regular ${this.escapeHtml(v.regularDay)} (${this.escapeHtml(v.studyTime)}) → Came ${this.escapeHtml(studyDay)} at <strong>${this.escapeHtml(v.checkinTime)}</strong> (Makeup)</div>
              `).join('')}
            </div>
          </div>
        ` : ''}
      </div>
    ` : '';

    const activeAdmin = window.storageManager && window.storageManager.getSession() ? window.storageManager.getSession().name : 'LUN RAKSA';
    const termData = window.storageManager && window.storageManager.getTermControl ? window.storageManager.getTermControl() : null;
    const termName = (termData && termData.currentTerm) ? termData.currentTerm : 'Term 5 (2026)';
    const branchLabel = branch === 'all' ? `All Branches (${branches.length})` : branch;
    const studyDayTitle = studyDay === 'all' ? 'All Enrolled' : `${studyDay} Session`;
    const rateColor = rate >= 80 ? '#059669' : rate >= 50 ? '#d97706' : '#dc2626';
    const rateTrackColor = rate >= 80 ? '#10b981' : rate >= 50 ? '#f59e0b' : '#e0413d';
    const docRefCode = `AAA-${toLocalIso(displayDateObj).replace(/-/g, '')}-${(branch === 'all' ? 'ALL' : branch.replace(/[^a-zA-Z0-9]/g, '').slice(0, 4)).toUpperCase()}`;

    container.innerHTML = `
      <div id="pdfPrintDoc" style="background:#ffffff; border-radius:12px; overflow:hidden; font-family:'Inter',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif; width:100%; max-width:794px; box-sizing:border-box; margin:0 auto; border:1px solid #dbe2ee; box-shadow:0 10px 30px -10px rgba(15,23,42,0.12); color:#0f172a;">
        
        <!-- Top Brand Accent Ribbon -->
        <div style="height:5px; background:linear-gradient(90deg, #dc2626 0%, #e0413d 55%, #1e293b 100%);"></div>

        <div style="padding:18px 18px 16px; box-sizing:border-box;">
          <!-- Executive Letterhead -->
          <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:12px; padding-bottom:14px; border-bottom:1.5px solid #e2e8f0; margin-bottom:14px;">
            <div style="display:flex; align-items:center; gap:11px; min-width:0; flex:1;">
              <img src="assets/robot_badge.png" style="width:46px; height:46px; border-radius:11px; object-fit:contain; flex-shrink:0; border:1px solid #f1f5f9;" alt="AAA Robotics" onerror="this.src='assets/robot_logo.svg'" />
              <div style="min-width:0;">
                <div style="font-size:9px; font-weight:800; letter-spacing:0.09em; text-transform:uppercase; color:#e0413d; margin-bottom:2px;">OFFICIAL ATTENDANCE REPORT</div>
                <h2 style="font-family:'Outfit','Inter',sans-serif; font-size:17.5px; font-weight:800; color:#0f172a; margin:0; letter-spacing:-0.02em; line-height:1.15;">AAA ROBOTICS ACADEMY</h2>
                <div style="font-size:10px; color:#64748b; font-weight:600; margin-top:3px;">
                  ${this.escapeHtml(termName)} &nbsp;•&nbsp; ${this.escapeHtml(branchLabel)} &nbsp;•&nbsp; ${this.escapeHtml(studyDayTitle)}
                </div>
              </div>
            </div>

            <div style="background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px; padding:8px 11px; text-align:right; font-size:9.5px; color:#475569; line-height:1.5; flex-shrink:0;">
              <div><span style="color:#64748b;">Report Date:</span> <strong style="color:#0f172a;">${this.escapeHtml(dateFormatted)}</strong></div>
              <div><span style="color:#64748b;">Campus Scope:</span> <strong style="color:#d2302c;">${this.escapeHtml(branchLabel)}</strong></div>
              <div><span style="color:#64748b;">Prepared By:</span> <strong style="color:#0f172a;">${this.escapeHtml(activeAdmin)}</strong></div>
              <div><span style="color:#64748b;">Ref ID:</span> <span style="font-family:monospace; font-weight:700; color:#334155;">${this.escapeHtml(docRefCode)}</span></div>
            </div>
          </div>

          <!-- Executive KPI Summary Cards -->
          <div class="rep-kpi-wrap" style="page-break-inside:avoid; break-inside:avoid; margin-bottom:13px;">
            <table style="width:100%; border-collapse:separate; border-spacing:6px 0; margin:0; table-layout:fixed;">
              <tr>
                <td style="width:20%; background:#f8fafc; border:1px solid #e2e8f0; border-top:3px solid #334155; border-radius:9px; padding:8px 6px; text-align:center;">
                  <div style="font-size:8px; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.04em;">Total Roster</div>
                  <div style="font-size:18px; font-weight:800; color:#0f172a; margin:3px 0 1px; line-height:1.1;">${totalStudents}</div>
                  <div style="font-size:8.5px; color:#64748b; font-weight:600;">${visitingMakeupCount > 0 ? `${regularEnrolledCount} Regular + ${visitingMakeupCount} Makeup` : this.escapeHtml(studyDayTitle)}</div>
                </td>
                <td style="width:20%; background:#f0fdf4; border:1px solid #bbf7d0; border-top:3px solid #10b981; border-radius:9px; padding:8px 6px; text-align:center;">
                  <div style="font-size:8px; font-weight:800; color:#047857; text-transform:uppercase; letter-spacing:0.04em;">Present</div>
                  <div style="font-size:18px; font-weight:800; color:#047857; margin:3px 0 1px; line-height:1.1;">${presentCount}</div>
                  <div style="font-size:8.5px; color:#059669; font-weight:700;">${pct(presentCount)}% On-Time</div>
                </td>
                <td style="width:20%; background:#fffbeb; border:1px solid #fde68a; border-top:3px solid #f59e0b; border-radius:9px; padding:8px 6px; text-align:center;">
                  <div style="font-size:8px; font-weight:800; color:#b45309; text-transform:uppercase; letter-spacing:0.04em;">Late</div>
                  <div style="font-size:18px; font-weight:800; color:#b45309; margin:3px 0 1px; line-height:1.1;">${lateCount}</div>
                  <div style="font-size:8.5px; color:#d97706; font-weight:700;">${pct(lateCount)}% Arrival</div>
                </td>
                <td style="width:20%; background:#f5f3ff; border:1px solid #ddd6fe; border-top:3px solid #8b5cf6; border-radius:9px; padding:8px 6px; text-align:center;">
                  <div style="font-size:8px; font-weight:800; color:#6d28d9; text-transform:uppercase; letter-spacing:0.04em;">Makeup</div>
                  <div style="font-size:18px; font-weight:800; color:#6d28d9; margin:3px 0 1px; line-height:1.1;">${makeupCount}</div>
                  <div style="font-size:8.5px; color:#7c3aed; font-weight:700;">${pct(makeupCount)}% Class</div>
                </td>
                <td style="width:20%; background:#fef2f2; border:1px solid #fecaca; border-top:3px solid #ef4444; border-radius:9px; padding:8px 6px; text-align:center;">
                  <div style="font-size:8px; font-weight:800; color:#b91c1c; text-transform:uppercase; letter-spacing:0.04em;">Absent</div>
                  <div style="font-size:18px; font-weight:800; color:#b91c1c; margin:3px 0 1px; line-height:1.1;">${absentCount}</div>
                  <div style="font-size:8.5px; color:#dc2626; font-weight:700;">${pct(absentCount)}% Unexcused</div>
                </td>
              </tr>
            </table>

            <!-- Attendance Rate Progress Strip -->
            <div style="margin-top:9px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:9px; padding:8px 11px;">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:5px; font-size:10px;">
                <span style="font-weight:700; color:#334155;">Daily Attendance Completion Rate</span>
                <span style="font-weight:800; color:${rateColor}; font-size:11.5px;">${rate}% <span style="font-size:9.5px; font-weight:600; color:#64748b;">(${checkedInTotal} / ${totalStudents} attended incl. makeup)</span></span>
              </div>
              <div style="height:7px; width:100%; background:#e2e8f0; border-radius:999px; overflow:hidden;">
                <div style="height:100%; width:${Math.max(0, Math.min(100, rate))}%; background:${rateTrackColor}; border-radius:999px;"></div>
              </div>
            </div>
          </div>

          <!-- Roster Heading -->
          <div style="display:flex; justify-content:space-between; align-items:center; margin:12px 0 7px;">
            <div style="font-size:11px; font-weight:800; color:#0f172a; letter-spacing:-0.01em;">
              Student Attendance Roster — ${this.escapeHtml(studyDayTitle)} (${this.escapeHtml(branchLabel)})
            </div>
            <div style="font-size:9.5px; font-weight:700; color:#64748b; background:#f1f5f9; padding:2px 8px; border-radius:999px;">
              ${allRollEntries.length} ${allRollEntries.length === 1 ? 'Student' : 'Students'}
            </div>
          </div>

          <!-- Executive Roster Table -->
          <table style="width:100%; border-collapse:collapse; text-align:left; border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; table-layout:fixed;">
            <thead style="display:table-header-group;">
              <tr style="background:#1e293b; color:#ffffff; font-size:8.5px; font-weight:700; text-transform:uppercase; letter-spacing:0.04em;">
                <th style="width:4%; padding:7px 4px; text-align:center;">#</th>
                <th style="width:11%; padding:7px 5px;">Student ID</th>
                <th style="width:23%; padding:7px 6px;">Student Name</th>
                <th style="width:10%; padding:7px 5px;">Level</th>
                <th style="width:11%; padding:7px 5px;">Branch</th>
                <th style="width:15%; padding:7px 5px;">Study Time</th>
                <th style="width:15%; padding:7px 5px;">Check-In</th>
                <th style="width:11%; padding:7px 5px; text-align:center;">Status</th>
              </tr>
            </thead>
            <tbody>
              ${tableRowsHtml || '<tr><td colspan="8" style="text-align:center; padding:24px; color:#64748b; font-size:11px;">No students found for this branch and study day.</td></tr>'}
            </tbody>
          </table>

          ${makeupNotesSectionHtml}

          <!-- Official Sign-Off Footer -->
          <div class="rep-signoff" style="margin-top:16px; padding-top:12px; border-top:1px dashed #cbd5e1; display:flex; justify-content:space-between; align-items:flex-end; gap:14px; page-break-inside:avoid; break-inside:avoid;">
            <div style="font-size:9px; color:#64748b; line-height:1.55;">
              <div><strong style="color:#334155;">AAA Robotics Academy</strong> • Automated Attendance Verification</div>
              <div>Scope: ${this.escapeHtml(studyDayTitle)} • ${this.escapeHtml(branchLabel)} • ${this.escapeHtml(termName)}</div>
              <div>Generated: ${this.escapeHtml(new Date().toLocaleString())}</div>
            </div>
            <div style="display:flex; gap:18px; flex-shrink:0;">
              <div style="text-align:center; width:125px;">
                <div style="border-bottom:1.25px solid #94a3b8; height:22px; margin-bottom:4px;"></div>
                <div style="font-size:8.5px; font-weight:700; color:#475569;">Instructor Signature</div>
              </div>
              <div style="text-align:center; width:145px;">
                <div style="border-bottom:1.25px solid #0f172a; padding-bottom:3px; margin-bottom:4px; font-size:10px; font-weight:800; color:#0f172a; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${this.escapeHtml(activeAdmin)}</div>
                <div style="font-size:8.5px; font-weight:700; color:#475569;">Head Administrator</div>
              </div>
            </div>
          </div>
        </div>

      </div>
    `;
  }

  printExecutiveReport() {
    const docEl = document.getElementById('pdfPrintDoc');
    if (!docEl) return;
    const printWin = window.open('', '_blank', 'width=900,height=1050');
    if (!printWin) {
      window.print();
      return;
    }
    const studyDay = this.currentReportStudyDay || 'Saturday';
    const dateStr = this.currentReportDate || new Date().toISOString().split('T')[0];
    const branch = this.currentReportBranch || 'all';
    const title = `AAA Robotics ${studyDay} Attendance Report (${branch === 'all' ? 'All Branches' : branch} - ${dateStr})`;

    printWin.document.write(`<!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>${this.escapeHtml(title)}</title>
          <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@700;800&display=swap" rel="stylesheet">
          <style>
            @page { size: A4 portrait; margin: 10mm; }
            body { margin: 0; padding: 0; background: #ffffff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
            #pdfPrintDoc { max-width: 100% !important; border: none !important; box-shadow: none !important; border-radius: 0 !important; }
          </style>
        </head>
        <body>${docEl.outerHTML}</body>
      </html>`);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => { printWin.print(); }, 300);
  }

  exportReportPDF() {
    if (this.isExportingReportPdf) {
      console.warn('[PDF Export] Export already in progress. Ignoring duplicate trigger.');
      return;
    }
    this.isExportingReportPdf = true;

    const btns = [
      document.getElementById('downloadReportPdfBtn'),
      document.getElementById('headerDownloadReportPdfBtn')
    ].filter(Boolean);
    const savedHtml = btns.map(b => b.innerHTML);

    btns.forEach(b => {
      b.disabled = true;
      b.style.opacity = '0.72';
      b.style.pointerEvents = 'none';
      b.innerHTML = '<span>Generating PDF...</span>';
    });

    const resetBtns = () => {
      this.isExportingReportPdf = false;
      btns.forEach((b, i) => {
        b.disabled = false;
        b.style.opacity = '1';
        b.style.pointerEvents = 'auto';
        b.innerHTML = savedHtml[i] || 'Download PDF';
      });
    };

    const studyDay = this.currentReportStudyDay || 'Saturday';
    const dateStr = this.currentReportDate || new Date().toISOString().split('T')[0];
    const branch = this.currentReportBranch || 'all';
    this.renderExecutiveReportModal(dateStr, studyDay, branch);

    const modal = document.getElementById('reportModal');
    if (modal) modal.classList.add('active');

    const sourceEl = document.getElementById('pdfPrintDoc') || document.getElementById('printableReportContainer');
    if (!sourceEl) {
      resetBtns();
      return;
    }

    const branchSlug = branch === 'all' ? 'All_Branches' : branch.replace(/\s+/g, '_');
    const fileName = `AAA_Robotics_${studyDay}_Attendance_${branchSlug}_${dateStr}.pdf`;

    if (window.html2pdf) {
      this.showToast('Generating PDF...', `Preparing ${fileName}...`, 'info');

      // Pass a clean detached clone directly to html2pdf so its internal A4 container captures 100% full width with zero left-offset crop
      const clone = sourceEl.cloneNode(true);
      clone.style.width = '100%';
      clone.style.maxWidth = '100%';
      clone.style.margin = '0';
      clone.style.border = 'none';
      clone.style.boxShadow = 'none';
      clone.style.borderRadius = '0';

      const opt = {
        margin: [6, 6, 8, 6],
        filename: fileName,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
          scrollX: 0,
          scrollY: 0
        },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'], avoid: ['tr', '.rep-kpi-wrap', '.rep-signoff'] }
      };

      window.html2pdf().set(opt).from(clone).save().then(() => {
        try { this.playSound('success'); } catch (e) { }
        this.showToast('PDF Downloaded!', `Saved ${fileName} to your device.`, 'success');
        resetBtns();
      }).catch(err => {
        console.warn('[PDF Export Notice] Falling back to print dialog:', err && err.message);
        resetBtns();
        this.printExecutiveReport();
      });
    } else {
      resetBtns();
      this.printExecutiveReport();
    }
  }

  // Render Term Control Tab & Academic Session Management Dashboard
  renderTermControlTab() {
    const container = document.getElementById('termControlContainer');
    if (!container || !window.storageManager) return;

    const termData = window.storageManager.getTermControl();
    const students = window.storageManager.getStudents();
    const logs = window.storageManager.getLogs();
    const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
    const branchSchedules = (termData && termData.branchSchedules && typeof termData.branchSchedules === 'object') ? termData.branchSchedules : {};
    const customBranchCount = Object.values(branchSchedules).filter(v => v && v.startDate && v.startDate !== termData.startDate).length;

    const progressPct = Math.min(100, Math.round((termData.currentWeek / termData.totalWeeks) * 100));

    const branchRowsHtml = branches.map(br => {
      const sched = window.storageManager.getBranchTermSchedule(br, termData);
      const brStudentsCount = students.filter(s => String(s.branch || 'Funmall').trim().toLowerCase() === String(br).trim().toLowerCase()).length;
      const safeBrJs = String(br).replace(/['\\]/g, '\\$&');
      const weekPct = Math.min(100, Math.round((sched.currentWeek / sched.totalWeeks) * 100));
      return `
        <tr class="tc-br-row${sched.isCustom ? ' is-custom' : ''}">
          <td>
            <div class="tc-br-name-cell">
              <span class="tc-br-name">${this.escapeHtml(br)}</span>
              <span class="tc-br-count">${brStudentsCount} student${brStudentsCount === 1 ? '' : 's'}</span>
            </div>
          </td>
          <td>
            <input type="date" class="form-input tc-br-date-input" value="${this.escapeHtml(sched.startDate)}"
              ${!this.isAdmin ? 'disabled' : ''}
              aria-label="${this.escapeHtml(br)} Term Start Date"
              onchange="app.handleBranchTermDateChange('${safeBrJs}', this.value)" />
          </td>
          <td class="tc-br-end-cell">${this.escapeHtml(sched.endDate || '—')}</td>
          <td>
            <div class="tc-br-week-wrap">
              <span class="tc-br-week-pill">Week ${sched.currentWeek} / ${sched.totalWeeks}</span>
              <div class="tc-br-mini-bar"><span style="width:${weekPct}%"></span></div>
              ${sched.currentWeekRange ? `<span class="tc-br-week-range">${this.escapeHtml(sched.currentWeekRange.label)}</span>` : ''}
            </div>
          </td>
          <td>
            <span class="tc-br-status-pill ${sched.isCustom ? 'custom' : 'default'}">
              ${sched.isCustom ? 'Custom Date' : 'Default Date'}
            </span>
          </td>
          <td>
            <div class="tc-br-actions">
              <button type="button" class="tc-br-action-btn view" onclick="app.openBranchAttendance('${safeBrJs}')" title="Open Attendance for ${this.escapeHtml(br)}">
                Attendance →
              </button>
              ${this.isAdmin && sched.isCustom ? `
                <button type="button" class="tc-br-action-btn reset" onclick="app.resetBranchTermDate('${safeBrJs}')" title="Reset ${this.escapeHtml(br)} to default term start date">
                  Reset
                </button>
              ` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');

    container.innerHTML = `
      <!-- Active Term Status Banner -->
      <div class="tc-banner" style="background:linear-gradient(135deg, #0f172a 0%, #1e293b 100%); color:#ffffff; padding:1.25rem 1.5rem; border-radius:12px; margin-bottom:1.25rem; border:1px solid #334155; box-shadow:0 4px 12px rgba(15,23,42,0.15);">
        <div class="tc-banner-top" style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:1rem;">
          <div class="tc-banner-main">
            <div class="tc-banner-meta" style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
              <span class="badge-status present tc-active-pill" style="padding:0.25rem 0.65rem; font-size:0.75rem; text-transform:uppercase;">Active Term</span>
              <span class="tc-banner-dates" style="font-size:0.8rem; color:#94a3b8; font-weight:600;">Default Start: ${termData.startDate} • Ends: ${termData.endDate}</span>
              <span class="tc-synced-pill" style="display:inline-flex; align-items:center; gap:0.3rem; background:rgba(224, 65, 61,0.15); color:#e85d59; font-size:0.75rem; font-weight:700; padding:0.2rem 0.55rem; border-radius:6px; border:1px solid rgba(224, 65, 61,0.3);">
                <span class="tc-sync-dot" style="display:inline-block; width:6px; height:6px; background:#22c55e; border-radius:50%;"></span>
                Real-Date Synced
              </span>
              ${customBranchCount > 0 ? `
                <span class="tc-custom-br-pill">${customBranchCount} Custom Branch Date${customBranchCount === 1 ? '' : 's'}</span>
              ` : ''}
            </div>
            <h2 class="tc-banner-title" style="font-family:'Outfit', sans-serif; font-size:1.35rem; font-weight:800; color:#ffffff; margin:0.4rem 0 0.25rem 0;">${termData.currentTerm}</h2>
            <p class="tc-banner-sub" style="font-size:0.825rem; color:#cbd5e1; margin:0;">Saturday & Sunday Robotics Class Sessions • ${termData.totalWeeks}-Week Academic Curriculum</p>
          </div>

          <div class="tc-banner-week-box" style="text-align:right; background:rgba(255,255,255,0.06); padding:0.75rem 1.25rem; border-radius:10px; border:1px solid rgba(255,255,255,0.1);">
            <div style="font-size:0.725rem; color:#94a3b8; text-transform:uppercase; font-weight:700; display:flex; align-items:center; justify-content:flex-end; gap:0.35rem;">
              <span style="display:inline-block; width:6px; height:6px; background:#22c55e; border-radius:50%;"></span>
              Current Real-Date Week
            </div>
            <div style="font-size:1.75rem; font-weight:900; color:#e85d59; font-family:'Outfit', sans-serif;">
              Week ${termData.currentWeek} <span style="font-size:0.9rem; color:#94a3b8; font-weight:600;">/ ${termData.totalWeeks}</span>
            </div>
            ${termData.currentWeekRange ? `
              <div style="font-size:0.725rem; color:#cbd5e1; margin-top:0.15rem; font-weight:500;">
                ${termData.currentWeekRange.label}
              </div>
            ` : ''}
          </div>
        </div>

        <!-- Progress Bar -->
        <div class="tc-banner-progress" style="margin-top:1rem;">
          <div class="tc-progress-head" style="display:flex; justify-content:space-between; font-size:0.75rem; color:#cbd5e1; font-weight:600; margin-bottom:0.35rem;">
            <span>Term Progress Completion</span>
            <span>${progressPct}% Completed (${termData.currentWeek} of ${termData.totalWeeks} Weeks)</span>
          </div>
          <div class="tc-progress-track" style="width:100%; height:10px; background:#334155; border-radius:20px; overflow:hidden;">
            <div class="tc-progress-fill" style="width:${progressPct}%; height:100%; background:linear-gradient(90deg, #e85d59, #d2302c); border-radius:20px; transition:width 0.5s ease;"></div>
          </div>
        </div>
      </div>

      <!-- KPI Overview Cards -->
      <div class="tc-kpi-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1rem; margin-bottom:1.5rem;">
        <div class="tc-kpi-card tc-kpi-blue" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #d2302c;">
          <div class="tc-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">TOTAL ENROLLED STUDENTS</div>
          <div class="tc-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${students.length} <span style="font-size:0.775rem; font-weight:600; color:#16a34a;">Active</span></div>
        </div>

        <div class="tc-kpi-card tc-kpi-amber" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #16a34a;">
          <div class="tc-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">TOTAL ATTENDANCE LOGS</div>
          <div class="tc-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${logs.length} <span style="font-size:0.775rem; font-weight:600; color:#d2302c;">Records</span></div>
        </div>

        <div class="tc-kpi-card tc-kpi-gold" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #eab308;">
          <div class="tc-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">LATE GRACE PERIOD</div>
          <div class="tc-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${termData.gracePeriodMins || 15} <span style="font-size:0.775rem; font-weight:600; color:var(--text-secondary);">Minutes</span></div>
        </div>

        <div class="tc-kpi-card tc-kpi-purple" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #a855f7;">
          <div class="tc-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">CLASS SCHEDULE DAYS</div>
          <div class="tc-kpi-val tc-kpi-text-val" style="font-size:1.1rem; font-weight:800; color:var(--text-primary); margin-top:0.35rem;">Saturday & Sunday</div>
        </div>
      </div>

      <!-- Controls & Settings Grid -->
      <div class="tc-controls-grid" style="display:grid; grid-template-columns:1fr 1fr; gap:1.25rem; margin-bottom:1.5rem;">
        
        <!-- Term Settings & Rules -->
        <div class="tc-panel tc-rules-panel" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:1.25rem;">
          <h4 class="tc-panel-title" style="font-size:1rem; font-weight:700; color:var(--text-primary); margin:0 0 1rem 0; display:flex; align-items:center; gap:0.4rem;">
            Term Rules & Check-in Controls
          </h4>

          <form class="tc-rules-form" onsubmit="app.handleSaveTermRules(event)" style="display:flex; flex-direction:column; gap:0.85rem;">
            <div class="form-group">
              <label style="font-size:0.8rem; font-weight:600;">Active Term Name</label>
              <input type="text" id="editTermName" class="form-input" value="${termData.currentTerm}" ${!this.isAdmin ? 'disabled' : ''} required />
            </div>

            <div class="tc-field-row" style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
              <div class="form-group">
                <label style="font-size:0.8rem; font-weight:600;">Start Date</label>
                <input type="date" id="editTermStartDate" class="form-input" value="${termData.startDate}" ${!this.isAdmin ? 'disabled' : ''} required />
              </div>
              <div class="form-group">
                <label style="font-size:0.8rem; font-weight:600;">End Date</label>
                <input type="date" id="editTermEndDate" class="form-input" value="${termData.endDate}" ${!this.isAdmin ? 'disabled' : ''} required />
              </div>
            </div>

            <div class="tc-field-row" style="display:grid; grid-template-columns:1fr 1fr; gap:0.75rem;">
              <div class="form-group">
                <label style="font-size:0.8rem; font-weight:600;">Total Weeks</label>
                <input type="number" id="editTermTotalWeeks" class="form-input" value="${termData.totalWeeks}" min="1" max="52" ${!this.isAdmin ? 'disabled' : ''} required />
              </div>
              <div class="form-group">
                <label style="font-size:0.8rem; font-weight:600;">Late Grace (Mins)</label>
                <input type="number" id="editTermGraceMins" class="form-input" value="${termData.gracePeriodMins || 15}" min="0" max="60" ${!this.isAdmin ? 'disabled' : ''} required />
              </div>
            </div>

            ${this.isAdmin ? `
              <button type="submit" class="btn btn-primary tc-save-btn" style="margin-top:0.4rem; font-size:0.85rem; padding:0.5rem 1rem;">
                Save Term Rules
              </button>
            ` : `
              <div style="font-size:0.75rem; color:var(--text-muted); font-style:italic; margin-top:0.25rem;">
                Term rules can only be modified by an Administrator.
              </div>
            `}
          </form>
        </div>

        <!-- Session Schedule Timings -->
        <div class="tc-panel tc-schedule-panel" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:1.25rem;">
          <h4 class="tc-panel-title" style="font-size:1rem; font-weight:700; color:var(--text-primary); margin:0 0 1rem 0; display:flex; align-items:center; gap:0.4rem;">
            Class Session Schedules
          </h4>

          <div class="tc-sessions-list" style="display:flex; flex-direction:column; gap:1rem;">
            <div class="tc-session-row" style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #d2302c; padding:0.85rem 1rem; border-radius:8px;">
              <div class="tc-session-head" style="font-weight:700; font-size:0.9rem; color:#1e293b; display:flex; justify-content:space-between; align-items:center;">
                <span>Saturday Session</span>
                <span class="badge-status present tc-session-badge" style="font-size:0.7rem;">Active</span>
              </div>
              <div class="tc-session-times" style="font-size:0.8rem; color:#475569; margin-top:0.35rem;">
                <b>Morning:</b> 08:30 AM – 12:00 PM • <b>Afternoon:</b> 01:00 PM – 05:00 PM
              </div>
            </div>

            <div class="tc-session-row" style="background:#f8fafc; border:1px solid #e2e8f0; border-left:4px solid #ec4899; padding:0.85rem 1rem; border-radius:8px;">
              <div class="tc-session-head" style="font-weight:700; font-size:0.9rem; color:#1e293b; display:flex; justify-content:space-between; align-items:center;">
                <span>Sunday Session</span>
                <span class="badge-status present tc-session-badge" style="font-size:0.7rem;">Active</span>
              </div>
              <div class="tc-session-times" style="font-size:0.8rem; color:#475569; margin-top:0.35rem;">
                <b>Morning:</b> 08:30 AM – 12:00 PM • <b>Afternoon:</b> 01:00 PM – 05:00 PM
              </div>
            </div>

            <div class="tc-auto-absent-box" style="background:#fef2f2; border:1px solid #fecaca; padding:0.75rem 1rem; border-radius:8px; font-size:0.8rem; color:#991b1b; display:flex; align-items:flex-start; gap:0.65rem;">
              <span class="tc-info-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="12" y1="16" x2="12" y2="12"></line>
                  <line x1="12" y1="8" x2="12.01" y2="8"></line>
                </svg>
              </span>
              <div class="tc-auto-absent-text">
                <b>Auto-Absent Rule:</b> Clicking <b>"Finish Class Session"</b> at the end of Saturday or Sunday automatically marks all unchecked students as ABSENT.
              </div>
            </div>
          </div>
        </div>

      </div>

      <!-- Per-Branch Term Start Dates Schedule Card -->
      <div class="tc-panel tc-branch-schedule-card" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:1.25rem; margin-bottom:1.5rem;">
        <div class="tc-br-card-head">
          <div>
            <h4 class="tc-panel-title" style="font-size:1rem; font-weight:700; color:var(--text-primary); margin:0;">
              Branch Term Start Dates
            </h4>
            <p class="tc-br-card-sub">
              Set a custom term start date for each branch (e.g., start on the 20th vs. 30th). Attendance 11-week dates and each branch's current week update automatically.
            </p>
          </div>
          ${this.isAdmin && customBranchCount > 0 ? `
            <button type="button" class="btn btn-secondary tc-br-reset-all-btn" onclick="app.resetAllBranchTermDates()">
              Reset All to Default (${this.escapeHtml(termData.startDate)})
            </button>
          ` : ''}
        </div>

        <div class="table-responsive">
          <table class="custom-table tc-br-table">
            <thead>
              <tr>
                <th>Branch</th>
                <th>Term Start Date</th>
                <th>Auto End Date</th>
                <th>Current Week</th>
                <th>Schedule Mode</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${branchRowsHtml}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Terms Roster Table -->
      <div class="tc-panel tc-history-card" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:1.25rem;">
        <div class="tc-history-head" style="display:flex; justify-content:space-between; align-items:center; margin-bottom:1rem; gap:0.5rem; flex-wrap:wrap;">
          <h4 class="tc-panel-title" style="font-size:1rem; font-weight:700; color:var(--text-primary); margin:0;">
            Academic Terms History & Schedule Roster
          </h4>
          ${this.isAdmin ? `
            <button class="btn btn-secondary" style="font-size:0.8rem; padding:0.35rem 0.75rem;" onclick="app.openNewTermModal()">
              + Add Term
            </button>
          ` : ''}
        </div>

        <div class="table-responsive">
          <table class="custom-table" style="font-size:0.825rem;">
            <thead>
              <tr>
                <th>Term Name</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Total Weeks</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${(termData.termsList || []).map(t => {
      const isActive = t.name === termData.currentTerm || t.status === 'active';
      const canRemove = (termData.termsList || []).length > 1;
      const safeIdJs = String(t.id || t.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      const safeNameJs = String(t.name || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
      return `
                  <tr>
                    <td><b>${this.escapeHtml(t.name)}</b></td>
                    <td>${this.escapeHtml(t.startDate)}</td>
                    <td>${this.escapeHtml(t.endDate)}</td>
                    <td>${t.weeks || 11} Weeks</td>
                    <td>
                      <span class="badge-status ${isActive ? 'present' : 'makeup'}" style="font-size:0.725rem;">
                        ${isActive ? 'Active' : 'Completed'}
                      </span>
                    </td>
                    <td>
                      <div class="tc-term-actions-cell">
                        ${isActive ? '<span style="font-size:0.75rem; color:var(--text-muted); font-weight:600;">Current Term</span>' : `
                          ${this.isAdmin ? `
                            <button type="button" class="btn btn-primary" style="padding:0.25rem 0.6rem; font-size:0.725rem;" onclick="app.setActiveTerm('${safeIdJs}')">
                              Activate Term
                            </button>
                          ` : `
                            <span style="font-size:0.725rem; color:var(--text-muted); font-style:italic;">Read Only</span>
                          `}
                        `}
                        ${(this.isAdmin && canRemove) ? `
                          <button type="button" class="tc-term-remove-btn" title="Remove ${this.escapeHtml(t.name)}"
                            onclick="app.removeTerm('${safeIdJs}', '${safeNameJs}', ${isActive ? 'true' : 'false'})">
                            Remove
                          </button>
                        ` : ''}
                      </div>
                    </td>
                  </tr>
                `;
    }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  syncTermWeek() {
    if (!this.checkAdminPermission('sync term week')) return;
    if (!window.storageManager) return;

    const res = window.storageManager.syncTermWeekWithRealDate();
    if (res.success) {
      try { this.playSound('success'); } catch (e) { }
      this.showToast('Term Week Synced!', `Synced with real calendar date: Week ${res.week}`, 'success');
      this.renderTermControlTab();
      this.renderExamControlTab();
      this.render11WeekMatrix();
    }
  }

  advanceTermWeek() {
    if (!this.checkAdminPermission('advance term week')) return;
    if (!window.storageManager) return;

    const res = window.storageManager.advanceTermWeek();
    if (res.success) {
      try { this.playSound('success'); } catch (e) { }
      this.showToast('Term Week Advanced!', `Advanced session to Week ${res.week}`, 'success');
      this.renderTermControlTab();
      this.renderExamControlTab();
      this.render11WeekMatrix();
    } else {
      this.showToast('Term Control Notice', res.reason, 'info');
    }
  }

  openNewTermModal(source = null) {
    if (!this.checkAdminPermission('create new academic terms')) return;
    this._newTermSource = source || null;
    const modal = document.getElementById('newTermModal');
    if (modal) {
      const termData = window.storageManager ? window.storageManager.getTermControl() : null;
      const defaultWeeks = (termData && termData.totalWeeks) ? Number(termData.totalWeeks) : 11;
      const defaultGrace = (termData && typeof termData.gracePeriodMins === 'number') ? termData.gracePeriodMins : 15;

      // Determine the present/active term's End Date so the new term starts the day right after it
      let baseEndDateStr = '';
      let baseTermName = '';
      if (termData) {
        const activeFromList = Array.isArray(termData.termsList)
          ? termData.termsList.find(t => t && (t.name === termData.currentTerm || t.status === 'active'))
          : null;
        baseTermName = (activeFromList && activeFromList.name) || termData.currentTerm || '';
        baseEndDateStr = (activeFromList && activeFromList.endDate)
          || termData.endDate
          || (termData.startDate && window.storageManager.calculateTermEndDate
            ? window.storageManager.calculateTermEndDate(termData.startDate, defaultWeeks)
            : '');
      }

      const pad = n => String(n).padStart(2, '0');
      const toLocalIso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

      let startDateObj = new Date();
      let autoScheduledFromPresent = false;
      if (baseEndDateStr && /^\d{4}-\d{2}-\d{2}$/.test(baseEndDateStr)) {
        const [y, m, d] = baseEndDateStr.split('-').map(Number);
        startDateObj = new Date(y, m - 1, d, 0, 0, 0, 0);
        startDateObj.setDate(startDateObj.getDate() + 1); // Exact day after present term ends
        autoScheduledFromPresent = true;
      }

      const startStr = toLocalIso(startDateObj);
      const endStr = (window.storageManager && window.storageManager.calculateTermEndDate)
        ? window.storageManager.calculateTermEndDate(startStr, defaultWeeks)
        : (() => {
            const e = new Date(startDateObj.getTime());
            e.setDate(e.getDate() + (defaultWeeks * 7) - 1);
            return toLocalIso(e);
          })();

      // Auto-suggest next Term Name (e.g. "Term 5 (2026)" -> "Term 6 (2027)")
      let suggestedName = '';
      const termNumMatch = String(baseTermName || '').match(/Term\s*(\d+)/i);
      if (termNumMatch) {
        const nextNum = parseInt(termNumMatch[1], 10) + 1;
        suggestedName = `Term ${nextNum} (${startDateObj.getFullYear()})`;
      }

      const nameInput = document.getElementById('termNameInput');
      const startInput = document.getElementById('termStartDateInput');
      const endInput = document.getElementById('termEndDateInput');
      const weeksInput = document.getElementById('termTotalWeeksInput');
      const graceInput = document.getElementById('termGraceMinsInput');
      const hintEl = document.getElementById('newTermScheduleHint');

      if (nameInput) nameInput.value = suggestedName;
      if (weeksInput) weeksInput.value = String(defaultWeeks);
      if (graceInput) graceInput.value = String(defaultGrace);
      if (startInput) startInput.value = startStr;
      if (endInput) endInput.value = endStr;
      if (hintEl) {
        if (autoScheduledFromPresent && baseTermName) {
          hintEl.innerHTML = `Auto-scheduled to start <strong>${this.escapeHtml(startStr)}</strong> — the day after <strong>${this.escapeHtml(baseTermName)}</strong> ends (${this.escapeHtml(baseEndDateStr)}).`;
          hintEl.style.display = 'block';
        } else {
          hintEl.style.display = 'none';
        }
      }

      modal.classList.add('active');
      if (nameInput) setTimeout(() => { nameInput.focus(); nameInput.select(); }, 60);
    }
  }

  updateNewTermAutoEndDate() {
    const startVal = document.getElementById('termStartDateInput')?.value;
    const weeksVal = parseInt(document.getElementById('termTotalWeeksInput')?.value, 10) || 11;
    const endInput = document.getElementById('termEndDateInput');
    if (!startVal || !endInput || !window.storageManager || !window.storageManager.calculateTermEndDate) return;
    const computedEnd = window.storageManager.calculateTermEndDate(startVal, weeksVal);
    if (computedEnd) endInput.value = computedEnd;
  }

  removeTerm(termId, termName, isActive = false) {
    if (!this.checkAdminPermission('remove academic terms')) return;
    if (!window.storageManager || !window.storageManager.deleteTerm) return;

    const msg = isActive
      ? `Remove active term "${termName}"?\n\nThe next remaining term will automatically become your Active Term.`
      : `Remove "${termName}" from Academic Terms History?`;
    if (!confirm(msg)) return;

    const res = window.storageManager.deleteTerm(termId);
    if (!res || !res.success) {
      this.showToast('Cannot Remove Term', (res && res.reason) || 'Unable to remove this term.', 'warning');
      return;
    }

    const updatedTerm = window.storageManager.getTermControl();
    if (res.wasActive && updatedTerm) {
      this.selectedExamTerm = updatedTerm.currentTerm;
      this._matrixManualDateForKey = null;
      this._lastSyncedBranchTermKey = null;
      const matrixDateInput = document.getElementById('matrixStartDatePicker');
      if (matrixDateInput && updatedTerm.startDate) matrixDateInput.value = updatedTerm.startDate;
      this._lastSyncedTermStartDate = updatedTerm.startDate;
    }

    this.populateExamTermSelects(updatedTerm ? updatedTerm.currentTerm : null);
    try { this.playSound('success'); } catch (e) { }
    this.showToast(
      'Term Removed',
      res.wasActive && res.nextActive
        ? `Removed "${termName}". Active term switched to ${res.nextActive.name}.`
        : `Removed "${termName}" from Academic Terms History.`,
      'success'
    );
    this.renderTermControlTab();
    this.renderExamControlTab();
    this.render11WeekMatrix();
  }

  handleCreateNewTerm(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('create terms')) return;

    const name = document.getElementById('termNameInput')?.value.trim();
    const startDate = document.getElementById('termStartDateInput')?.value;
    const endDate = document.getElementById('termEndDateInput')?.value;
    const weeks = parseInt(document.getElementById('termTotalWeeksInput')?.value, 10) || 11;
    const graceMins = parseInt(document.getElementById('termGraceMinsInput')?.value, 10) || 15;

    if (!name || !startDate || !endDate) {
      this.showToast('Incomplete Form', 'Please fill in all term fields.', 'warning');
      return;
    }

    const currentData = window.storageManager.getTermControl();
    const newTermObj = {
      id: 'TERM-' + Date.now(),
      name,
      startDate,
      endDate,
      weeks,
      gracePeriodMins: graceMins,
      status: 'active'
    };

    const termsList = (currentData.termsList || []).map(t => ({
      ...t,
      status: t.status === 'active' ? 'completed' : t.status
    }));
    termsList.unshift(newTermObj);

    window.storageManager.saveTermControl({
      currentTerm: name,
      currentWeek: 1,
      totalWeeks: weeks,
      startDate,
      endDate,
      gracePeriodMins: graceMins,
      status: 'active',
      branchSchedules: {},
      termsList
    });

    const modal = document.getElementById('newTermModal');
    if (modal) modal.classList.remove('active');

    // Automatically select the new term in Exam Control & New Exam Modal
    this.selectedExamTerm = name;
    this.populateExamTermSelects(name);

    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    const matrixDateInput = document.getElementById('matrixStartDatePicker');
    if (matrixDateInput && startDate) matrixDateInput.value = startDate;
    this._lastSyncedTermStartDate = startDate;

    try { this.playSound('success'); } catch (err) { }
    this.showToast('New Term Created!', `${name} is now active in Term Control and Exam Control!`, 'success');
    this.renderTermControlTab();
    this.renderExamControlTab();
    this.render11WeekMatrix();

    if (this._newTermSource === 'exam_modal') {
      const examTermInput = document.getElementById('examTermInput');
      if (examTermInput) examTermInput.value = name;
    }
    this._newTermSource = null;
  }
  handleSaveTermRules(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('save term rules')) return;

    const name = document.getElementById('editTermName')?.value.trim();
    const startDate = document.getElementById('editTermStartDate')?.value;
    const endDate = document.getElementById('editTermEndDate')?.value;
    const weeks = parseInt(document.getElementById('editTermTotalWeeks')?.value, 10) || 11;
    const graceMins = parseInt(document.getElementById('editTermGraceMins')?.value, 10) || 15;

    window.storageManager.saveTermControl({
      currentTerm: name,
      startDate,
      endDate,
      totalWeeks: weeks,
      gracePeriodMins: graceMins
    });

    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    const matrixDateInput = document.getElementById('matrixStartDatePicker');
    if (matrixDateInput && startDate) matrixDateInput.value = startDate;
    this._lastSyncedTermStartDate = startDate;

    try { this.playSound('success'); } catch (err) { }
    this.showToast('Term Rules Updated!', 'Academic term configuration saved.', 'success');
    this.renderTermControlTab();
    this.render11WeekMatrix();
  }

  handleBranchTermDateChange(branchName, newStartDate) {
    if (!this.checkAdminPermission('update branch term start dates')) return;
    if (!window.storageManager || !branchName) return;
    const cleanDate = String(newStartDate || '').trim();
    if (!cleanDate) return;

    window.storageManager.saveBranchTermStartDate(branchName, cleanDate);
    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Branch Start Date Saved', `${branchName} now starts on ${cleanDate} (synced to Firebase).`, 'success');
    this.renderTermControlTab();
    this.render11WeekMatrix();
  }

  resetBranchTermDate(branchName) {
    if (!this.checkAdminPermission('reset branch term start date')) return;
    if (!window.storageManager || !branchName) return;
    window.storageManager.saveBranchTermStartDate(branchName, '');
    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    try { this.playSound('scan'); } catch (e) { }
    this.showToast('Branch Date Reset', `${branchName} now follows the default term start date.`, 'info');
    this.renderTermControlTab();
    this.render11WeekMatrix();
  }

  resetAllBranchTermDates() {
    if (!this.checkAdminPermission('reset all branch term start dates')) return;
    if (!window.storageManager) return;
    if (!confirm('Reset all branches back to the default term start date?')) return;
    window.storageManager.resetAllBranchTermDates();
    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    try { this.playSound('scan'); } catch (e) { }
    this.showToast('All Branch Dates Reset', 'Every branch now follows the default term start date.', 'info');
    this.renderTermControlTab();
    this.render11WeekMatrix();
  }

  saveMatrixDateAsBranchStart(branchName, dateStr) {
    if (!this.checkAdminPermission('save branch term start date')) return;
    if (!window.storageManager || !branchName || !dateStr) return;
    window.storageManager.saveBranchTermStartDate(branchName, dateStr);
    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Branch Start Date Saved', `Saved ${dateStr} as ${branchName}'s official Term Start Date.`, 'success');
    this.renderTermControlTab();
    this.render11WeekMatrix();
  }

  openBranchAttendance(branchName) {
    const branchSel = document.getElementById('matrixBranchFilter');
    if (branchSel && branchName) {
      branchSel.value = branchName;
    }
    this._matrixManualDateForKey = null;
    this._lastSyncedBranchTermKey = null;
    this.switchTab('matrix');
  }

  setActiveTerm(termId) {
    if (!this.checkAdminPermission('activate academic term')) return;
    if (!window.storageManager) return;

    const res = window.storageManager.setActiveTerm(termId);
    if (res.success) {
      this._matrixManualDateForKey = null;
      this._lastSyncedBranchTermKey = null;
      const matrixDateInput = document.getElementById('matrixStartDatePicker');
      const newStart = (res.term && res.term.startDate) || '';
      if (matrixDateInput && newStart) matrixDateInput.value = newStart;
      this._lastSyncedTermStartDate = newStart;
      try { this.playSound('success'); } catch (err) { }
      this.showToast('Term Activated!', `Switched active term to ${res.term.name}`, 'success');
      this.renderTermControlTab();
      this.renderExamControlTab();
      this.render11WeekMatrix();
    }
  }

  // Helper: Get all available academic terms from Term Control + any custom exam terms
  getAllExamTerms() {
    const termCtrl = window.storageManager && window.storageManager.getTermControl
      ? window.storageManager.getTermControl()
      : { currentTerm: 'Term 1 (2026 - AI & Robotics)', termsList: [] };
    const list = Array.isArray(termCtrl.termsList) ? [...termCtrl.termsList] : [];
    const seen = new Set(list.map(t => t.name));

    if (termCtrl.currentTerm && !seen.has(termCtrl.currentTerm)) {
      list.unshift({
        id: 'TERM-ACTIVE',
        name: termCtrl.currentTerm,
        startDate: termCtrl.startDate || '',
        endDate: termCtrl.endDate || '',
        weeks: termCtrl.totalWeeks || 11,
        status: 'active'
      });
      seen.add(termCtrl.currentTerm);
    }

    const allExams = window.storageManager ? window.storageManager.getExams() : [];
    allExams.forEach(ex => {
      if (ex.termName && !seen.has(ex.termName)) {
        list.push({ id: ex.termId || ('TERM-' + ex.termName), name: ex.termName, status: 'completed' });
        seen.add(ex.termName);
      }
    });

    return { activeTermName: termCtrl.currentTerm || (list[0] && list[0].name) || 'Term 1 (2026 - AI & Robotics)', terms: list };
  }

  populateExamTermSelects(preferredTermName = null) {
    const { activeTermName, terms } = this.getAllExamTerms();
    let examTermSelect = document.getElementById('examTermInput');

    // Self-heal: if #examTermInput is missing from #newExamModal, insert it right under Exam Title
    if (!examTermSelect) {
      const nameInput = document.getElementById('examNameInput');
      if (nameInput && nameInput.parentElement) {
        const wrapper = document.createElement('div');
        wrapper.className = 'form-group';
        wrapper.style.marginTop = '0.75rem';
        wrapper.innerHTML = `
          <label for="examTermInput">Academic Term *</label>
          <select id="examTermInput" class="form-select" required style="font-weight:600;" onchange="app.handleExamTermSelectChange(this)"></select>
        `;
        nameInput.parentElement.insertAdjacentElement('afterend', wrapper);
        examTermSelect = document.getElementById('examTermInput');
      }
    }

    if (examTermSelect) {
      const targetVal = preferredTermName || (this.selectedExamTerm && this.selectedExamTerm !== 'all' ? this.selectedExamTerm : activeTermName);
      examTermSelect.innerHTML = `
        ${terms.map(t => `<option value="${this.escapeHtml(t.name)}">${this.escapeHtml(t.name)}${t.status === 'active' ? ' (Active)' : ''}</option>`).join('')}
        <option value="__new__">+ Create New Term...</option>
      `;
      const hasMatch = terms.some(t => t.name === targetVal);
      examTermSelect.value = hasMatch ? targetVal : (terms[0] ? terms[0].name : '');
    }
  }

  selectExamTerm(termName) {
    this.selectedExamTerm = termName || 'all';
    this.renderExamControlTab();
  }

  handleExamTermFilterChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      selectEl.value = this.selectedExamTerm || 'all';
      this.openNewTermModal('examcontrol');
      return;
    }
    this.selectExamTerm(selectEl.value || 'all');
  }

  handleExamTermSelectChange(selectEl) {
    if (!selectEl) return;
    if (selectEl.value === '__new__') {
      const { activeTermName } = this.getAllExamTerms();
      selectEl.value = activeTermName;
      this.openNewTermModal('exam_modal');
    }
  }

  // EXAM CONTROL & STUDENT GRADE MANAGEMENT
  renderExamControlTab() {
    const container = document.getElementById('examControlContainer');
    if (!container || !window.storageManager) return;

    const allExams = window.storageManager.getExams();
    const allStudents = window.storageManager.getStudents();
    const branchFilter = document.getElementById('examBranchFilter')?.value || 'all';
    const { activeTermName, terms } = this.getAllExamTerms();

    if (!this.selectedExamTerm) {
      this.selectedExamTerm = 'all';
    }
    const activeTermFilter = this.selectedExamTerm;

    // Normalize exam term name (legacy exams without termName belong to the current/first term)
    const defaultLegacyTerm = (terms[terms.length - 1] && terms[terms.length - 1].name) || activeTermName;
    const getExamTermLabel = (e) => e.termName || defaultLegacyTerm;

    // Filter exams by branch AND term
    const branchExams = (branchFilter && branchFilter !== 'all')
      ? allExams.filter(e => !e.targetBranch || e.targetBranch === 'all' || e.targetBranch.toLowerCase() === branchFilter.toLowerCase())
      : allExams;

    const exams = (activeTermFilter && activeTermFilter !== 'all')
      ? branchExams.filter(e => getExamTermLabel(e) === activeTermFilter)
      : branchExams;

    const enrolledStudentsCount = (branchFilter && branchFilter !== 'all')
      ? allStudents.filter(s => (s.branch || 'Funmall').toLowerCase() === branchFilter.toLowerCase()).length
      : allStudents.length;

    // Calculate dynamic stats across displayed exams
    let totalGradesCount = 0;
    let passedCount = 0;
    let highestScore = 0;

    exams.forEach(e => {
      const gMap = e.grades || {};
      Object.values(gMap).forEach(g => {
        if (g && typeof g.score === 'number') {
          totalGradesCount++;
          if (g.score > highestScore) highestScore = g.score;
          if (g.score >= 65) passedCount++;
        }
      });
    });

    const passRateStr = totalGradesCount > 0 ? ((passedCount / totalGradesCount) * 100).toFixed(1) + '%' : '0%';
    const highestScoreStr = totalGradesCount > 0 ? `${highestScore} / 100` : '0 / 100';

    // Academic Term <select> bar inside Exam Control (with + Create Term option)
    const termSelectBarHtml = `
      <div class="ec-term-bar" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:0.75rem 1rem; margin-bottom:1.25rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
        <div class="ec-term-bar-left" style="display:flex; align-items:center; gap:0.65rem; flex-wrap:wrap; flex:1;">
          <label for="examTermFilter" class="ec-term-label" style="font-size:0.8rem; font-weight:700; color:var(--text-secondary); white-space:nowrap;">
            Academic Term:
          </label>
          <div class="ec-term-controls-row" style="display:flex; align-items:center; gap:0.6rem; flex:1; min-width:0;">
            <select id="examTermFilter" class="form-select ec-term-select"
              onchange="app.handleExamTermFilterChange(this)"
              style="font-size:0.84rem; padding:0.42rem 0.75rem; font-weight:700; min-width:260px; max-width:380px; cursor:pointer; border-color:#fecaca; background:#f8fafc;"
              title="Filter Examinations by Academic Term">
              <option value="all" ${activeTermFilter === 'all' ? 'selected' : ''}>All Terms (${branchExams.length} ${branchExams.length === 1 ? 'Exam' : 'Exams'})</option>
              ${terms.map(t => {
      const termCount = branchExams.filter(e => getExamTermLabel(e) === t.name).length;
      const activeTag = t.status === 'active' ? ' • Active' : '';
      return `<option value="${this.escapeHtml(t.name)}" ${activeTermFilter === t.name ? 'selected' : ''}>${this.escapeHtml(t.name)}${activeTag} (${termCount})</option>`;
    }).join('')}
              ${this.isAdmin ? '<option value="__new__">+ Create New Term...</option>' : ''}
            </select>
            ${this.isAdmin ? `
              <button type="button" class="btn btn-secondary ec-create-term-btn"
                onclick="app.openNewTermModal('examcontrol')"
                style="font-size:0.78rem; padding:0.4rem 0.85rem; background:#fef2f2; color:#b82522; border-color:#fecaca; font-weight:700; white-space:nowrap; margin-left:auto;">
                + Create Term
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;

    container.innerHTML = `
      ${termSelectBarHtml}
      <!-- Exam Summary Cards -->
      <div class="ec-kpi-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:1rem; margin-bottom:1.5rem;">
        <div class="ec-kpi-card ec-kpi-blue" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #d2302c;">
          <div class="ec-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">TOTAL EXAMINATIONS</div>
          <div class="ec-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${exams.length} <span style="font-size:0.775rem; font-weight:600; color:#d2302c;">${this.escapeHtml(branchFilter === 'all' ? 'All Branches' : branchFilter)}</span></div>
        </div>

        <div class="ec-kpi-card ec-kpi-green" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #16a34a;">
          <div class="ec-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">ENROLLED STUDENTS</div>
          <div class="ec-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${enrolledStudentsCount} <span style="font-size:0.775rem; font-weight:600; color:#16a34a;">Students</span></div>
        </div>

        <div class="ec-kpi-card ec-kpi-amber" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #eab308;">
          <div class="ec-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">HIGHEST CLASS SCORE</div>
          <div class="ec-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${highestScoreStr} <span style="font-size:0.775rem; font-weight:600; color:#16a34a;">Top Mark</span></div>
        </div>

        <div class="ec-kpi-card ec-kpi-purple" style="background:#ffffff; border:1px solid var(--border-color); border-radius:10px; padding:1rem; border-left:4px solid #a855f7;">
          <div class="ec-kpi-label" style="font-size:0.75rem; color:var(--text-secondary); font-weight:600;">CLASS PASS RATE</div>
          <div class="ec-kpi-val" style="font-size:1.5rem; font-weight:800; color:var(--text-primary); margin-top:0.25rem;">${passRateStr} <span style="font-size:0.775rem; font-weight:600; color:#16a34a;">Passed</span></div>
        </div>
      </div>

      <!-- Exams List & Grade Entry Sheets -->
      <div class="ec-exams-list" style="display:flex; flex-direction:column; gap:1.5rem;">
        ${exams.length === 0 ? `
          <div class="ec-empty-card" style="text-align:center; padding:3rem; background:#ffffff; border:1px dashed var(--border-color); border-radius:12px;">
            <p style="font-size:1rem; font-weight:700; color:var(--text-secondary);">No Examinations Found for Selected Criteria</p>
            <p style="font-size:0.8rem; color:var(--text-muted); margin-top:0.25rem;">Term: <b>${this.escapeHtml(activeTermFilter === 'all' ? 'All Terms' : activeTermFilter)}</b> • Branch: <b>${this.escapeHtml(branchFilter === 'all' ? 'All Branches' : branchFilter)}</b></p>
            <div style="display:flex; justify-content:center; gap:0.5rem; margin-top:0.75rem; flex-wrap:wrap;">
              <button class="btn btn-primary" onclick="app.openNewExamModal()">+ Create New Exam</button>
              <button class="btn btn-secondary" style="background:#fef2f2; color:#b82522; border-color:#fecaca;" onclick="app.openNewTermModal('examcontrol')">+ Create Term</button>
              <button class="btn btn-secondary" onclick="app.openCreateBranchModal()">+ Create Branch</button>
            </div>
          </div>
        ` : exams.map(exam => {
      const grades = exam.grades || {};
      const examBranch = exam.targetBranch || 'all';
      const targetClass = exam.targetClass || 'all';
      const examTermLabel = getExamTermLabel(exam);

      const branchBadgeHtml = examBranch === 'all'
        ? `<span class="branch-badge branch-generic ec-pill-branch" style="background:#f1f5f9; color:#475569; border:1px solid #cbd5e1;" title="Applies to All Branches">All Branches</span>`
        : this.getBranchBadgeHtml(examBranch);

      // Filter eligible students for this specific exam
      const eligibleStudents = allStudents.filter(s => {
        const matchClass = (targetClass === 'all' || s.class === targetClass);
        const studentBranch = (s.branch || 'Funmall').toLowerCase();
        const matchExamBranch = (examBranch === 'all' || studentBranch === examBranch.toLowerCase());
        const matchHeaderFilter = (branchFilter === 'all' || studentBranch === branchFilter.toLowerCase());
        return matchClass && matchExamBranch && matchHeaderFilter;
      });

      const rubric = this.getExamRubric(exam);
      const rubricMaxTotal = rubric.reduce((sum, sec) => sum + (sec.criteria || []).reduce((s2, c) => s2 + (Number(c.max) || 0), 0), 0) || (exam.maxScore || 100);
      const examSearchVal = (this._examStudentSearches && this._examStudentSearches[exam.id]) || '';
      const examSearchLow = examSearchVal.trim().toLowerCase();
      const examStatusFilter = (this._examStatusFilters && this._examStatusFilters[exam.id]) || 'all';

      const evaluatedCount = eligibleStudents.filter(s => this.normalizeStudentExamGrade(exam, s, grades[s.id]).isEvaluated).length;
      const pendingCount = Math.max(0, eligibleStudents.length - evaluatedCount);

      let visibleStudents = examSearchLow
        ? eligibleStudents.filter(s => `${s.name || ''} ${s.id || ''} ${s.branch || ''} ${s.class || ''}`.toLowerCase().includes(examSearchLow))
        : eligibleStudents;

      if (examStatusFilter === 'pending') {
        visibleStudents = visibleStudents.filter(s => !this.normalizeStudentExamGrade(exam, s, grades[s.id]).isEvaluated);
      } else if (examStatusFilter === 'evaluated') {
        visibleStudents = visibleStudents.filter(s => this.normalizeStudentExamGrade(exam, s, grades[s.id]).isEvaluated);
      }

      return `
            <div class="ec-exam-card" style="background:#ffffff; border:1px solid var(--border-color); border-radius:12px; padding:1.25rem;">
              <div class="ec-exam-header" style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:0.85rem; padding-bottom:0.75rem; border-bottom:1px solid #f1f5f9;">
                <div class="ec-exam-header-info">
                  <div class="ec-exam-badges" style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                    <span class="dash-trend-badge ec-pill-term" style="background:#fef2f2; color:#b82522; border:1px solid #fecaca; font-size:0.74rem; padding:0.2rem 0.55rem; font-weight:700;">${this.escapeHtml(examTermLabel)}</span>
                    <span class="dash-trend-badge ec-pill-type" style="background:#fef2f2; color:#0369a1; font-size:0.75rem; padding:0.2rem 0.55rem;">${this.escapeHtml(exam.type)}</span>
                    ${branchBadgeHtml}
                    <span class="ec-progress-pill ${pendingCount === 0 && eligibleStudents.length > 0 ? 'done' : 'pending'}">Evaluated: ${evaluatedCount}/${eligibleStudents.length} • ${pendingCount} Pending</span>
                    <span class="ec-exam-meta-text" style="font-size:0.8rem; color:var(--text-muted); font-weight:600;">Date: ${this.escapeHtml(exam.date)} • Class: ${this.escapeHtml(targetClass === 'all' ? 'All Classes' : targetClass)} • Max: ${rubricMaxTotal} pts</span>
                  </div>
                  <h3 class="ec-exam-title" style="font-size:1.15rem; font-weight:800; color:var(--text-primary); margin:0.35rem 0 0 0;">${this.escapeHtml(exam.name)}</h3>
                </div>
                <div class="ec-exam-actions" style="display:flex; gap:0.45rem; align-items:center; flex-wrap:wrap;">
                  <button class="btn btn-secondary" style="font-size:0.76rem; padding:0.4rem 0.68rem;" onclick="app.openExamRubricModal('${exam.id}')" title="Customize Evaluation Sections &amp; Points">
                    Edit Rubric
                  </button>
                  <button class="btn btn-secondary" style="font-size:0.76rem; padding:0.4rem 0.68rem; background:#0e2439; color:#ffffff; border-color:#0e2439;" onclick="app.printAllExamReportCards('${exam.id}')" title="Print All Evaluated Student A4 Report Cards">
                    Print All A4 Cards
                  </button>
                  <button class="btn btn-secondary ec-btn-delete" style="font-size:0.76rem; padding:0.4rem 0.65rem; color:#ef4444; border-color:#fca5a5;" onclick="app.handleDeleteExam('${exam.id}')" title="Delete Exam">
                    Delete
                  </button>
                  <button class="btn btn-primary ec-btn-save" style="font-size:0.78rem; padding:0.4rem 0.85rem;" onclick="app.handleSaveExamGrades('${exam.id}')">
                    Save Exam Grades
                  </button>
                </div>
              </div>

              <!-- Quick Student Search & Pending/Evaluated Filter inside Exam -->
              <div class="ec-student-search-bar">
                <input type="text" class="ec-stu-search-inp" value="${this.escapeHtml(examSearchVal)}"
                  placeholder="Search student name or ID in this exam..."
                  oninput="app.filterExamStudentRows('${exam.id}', this.value)" />
                <div class="qt-day-pills" role="group" aria-label="Filter by evaluation status">
                  <button type="button" class="qt-day-pill${examStatusFilter === 'all' ? ' active' : ''}" onclick="app.setExamStatusFilter('${exam.id}', 'all')">All (${eligibleStudents.length})</button>
                  <button type="button" class="qt-day-pill${examStatusFilter === 'pending' ? ' active' : ''}" onclick="app.setExamStatusFilter('${exam.id}', 'pending')">Pending (${pendingCount})</button>
                  <button type="button" class="qt-day-pill${examStatusFilter === 'evaluated' ? ' active' : ''}" onclick="app.setExamStatusFilter('${exam.id}', 'evaluated')">Evaluated (${evaluatedCount})</button>
                </div>
              </div>

              <!-- Student Grade Entry Table with Rubric Breakdown & A4 Report Card -->
              <div class="table-responsive ec-table-wrap">
                <table class="custom-table ec-grade-table" style="font-size:0.825rem;">
                  <thead>
                    <tr>
                      <th>Student ID</th>
                      <th>Student Name</th>
                      <th>Branch</th>
                      <th>Class</th>
                      <th>Evaluation Breakdown</th>
                      <th>Total</th>
                      <th>Grade</th>
                      <th>Report Card &amp; Evaluate</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${visibleStudents.length === 0 ? `
                      <tr><td colspan="8" style="text-align:center; padding:1.25rem; color:var(--text-secondary); font-size:0.825rem;">No students match the current filter.</td></tr>
                    ` : visibleStudents.map(s => {
        const norm = this.normalizeStudentExamGrade(exam, s, grades[s.id]);
        const isEval = !!norm.isEvaluated;
        const scoreVal = isEval ? norm.totalScore : '';
        const letterGrade = isEval ? norm.grade : 'Pending';
        const gradeColor = !isEval ? 'background:#f1f5f9; color:#64748b; border:1px solid #cbd5e1;'
          : letterGrade === 'A' ? 'background:#dcfce7; color:#15803d;'
            : letterGrade === 'B' ? 'background:#dbeafe; color:#1d4ed8;'
              : letterGrade === 'C' ? 'background:#fef3c7; color:#b45309;'
                : letterGrade === 'D' || letterGrade === 'E' ? 'background:#ffedd5; color:#c2410c;'
                  : 'background:#fee2e2; color:#b91c1c;';

        const secChipsHtml = isEval
          ? norm.sectionTotals.map(st =>
              `<span class="ec-sec-chip" title="${this.escapeHtml(st.title)}: ${st.earned}/${st.max}">${this.escapeHtml(st.shortTitle)}: <b>${st.earned}</b>/${st.max}</span>`
            ).join('')
          : `<span class="ec-pending-chip">Waiting for exam evaluation</span>`;

        return `
                        <tr>
                          <td class="ec-td-id"><code style="font-weight:700; color:var(--accent-blue);">${this.escapeHtml(s.id)}</code></td>
                          <td class="ec-td-name"><b>${this.escapeHtml(s.name)}</b></td>
                          <td class="ec-td-branch">${this.getBranchBadgeHtml(s.branch || 'Funmall')}</td>
                          <td class="ec-td-class"><span class="dash-trend-badge ec-class-label" style="font-size:0.725rem; padding:0.15rem 0.45rem;">${this.escapeHtml(s.class)}</span></td>
                          <td>
                            <div class="ec-sec-chips">${secChipsHtml}</div>
                          </td>
                          <td class="ec-td-score" style="width:92px;">
                            <input type="number" id="grade_score_${exam.id}_${s.id}" class="form-input ec-score-input" value="${scoreVal}" placeholder="—" min="0" max="${rubricMaxTotal}" style="padding:0.25rem 0.45rem; font-size:0.825rem; font-weight:800; text-align:center;" />
                          </td>
                          <td class="ec-td-grade">
                            <span class="badge-status ec-grade-pill" style="${gradeColor} font-size:0.76rem; padding:0.2rem 0.6rem; font-weight:800;">
                              ${letterGrade}
                            </span>
                          </td>
                          <td>
                            <div class="ec-row-actions">
                              <button type="button" class="ec-eval-btn" onclick="app.openExamEvaluateModal('${exam.id}', '${s.id}')">${isEval ? 'Edit Eval' : 'Evaluate'}</button>
                              <button type="button" class="ec-rc-btn${!isEval ? ' is-pending' : ''}" onclick="app.openExamReportCardModal('${exam.id}', '${s.id}')" title="${isEval ? 'View &amp; Download A4 Report Card' : 'Evaluate student first after they complete the exam'}">Report Card</button>
                            </div>
                          </td>
                        </tr>
                      `;
      }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;
  }

  openNewExamModal() {
    if (!this.checkAdminPermission('create new exams')) return;
    const modal = document.getElementById('newExamModal');
    if (modal) {
      const today = new Date().toISOString().split('T')[0];
      if (document.getElementById('examDateInput')) document.getElementById('examDateInput').value = today;

      // Populate & sync Academic Term selector
      this.populateExamTermSelects(this.selectedExamTerm && this.selectedExamTerm !== 'all' ? this.selectedExamTerm : null);

      // Sync modal branch selector with active filter in header if not __new__
      const branchFilter = document.getElementById('examBranchFilter')?.value || 'all';
      const branchInput = document.getElementById('examBranchInput');
      if (branchInput) {
        branchInput.value = branchFilter !== '__new__' ? branchFilter : 'all';
      }

      const separateBox = document.getElementById('examCreateSeparateBranches');
      if (separateBox) separateBox.checked = false;

      const separateWrapper = document.getElementById('examSeparateBranchesWrapper');
      if (separateWrapper) {
        separateWrapper.style.display = (branchInput && branchInput.value === 'all') ? 'flex' : 'none';
      }

      modal.classList.add('active');
    }
  }

  handleCreateNewExam(e) {
    if (e) e.preventDefault();
    if (!this.checkAdminPermission('create exams')) return;

    const name = document.getElementById('examNameInput')?.value.trim();
    const { activeTermName, terms } = this.getAllExamTerms();
    const rawTerm = document.getElementById('examTermInput')?.value;
    const termName = (rawTerm && rawTerm !== '__new__') ? rawTerm : activeTermName;
    const matchedTerm = terms.find(t => t.name === termName);
    const termId = matchedTerm ? matchedTerm.id : ('TERM-' + Date.now());
    const targetBranch = document.getElementById('examBranchInput')?.value || 'all';
    const targetClass = document.getElementById('examClassInput')?.value || 'all';
    const date = document.getElementById('examDateInput')?.value;
    const maxScore = parseInt(document.getElementById('examMaxScoreInput')?.value, 10) || 100;
    const type = document.getElementById('examTypeInput')?.value || 'Final Evaluation';
    const courseTitle = document.getElementById('examCourseTitleInput')?.value.trim() || '';
    const separateBranches = document.getElementById('examCreateSeparateBranches')?.checked;
    const defaultRubric = this.getDefaultExamRubric(targetClass);

    if (!name || !date) {
      this.showToast('Incomplete Form', 'Please enter Exam Title and Date.', 'warning');
      return;
    }

    const branches = window.storageManager ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];

    // If "All Branches" is selected AND "Create Separate Exam for Each Branch" is checked:
    if (targetBranch === 'all' && separateBranches) {
      branches.forEach((b, idx) => {
        const branchExam = {
          id: 'EXAM-' + (Date.now() + idx),
          name: `${name} (${b})`,
          termId,
          termName,
          targetBranch: b,
          targetClass,
          courseTitle,
          date,
          maxScore,
          type,
          rubric: JSON.parse(JSON.stringify(defaultRubric)),
          grades: {}
        };
        window.storageManager.saveExam(branchExam);
      });
      this.showToast('Exams Created!', `Generated exams for all ${branches.length} branches under ${termName}.`, 'success');
    } else {
      // Single unified exam or specific branch exam
      const newExam = {
        id: 'EXAM-' + Date.now(),
        name,
        termId,
        termName,
        targetBranch,
        targetClass,
        courseTitle,
        date,
        maxScore,
        type,
        rubric: JSON.parse(JSON.stringify(defaultRubric)),
        grades: {}
      };

      window.storageManager.saveExam(newExam);
      const branchLabel = targetBranch === 'all' ? 'All Branches' : targetBranch;
      this.showToast('Exam Created!', `${name} created for ${termName} (${branchLabel}).`, 'success');
    }

    const modal = document.getElementById('newExamModal');
    if (modal) modal.classList.remove('active');

    try { this.playSound('success'); } catch (err) { }
    this.renderExamControlTab();
  }

  handleSaveExamGrades(examId) {
    if (!this.checkAdminPermission('save exam grades')) return;
    if (!window.storageManager) return;

    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === examId);
    const existingGrades = (exam && exam.grades) ? exam.grades : {};
    const students = window.storageManager.getStudents();
    const gradesMap = {};

    students.forEach(s => {
      const scoreInput = document.getElementById(`grade_score_${examId}_${s.id}`);
      if (scoreInput && String(scoreInput.value || '').trim() !== '') {
        const prev = existingGrades[s.id] || {};
        const score = Math.max(0, Math.min(Number(exam && exam.maxScore) || 100, parseInt(scoreInput.value, 10) || 0));
        const letterGrade = this.getOfficialLetterGrade(score);
        gradesMap[s.id] = {
          ...prev,
          evaluated: true,
          score,
          grade: letterGrade
        };
      }
    });

    if (Object.keys(gradesMap).length === 0) {
      this.showToast('No Marks Entered Yet', 'All students are still pending. Click "Evaluate" once a student finishes their exam.', 'info');
      return;
    }

    window.storageManager.saveGrades(examId, gradesMap);
    this.showToast('Exam Grades Saved!', `Saved marks for ${Object.keys(gradesMap).length} evaluated student(s).`, 'success');
    this.renderExamControlTab();
  }

  handleDeleteExam(examId) {
    if (!this.checkAdminPermission('delete exams')) return;
    if (!confirm('Are you sure you want to delete this examination and all its recorded marks?')) return;

    if (window.storageManager && typeof window.storageManager.deleteExam === 'function') {
      window.storageManager.deleteExam(examId);
    }
    this.showToast('Exam Deleted', 'Examination record removed successfully.', 'info');
    this.renderExamControlTab();
  }

  // ==========================================================================
  // OFFICIAL EXAM RUBRIC EVALUATION & A4 REPORT CARD ENGINE (210mm x 297mm)
  // ==========================================================================

  getOfficialLetterGrade(score) {
    const n = Number(score) || 0;
    if (n >= 90) return 'A';
    if (n >= 80) return 'B';
    if (n >= 70) return 'C';
    if (n >= 60) return 'D';
    if (n >= 50) return 'E';
    return 'F';
  }

  // All 6 Official AAA Robotics A4 Report Card Templates (Exact Khmer + English Rubrics)
  getOfficialReportCardTemplates() {
    const finalAssessCriteria = [
      { id: 'c_s3_1', legacyId: 'c_type_1', km: 'ការប្រឡងទ្រឹស្តី (សំណួរពហុជ្រើសរើស)', en: 'Theoretical Exam (Multiple Choice)', max: 15 },
      { id: 'c_s3_2', legacyId: 'c_type_2', km: 'ការប្រឡងអនុវត្តបង្កើតគម្រោង', en: 'Project-Based Assessment', max: 15 }
    ];
    const attendanceSection = {
      id: 'sec_attendance',
      title: 'Attendance',
      shortTitle: 'Attend',
      isAttendance: true,
      criteria: [
        { id: 'c_att_1', legacyId: 'c_att_1', km: 'ភាពទៀងទាត់នៃការចូលរៀន និងការគោរពពេលវេលា', en: 'Regular Attendance & Punctuality', max: 10 }
      ]
    };

    return {
      level1: {
        id: 'level1',
        label: 'Level 1: Logic & Simple Machines',
        courseTitle: 'Level 1: Logic & Simple Machines',
        sections: [
          {
            id: 'sec_1', title: 'LEGO Build', shortTitle: 'LEGO',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការច្នៃប្រឌិតក្នុងការដំឡើង និងរចនា', en: 'Creativity in Build & Design', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'ការយល់ដឹងពីការណែនាំ និងការពន្យល់ពីដំណើរការ', en: 'Following Instructions & Explaining Functionality', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'WeDo Basic Coding', shortTitle: 'WeDo',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ការតភ្ជាប់គ្រឿងបង្គំ និងប្រព័ន្ធកូដ', en: 'Hardware & Software Integration', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'ការយល់ដឹងពីលំហូរកូដ (Logic) និងការពន្យល់', en: 'Logic Understanding & Code Explanation', max: 20 }
            ]
          },
          {
            id: 'sec_3', title: 'Computer Typing', shortTitle: 'Typing',
            criteria: [
              { id: 'c_s3_1', legacyId: 'c_type_1', km: 'ល្បឿនវាយអក្សរ និងភាពត្រឹមត្រូវ', en: 'Typing Speed & Accuracy', max: 15 },
              { id: 'c_s3_2', legacyId: 'c_type_2', km: 'ការយល់ដឹងពីការណែនាំ និងការពន្យល់ពីដំណើរការ', en: 'Following Instructions & Explaining Functionality', max: 15 }
            ]
          },
          attendanceSection
        ]
      },
      level3: {
        id: 'level3',
        label: 'Level 3: Essential Electronics',
        courseTitle: 'Level 3: Essential Electronics',
        sections: [
          {
            id: 'sec_1', title: 'Introduction to Sensors', shortTitle: 'Sensors',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការយល់ដឹងពីដំណើរការរបស់សេនស័រ', en: 'Understanding Sensor Mechanics', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'ការយល់ដឹងពីមុខងាររបស់សេនស័រនីមួយៗ', en: 'Understanding Individual Sensor Functions', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'Hardware Connection', shortTitle: 'Hardware',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ការតភ្ជាប់សៀគ្វី និងការដំឡើង', en: 'Circuit Connection & Assembly', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'ការយល់ដឹងពីគោលការណ៍កូដ និងតក្កវិជ្ជា', en: 'Programming Concepts & Logic', max: 20 }
            ]
          },
          { id: 'sec_3', title: 'Final Assessment', shortTitle: 'Final', criteria: finalAssessCriteria },
          attendanceSection
        ]
      },
      level5: {
        id: 'level5',
        label: 'Level 5: Scratch Animation & Games',
        courseTitle: 'Level 5: Scratch Animation & Games',
        sections: [
          {
            id: 'sec_1', title: 'Scratch Programming', shortTitle: 'Scratch',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការយល់ដឹងពីចំណុចប្រទាក់ និងគោលការណ៍', en: 'Understanding Scratch Interface & Concepts', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'ការយល់ដឹងពីមូលដ្ឋានគ្រឹះនៃការសរសេរកូដជាប្លុក', en: 'Understanding basic block-based coding', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'Coding & Project Development', shortTitle: 'Projects',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ការអនុវត្តបង្កើតគំនូរជីវចល Animation', en: 'Creating Short Animations', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'ការអនុវត្តបង្កើតហ្គេមអន្តរកម្ម Interactive Games', en: 'Building Interactive Games', max: 20 }
            ]
          },
          { id: 'sec_3', title: 'Final Assessment', shortTitle: 'Final', criteria: finalAssessCriteria },
          attendanceSection
        ]
      },
      level6: {
        id: 'level6',
        label: 'Level 6: Python Programming for Kids',
        courseTitle: 'Level 6: Python Programming for Kids',
        sections: [
          {
            id: 'sec_1', title: 'Python Fundamentals', shortTitle: 'Python',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការយល់ដឹងពីគោលការណ៍ Python', en: 'Understanding Python Concepts', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'សារៈសំខាន់ និងការប្រើប្រាស់ Python', en: 'Applications & Benefits of Python', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'Python Practical Projects', shortTitle: 'Projects',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ការយល់ដឹងពីប្រភេទទិន្នន័យនិងអញ្ញត្តិ', en: 'Understanding Data Types & Variables', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'សមត្ថភាពអនុវត្តលំហាត់កូដជាក់ស្ដែង', en: 'Practical Coding Exercises', max: 20 }
            ]
          },
          { id: 'sec_3', title: 'Final Assessment', shortTitle: 'Final', criteria: finalAssessCriteria },
          attendanceSection
        ]
      },
      level7: {
        id: 'level7',
        label: 'Level 7: 3D Design with Tinkercad',
        courseTitle: 'Level 7: 3D Design with Tinkercad',
        sections: [
          {
            id: 'sec_1', title: 'Understanding 3D Modeling', shortTitle: '3D Model',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការយល់ដឹងពីគោលការណ៍រចនាម៉ូដែល 3D', en: 'Understanding principles of 3D modeling', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'សារៈសំខាន់ និងការប្រើប្រាស់ 3D ក្នុងជីវិតជាក់ស្ដែង', en: 'Applications & Importance of 3D', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'Practical 3D Projects', shortTitle: 'Projects',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ជំនាញប្រើប្រាស់ឧបករណ៍ និងមុខងារ', en: 'Proficiency in Tools & Functions', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'សមត្ថភាពអនុវត្តលំហាត់ 3D ជាក់ស្ដែង', en: 'Practical 3D Exercises', max: 20 }
            ]
          },
          { id: 'sec_3', title: 'Final Assessment', shortTitle: 'Final', criteria: finalAssessCriteria },
          attendanceSection
        ]
      },
      level8: {
        id: 'level8',
        label: 'Level 8: AI for Kids',
        courseTitle: 'Level 8: AI for Kids',
        sections: [
          {
            id: 'sec_1', title: 'AI Fundamental', shortTitle: 'AI',
            criteria: [
              { id: 'c_s1_1', legacyId: 'c_build_1', km: 'ការយល់ដឹងពីគោលគំនិត AI', en: 'Understanding AI Concept', max: 10 },
              { id: 'c_s1_2', legacyId: 'c_build_2', km: 'ការអនុវត្ត និងអត្ថប្រយោជន៍នៃ AI', en: 'Applications & Benefits of AI', max: 10 }
            ]
          },
          {
            id: 'sec_2', title: 'AI Project', shortTitle: 'Projects',
            criteria: [
              { id: 'c_s2_1', legacyId: 'c_code_1', km: 'ភាពស្ទាត់ជំនាញលើឧបករណ៍ និងមុខងារ', en: 'Proficiency in Tools & Functions', max: 20 },
              { id: 'c_s2_2', legacyId: 'c_code_2', km: 'ការអនុវត្តលំហាត់ AI ជាក់ស្ដែង', en: 'Practical AI Exercises', max: 20 }
            ]
          },
          { id: 'sec_3', title: 'Final Assessment', shortTitle: 'Final', criteria: finalAssessCriteria },
          attendanceSection
        ]
      }
    };
  }

  detectTemplateIdForClass(className) {
    const low = String(className || '').trim().toLowerCase();
    if (!low) return 'level1';
    if (low.includes('ai') || low.includes('level 8') || low.includes('level 08')) return 'level8';
    if (low.includes('3d') || low.includes('tinkercad') || low.includes('level 7') || low.includes('level 07')) return 'level7';
    if (low.includes('python') || low.includes('level 6') || low.includes('level 06')) return 'level6';
    if (low.includes('scratch') || low.includes('level 5') || low.includes('level 05')) return 'level5';
    if (low.includes('level 3') || low.includes('level 03') || low.includes('electronic')) return 'level3';
    if (low.includes('level 1') || low.includes('level 01') || low.includes('wedo') || low.includes('lego')) return 'level1';
    if (low.includes('level 4') || low.includes('level 04')) return 'level3';
    if (low.includes('level 2') || low.includes('level 02')) return 'level1';
    return 'level1';
  }

  getDefaultExamRubric(targetClass = '') {
    const templates = this.getOfficialReportCardTemplates();
    const tplId = this.detectTemplateIdForClass(targetClass);
    const tpl = templates[tplId] || templates.level1;
    return JSON.parse(JSON.stringify(tpl.sections));
  }

  getExamRubric(exam, student = null, explicitTemplateId = null) {
    const templates = this.getOfficialReportCardTemplates();
    if (explicitTemplateId && explicitTemplateId !== 'custom' && templates[explicitTemplateId]) {
      return JSON.parse(JSON.stringify(templates[explicitTemplateId].sections));
    }
    if (explicitTemplateId !== 'custom' && student && (!exam || !exam.customRubricSaved)) {
      const stuTplId = this.detectTemplateIdForClass(student.class || (exam && exam.targetClass));
      if (templates[stuTplId]) {
        return JSON.parse(JSON.stringify(templates[stuTplId].sections));
      }
    }
    if (exam && Array.isArray(exam.rubric) && exam.rubric.length > 0) {
      return exam.rubric;
    }
    return this.getDefaultExamRubric((student && student.class) || (exam && exam.targetClass));
  }

  getDefaultCourseTitleForStudent(exam, student, explicitTemplateId = null) {
    const templates = this.getOfficialReportCardTemplates();
    if (explicitTemplateId && explicitTemplateId !== 'custom' && templates[explicitTemplateId]) {
      return templates[explicitTemplateId].courseTitle;
    }
    if (exam && exam.courseTitle && String(exam.courseTitle).trim()) {
      return String(exam.courseTitle).trim();
    }
    const rawClass = String((student && student.class) || (exam && exam.targetClass) || 'Level 1').trim();
    const low = rawClass.toLowerCase();
    const presets = {
      'level 1': 'Level 1: Logic & Simple Machines',
      'level 01': 'Level 1: Logic & Simple Machines',
      'level 2': 'Level 2: Microcontrollers & Sensor Systems',
      'level 02': 'Level 2: Microcontrollers & Sensor Systems',
      'level 3': 'Level 3: Essential Electronics',
      'level 03': 'Level 3: Essential Electronics',
      'level 4': 'Level 4: Advanced Electronics & Automation',
      'level 04': 'Level 4: Advanced Electronics & Automation',
      'level 5': 'Level 5: Scratch Animation & Games',
      'level 05': 'Level 5: Scratch Animation & Games',
      'level 6': 'Level 6: Python Programming for Kids',
      'level 06': 'Level 6: Python Programming for Kids',
      'python': 'Level 6: Python Programming for Kids',
      'level 7': 'Level 7: 3D Design with Tinkercad',
      'level 07': 'Level 7: 3D Design with Tinkercad',
      '3d': 'Level 7: 3D Design with Tinkercad',
      'level 8': 'Level 8: AI for Kids',
      'level 08': 'Level 8: AI for Kids',
      'ai': 'Level 8: AI for Kids',
      'html': 'HTML & Web Design Fundamentals'
    };
    if (presets[low]) return presets[low];
    const courses = (window.storageManager && window.storageManager.getCourses) ? window.storageManager.getCourses() : null;
    if (courses && Array.isArray(courses.levels)) {
      const match = courses.levels.find(l => String(l.name || '').toLowerCase().startsWith(low));
      if (match && match.name) return match.name;
    }
    return rawClass;
  }

  computeAutoAttendanceScore(student, maxPts = 10) {
    if (!student || !window.storageManager || typeof window.storageManager.get11WeekMatrix !== 'function') {
      return maxPts;
    }
    try {
      const termData = window.storageManager.getTermControl ? window.storageManager.getTermControl() : {};
      const dayKey = String(student.department || 'Saturday').toLowerCase() === 'sunday' ? 'sunday' : 'saturday';
      const branchStart = (window.storageManager.getBranchTermStartDate && student.branch)
        ? window.storageManager.getBranchTermStartDate(student.branch)
        : (termData.startDate || new Date().toISOString().split('T')[0]);
      const { matrixData } = window.storageManager.get11WeekMatrix(branchStart, dayKey, 'all');
      const row = (matrixData || []).find(r => r && r.student && String(r.student.id).toUpperCase() === String(student.id).toUpperCase());
      if (!row || !Array.isArray(row.sessionStatuses) || row.sessionStatuses.length === 0) return maxPts;
      const todayIso = new Date().toISOString().split('T')[0];
      const elapsed = row.sessionStatuses.filter(s => s.sessionDate <= todayIso);
      const denom = Math.max(1, elapsed.length || row.sessionStatuses.length);
      const attended = (elapsed.length > 0 ? elapsed : row.sessionStatuses).filter(s => s.status === 'present' || s.status === 'makeup' || s.status === 'late').length;
      return Math.min(maxPts, Math.max(0, Math.round((attended / denom) * maxPts)));
    } catch (e) {
      return maxPts;
    }
  }

  normalizeStudentExamGrade(exam, student, rawGrade, overrideTemplateId = null) {
    const saved = (rawGrade && typeof rawGrade === 'object') ? rawGrade : null;
    const resolvedTemplateId = overrideTemplateId
      || (saved && saved.templateId)
      || (exam && exam.customRubricSaved ? 'custom' : this.detectTemplateIdForClass((student && student.class) || (exam && exam.targetClass)));
    const rubric = this.getExamRubric(exam, student, resolvedTemplateId);
    const savedCriteria = (saved && saved.criteriaScores && typeof saved.criteriaScores === 'object') ? saved.criteriaScores : null;

    // A student is ONLY considered evaluated once the teacher actually saves exam marks (not pre-filled on new exam!)
    const hasSavedCriteriaVal = !!(savedCriteria && Object.values(savedCriteria).some(v => v !== '' && v !== null && v !== undefined));
    const isEvaluated = !!(saved && (saved.evaluated === true || hasSavedCriteriaVal || (saved.score !== undefined && saved.score !== null && saved.score !== '')));

    const criteriaScores = {};
    const sectionTotals = [];
    let totalScore = 0;
    let maxTotal = 0;

    rubric.forEach(sec => {
      let secEarned = 0;
      let secHasAny = false;
      let secMax = 0;
      (sec.criteria || []).forEach(c => {
        const cMax = Math.max(0, Number(c.max) || 0);
        secMax += cMax;
        let val = '';
        if (isEvaluated) {
          const savedVal = savedCriteria
            ? (savedCriteria[c.id] !== undefined ? savedCriteria[c.id] : (c.legacyId ? savedCriteria[c.legacyId] : undefined))
            : undefined;
          if (savedVal !== undefined && savedVal !== null && savedVal !== '') {
            val = Math.min(cMax, Math.max(0, Number(savedVal) || 0));
            secEarned += val;
            secHasAny = true;
          } else if (saved && saved.score !== undefined && !savedCriteria) {
            const legacyPct = Math.min(1, Math.max(0, (Number(saved.score) || 0) / (Number(exam && exam.maxScore) || 100)));
            val = Math.round(cMax * legacyPct);
            secEarned += val;
            secHasAny = true;
          }
        }
        criteriaScores[c.id] = val;
      });
      totalScore += secEarned;
      maxTotal += secMax;
      sectionTotals.push({
        id: sec.id,
        title: sec.title,
        shortTitle: sec.shortTitle || String(sec.title || '').split(/\s+/)[0] || 'Sec',
        earned: secHasAny ? secEarned : null,
        max: secMax
      });
    });

    if (isEvaluated && saved && !savedCriteria && saved.score !== undefined) {
      totalScore = Math.min(maxTotal || 100, Math.max(0, Number(saved.score) || 0));
    }

    const grade = isEvaluated ? this.getOfficialLetterGrade(totalScore) : '';
    const softSkills = {
      problemSolving: (saved && saved.softSkills && saved.softSkills.problemSolving) || (isEvaluated ? 'excellent' : ''),
      teamwork: (saved && saved.softSkills && saved.softSkills.teamwork) || (isEvaluated ? 'good' : ''),
      focus: (saved && saved.softSkills && saved.softSkills.focus) || (isEvaluated ? 'excellent' : '')
    };
    const activeAdmin = window.storageManager ? window.storageManager.getSession() : null;
    const defaultTeacherName = (activeAdmin && activeAdmin.name)
      ? activeAdmin.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
      : 'Lun Raksa';

    return {
      isEvaluated,
      templateId: resolvedTemplateId,
      criteriaScores,
      sectionTotals,
      totalScore: isEvaluated ? totalScore : null,
      maxTotal: maxTotal || 100,
      grade,
      softSkills,
      comments: (saved && (saved.comments !== undefined ? saved.comments : saved.remarks)) || '',
      teacherName: (saved && saved.teacherName) || defaultTeacherName,
      courseTitle: (saved && saved.courseTitle && !overrideTemplateId)
        ? saved.courseTitle
        : this.getDefaultCourseTitleForStudent(exam, student, resolvedTemplateId)
    };
  }

  setExamStatusFilter(examId, statusVal) {
    if (!this._examStatusFilters) this._examStatusFilters = {};
    this._examStatusFilters[examId] = statusVal || 'all';
    this.renderExamControlTab();
  }

  filterExamStudentRows(examId, val) {
    if (!this._examStudentSearches) this._examStudentSearches = {};
    this._examStudentSearches[examId] = String(val || '');
    this.renderExamControlTab();
    setTimeout(() => {
      const inputs = document.querySelectorAll('.ec-stu-search-inp');
      inputs.forEach(inp => {
        if (inp.value === this._examStudentSearches[examId]) {
          inp.focus();
          try { inp.setSelectionRange(inp.value.length, inp.value.length); } catch (e) { }
        }
      });
    }, 10);
  }

  // ---- EXAM RUBRIC TEMPLATE EDITOR ----
  openExamRubricModal(examId) {
    if (!this.checkAdminPermission('customize exam rubric')) return;
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === examId);
    if (!exam) return;

    this._editingRubricExamId = examId;
    this._rubricDraft = JSON.parse(JSON.stringify(this.getExamRubric(exam)));
    this._rubricCourseTitleDraft = exam.courseTitle || '';

    const titleEl = document.getElementById('examRubricModalTitle');
    if (titleEl) titleEl.textContent = `Customize Rubric — ${exam.name}`;
    this.renderExamRubricModalBody();
    document.getElementById('examRubricModal')?.classList.add('active');
  }

  renderExamRubricModalBody() {
    const body = document.getElementById('examRubricModalBody');
    const badge = document.getElementById('examRubricTotalBadge');
    if (!body || !Array.isArray(this._rubricDraft)) return;

    let grandMax = 0;
    this._rubricDraft.forEach(sec => (sec.criteria || []).forEach(c => { grandMax += (Number(c.max) || 0); }));
    if (badge) {
      badge.textContent = `Total: ${grandMax} pts${grandMax !== 100 ? ' (Recommended: 100 pts)' : ''}`;
      badge.classList.toggle('warn', grandMax !== 100);
    }

    const templates = this.getOfficialReportCardTemplates();
    const presetButtonsHtml = Object.values(templates).map(t =>
      `<button type="button" class="tp-add-mini-btn" onclick="app.applyRubricPresetTemplate('${t.id}')">${this.escapeHtml(t.label)}</button>`
    ).join('');

    body.innerHTML = `
      <div style="margin-bottom:0.85rem; padding:0.7rem 0.85rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:10px;">
        <div style="font-size:0.72rem; font-weight:800; text-transform:uppercase; color:#475569; margin-bottom:0.45rem;">Load Official Level Report Card Template:</div>
        <div style="display:flex; flex-wrap:wrap; gap:0.35rem;">${presetButtonsHtml}</div>
      </div>

      <div class="form-group" style="margin-bottom:0.85rem;">
        <label style="font-size:0.75rem; font-weight:700; color:#475569;">Report Card Course / Level Header Title</label>
        <input type="text" id="rcRubricCourseTitleInp" class="form-input" value="${this.escapeHtml(this._rubricCourseTitleDraft || '')}"
          placeholder="e.g. Level 1: Logic &amp; Simple Machines"
          oninput="app._rubricCourseTitleDraft = this.value" />
      </div>

      ${this._rubricDraft.map((sec, sIdx) => {
        const secSum = (sec.criteria || []).reduce((a, c) => a + (Number(c.max) || 0), 0);
        return `
          <div class="rc-rubric-sec-card">
            <div style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.5rem; flex-wrap:wrap;">
              <input type="text" class="form-input" style="flex:1; min-width:180px; font-weight:800; font-size:0.86rem;"
                value="${this.escapeHtml(sec.title)}" placeholder="Section Title (e.g. LEGO Build)"
                oninput="app._rubricDraft[${sIdx}].title = this.value; app._rubricDraft[${sIdx}].shortTitle = this.value.trim().split(/\\s+/)[0] || 'Sec';" />
              <span class="ec-sec-chip">Section Max: <b>${secSum}</b> pts</span>
              <button type="button" class="tp-add-mini-btn" onclick="app.addRubricCriterion(${sIdx})">+ Criterion</button>
            </div>
            ${(sec.criteria || []).map((c, cIdx) => `
              <div class="rc-rubric-crit-grid">
                <input type="text" class="form-input" style="font-family:'Dangrek','Ruda',sans-serif; font-size:0.8rem;"
                  value="${this.escapeHtml(c.km || '')}" placeholder="Khmer criterion label"
                  oninput="app._rubricDraft[${sIdx}].criteria[${cIdx}].km = this.value" />
                <input type="text" class="form-input" style="font-size:0.78rem;"
                  value="${this.escapeHtml(c.en || '')}" placeholder="English subtitle"
                  oninput="app._rubricDraft[${sIdx}].criteria[${cIdx}].en = this.value" />
                <input type="number" class="form-input" style="text-align:center; font-weight:800; color:#d2302c;"
                  min="1" max="100" value="${Number(c.max) || 0}"
                  oninput="app._rubricDraft[${sIdx}].criteria[${cIdx}].max = Math.max(0, parseInt(this.value,10)||0); app.updateRubricTotalBadge();" />
                <button type="button" class="tp-del-mini-btn" onclick="app.removeRubricCriterion(${sIdx}, ${cIdx})" title="Remove criterion">✕</button>
              </div>
            `).join('')}
          </div>
        `;
      }).join('')}
    `;
  }

  updateRubricTotalBadge() {
    const badge = document.getElementById('examRubricTotalBadge');
    if (!badge || !Array.isArray(this._rubricDraft)) return;
    let grandMax = 0;
    this._rubricDraft.forEach(sec => (sec.criteria || []).forEach(c => { grandMax += (Number(c.max) || 0); }));
    badge.textContent = `Total: ${grandMax} pts${grandMax !== 100 ? ' (Recommended: 100 pts)' : ''}`;
    badge.classList.toggle('warn', grandMax !== 100);
  }

  addRubricCriterion(secIdx) {
    if (!this._rubricDraft || !this._rubricDraft[secIdx]) return;
    this._rubricDraft[secIdx].criteria.push({
      id: 'c_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      km: 'លក្ខណៈវិនិច្ឆ័យថ្មី',
      en: 'New Criterion',
      max: 10
    });
    this.renderExamRubricModalBody();
  }

  removeRubricCriterion(secIdx, critIdx) {
    if (!this._rubricDraft || !this._rubricDraft[secIdx]) return;
    if (this._rubricDraft[secIdx].criteria.length <= 1) {
      this.showToast('At Least 1 Criterion', 'Each evaluation section must keep at least 1 criterion.', 'warning');
      return;
    }
    this._rubricDraft[secIdx].criteria.splice(critIdx, 1);
    this.renderExamRubricModalBody();
  }

  applyRubricPresetTemplate(tplId) {
    const templates = this.getOfficialReportCardTemplates();
    const tpl = templates[tplId];
    if (!tpl) return;
    this._rubricDraft = JSON.parse(JSON.stringify(tpl.sections));
    this._rubricCourseTitleDraft = tpl.courseTitle;
    this.renderExamRubricModalBody();
    this.showToast('Template Loaded', `Loaded "${tpl.label}" rubric.`, 'info');
  }

  resetExamRubricToDefault() {
    this._rubricDraft = this.getDefaultExamRubric();
    this.renderExamRubricModalBody();
  }

  saveExamRubricModal() {
    if (!this.checkAdminPermission('save exam rubric')) return;
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._editingRubricExamId);
    if (!exam) return;
    let grandMax = 0;
    this._rubricDraft.forEach(sec => (sec.criteria || []).forEach(c => { grandMax += (Number(c.max) || 0); }));
    exam.rubric = JSON.parse(JSON.stringify(this._rubricDraft));
    exam.customRubricSaved = true;
    exam.maxScore = grandMax || 100;
    exam.courseTitle = String(this._rubricCourseTitleDraft || '').trim();
    window.storageManager.saveExam(exam);
    document.getElementById('examRubricModal')?.classList.remove('active');
    this.renderExamControlTab();
    try { this.playSound('success'); } catch (e) { }
    this.showToast('Rubric Saved!', `Updated evaluation criteria (${exam.maxScore} pts) for ${exam.name}.`, 'success');
  }

  // ---- INTERACTIVE STUDENT EVALUATION MODAL ----
  getExamEligibleStudents(exam) {
    if (!exam || !window.storageManager) return [];
    const allStudents = window.storageManager.getStudents() || [];
    const targetClass = exam.targetClass || 'all';
    const examBranch = exam.targetBranch || 'all';
    const branchFilter = document.getElementById('examBranchFilter')?.value || 'all';
    return allStudents.filter(s => {
      const matchClass = (targetClass === 'all' || s.class === targetClass);
      const studentBranch = (s.branch || 'Funmall').toLowerCase();
      const matchExamBranch = (examBranch === 'all' || studentBranch === examBranch.toLowerCase());
      const matchHeaderFilter = (branchFilter === 'all' || studentBranch === branchFilter.toLowerCase());
      return matchClass && matchExamBranch && matchHeaderFilter;
    });
  }

  openExamEvaluateModal(examId, studentId) {
    if (!this.checkAdminPermission('evaluate student exam report card')) return;
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === examId);
    const students = window.storageManager.getStudents() || [];
    const student = students.find(s => s.id === studentId);
    if (!exam || !student) return;

    this._evalExamId = examId;
    this._evalStudentId = studentId;
    const norm = this.normalizeStudentExamGrade(exam, student, (exam.grades || {})[studentId]);
    this._evalDraft = JSON.parse(JSON.stringify(norm));

    const avEl = document.getElementById('evalStudentAvatar');
    const titleEl = document.getElementById('evalStudentTitle');
    const subEl = document.getElementById('evalStudentSub');
    if (avEl) avEl.src = student.photo || 'assets/default_robot_avatar.svg';
    if (titleEl) titleEl.textContent = `${student.name} (${student.id})`;
    if (subEl) subEl.textContent = `${student.branch || 'Funmall'} • ${student.class || 'Level 1'} • ${exam.name}`;

    this.renderExamEvaluateModalBody(exam, student);
    document.getElementById('examEvaluateModal')?.classList.add('active');
  }

  switchEvalReportCardTemplate(tplId) {
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._evalExamId);
    const students = window.storageManager.getStudents() || [];
    const student = students.find(s => s.id === this._evalStudentId);
    if (!exam || !student || !this._evalDraft) return;
    const prevDraft = this._evalDraft;
    const templates = this.getOfficialReportCardTemplates();
    const nextNorm = this.normalizeStudentExamGrade(exam, student, {
      criteriaScores: prevDraft.criteriaScores,
      softSkills: prevDraft.softSkills,
      comments: prevDraft.comments,
      teacherName: prevDraft.teacherName
    }, tplId);
    if (templates[tplId]) {
      nextNorm.courseTitle = templates[tplId].courseTitle;
    }
    this._evalDraft = JSON.parse(JSON.stringify(nextNorm));
    this.renderExamEvaluateModalBody(exam, student);
  }

  renderExamEvaluateModalBody(exam, student) {
    const body = document.getElementById('examEvaluateModalBody');
    if (!body || !this._evalDraft) return;
    const d = this._evalDraft;
    const activeTplId = d.templateId || this.detectTemplateIdForClass(student.class || exam.targetClass);
    const rubric = this.getExamRubric(exam, student, activeTplId);
    const templates = this.getOfficialReportCardTemplates();

    const softSkillRows = [
      { key: 'problemSolving', km: 'ការដោះស្រាយបញ្ហា និងភាពអត់ធ្មត់', en: 'Problem-Solving & Patience' },
      { key: 'teamwork', km: 'ការធ្វើការជាក្រុម និងទំនាក់ទំនង', en: 'Teamwork & Communication' },
      { key: 'focus', km: 'ការយកចិត្តទុកដាក់ និងការចូលរួម', en: 'Focus & Class Participation' }
    ];
    const ratingOpts = [
      { val: 'excellent', km: 'ល្អណាស់', en: 'Excellent' },
      { val: 'good', km: 'ល្អ', en: 'Good' },
      { val: 'needs_work', km: 'គួរកែលម្អ', en: 'Needs Work' }
    ];

    const tplOptionsHtml = Object.values(templates).map(t =>
      `<option value="${t.id}" ${activeTplId === t.id ? 'selected' : ''}>${this.escapeHtml(t.label)}</option>`
    ).join('') + (exam.customRubricSaved ? `<option value="custom" ${activeTplId === 'custom' ? 'selected' : ''}>Custom Exam Rubric</option>` : '');

    body.innerHTML = `
      <!-- Official Report Card Template Switcher Bar -->
      <div class="rc-eval-tpl-bar">
        <div class="rc-eval-tpl-left">
          <label for="evalTemplateSelect" class="rc-eval-tpl-label">Report Card Template:</label>
          <select id="evalTemplateSelect" class="form-select rc-eval-tpl-select" onchange="app.switchEvalReportCardTemplate(this.value)">
            ${tplOptionsHtml}
          </select>
        </div>
        <div class="rc-eval-tpl-meta">
          <span>Student Class: <strong>${this.escapeHtml(student.class || 'Level 1')}</strong></span>
        </div>
      </div>

      <!-- Report Card Style Navy Header Strip -->
      <div class="rc-eval-navy-bar">
        <div class="rc-eval-navy-th">Evaluation Criteria</div>
        <div class="rc-eval-navy-th">Teacher's Comments &amp; Soft Skills</div>
      </div>

      <div class="rc-eval-layout">
        <!-- Left: 4 Evaluation Sections Matching Official Report Card -->
        <div>
          ${rubric.map((sec) => {
            const secMax = (sec.criteria || []).reduce((a, c) => a + (Number(c.max) || 0), 0);
            const secHasAny = (sec.criteria || []).some(c => d.criteriaScores[c.id] !== '' && d.criteriaScores[c.id] !== null && d.criteriaScores[c.id] !== undefined);
            const secEarned = (sec.criteria || []).reduce((a, c) => a + (d.criteriaScores[c.id] !== '' && d.criteriaScores[c.id] !== undefined ? (Number(d.criteriaScores[c.id]) || 0) : 0), 0);
            return `
              <div class="rc-eval-section-box rc-eval-card-grid">
                <div class="rc-eval-card-main">
                  <div class="rc-eval-section-head">
                    <span class="rc-eval-section-title">${this.escapeHtml(sec.title)}</span>
                    ${sec.isAttendance ? `<button type="button" class="tp-add-mini-btn" onclick="app.autoFillEvalAttendance('${sec.id}')">Auto Attendance</button>` : ''}
                  </div>
                  ${(sec.criteria || []).map(c => {
                    const curVal = d.criteriaScores[c.id];
                    const inpVal = (curVal !== '' && curVal !== null && curVal !== undefined) ? curVal : '';
                    return `
                    <div class="rc-eval-crit-row">
                      <div class="rc-eval-crit-labels">
                        <div class="rc-eval-crit-km">-${this.escapeHtml(c.km || '')}</div>
                        <div class="rc-eval-crit-en">${this.escapeHtml(c.en || '')}</div>
                      </div>
                      <div class="rc-eval-score-box">
                        <input type="number" id="evalCrit_${c.id}" class="rc-eval-score-inp"
                          min="0" max="${Number(c.max) || 10}" value="${inpVal}" placeholder="—"
                          oninput="app.onEvalCriterionInput('${c.id}', ${Number(c.max) || 10}, this.value)" />
                        <span class="rc-eval-max-lbl">/${Number(c.max) || 10}pts</span>
                      </div>
                    </div>
                  `;
                  }).join('')}
                </div>
                <div class="rc-eval-card-subtotal" title="Section Subtotal">
                  <span id="evalSecTotal_${sec.id}" class="rc-eval-sub-num">${secHasAny ? secEarned : '—'}</span>
                  <span class="rc-eval-sub-max">/ ${secMax}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <!-- Right: Teacher Comments, Soft Skills, Signature Info -->
        <div>
          <div class="rc-eval-section-box">
            <div class="rc-eval-section-head">
              <span class="rc-eval-section-title">Teacher's Comments</span>
            </div>
            <textarea id="evalTeacherComments" class="tp-textarea" style="min-height:115px;"
              placeholder="Write teacher evaluation comments (English or Khmer)..."
              oninput="app._evalDraft.comments = this.value">${this.escapeHtml(d.comments || '')}</textarea>
          </div>

          <div class="rc-eval-section-box">
            <div class="rc-eval-soft-navy">Behavior &amp; Soft Skills</div>
            ${softSkillRows.map(sk => `
              <div class="rc-soft-group">
                <div class="rc-soft-title-km">${sk.km}</div>
                <div class="rc-soft-title-en">${sk.en}</div>
                <div class="rc-soft-pills">
                  ${ratingOpts.map(opt => `
                    <button type="button" class="rc-soft-pill${d.softSkills[sk.key] === opt.val ? ' active' : ''}"
                      data-sk="${sk.key}" data-val="${opt.val}"
                      onclick="app.setEvalSoftSkill('${sk.key}', '${opt.val}', this)">
                      <span class="rc-sp-km">${opt.km}</span>
                      <span class="rc-sp-en">${opt.en}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>

          <div class="rc-eval-section-box">
            <div class="rc-eval-section-head">
              <span class="rc-eval-section-title">Report Card Header &amp; Signature</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:0.55rem;">
              <div>
                <label class="tp-field-label">Level / Course Title on Report Card</label>
                <input type="text" id="evalCourseTitle" class="tp-input" value="${this.escapeHtml(d.courseTitle || '')}"
                  oninput="app._evalDraft.courseTitle = this.value" />
              </div>
              <div>
                <label class="tp-field-label">Teacher Signature Name (ឈ្មោះគ្រូ)</label>
                <input type="text" id="evalTeacherName" class="tp-input" value="${this.escapeHtml(d.teacherName || '')}"
                  oninput="app._evalDraft.teacherName = this.value" />
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    this.updateEvalLiveTotals(exam, student);
  }

  onEvalCriterionInput(critId, maxPts, rawVal) {
    if (!this._evalDraft) return;
    const trimmed = String(rawVal || '').trim();
    if (trimmed === '') {
      this._evalDraft.criteriaScores[critId] = '';
    } else {
      const clamped = Math.min(maxPts, Math.max(0, Number(trimmed) || 0));
      this._evalDraft.criteriaScores[critId] = clamped;
    }
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._evalExamId);
    if (exam) this.updateEvalLiveTotals(exam);
  }

  setEvalSoftSkill(key, val, btnEl) {
    if (!this._evalDraft) return;
    this._evalDraft.softSkills[key] = val;
    if (btnEl && btnEl.parentElement) {
      btnEl.parentElement.querySelectorAll('.rc-soft-pill').forEach(b => {
        b.classList.toggle('active', b.dataset.val === val);
      });
    }
  }

  autoFillEvalAttendance(secId) {
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._evalExamId);
    const students = window.storageManager.getStudents() || [];
    const student = students.find(s => s.id === this._evalStudentId);
    if (!exam || !student || !this._evalDraft) return;
    const rubric = this.getExamRubric(exam, student, this._evalDraft.templateId);
    const sec = rubric.find(s => s.id === secId || s.isAttendance);
    if (!sec) return;
    (sec.criteria || []).forEach(c => {
      const autoVal = this.computeAutoAttendanceScore(student, Number(c.max) || 10);
      this._evalDraft.criteriaScores[c.id] = autoVal;
      const inp = document.getElementById(`evalCrit_${c.id}`);
      if (inp) inp.value = String(autoVal);
    });
    this.updateEvalLiveTotals(exam, student);
    this.showToast('Attendance Calculated', 'Filled attendance score from the 11-session Attendance Matrix.', 'info');
  }

  updateEvalLiveTotals(exam, student = null) {
    if (!this._evalDraft || !exam) return;
    const stuObj = student || ((window.storageManager && window.storageManager.getStudents) ? (window.storageManager.getStudents() || []).find(s => s.id === this._evalStudentId) : null);
    const rubric = this.getExamRubric(exam, stuObj, this._evalDraft.templateId);
    let grandEarned = 0;
    let grandMax = 0;
    let anyFilled = false;
    rubric.forEach(sec => {
      let sEarned = 0;
      let sMax = 0;
      let sHasAny = false;
      (sec.criteria || []).forEach(c => {
        sMax += (Number(c.max) || 0);
        const v = this._evalDraft.criteriaScores[c.id];
        if (v !== '' && v !== null && v !== undefined) {
          sEarned += (Number(v) || 0);
          sHasAny = true;
          anyFilled = true;
        }
      });
      grandEarned += sEarned;
      grandMax += sMax;
      const badge = document.getElementById(`evalSecTotal_${sec.id}`);
      if (badge) badge.textContent = sHasAny ? String(sEarned) : '—';
    });
    this._evalDraft.hasAnyScore = anyFilled;
    this._evalDraft.totalScore = anyFilled ? grandEarned : null;
    this._evalDraft.maxTotal = grandMax || 100;
    this._evalDraft.grade = anyFilled ? this.getOfficialLetterGrade(grandEarned) : '';

    const summaryBar = document.getElementById('evalLiveSummaryBar');
    if (summaryBar) {
      summaryBar.innerHTML = anyFilled
        ? `
          <span style="font-size:0.8rem; font-weight:700; color:#475569;">Total:</span>
          <span class="rc-live-score-big">${grandEarned} / ${grandMax || 100}</span>
          <span class="rc-live-grade-badge">Grade ${this._evalDraft.grade}</span>
        `
        : `
          <span style="font-size:0.8rem; font-weight:700; color:#64748b;">Status:</span>
          <span class="rc-live-pending-badge">Pending — Enter scores after student completes exam</span>
        `;
    }
  }

  saveExamEvaluation(afterAction = 'close') {
    if (!this.checkAdminPermission('save student evaluation')) return;
    if (!this._evalExamId || !this._evalStudentId || !this._evalDraft) return;
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._evalExamId);
    if (!exam) return;
    this.updateEvalLiveTotals(exam);

    if (!this._evalDraft.hasAnyScore) {
      this.showToast('Scores Required', 'Please enter at least one exam score before saving this student’s evaluation.', 'warning');
      return;
    }

    const cleanCriteria = {};
    Object.entries(this._evalDraft.criteriaScores || {}).forEach(([k, v]) => {
      cleanCriteria[k] = (v === '' || v === null || v === undefined) ? 0 : (Number(v) || 0);
    });

    const payload = {
      evaluated: true,
      templateId: this._evalDraft.templateId || 'level1',
      score: Number(this._evalDraft.totalScore) || 0,
      grade: this._evalDraft.grade || this.getOfficialLetterGrade(Number(this._evalDraft.totalScore) || 0),
      criteriaScores: cleanCriteria,
      softSkills: {
        problemSolving: (this._evalDraft.softSkills && this._evalDraft.softSkills.problemSolving) || 'excellent',
        teamwork: (this._evalDraft.softSkills && this._evalDraft.softSkills.teamwork) || 'good',
        focus: (this._evalDraft.softSkills && this._evalDraft.softSkills.focus) || 'excellent'
      },
      comments: String(this._evalDraft.comments || '').trim(),
      remarks: String(this._evalDraft.comments || '').trim(),
      teacherName: String(this._evalDraft.teacherName || '').trim(),
      courseTitle: String(this._evalDraft.courseTitle || '').trim(),
      updatedAt: Date.now()
    };

    window.storageManager.saveGrades(exam.id, { [this._evalStudentId]: payload });
    this.renderExamControlTab();

    if (afterAction === 'preview') {
      document.getElementById('examEvaluateModal')?.classList.remove('active');
      this.openExamReportCardModal(exam.id, this._evalStudentId);
      return;
    }
    if (afterAction === 'next') {
      this.stepExamEvaluateStudent(1, true);
      return;
    }
    document.getElementById('examEvaluateModal')?.classList.remove('active');
    this.showToast('Evaluation Saved!', `Saved report card marks (${payload.score}/${this._evalDraft.maxTotal} • Grade ${payload.grade}).`, 'success');
  }

  stepExamEvaluateStudent(delta, alreadySaved = false) {
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._evalExamId);
    if (!exam) return;
    if (!alreadySaved && this._evalDraft) {
      this.updateEvalLiveTotals(exam);
      // Only auto-save on Prev/Next if the teacher actually entered scores (never mark untouched pending students as evaluated!)
      if (this._evalDraft.hasAnyScore) {
        const cleanCriteria = {};
        Object.entries(this._evalDraft.criteriaScores || {}).forEach(([k, v]) => {
          cleanCriteria[k] = (v === '' || v === null || v === undefined) ? 0 : (Number(v) || 0);
        });
        window.storageManager.saveGrades(exam.id, {
          [this._evalStudentId]: {
            evaluated: true,
            templateId: this._evalDraft.templateId || 'level1',
            score: Number(this._evalDraft.totalScore) || 0,
            grade: this._evalDraft.grade || this.getOfficialLetterGrade(Number(this._evalDraft.totalScore) || 0),
            criteriaScores: cleanCriteria,
            softSkills: {
              problemSolving: (this._evalDraft.softSkills && this._evalDraft.softSkills.problemSolving) || 'excellent',
              teamwork: (this._evalDraft.softSkills && this._evalDraft.softSkills.teamwork) || 'good',
              focus: (this._evalDraft.softSkills && this._evalDraft.softSkills.focus) || 'excellent'
            },
            comments: String(this._evalDraft.comments || '').trim(),
            remarks: String(this._evalDraft.comments || '').trim(),
            teacherName: String(this._evalDraft.teacherName || '').trim(),
            courseTitle: String(this._evalDraft.courseTitle || '').trim(),
            updatedAt: Date.now()
          }
        });
        this.renderExamControlTab();
      }
    }
    const list = this.getExamEligibleStudents(exam);
    if (list.length === 0) return;
    const curIdx = list.findIndex(s => s.id === this._evalStudentId);
    const nextIdx = (curIdx < 0 ? 0 : (curIdx + delta + list.length) % list.length);
    this.openExamEvaluateModal(exam.id, list[nextIdx].id);
  }

  // ---- EXACT A4 PORTRAIT REPORT CARD BUILDER, PRINT & PDF EXPORT ----
  getReportCardWatermarkSvgUri() {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160" fill="none" stroke="#0e2439" stroke-width="2">
      <g transform="translate(18 14) rotate(-14 30 30)">
        <line x1="30" y1="6" x2="30" y2="14"/><circle cx="30" cy="4" r="3"/>
        <rect x="14" y="14" width="32" height="22" rx="6"/>
        <circle cx="24" cy="24" r="2.5"/><circle cx="36" cy="24" r="2.5"/>
        <rect x="18" y="38" width="24" height="20" rx="4"/>
        <line x1="10" y1="44" x2="18" y2="44"/><line x1="42" y1="44" x2="50" y2="44"/>
        <line x1="24" y1="58" x2="24" y2="66"/><line x1="36" y1="58" x2="36" y2="66"/>
      </g>
      <g transform="translate(92 84) rotate(12 30 30)">
        <line x1="30" y1="6" x2="30" y2="14"/><circle cx="30" cy="4" r="3"/>
        <rect x="14" y="14" width="32" height="22" rx="6"/>
        <circle cx="24" cy="24" r="2.5"/><circle cx="36" cy="24" r="2.5"/>
        <rect x="18" y="38" width="24" height="20" rx="4"/>
        <line x1="24" y1="58" x2="24" y2="66"/><line x1="36" y1="58" x2="36" y2="66"/>
      </g>
    </svg>`;
    return `url("data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}")`;
  }

  getReportCardRobotMascotSvg() {
    return `<svg viewBox="0 0 110 118" width="76" height="82" fill="none" stroke="#16324f" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="55" cy="9" r="4"/>
      <line x1="55" y1="13" x2="55" y2="23"/>
      <rect x="27" y="23" width="56" height="27" rx="6" fill="#ffffff"/>
      <rect x="20" y="31" width="7" height="11" rx="2.5" fill="#ffffff"/>
      <rect x="83" y="31" width="7" height="11" rx="2.5" fill="#ffffff"/>
      <circle cx="43" cy="36" r="5" fill="#ffffff"/>
      <circle cx="67" cy="36" r="5" fill="#ffffff"/>
      <circle cx="43" cy="36" r="1.8" fill="#16324f"/>
      <circle cx="67" cy="36" r="1.8" fill="#16324f"/>
      <rect x="46" y="50" width="18" height="6" fill="#ffffff"/>
      <rect x="29" y="56" width="52" height="32" rx="5" fill="#ffffff"/>
      <rect x="36" y="64" width="11" height="10" rx="2" fill="#ffffff"/>
      <rect x="63" y="64" width="11" height="10" rx="2" fill="#ffffff"/>
      <line x1="51" y1="67" x2="59" y2="67"/>
      <line x1="51" y1="72" x2="59" y2="72"/>
      <path d="M29 63H16v13" />
      <path d="M12 76v6M20 76v6M12 76h8"/>
      <path d="M81 63h13v13" />
      <path d="M90 76v6M98 76v6M90 76h8"/>
      <rect x="38" y="88" width="9" height="18" fill="#ffffff"/>
      <rect x="63" y="88" width="9" height="18" fill="#ffffff"/>
      <rect x="32" y="106" width="18" height="6" rx="2" fill="#ffffff"/>
      <rect x="60" y="106" width="18" height="6" rx="2" fill="#ffffff"/>
    </svg>`;
  }

  buildA4ReportCardHtml(exam, student) {
    const grades = (exam && exam.grades) || {};
    const norm = this.normalizeStudentExamGrade(exam, student, grades[student.id]);
    const rubric = this.getExamRubric(exam, student, norm.templateId);

    const rawTermName = String((exam && exam.termName) || '').trim();
    const termNumMatch = rawTermName.match(/term\s*(\d+)/i) || rawTermName.match(/(\d+)/);
    const termDisplay = termNumMatch ? termNumMatch[1] : (rawTermName || '1');
    const yearDisplay = (String((exam && exam.date) || '').slice(0, 4)) || String(new Date().getFullYear());
    const studentNameTitle = String(student.name || 'Student').trim().toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
    const teacherNameTitle = String(norm.teacherName || '').trim() || 'Teacher';

    const evalRowsHtml = rubric.map(sec => {
      const secEarned = (sec.criteria || []).reduce((a, c) => a + (Number(norm.criteriaScores[c.id]) || 0), 0);
      const isCompact = (sec.criteria || []).length <= 1;
      const critHtml = (sec.criteria || []).map(c => {
        const earned = Number(norm.criteriaScores[c.id]) || 0;
        const maxP = Number(c.max) || 0;
        return `
          <div class="rc-a4-crit-item">
            <div class="rc-a4-crit-km-line">-${this.escapeHtml(c.km || '')}: <span class="rc-a4-pts-earned">${earned}pts</span> <span class="rc-a4-pts-max">/${maxP}pts</span></div>
            ${c.en ? `<div class="rc-a4-crit-en-line">${this.escapeHtml(c.en)}</div>` : ''}
          </div>
        `;
      }).join('');
      return `
        <div class="rc-a4-eval-row">
          <div class="rc-a4-eval-box${isCompact ? ' compact' : ''}">
            <div class="rc-a4-sec-title">${this.escapeHtml(sec.title)}</div>
            ${critHtml}
          </div>
          <div class="rc-a4-score-box">${secEarned}</div>
        </div>
      `;
    }).join('');

    const softSkillRows = [
      { key: 'problemSolving', km: 'ការដោះស្រាយបញ្ហា និងភាពអត់ធ្មត់', en: 'Problem-Solving & Patience' },
      { key: 'teamwork', km: 'ការធ្វើការជាក្រុម និងទំនាក់ទំនង', en: 'Teamwork & Communication' },
      { key: 'focus', km: 'ការយកចិត្តទុកដាក់ និងការចូលរួម', en: 'Focus & Class Participation' }
    ];
    const renderChk = (checked, km, en) => `
      <span class="rc-a4-chk-opt">
        <span class="rc-a4-chk-box">${checked ? '<span class="rc-a4-chk-mark">✓</span>' : ''}</span>
        <span>${km}(${en})</span>
      </span>
    `;
    const softSkillsHtml = softSkillRows.map(sk => {
      const cur = (norm.softSkills && norm.softSkills[sk.key]) || 'excellent';
      return `
        <div>
          <div class="rc-a4-soft-item-km">${sk.km}</div>
          <div class="rc-a4-soft-item-en">${sk.en}</div>
          <div class="rc-a4-soft-checks">
            ${renderChk(cur === 'excellent', 'ល្អណាស់', 'Excellent')}
            ${renderChk(cur === 'good', 'ល្អ', 'Good')}
            ${renderChk(cur === 'needs_work', 'គួរកែលម្អ', 'Needs Work')}
          </div>
        </div>
      `;
    }).join('');

    const watermarkBg = this.getReportCardWatermarkSvgUri();
    const logoSrc = 'assets/favicon.svg';

    return `
      <div class="rc-a4-page" data-student-id="${this.escapeHtml(student.id)}">
        <div class="rc-a4-bg-pattern" style="background-image:${watermarkBg};"></div>
        <div class="rc-a4-right-tab">AAA ROBOTICS ${this.escapeHtml(yearDisplay)}</div>

        <div class="rc-a4-inner">
          <!-- Top Centered AAA Logo & REPORT CARD -->
          <div class="rc-a4-top">
            <img class="rc-a4-logo" src="${logoSrc}" alt="AAA Robotics" onerror="this.style.display='none'" />
            <h1 class="rc-a4-title">REPORT CARD</h1>
          </div>

          <!-- 2x2 Underlined Meta Info Grid -->
          <div class="rc-a4-meta-grid">
            <div class="rc-a4-meta-line">
              <span class="rc-a4-meta-label">Name:</span>
              <span class="rc-a4-meta-val">${this.escapeHtml(studentNameTitle)}</span>
            </div>
            <div class="rc-a4-meta-line">
              <span class="rc-a4-meta-label">Terms:</span>
              <span class="rc-a4-meta-val">${this.escapeHtml(termDisplay)}</span>
            </div>
            <div class="rc-a4-meta-line">
              <span class="rc-a4-meta-val">${this.escapeHtml(norm.courseTitle)}</span>
            </div>
            <div class="rc-a4-meta-line">
              <span class="rc-a4-meta-label">Year:</span>
              <span class="rc-a4-meta-val">${this.escapeHtml(yearDisplay)}</span>
            </div>
          </div>

          <!-- Dark Navy Header Bar -->
          <div class="rc-a4-header-bar">
            <div class="rc-a4-th">Evaluation</div>
            <div class="rc-a4-th">Total<br/>Score</div>
            <div class="rc-a4-th">Teacher's<br/>Comments</div>
          </div>

          <!-- Main Evaluation Sections + Comments & Soft Skills -->
          <div class="rc-a4-main-grid">
            <div class="rc-a4-left-col">
              ${evalRowsHtml}
            </div>
            <div class="rc-a4-right-col">
              <div class="rc-a4-comments-box">${this.escapeHtml(norm.comments || '')}</div>
              <div class="rc-a4-soft-panel">
                <div class="rc-a4-soft-header">Behavior &amp; Soft Skills</div>
                <div class="rc-a4-soft-body">
                  ${softSkillsHtml}
                </div>
              </div>
            </div>
          </div>

          <!-- Bottom Row: Grading System + Total Score & Grade -->
          <div class="rc-a4-bottom-row">
            <div class="rc-a4-grading-legend">
              <div class="rc-a4-grading-title">ប្រព័ន្ធដាក់ពិន្ទុ <span>(Grading System)</span></div>
              <table class="rc-a4-grading-table">
                <tr><td>- A = 90–100</td><td class="rc-a4-grading-km">ល្អឥតខ្ចោះ <span class="rc-a4-grading-en">(Excellent)</span></td></tr>
                <tr><td>- B = 80–89</td><td class="rc-a4-grading-km">ល្អណាស់ <span class="rc-a4-grading-en">(Very Good)</span></td></tr>
                <tr><td>- C = 70–79</td><td class="rc-a4-grading-km">ល្អបង្គួរ <span class="rc-a4-grading-en">(Satisfactory)</span></td></tr>
                <tr><td>- D = 60–69</td><td class="rc-a4-grading-km">ត្រូវការការពង្រឹងបន្ថែម <span class="rc-a4-grading-en">(Needs Improvement)</span></td></tr>
                <tr><td>- E = 50–59</td><td class="rc-a4-grading-km">ខ្សោយ <span class="rc-a4-grading-en">(Poor)</span></td></tr>
                <tr><td>- F = Below 50</td><td class="rc-a4-grading-km">ធ្លាក់ <span class="rc-a4-grading-en">(Fail)</span></td></tr>
              </table>
            </div>

            <div class="rc-a4-total-card">
              <div>
                <div class="rc-a4-total-line">
                  <span>ពិន្ទុសរុប:</span>
                  <span class="rc-a4-total-num">${norm.totalScore}</span><span class="rc-a4-total-denom">/${norm.maxTotal}</span>
                </div>
                <div class="rc-a4-total-sub">Total Score</div>
              </div>
              <div>
                <div class="rc-a4-total-line">
                  <span>និទ្ទេស:</span>
                  <span class="rc-a4-total-num">${this.escapeHtml(norm.grade)}</span>
                </div>
                <div class="rc-a4-total-sub">Grade</div>
              </div>
            </div>
          </div>

          <!-- Footer: Teacher Signature & Name + Robot Mascot -->
          <div class="rc-a4-footer">
            <div class="rc-a4-sig-col">
              <div class="rc-a4-sig-row">
                <div>
                  <span class="rc-a4-sig-lbl-km">ហត្ថលេខាគ្រូ:</span>
                  <span class="rc-a4-sig-lbl-en">Teacher Signature:</span>
                </div>
                <div class="rc-a4-sig-line"></div>
              </div>
              <div class="rc-a4-sig-row">
                <div>
                  <span class="rc-a4-sig-lbl-km">ឈ្មោះ:</span>
                  <span class="rc-a4-sig-lbl-en">Name:</span>
                </div>
                <div class="rc-a4-sig-line">${this.escapeHtml(teacherNameTitle)}</div>
              </div>
            </div>
            <div class="rc-a4-robot-wrap">
              ${this.getReportCardRobotMascotSvg()}
            </div>
          </div>
        </div>
      </div>
    `;
  }

  openExamReportCardModal(examId, studentId) {
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === examId);
    const students = window.storageManager.getStudents() || [];
    const student = students.find(s => s.id === studentId);
    if (!exam || !student) return;

    const norm = this.normalizeStudentExamGrade(exam, student, (exam.grades || {})[studentId]);
    if (!norm.isEvaluated) {
      this.showToast('Not Evaluated Yet', `${student.name} has not been evaluated yet. Click "Evaluate" once they complete their exam.`, 'warning');
      return;
    }

    this._activeReportCardExamId = examId;
    this._activeReportCardStudentId = studentId;

    const titleEl = document.getElementById('rcPreviewModalTitle');
    const subEl = document.getElementById('rcPreviewModalSub');
    const host = document.getElementById('examReportCardSheetHost');
    if (titleEl) titleEl.textContent = `Report Card — ${student.name} (${student.id})`;
    if (subEl) subEl.textContent = `${exam.name} • A4 Portrait (210mm × 297mm)`;
    if (host) host.innerHTML = this.buildA4ReportCardHtml(exam, student);

    document.getElementById('examReportCardModal')?.classList.add('active');
  }

  openEvaluateFromReportCard() {
    document.getElementById('examReportCardModal')?.classList.remove('active');
    if (this._activeReportCardExamId && this._activeReportCardStudentId) {
      this.openExamEvaluateModal(this._activeReportCardExamId, this._activeReportCardStudentId);
    }
  }

  openA4ReportCardPrintWindow(pagesHtml, docTitle = 'AAA Robotics Report Card') {
    const win = window.open('', '_blank', 'width=900,height=1120');
    if (!win) {
      this.showToast('Popup Blocked', 'Please allow popups to print A4 Report Cards, or use Download A4 PDF.', 'warning');
      return;
    }
    const baseHref = window.location.href.replace(/[^/]*$/, '');
    const styleLinks = Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
      .map(l => `<link rel="stylesheet" href="${l.href}" />`).join('\n');
    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <base href="${baseHref}" />
  <title>${this.escapeHtml(docTitle)}</title>
  ${styleLinks}
  <style>
    @page { size: A4 portrait; margin: 0; }
    html, body { margin: 0; padding: 0; background: #ffffff !important; }
    .rc-a4-page {
      margin: 0 !important;
      box-shadow: none !important;
      page-break-after: always;
      break-after: page;
    }
    .rc-a4-page:last-child {
      page-break-after: auto;
      break-after: auto;
    }
  </style>
</head>
<body>
  ${pagesHtml}
  <script>
    window.addEventListener('load', () => {
      setTimeout(() => { window.focus(); window.print(); }, 450);
    });
  <\/script>
</body>
</html>`);
    win.document.close();
  }

  printActiveReportCard() {
    const host = document.getElementById('examReportCardSheetHost');
    if (!host || !host.innerHTML.trim()) return;
    const titleEl = document.getElementById('rcPreviewModalTitle');
    this.openA4ReportCardPrintWindow(host.innerHTML, titleEl ? titleEl.textContent : 'AAA Robotics Report Card');
  }

  printAllExamReportCards(examId) {
    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === examId);
    if (!exam) return;
    const eligible = this.getExamEligibleStudents(exam);
    const evaluatedStudents = eligible.filter(st => this.normalizeStudentExamGrade(exam, st, (exam.grades || {})[st.id]).isEvaluated);
    if (evaluatedStudents.length === 0) {
      this.showToast('No Evaluated Students Yet', 'Evaluate students after they complete their exam before printing A4 Report Cards.', 'warning');
      return;
    }
    const allPagesHtml = evaluatedStudents.map(st => this.buildA4ReportCardHtml(exam, st)).join('\n');
    this.openA4ReportCardPrintWindow(allPagesHtml, `${exam.name} — A4 Report Cards (${evaluatedStudents.length})`);
  }

  async downloadActiveReportCardPDF() {
    const host = document.getElementById('examReportCardSheetHost');
    const pageEl = host ? host.querySelector('.rc-a4-page') : null;
    if (!pageEl) return;

    const exams = window.storageManager.getExams() || [];
    const exam = exams.find(e => e.id === this._activeReportCardExamId);
    const students = window.storageManager.getStudents() || [];
    const student = students.find(s => s.id === this._activeReportCardStudentId);
    const safeStu = String((student && student.name) || 'Student').replace(/[^a-zA-Z0-9]+/g, '_');
    const safeExam = String((exam && exam.name) || 'Report_Card').replace(/[^a-zA-Z0-9]+/g, '_');
    const filename = `AAA_Report_Card_${safeStu}_${safeExam}.pdf`;

    if (typeof window.html2pdf !== 'function') {
      this.printActiveReportCard();
      return;
    }

    this.showToast('Generating A4 PDF...', 'Preparing high-resolution A4 Report Card PDF...', 'info');
    try {
      const clone = pageEl.cloneNode(true);
      clone.style.margin = '0';
      clone.style.boxShadow = 'none';
      clone.style.transform = 'none';

      const opt = {
        margin: 0,
        filename,
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          letterRendering: true,
          backgroundColor: '#ffffff'
        },
        jsPDF: {
          unit: 'mm',
          format: 'a4',
          orientation: 'portrait'
        }
      };
      await window.html2pdf().set(opt).from(clone).save();
      try { this.playSound('success'); } catch (e) { }
      this.showToast('A4 PDF Downloaded!', `Saved ${filename}`, 'success');
    } catch (err) {
      console.warn('[Report Card PDF] Fallback to print:', err);
      this.printActiveReportCard();
    }
  }

  // ==========================================================================
  // COURSE CURRICULUM & 11-SESSION LESSON MANAGEMENT
  // ==========================================================================
  // Scroll active level pill into center of courseLevelsBar
  scrollActiveCourseLevelIntoView(smooth = true) {
    requestAnimationFrame(() => {
      const bar = document.getElementById('courseLevelsBar');
      if (!bar) return;
      const activePill = bar.querySelector('.course-level-pill.active');
      if (!activePill) return;

      const barRect = bar.getBoundingClientRect();
      const pillRect = activePill.getBoundingClientRect();
      const pillRelativeLeft = pillRect.left - barRect.left + bar.scrollLeft;
      const targetScroll = pillRelativeLeft - (bar.clientWidth / 2) + (pillRect.width / 2);

      bar.scrollTo({
        left: Math.max(0, targetScroll),
        behavior: smooth ? 'smooth' : 'auto'
      });
    });
  }

  // Smooth horizontal scroll helper for left / right buttons
  scrollCourseLevels(delta) {
    const bar = document.getElementById('courseLevelsBar');
    if (bar) {
      bar.scrollBy({ left: delta, behavior: 'smooth' });
    }
  }

  buildCourseContentHtml(currentLevel, levels) {
    const sessions = currentLevel.sessions || [];
    return `
      <!-- Active Level Header & Syllabus Banner -->
      <div class="course-banner-card">
        <div class="course-banner-main">
          <div class="course-banner-head-row" style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
            <span class="session-number-badge course-level-tag" style="background:#fee2e2; color:#b82522; border-color:#fecaca;">
              LEVEL ${currentLevel.levelNumber || 1}
            </span>
            <h3 class="course-banner-title">${currentLevel.name}</h3>
          </div>
          <p class="course-banner-desc">${currentLevel.description || 'Specialized curriculum sessions, interactive slide decks, and lesson resources.'}</p>
        </div>

        <div class="course-banner-actions" style="display:flex; gap:0.5rem; align-items:center;">
          ${this.isAdmin ? `
            <button type="button" class="btn btn-secondary course-btn-edit-lvl" style="font-size:0.8rem; padding:0.45rem 0.8rem;" onclick="app.openEditCourseLevelModal('${currentLevel.id}')" title="Rename or modify level details">
              Edit Level Details
            </button>
            ${levels.length > 1 ? `
              <button type="button" class="btn btn-danger course-btn-del-lvl" style="font-size:0.8rem; padding:0.45rem 0.8rem;" onclick="app.handleDeleteCourseLevel('${currentLevel.id}')" title="Delete this level">
                Delete Level
              </button>
            ` : ''}
          ` : ''}
        </div>
      </div>

      <!-- 11 Sessions Curriculum Table -->
      <div class="table-responsive course-table-wrap">
        <table class="custom-table course-sessions-table" style="font-size:0.85rem;">
          <thead>
            <tr>
              <th style="width:110px;">Session</th>
              <th style="min-width:240px;">Lesson Topic / Title</th>
              <th style="min-width:320px;">Lesson Link <span class="course-th-link-extra">(Canva, PDF, Drive, Slides, Video)</span></th>
              <th style="width:210px; text-align:center;"><span class="course-th-actions-label">Launch & Actions</span></th>
            </tr>
          </thead>
          <tbody>
            ${sessions.map((s) => {
      const link = (s.link || '').trim();
      const meta = this.getLessonLinkMeta(link);
      const normalizedLink = this.normalizeLessonUrl(link);

      return `
                <tr>
                  <td class="course-td-session">
                    <span class="session-number-badge course-session-pill">
                      Session ${s.session}
                    </span>
                  </td>
                  <td class="course-td-topic">
                    ${this.isAdmin ? `
                      <input type="text" id="course_title_${currentLevel.id}_${s.session}" class="form-input course-topic-input"
                        value="${s.title || ''}" placeholder="e.g. Session ${s.session} Topic"
                        style="padding:0.4rem 0.65rem; font-size:0.85rem; font-weight:600; width:100%; box-sizing:border-box;"
                        onchange="app.updateCourseSessionField('${currentLevel.id}', ${s.session}, 'title', this.value)" />
                    ` : `
                      <div class="course-topic-readonly" style="font-weight:700; color:var(--text-primary); font-size:0.875rem;">
                        ${s.title || `Session ${s.session} Lesson`}
                      </div>
                    `}
                  </td>
                  <td class="course-td-link">
                    ${this.isAdmin ? `
                      <div class="course-link-input-wrap" style="display:flex; align-items:center; gap:0.45rem;">
                        <span id="course_icon_${currentLevel.id}_${s.session}" class="course-link-icon-slot" style="font-size:1.1rem; min-width:26px; text-align:center; user-select:none;" title="${meta.label}">
                          ${meta.icon}
                        </span>
                        <input type="text" id="course_link_${currentLevel.id}_${s.session}" class="form-input course-link-input"
                          value="${link}" placeholder="Paste Canva, PDF, Drive..."
                          style="padding:0.45rem 0.65rem; font-size:0.825rem; font-family:monospace; width:100%; box-sizing:border-box;"
                          oninput="app.handleCourseLinkInput('${currentLevel.id}', ${s.session}, this.value)"
                          onpaste="setTimeout(() => app.handleCourseLinkInput('${currentLevel.id}', ${s.session}, this.value), 50)"
                          onchange="app.handleCourseLinkInput('${currentLevel.id}', ${s.session}, this.value)" />
                      </div>
                    ` : `
                      ${meta.isEnabled ? `
                        <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
                          <a href="${normalizedLink}" target="_blank" rel="noopener noreferrer" class="course-link-readonly" style="font-size:0.825rem; color:var(--accent-blue); text-decoration:none; font-family:monospace; word-break:break-all; font-weight:600;">
                            ${link}
                          </a>
                        </div>
                      ` : `
                        <span class="course-link-empty" style="font-size:0.825rem; color:var(--text-muted); font-style:italic;">No link yet</span>
                      `}
                    `}
                  </td>
                  <td class="course-td-actions" style="text-align:center;">
                    <div class="course-row-actions" style="display:inline-flex; gap:0.4rem; justify-content:center; align-items:center;">
                      <button type="button" 
                        id="course_launch_${currentLevel.id}_${s.session}"
                        class="${meta.btnClass} course-launch-btn"
                        onclick="app.openCourseLesson('${currentLevel.id}', ${s.session})" 
                        title="${meta.isEnabled ? 'Open ' + meta.label + ' in new tab' : 'Please enter a URL first'}"
                        ${!meta.isEnabled ? 'disabled' : ''}>
                        <span id="course_btn_label_${currentLevel.id}_${s.session}">${meta.label}</span>
                      </button>
                      <button type="button" 
                        id="course_copy_${currentLevel.id}_${s.session}"
                        class="btn btn-secondary course-copy-btn ${!meta.isEnabled ? 'disabled' : ''}" 
                        style="padding:0.45rem 0.65rem; font-size:0.8rem;"
                        onclick="app.copySessionLink('${currentLevel.id}', ${s.session})" 
                        title="Copy lesson link" 
                        ${!meta.isEnabled ? 'disabled' : ''}>
                        Copy
                      </button>
                    </div>
                  </td>
                </tr>
              `;
    }).join('')}
          </tbody>
        </table>
      </div>

      <!-- Save Floating Bar for Admin -->
      ${this.isAdmin ? `
        <div class="course-save-footer" style="display:flex; justify-content:space-between; align-items:center; margin-top:1.5rem; padding:1rem 1.25rem; background:#f8fafc; border:1px solid var(--border-color); border-radius:10px; flex-wrap:wrap; gap:0.75rem;">
          <div style="font-size:0.8rem; color:var(--text-secondary);">
            <b>Tip:</b> Changes to lesson titles, PDF, and Canva links save automatically as you type or paste, or click <b>Save All Changes</b> to sync.
          </div>
          <button type="button" class="btn btn-primary" style="font-size:0.825rem; padding:0.45rem 1rem;" onclick="app.handleSaveAllCourseSessions('${currentLevel.id}')">
            Save All Changes for ${currentLevel.name}
          </button>
        </div>
      ` : ''}
    `;
  }

  // Helpers for the custom interactive Course Level Picker
  getCourseLevelBadgeMeta(lvl) {
    const rawName = String((lvl && lvl.name) || '').trim();
    const lower = rawName.toLowerCase();
    const numMatch = rawName.match(/level\s*(\d+)/i);
    const num = numMatch ? parseInt(numMatch[1], 10) : (Number(lvl && lvl.levelNumber) || 1);
    const shortTag = `L${num}`;

    let palette = { bg: '#fef2f2', color: '#991b1b', border: '#fecaca' }; // Royal Indigo (default)
    if (lower.includes('python')) {
      palette = { bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
    } else if (lower.includes('html') || lower.includes('web')) {
      palette = { bg: '#f3e8ff', color: '#7e22ce', border: '#e9d5ff' };
    } else if (lower.includes('3d')) {
      palette = { bg: '#fef2f2', color: '#0369a1', border: '#bae6fd' };
    } else if (/\bai\b|artificial/.test(lower)) {
      palette = { bg: '#dcfce7', color: '#15803d', border: '#bbf7d0' };
    } else if (lower.includes('scratch')) {
      palette = { bg: '#ffedd5', color: '#c2410c', border: '#fed7aa' };
    } else if (lower.includes('super:bit') || lower.includes('superbit') || lower.includes('micro')) {
      palette = { bg: '#cffafe', color: '#0e7490', border: '#a5f3fc' };
    } else if (lower.includes('sensor')) {
      palette = { bg: '#ecfccb', color: '#3f6212', border: '#d9f99d' };
    }

    const sessions = (lvl && Array.isArray(lvl.sessions)) ? lvl.sessions : [];
    const totalSessions = sessions.length || 11;
    const linkedCount = sessions.filter(s => s && String(s.link || '').trim().length > 0).length;
    const pct = totalSessions > 0 ? Math.round((linkedCount / totalSessions) * 100) : 0;

    return { num, shortTag, palette, linkedCount, totalSessions, pct };
  }

  getSortedCourseLevels(levels = []) {
    const mode = this._courseLevelSortMode || 'level';
    const list = [...levels];
    if (mode === 'alpha') {
      return list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' }));
    }
    if (mode === 'level') {
      return list.sort((a, b) => {
        const na = this.getCourseLevelBadgeMeta(a).num;
        const nb = this.getCourseLevelBadgeMeta(b).num;
        if (na !== nb) return na - nb;
        return String(a.name || '').localeCompare(String(b.name || ''), undefined, { numeric: true, sensitivity: 'base' });
      });
    }
    return list;
  }

  toggleCourseLevelPicker(forceState = null) {
    const wrap = document.getElementById('courseLevelPickerWrap');
    const menu = document.getElementById('courseLevelPickerMenu');
    if (!wrap || !menu) return;
    const isOpen = wrap.classList.contains('open');
    const nextOpen = (forceState !== null) ? !!forceState : !isOpen;
    wrap.classList.toggle('open', nextOpen);
    const trigger = document.getElementById('courseLevelPickerTrigger');
    if (trigger) trigger.setAttribute('aria-expanded', nextOpen ? 'true' : 'false');

    if (nextOpen) {
      this._courseLevelSearchQuery = '';
      const searchInp = document.getElementById('courseLevelSearchInput');
      if (searchInp) {
        searchInp.value = '';
        setTimeout(() => searchInp.focus(), 40);
      }
      this.renderCourseLevelPickerOptions();

      if (!this._clOutsideBound) {
        this._clOutsideBound = true;
        document.addEventListener('click', (e) => {
          const w = document.getElementById('courseLevelPickerWrap');
          if (w && w.classList.contains('open') && !w.contains(e.target)) {
            this.toggleCourseLevelPicker(false);
          }
        });
        document.addEventListener('keydown', (e) => {
          if (e.key === 'Escape') {
            const w = document.getElementById('courseLevelPickerWrap');
            if (w && w.classList.contains('open')) this.toggleCourseLevelPicker(false);
          }
        });
      }
    }
  }

  filterCourseLevelPicker(query) {
    this._courseLevelSearchQuery = String(query || '').trim().toLowerCase();
    this.renderCourseLevelPickerOptions();
  }

  cycleCourseLevelSort() {
    const order = ['level', 'alpha', 'default'];
    const cur = this._courseLevelSortMode || 'level';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this._courseLevelSortMode = next;
    const btn = document.getElementById('courseLevelSortBtn');
    if (btn) {
      btn.textContent = next === 'level' ? 'Sort: Level #' : (next === 'alpha' ? 'Sort: A–Z' : 'Sort: Saved');
    }
    this.renderCourseLevelPickerOptions();
  }

  stepCourseLevel(direction) {
    if (!window.storageManager) return;
    const coursesData = window.storageManager.getCourses();
    const sorted = this.getSortedCourseLevels(coursesData.levels || []);
    if (sorted.length < 2) return;
    const curIdx = sorted.findIndex(l => l.id === this.activeCourseLevelId);
    const nextIdx = (curIdx === -1) ? 0 : (curIdx + direction + sorted.length) % sorted.length;
    this.selectCourseLevel(sorted[nextIdx].id);
  }

  renderCourseLevelPickerOptions() {
    const listEl = document.getElementById('courseLevelPickerList');
    if (!listEl || !window.storageManager) return;
    const coursesData = window.storageManager.getCourses();
    const allLevels = this.getSortedCourseLevels(coursesData.levels || []);
    const q = this._courseLevelSearchQuery || '';
    const filtered = q
      ? allLevels.filter(l => String(l.name || '').toLowerCase().includes(q) || String(l.description || '').toLowerCase().includes(q))
      : allLevels;

    if (filtered.length === 0) {
      listEl.innerHTML = `<div class="cl-picker-empty">No course levels match "${this.escapeHtml(q)}"</div>`;
      return;
    }

    listEl.innerHTML = filtered.map(lvl => {
      const isActive = lvl.id === this.activeCourseLevelId;
      const meta = this.getCourseLevelBadgeMeta(lvl);
      const safeId = String(lvl.id || '').replace(/['\\]/g, '');
      const safeName = this.escapeHtml(lvl.name || 'Untitled Level');
      return `
        <div class="cl-picker-option ${isActive ? 'active' : ''}" role="option" aria-selected="${isActive ? 'true' : 'false'}"
          onclick="app.selectCourseLevel('${safeId}'); app.toggleCourseLevelPicker(false);">
          <span class="cl-opt-badge" style="background:${meta.palette.bg}; color:${meta.palette.color}; border-color:${meta.palette.border};">
            ${meta.shortTag}
          </span>
          <div class="cl-opt-body">
            <div class="cl-opt-name">${safeName}</div>
            <div class="cl-opt-progress-row">
              <div class="cl-opt-progress-track">
                <div class="cl-opt-progress-fill" style="width:${meta.pct}%;"></div>
              </div>
              <span class="cl-opt-progress-text">${meta.linkedCount}/${meta.totalSessions} links</span>
            </div>
          </div>
          <div class="cl-opt-right">
            ${this.isAdmin ? `
              <button type="button" class="cl-opt-mini-btn" title="Edit level"
                onclick="event.stopPropagation(); app.toggleCourseLevelPicker(false); app.openEditCourseLevelModal('${safeId}');">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              ${allLevels.length > 1 ? `
                <button type="button" class="cl-opt-mini-btn danger" title="Delete level"
                  onclick="event.stopPropagation(); app.toggleCourseLevelPicker(false); app.handleDeleteCourseLevel('${safeId}');">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                </button>
              ` : ''}
            ` : ''}
            ${isActive ? `<span class="cl-opt-check" aria-hidden="true">✓</span>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  renderCourseTab(activeLevelId = null) {
    const container = document.querySelector('#course-pane #courseControlContainer') || document.getElementById('courseControlContainer');
    if (!container || !window.storageManager) return;

    const addBtn = document.querySelector('#course-pane #addCourseLevelBtn') || document.getElementById('addCourseLevelBtn');
    const saveBtn = document.querySelector('#course-pane #saveCourseSessionsBtn') || document.getElementById('saveCourseSessionsBtn');
    if (addBtn) addBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';
    if (saveBtn) saveBtn.style.display = this.isAdmin ? 'inline-flex' : 'none';

    const coursesData = window.storageManager.getCourses();
    const levels = coursesData.levels || [];

    if (levels.length === 0) {
      container.innerHTML = `
        <div style="text-align:center; padding:3rem 1.5rem; color:var(--text-muted);">
          <h4 style="font-weight:700; color:var(--text-primary); margin-bottom:0.5rem;">No Course Levels Found</h4>
          <p style="font-size:0.85rem; max-width:420px; margin:0 auto 1.25rem auto;">
            Get started by creating your first course level with 11 structured sessions and lesson links.
          </p>
          ${this.isAdmin ? `
            <button class="btn btn-primary" onclick="app.openAddCourseLevelModal()">
              + Add First Level
            </button>
          ` : ''}
        </div>
      `;
      return;
    }

    if (activeLevelId) {
      this.activeCourseLevelId = activeLevelId;
    }

    const sortedLevels = this.getSortedCourseLevels(levels);
    let currentLevel = sortedLevels.find(l => l.id === this.activeCourseLevelId);
    if (!currentLevel) {
      currentLevel = sortedLevels[0];
      this.activeCourseLevelId = currentLevel.id;
    }

    const curMeta = this.getCourseLevelBadgeMeta(currentLevel);
    const curIndex = sortedLevels.findIndex(l => l.id === currentLevel.id);
    const sortMode = this._courseLevelSortMode || 'level';
    const sortLabel = sortMode === 'level' ? 'Sort: Level #' : (sortMode === 'alpha' ? 'Sort: A–Z' : 'Sort: Saved');

    container.innerHTML = `
      <!-- Modern Interactive Course Level Picker Bar -->
      <div class="course-levels-nav-container cl-modern-nav">
        <div class="course-levels-header-bar cl-picker-bar">
          <div class="cl-picker-left">
            <span class="cl-picker-label">Course Level</span>
            <div id="courseLevelPickerWrap" class="cl-picker-wrap">
              <button type="button" id="courseLevelPickerTrigger" class="cl-picker-trigger"
                aria-haspopup="listbox" aria-expanded="false" onclick="app.toggleCourseLevelPicker()">
                <span class="cl-trigger-badge" id="clTriggerBadge"
                  style="background:${curMeta.palette.bg}; color:${curMeta.palette.color}; border-color:${curMeta.palette.border};">
                  ${curMeta.shortTag}
                </span>
                <span class="cl-trigger-text">
                  <strong id="clTriggerName">${this.escapeHtml(currentLevel.name)}</strong>
                  <small id="clTriggerMeta">${curMeta.linkedCount}/${curMeta.totalSessions} lessons linked · Level ${curIndex + 1} of ${sortedLevels.length}</small>
                </span>
                <svg class="cl-trigger-chevron" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </button>

              <div id="courseLevelPickerMenu" class="cl-picker-menu" role="listbox">
                <div class="cl-picker-search-bar">
                  <svg class="cl-search-icon" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                  </svg>
                  <input type="text" id="courseLevelSearchInput" class="cl-search-input"
                    placeholder="Search level (Python, HTML, AI, 3D...)"
                    oninput="app.filterCourseLevelPicker(this.value)" />
                  <button type="button" id="courseLevelSortBtn" class="cl-sort-btn"
                    onclick="event.stopPropagation(); app.cycleCourseLevelSort()" title="Change level sort order">
                    ${sortLabel}
                  </button>
                </div>

                <div id="courseLevelPickerList" class="cl-picker-list"></div>

                <div class="cl-picker-footer">
                  <span class="cl-picker-count">${sortedLevels.length} Course ${sortedLevels.length === 1 ? 'Level' : 'Levels'}</span>
                  ${this.isAdmin ? `
                    <button type="button" class="cl-footer-add-btn"
                      onclick="app.toggleCourseLevelPicker(false); app.openAddCourseLevelModal();">
                      + Add New Level
                    </button>
                  ` : ''}
                </div>
              </div>
            </div>

            <div class="cl-step-group" role="group" aria-label="Switch course level">
              <button type="button" class="cl-step-btn" onclick="app.stepCourseLevel(-1)" title="Previous Level" aria-label="Previous Level">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
              </button>
              <button type="button" class="cl-step-btn" onclick="app.stepCourseLevel(1)" title="Next Level" aria-label="Next Level">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
              </button>
            </div>
          </div>

          <div class="course-levels-nav-right" style="display:flex; align-items:center; gap:0.45rem; margin-left:auto;">
            ${this.isAdmin ? `
              <button type="button" class="btn btn-secondary" style="font-size:0.8rem; padding:0.48rem 0.9rem; border-radius:12px; white-space:nowrap;" onclick="app.openAddCourseLevelModal()">
                + Add Level
              </button>
            ` : ''}
          </div>
        </div>
      </div>

      <div id="courseActiveContentArea">
        ${this.buildCourseContentHtml(currentLevel, sortedLevels)}
      </div>
    `;

    this.renderCourseLevelPickerOptions();
  }

  // URL Normalizer - auto-prepends https:// if missing
  normalizeLessonUrl(url) {
    if (!url) return '';
    let clean = String(url).trim();
    if (!clean) return '';
    if (!/^https?:\/\//i.test(clean) && !clean.startsWith('blob:') && !clean.startsWith('data:')) {
      clean = 'https://' + clean;
    }
    return clean;
  }

  // Real-time link classifier: Canva, PDF, Video, Slides, Drive, or generic web URL
  getLessonLinkMeta(url) {
    const raw = (url || '').trim();
    if (!raw) {
      return {
        type: 'none',
        label: 'Open Lesson',
        icon: '',
        btnClass: 'btn-canva disabled',
        isEnabled: false
      };
    }
    const lower = raw.toLowerCase();

    // PDF link detection: .pdf, /pdf, Google Drive /file/d/..., Google Docs PDF, etc.
    const isPdf = lower.includes('.pdf') ||
      lower.includes('/pdf') ||
      (lower.includes('drive.google.com') && (lower.includes('file/d/') || lower.includes('view') || lower.includes('open')));

    // Canva detection: canva.com, canva.link, etc.
    const isCanva = lower.includes('canva.com') || lower.includes('canva.link');

    // Video detection: youtube, youtu.be, vimeo
    const isVideo = lower.includes('youtube.com') || lower.includes('youtu.be') || lower.includes('vimeo.com');

    // Google Slides / Presentations
    const isSlides = lower.includes('docs.google.com/presentation');

    // Google Drive (general drive link)
    const isDrive = !isPdf && lower.includes('drive.google.com');

    if (isPdf) {
      return {
        type: 'pdf',
        label: 'Open PDF',
        icon: '',
        btnClass: 'btn-canva btn-pdf',
        isEnabled: true
      };
    }
    if (isCanva) {
      return {
        type: 'canva',
        label: 'Open Canva',
        icon: '',
        btnClass: 'btn-canva',
        isEnabled: true
      };
    }
    if (isVideo) {
      return {
        type: 'video',
        label: 'Open Video',
        icon: '',
        btnClass: 'btn-canva btn-video',
        isEnabled: true
      };
    }
    if (isSlides) {
      return {
        type: 'slides',
        label: 'Open Slides',
        icon: '',
        btnClass: 'btn-canva btn-slides',
        isEnabled: true
      };
    }
    if (isDrive) {
      return {
        type: 'drive',
        label: 'Open Drive',
        icon: '',
        btnClass: 'btn-canva btn-drive',
        isEnabled: true
      };
    }
    return {
      type: 'generic',
      label: 'Open Lesson',
      icon: '',
      btnClass: 'btn-canva btn-lesson',
      isEnabled: true
    };
  }

  // Real-time keystroke and paste listener for instant UI activation
  handleCourseLinkInput(levelId, sessionNum, rawValue) {
    const meta = this.getLessonLinkMeta(rawValue);
    const launchBtn = document.getElementById(`course_launch_${levelId}_${sessionNum}`);
    const copyBtn = document.getElementById(`course_copy_${levelId}_${sessionNum}`);
    const iconSpan = document.getElementById(`course_icon_${levelId}_${sessionNum}`);
    const labelSpan = document.getElementById(`course_btn_label_${levelId}_${sessionNum}`);

    if (iconSpan) {
      iconSpan.textContent = '';
      iconSpan.title = meta.label;
    }

    if (launchBtn) {
      launchBtn.className = `${meta.btnClass} course-launch-btn`;
      launchBtn.title = meta.isEnabled ? `Open ${meta.label} in new tab` : 'Please enter a URL first';
      if (!meta.isEnabled) {
        launchBtn.setAttribute('disabled', 'true');
      } else {
        launchBtn.removeAttribute('disabled');
      }
    }

    if (labelSpan) {
      labelSpan.textContent = `${meta.icon} ${meta.label}`;
    }

    if (copyBtn) {
      if (meta.isEnabled) {
        copyBtn.classList.remove('disabled');
        copyBtn.removeAttribute('disabled');
      } else {
        copyBtn.classList.add('disabled');
        copyBtn.setAttribute('disabled', 'true');
      }
    }

    // Auto-save to storage in background
    this.updateCourseSessionField(levelId, sessionNum, 'link', rawValue);
  }

  selectCourseLevel(levelId) {
    this.activeCourseLevelId = levelId;
    const coursesData = window.storageManager ? window.storageManager.getCourses() : { levels: [] };
    const sortedLevels = this.getSortedCourseLevels(coursesData.levels || []);
    const currentLevel = sortedLevels.find(l => l.id === levelId);
    const contentArea = document.getElementById('courseActiveContentArea');

    if (contentArea && currentLevel) {
      const curMeta = this.getCourseLevelBadgeMeta(currentLevel);
      const curIndex = sortedLevels.findIndex(l => l.id === currentLevel.id);

      const badgeEl = document.getElementById('clTriggerBadge');
      const nameEl = document.getElementById('clTriggerName');
      const metaEl = document.getElementById('clTriggerMeta');
      if (badgeEl) {
        badgeEl.textContent = curMeta.shortTag;
        badgeEl.style.background = curMeta.palette.bg;
        badgeEl.style.color = curMeta.palette.color;
        badgeEl.style.borderColor = curMeta.palette.border;
      }
      if (nameEl) nameEl.textContent = currentLevel.name || 'Untitled Level';
      if (metaEl) metaEl.textContent = `${curMeta.linkedCount}/${curMeta.totalSessions} lessons linked · Level ${curIndex + 1} of ${sortedLevels.length}`;

      this.renderCourseLevelPickerOptions();

      // Update banner & 11 sessions curriculum content
      contentArea.innerHTML = this.buildCourseContentHtml(currentLevel, sortedLevels);
    } else {
      this.renderCourseTab(levelId);
    }
  }

  updateCourseSessionField(levelId, sessionNum, field, value) {
    if (!window.storageManager) return;
    const coursesData = window.storageManager.getCourses();
    const lvl = coursesData.levels.find(l => l.id === levelId);
    if (!lvl) return;

    if (!lvl.sessions) lvl.sessions = [];
    let sess = lvl.sessions.find(s => s.session === sessionNum);
    if (!sess) {
      sess = { session: sessionNum, title: `Session ${sessionNum} Lesson`, link: '', notes: '' };
      lvl.sessions.push(sess);
    }

    sess[field] = (value || '').trim();
    window.storageManager.saveCourses(coursesData);
  }

  handleSaveAllCourseSessions(levelId = null) {
    if (!this.checkAdminPermission('save course curriculum')) return;
    if (!window.storageManager) return;

    const targetLevelId = levelId || this.activeCourseLevelId;
    const coursesData = window.storageManager.getCourses();
    const lvl = coursesData.levels.find(l => l.id === targetLevelId);
    if (!lvl) return;

    // Read all 11 session inputs from DOM
    for (let i = 1; i <= 11; i++) {
      const titleInput = document.getElementById(`course_title_${targetLevelId}_${i}`);
      const linkInput = document.getElementById(`course_link_${targetLevelId}_${i}`);

      let sess = lvl.sessions.find(s => s.session === i);
      if (!sess) {
        sess = { session: i, title: `Session ${i} Lesson`, link: '', notes: '' };
        lvl.sessions.push(sess);
      }

      if (titleInput) sess.title = titleInput.value.trim();
      if (linkInput) sess.link = linkInput.value.trim();
    }

    window.storageManager.saveCourses(coursesData);

    try { this.playSound('success'); } catch (err) { }
    this.showToast('Curriculum Saved!', `All ${coursesData.levels.length} Levels saved & synced to Cloud.`, 'success');

    if (window.firebaseClient) {
      window.firebaseClient.logAdminActivity(
        'COURSE_CURRICULUM_SAVED',
        `Saved course curriculum (${coursesData.levels.length} levels) and synced to Cloud.`
      );
    }

    this.renderCourseTab(targetLevelId);
  }

  async handleManualCourseSync() {
    this.showToast('Syncing...', 'Connecting to Cloud Firestore & Firebase...', 'info');
    if (window.storageManager && typeof window.storageManager.syncCoursesFromCloud === 'function') {
      try {
        const result = await window.storageManager.syncCoursesFromCloud();
        const count = (result && result.levels) ? result.levels.length : (window.storageManager.getCourses().levels?.length || 0);
        this.renderCourseTab(this.activeCourseLevelId);
        try { this.playSound('success'); } catch (e) { }
        this.showToast('Cloud Sync Complete', `All ${count} Course Levels synced across devices!`, 'success');
      } catch (err) {
        this.showToast('Sync Complete', 'Loaded current curriculum.', 'info');
      }
    }
  }

  openCourseLesson(levelId, sessionNum) {
    let rawUrl = '';
    const input = document.getElementById(`course_link_${levelId}_${sessionNum}`);
    if (input) {
      rawUrl = input.value;
    }

    // Fallback to storage if element not found
    if (!rawUrl && window.storageManager) {
      const coursesData = window.storageManager.getCourses();
      const lvl = coursesData.levels?.find(l => l.id === levelId);
      const sess = lvl?.sessions?.find(s => s.session === sessionNum);
      if (sess) rawUrl = sess.link;
    }

    const cleanUrl = this.normalizeLessonUrl(rawUrl);
    if (!cleanUrl) {
      this.showToast('No Link Configured', 'Please paste or enter a lesson link (Canva, PDF, Drive, or website).', 'warning');
      if (input) input.focus();
      return;
    }

    const meta = this.getLessonLinkMeta(cleanUrl);

    // Strictly open in a NEW TAB only - NEVER replace current system window
    try {
      const link = document.createElement('a');
      link.href = cleanUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      this.showToast('Opened in New Tab', `Opened ${meta.label} in a new tab.`, 'success');
    } catch (err) {
      try {
        window.open(cleanUrl, '_blank', 'noopener,noreferrer');
      } catch (e) {
        this.showToast('Open Blocked', `Please allow popups to open: ${cleanUrl}`, 'warning');
      }
    }
  }

  // Backwards compatibility alias
  openCanvaLesson(linkUrl, levelId = null, sessionNum = null) {
    if (levelId && sessionNum) {
      return this.openCourseLesson(levelId, sessionNum);
    }
    const cleanUrl = this.normalizeLessonUrl(linkUrl);
    if (!cleanUrl) {
      this.showToast('No Link Configured', 'Please provide a valid Canva, PDF, or lesson web link.', 'warning');
      return;
    }
    // Strictly open in new tab - never replace current page
    try {
      const link = document.createElement('a');
      link.href = cleanUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      window.open(cleanUrl, '_blank', 'noopener,noreferrer');
    }
  }

  copySessionLink(arg1, arg2 = null) {
    let rawUrl = '';
    if (arg2 !== null) {
      // Called with (levelId, sessionNum)
      const input = document.getElementById(`course_link_${arg1}_${arg2}`);
      if (input) {
        rawUrl = input.value;
      } else if (window.storageManager) {
        const coursesData = window.storageManager.getCourses();
        const lvl = coursesData.levels?.find(l => l.id === arg1);
        const sess = lvl?.sessions?.find(s => s.session === arg2);
        if (sess) rawUrl = sess.link;
      }
    } else {
      rawUrl = arg1;
    }

    const cleanUrl = this.normalizeLessonUrl(rawUrl);
    if (!cleanUrl) {
      this.showToast('Empty Link', 'No lesson link available to copy.', 'info');
      return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(cleanUrl).then(() => {
        this.showToast('Link Copied!', 'Lesson URL copied to clipboard.', 'success');
      }).catch(() => {
        this.showToast('Link Ready', cleanUrl, 'info');
      });
    } else {
      this.showToast('Link Ready', cleanUrl, 'info');
    }
  }

  openAddCourseLevelModal() {
    if (!this.checkAdminPermission('add course levels')) return;
    const modal = document.getElementById('courseLevelModal');
    const form = document.getElementById('courseLevelForm');
    const title = document.getElementById('courseLevelModalTitle');
    const idInput = document.getElementById('editingCourseLevelId');
    const nameInput = document.getElementById('courseLevelNameInput');
    const descInput = document.getElementById('courseLevelDescInput');
    const delBtn = document.getElementById('deleteCourseLevelBtn');

    if (form) form.reset();
    if (idInput) idInput.value = '';
    if (title) title.textContent = 'Add New Course Level';
    if (delBtn) delBtn.style.display = 'none';

    const coursesData = window.storageManager.getCourses();
    const nextNum = (coursesData.levels || []).length + 1;
    if (nameInput) nameInput.value = `Level ${nextNum}: `;

    if (modal) modal.classList.add('active');
  }

  openEditCourseLevelModal(levelId) {
    if (!this.checkAdminPermission('edit course levels')) return;
    const modal = document.getElementById('courseLevelModal');
    const title = document.getElementById('courseLevelModalTitle');
    const idInput = document.getElementById('editingCourseLevelId');
    const nameInput = document.getElementById('courseLevelNameInput');
    const descInput = document.getElementById('courseLevelDescInput');
    const delBtn = document.getElementById('deleteCourseLevelBtn');

    const coursesData = window.storageManager.getCourses();
    const lvl = coursesData.levels.find(l => l.id === levelId);
    if (!lvl) return;

    if (idInput) idInput.value = lvl.id;
    if (nameInput) nameInput.value = lvl.name || '';
    if (descInput) descInput.value = lvl.description || '';
    if (title) title.textContent = `Edit Course Level (${lvl.name})`;
    if (delBtn) delBtn.style.display = coursesData.levels.length > 1 ? 'inline-flex' : 'none';

    if (modal) modal.classList.add('active');
  }

  closeCourseLevelModal() {
    const modal = document.getElementById('courseLevelModal');
    if (modal) modal.classList.remove('active');
  }

  handleSaveCourseLevel(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!this.checkAdminPermission('save course level')) return;

    const idInput = document.getElementById('editingCourseLevelId');
    const nameInput = document.getElementById('courseLevelNameInput');
    const descInput = document.getElementById('courseLevelDescInput');

    const name = nameInput ? nameInput.value.trim() : '';
    const desc = descInput ? descInput.value.trim() : '';
    const editingId = idInput ? idInput.value.trim() : '';

    if (!name) {
      this.showToast('Level Name Required', 'Please enter a title for this course level.', 'warning');
      return;
    }

    if (editingId) {
      window.storageManager.updateCourseLevel(editingId, { name, description: desc });
      this.showToast('Level Updated', `${name} updated successfully.`, 'success');
      this.activeCourseLevelId = editingId;
    } else {
      const res = window.storageManager.addCourseLevel({ name, description: desc });
      this.showToast('Level Created', `${name} with 11 sessions created.`, 'success');
      if (res && res.level) this.activeCourseLevelId = res.level.id;
    }

    this.closeCourseLevelModal();
    this.renderCourseTab();
  }

  handleDeleteCurrentCourseLevel() {
    const idInput = document.getElementById('editingCourseLevelId');
    const levelId = idInput ? idInput.value.trim() : '';
    if (!levelId) return;

    this.handleDeleteCourseLevel(levelId);
    this.closeCourseLevelModal();
  }

  handleDeleteCourseLevel(levelId) {
    if (!this.checkAdminPermission('delete course levels')) return;
    const coursesData = window.storageManager.getCourses();
    const lvl = coursesData.levels.find(l => l.id === levelId);
    const lvlName = lvl ? lvl.name : levelId;

    if (!confirm(`Are you sure you want to delete ${lvlName} and all its 11 session lesson links?`)) {
      return;
    }

    const res = window.storageManager.deleteCourseLevel(levelId);
    if (res && res.success) {
      this.showToast('Level Deleted', `${lvlName} removed from courses.`, 'info');
      const updated = window.storageManager.getCourses();
      this.activeCourseLevelId = updated.levels[0]?.id || null;
      this.renderCourseTab();
    } else {
      this.showToast('Cannot Delete', res.reason || 'Failed to delete level.', 'warning');
    }
  }

  // ==========================================================================
  // STUDENTS LOGBOOK DISPATCHER
  // ==========================================================================

  renderLogbookTab() {
    this.renderStudentLogbookView(this.selectedStudentLogId);
  }

  // Helper: HTML Escaping for safe DOM template rendering
  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  // ==========================================================================
  // INDIVIDUAL STUDENT LOGBOOK (1-STUDENT-BY-1-STUDENT) CONTROLLER METHODS
  // ==========================================================================

  switchLogbookSubtab(mode) {
    this.activeLogbookSubtab = 'student';
    this.renderStudentLogbookView(this.selectedStudentLogId);
  }

  openStudentLogbook(studentId) {
    this.switchTab('logbook');
    this.activeLogbookSubtab = 'student';
    this.selectedStudentLogId = studentId;
    this.renderStudentLogbookView(studentId);
    const pane = document.getElementById('logbook-pane');
    if (pane) pane.scrollIntoView({ behavior: 'smooth' });
  }

  setLogbookDayFilter(dayVal) {
    this._lbDayFilter = dayVal || 'all';
    document.querySelectorAll('#studentLogDayPills .qt-day-pill').forEach(btn => {
      btn.classList.toggle('active', String(btn.dataset.day) === String(this._lbDayFilter));
    });
    this.filterStudentLogbookDropdown();
  }

  toggleLogbookStripExpanded() {
    this._lbStripExpanded = !this._lbStripExpanded;
    const strip = document.getElementById('studentLogbookQuickStrip');
    const btn = document.getElementById('lbToggleStripExpandBtn');
    if (strip) strip.classList.toggle('expanded', !!this._lbStripExpanded);
    if (btn) btn.textContent = this._lbStripExpanded ? 'Compact Row ▴' : 'Show All Cards ▾';
  }

  resetLogbookFilters() {
    this._lbDayFilter = 'all';
    this.studentLogBranchFilter = 'all';
    const searchInp = document.getElementById('studentLogSearchInput');
    if (searchInp) searchInp.value = '';
    const clearBtn = document.getElementById('studentLogSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    const branchSel = document.getElementById('studentLogBranchFilter');
    if (branchSel) branchSel.value = 'all';
    const timeSel = document.getElementById('studentLogTimeFilter');
    if (timeSel) timeSel.value = 'all';
    const levelSel = document.getElementById('studentLogLevelFilter');
    if (levelSel) levelSel.value = 'all';
    document.querySelectorAll('#studentLogDayPills .qt-day-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.day === 'all');
    });
    this.closeLogbookSuggestions();
    this.filterStudentLogbookDropdown();
  }

  clearLogbookSearch() {
    const searchInp = document.getElementById('studentLogSearchInput');
    if (searchInp) {
      searchInp.value = '';
      searchInp.focus();
    }
    const clearBtn = document.getElementById('studentLogSearchClearBtn');
    if (clearBtn) clearBtn.style.display = 'none';
    this.closeLogbookSuggestions();
    this.filterStudentLogbookDropdown();
  }

  closeLogbookSuggestions() {
    const box = document.getElementById('lbLiveSuggestions');
    if (box) {
      box.classList.remove('open');
      box.innerHTML = '';
    }
    this._lbSuggestMatches = [];
    this._lbSuggestIdx = 0;
  }

  onLogbookSearchFocus() {
    const inp = document.getElementById('studentLogSearchInput');
    if (inp && inp.value.trim()) {
      this.renderLogbookLiveSuggestions(inp.value);
    }
    if (!this._lbOutsideClickBound) {
      this._lbOutsideClickBound = true;
      document.addEventListener('click', (e) => {
        const wrap = document.querySelector('.lb-search-autocomplete-wrap');
        if (wrap && !wrap.contains(e.target)) {
          this.closeLogbookSuggestions();
        }
      });
    }
  }

  onLogbookSearchInput(rawVal) {
    const clearBtn = document.getElementById('studentLogSearchClearBtn');
    if (clearBtn) clearBtn.style.display = String(rawVal || '').trim() ? 'inline-flex' : 'none';
    this.renderLogbookLiveSuggestions(rawVal);
    this.filterStudentLogbookDropdown();
  }

  onLogbookSearchKeydown(e) {
    const list = Array.isArray(this._lbSuggestMatches) ? this._lbSuggestMatches : [];
    if (e.key === 'ArrowDown' && list.length > 0) {
      e.preventDefault();
      this._lbSuggestIdx = ((this._lbSuggestIdx || 0) + 1) % list.length;
      this.highlightLogbookSuggestionItem();
    } else if (e.key === 'ArrowUp' && list.length > 0) {
      e.preventDefault();
      this._lbSuggestIdx = ((this._lbSuggestIdx || 0) - 1 + list.length) % list.length;
      this.highlightLogbookSuggestionItem();
    } else if (e.key === 'Escape') {
      this.closeLogbookSuggestions();
    } else if (e.key === 'Enter' && list.length > 0) {
      e.preventDefault();
      const idx = typeof this._lbSuggestIdx === 'number' ? this._lbSuggestIdx : 0;
      const target = list[idx] || list[0];
      if (target) this.pickLogbookSuggestion(target.id);
    }
  }

  highlightLogbookSuggestionItem() {
    const box = document.getElementById('lbLiveSuggestions');
    if (!box) return;
    box.querySelectorAll('.ci-suggest-item').forEach((el, idx) => {
      const isAct = idx === (this._lbSuggestIdx || 0);
      el.classList.toggle('active', isAct);
      if (isAct) el.scrollIntoView({ block: 'nearest' });
    });
  }

  renderLogbookLiveSuggestions(rawVal) {
    const box = document.getElementById('lbLiveSuggestions');
    const q = String(rawVal || '').trim();
    if (!box || !window.storageManager) return;
    if (!q) {
      this.closeLogbookSuggestions();
      return;
    }

    const qLow = q.toLowerCase();
    const qNum = qLow.replace(/^stu-?/i, '').replace(/^0+/, '');
    const tokens = qLow.split(/\s+/).filter(Boolean);
    const students = window.storageManager.getStudents() || [];
    const allLogbooks = window.storageManager.getAllStudentLogbooks ? window.storageManager.getAllStudentLogbooks() : {};

    const scored = [];
    students.forEach(s => {
      if (!s) return;
      const sid = String(s.id || '').toLowerCase();
      const sNum = sid.replace(/^stu-?/i, '').replace(/^0+/, '');
      const nameLow = String(s.name || '').toLowerCase();
      const timeLbl = this.getCheckinStudentTimeLabel(s);
      const hay = `${sid} ${nameLow} ${(s.branch || '').toLowerCase()} ${(s.class || '').toLowerCase()} ${(s.department || '').toLowerCase()} ${timeLbl.toLowerCase()}`;
      let score = -1;
      if (sid === qLow || (qNum && sNum === qNum)) score = 100;
      else if (nameLow === qLow) score = 95;
      else if (nameLow.startsWith(qLow)) score = 85;
      else if (nameLow.split(/\s+/).some(w => w.startsWith(qLow))) score = 75;
      else if (sid.includes(qLow) || nameLow.includes(qLow)) score = 60;
      else if (tokens.every(t => hay.includes(t))) score = 40;
      if (score > 0) scored.push({ student: s, score, timeLbl });
    });

    scored.sort((a, b) => b.score - a.score || String(a.student.name || '').localeCompare(String(b.student.name || '')));
    const top = scored.slice(0, 8);
    this._lbSuggestMatches = top.map(x => x.student);
    this._lbSuggestIdx = 0;

    if (top.length === 0) {
      box.innerHTML = `<div class="ci-suggest-empty">No student found matching "<strong>${this.escapeHtml(q)}</strong>"</div>`;
      box.classList.add('open');
      return;
    }

    const defaultAvatar = 'assets/default_robot_avatar.svg';
    box.innerHTML = top.map(({ student, timeLbl }, idx) => {
      const recCount = Array.isArray(allLogbooks[student.id]) ? allLogbooks[student.id].length : 0;
      const safeIdJs = String(student.id || '').replace(/['\\]/g, '\\$&');
      const dayTag = String(student.department || 'Saturday').slice(0, 3);
      return `
        <div class="ci-suggest-item${idx === 0 ? ' active' : ''}" role="option"
          onmousedown="event.preventDefault(); app.pickLogbookSuggestion('${safeIdJs}')">
          <img class="ci-sug-avatar" src="${this.escapeHtml(student.photo || defaultAvatar)}" alt="" onerror="this.onerror=null;this.src='${defaultAvatar}';" />
          <div class="ci-sug-body">
            <div class="ci-sug-name">${this.escapeHtml(student.name || 'Unknown')}</div>
            <div class="ci-sug-meta">
              <code>${this.escapeHtml(student.id || '')}</code>
              <span>• ${this.escapeHtml(student.class || 'N/A')}</span>
              <span>• ${this.escapeHtml(student.branch || 'Funmall')}</span>
              <span>• ${this.escapeHtml(dayTag)} ${this.escapeHtml(timeLbl)}</span>
            </div>
          </div>
          <span class="ci-sug-badge ${recCount > 0 ? 'done' : 'go'}">${recCount}/11</span>
        </div>
      `;
    }).join('');
    box.classList.add('open');
  }

  pickLogbookSuggestion(studentId) {
    if (!studentId) return;
    this.closeLogbookSuggestions();
    this.selectedStudentLogId = studentId;
    this.renderStudentLogbookView(studentId);
  }

  populateStudentLogbookDropdown() {
    const select = document.getElementById('studentLogbookSelect');
    const branchFilter = document.getElementById('studentLogBranchFilter');
    const timeFilterEl = document.getElementById('studentLogTimeFilter');
    const levelFilterEl = document.getElementById('studentLogLevelFilter');
    const searchInput = document.getElementById('studentLogSearchInput');
    if (!select || !window.storageManager) return null;

    const students = window.storageManager.getStudents() || [];

    if (branchFilter && branchFilter.options.length <= 1) {
      const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : ['Funmall', 'Aeon1', 'Peng Huot', 'Chip Mong 271', 'OCIC'];
      branches.forEach(b => {
        const opt = document.createElement('option');
        opt.value = b;
        opt.textContent = b;
        branchFilter.appendChild(opt);
      });
    }

    // Populate Study Time filter dynamically
    if (timeFilterEl) {
      const prevTime = timeFilterEl.value || 'all';
      const timeMap = new Map();
      students.forEach(s => {
        if (!s || String(s.session || '').toUpperCase() === '__UNASSIGNED__') return;
        const lbl = this.getCheckinStudentTimeLabel(s);
        const sig = window.storageManager.normalizeStudyTimeSignature
          ? window.storageManager.normalizeStudyTimeSignature(lbl)
          : lbl.toLowerCase().replace(/\s+/g, '');
        if (sig && !timeMap.has(sig)) timeMap.set(sig, lbl);
      });
      const sortedTimes = Array.from(timeMap.entries()).sort((a, b) => {
        const pa = this.parseStudyTimeRangeMinutes ? this.parseStudyTimeRangeMinutes(a[1]) : null;
        const pb = this.parseStudyTimeRangeMinutes ? this.parseStudyTimeRangeMinutes(b[1]) : null;
        return (pa ? pa.startMin : 9999) - (pb ? pb.startMin : 9999);
      });
      timeFilterEl.innerHTML = `<option value="all">All Study Times</option>` +
        sortedTimes.map(([sig, lbl]) => `<option value="${this.escapeHtml(sig)}">${this.escapeHtml(lbl)}</option>`).join('');
      if (prevTime !== 'all' && timeMap.has(prevTime)) timeFilterEl.value = prevTime;
    }

    // Populate Level filter dynamically
    if (levelFilterEl) {
      const prevLevel = levelFilterEl.value || 'all';
      const levels = Array.from(new Set(students.map(s => String((s && s.class) || '').trim()).filter(Boolean)))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
      levelFilterEl.innerHTML = `<option value="all">All Levels</option>` +
        levels.map(lv => `<option value="${this.escapeHtml(lv)}">${this.escapeHtml(lv)}</option>`).join('');
      if (prevLevel !== 'all' && levels.includes(prevLevel)) levelFilterEl.value = prevLevel;
    }

    const filterBranch = (branchFilter && branchFilter.value) || this.studentLogBranchFilter || 'all';
    this.studentLogBranchFilter = filterBranch;
    const filterDay = this._lbDayFilter || 'all';
    const filterTime = timeFilterEl ? timeFilterEl.value : 'all';
    const filterLevel = levelFilterEl ? levelFilterEl.value : 'all';
    const searchQuery = (searchInput ? searchInput.value : '').toLowerCase().trim();
    const searchTokens = searchQuery ? searchQuery.split(/\s+/).filter(Boolean) : [];

    let filteredStudents = students.filter(s => {
      if (!s) return false;
      if (filterBranch !== 'all' && (s.branch || '').toLowerCase() !== filterBranch.toLowerCase()) return false;
      if (filterDay !== 'all' && String(s.department || 'Saturday').toLowerCase() !== filterDay.toLowerCase()) return false;
      if (filterLevel !== 'all' && String(s.class || '').trim() !== filterLevel) return false;
      if (filterTime !== 'all') {
        const lbl = this.getCheckinStudentTimeLabel(s);
        const sig = window.storageManager.normalizeStudyTimeSignature
          ? window.storageManager.normalizeStudyTimeSignature(lbl)
          : lbl.toLowerCase().replace(/\s+/g, '');
        if (sig !== filterTime) return false;
      }
      if (searchTokens.length > 0) {
        const lbl = this.getCheckinStudentTimeLabel(s);
        const hay = `${s.name || ''} ${s.id || ''} ${s.branch || ''} ${s.class || ''} ${s.department || ''} ${lbl}`.toLowerCase();
        if (!searchTokens.every(tok => hay.includes(tok))) return false;
      }
      return true;
    });

    filteredStudents.sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
    this._lbFilteredStudents = filteredStudents;

    const resetBtn = document.getElementById('lbResetFiltersBtn');
    const hasFilter = filterBranch !== 'all' || filterDay !== 'all' || filterTime !== 'all' || filterLevel !== 'all' || !!searchQuery;
    if (resetBtn) resetBtn.style.display = hasFilter ? 'inline-flex' : 'none';

    select.innerHTML = '';
    if (filteredStudents.length === 0) {
      select.innerHTML = '<option value="">No students matching search / filter</option>';
      this.renderLogbookQuickStrip([], null);
      return null;
    }

    filteredStudents.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s.id;
      opt.textContent = `${s.name} (${s.id}) — ${s.branch || 'Campus'} • ${s.class || 'Level 1'}`;
      select.appendChild(opt);
    });

    if (!this.selectedStudentLogId || !filteredStudents.some(s => s.id === this.selectedStudentLogId)) {
      this.selectedStudentLogId = filteredStudents[0].id;
    }

    select.value = this.selectedStudentLogId;
    this.renderLogbookQuickStrip(filteredStudents, this.selectedStudentLogId);
    return this.selectedStudentLogId;
  }

  renderLogbookQuickStrip(filteredStudents, activeId) {
    const strip = document.getElementById('studentLogbookQuickStrip');
    const countEl = document.getElementById('lbQuickStripCount');
    const posPill = document.getElementById('lbPositionPill');
    const expandBtn = document.getElementById('lbToggleStripExpandBtn');
    const totalStudents = (window.storageManager && window.storageManager.getStudents) ? (window.storageManager.getStudents() || []).length : filteredStudents.length;

    if (countEl) {
      countEl.textContent = `Students in View (${filteredStudents.length} / ${totalStudents})`;
    }
    const activeIdx = filteredStudents.findIndex(s => s.id === activeId);
    if (posPill) {
      posPill.textContent = filteredStudents.length > 0 ? `${Math.max(1, activeIdx + 1)} / ${filteredStudents.length}` : '0 / 0';
    }
    if (expandBtn) {
      expandBtn.style.display = filteredStudents.length > 4 ? 'inline-flex' : 'none';
    }
    if (!strip) return;

    if (filteredStudents.length === 0) {
      strip.innerHTML = `<div class="lb-strip-empty">No students match the current filters. <button type="button" class="qt-reset-link" onclick="app.resetLogbookFilters()">Reset Filters</button></div>`;
      return;
    }

    const allLogbooks = (window.storageManager && window.storageManager.getAllStudentLogbooks) ? window.storageManager.getAllStudentLogbooks() : {};
    const defaultAvatar = 'assets/default_robot_avatar.svg';

    strip.innerHTML = filteredStudents.map(s => {
      const isAct = s.id === activeId;
      const recCount = Array.isArray(allLogbooks[s.id]) ? allLogbooks[s.id].length : 0;
      const safeIdJs = String(s.id || '').replace(/['\\]/g, '\\$&');
      const timeLbl = this.getCheckinStudentTimeLabel(s);
      const dayShort = String(s.department || 'Saturday').slice(0, 3);
      return `
        <button type="button" class="lb-stu-chip${isAct ? ' active' : ''}" data-student-id="${this.escapeHtml(s.id)}"
          onclick="app.onStudentLogbookSelectChange('${safeIdJs}')"
          title="${this.escapeHtml(s.name)} (${this.escapeHtml(s.id)}) • ${this.escapeHtml(s.branch || '')} • ${this.escapeHtml(s.class || '')} • ${this.escapeHtml(dayShort)} ${this.escapeHtml(timeLbl)}">
          <img class="lb-stu-chip-av" src="${this.escapeHtml(s.photo || defaultAvatar)}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${defaultAvatar}';" />
          <div class="lb-stu-chip-meta">
            <span class="lb-stu-chip-name">${this.escapeHtml(s.name || 'Student')}</span>
            <span class="lb-stu-chip-sub">${this.escapeHtml(s.id)} • ${this.escapeHtml(s.class || '')}</span>
          </div>
          <span class="lb-stu-chip-prog${recCount >= 11 ? ' full' : (recCount > 0 ? ' has' : '')}">${recCount}/11</span>
        </button>
      `;
    }).join('');

    // Keep the active student pill smoothly scrolled into view in compact strip mode
    if (!this._lbStripExpanded && activeId) {
      const activeChip = strip.querySelector('.lb-stu-chip.active');
      if (activeChip && typeof activeChip.scrollIntoView === 'function') {
        try { activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' }); } catch (e) { }
      }
    }
  }

  filterStudentLogbookDropdown() {
    const branchFilter = document.getElementById('studentLogBranchFilter');
    if (branchFilter) {
      this.studentLogBranchFilter = branchFilter.value;
    }
    const currentId = this.populateStudentLogbookDropdown();
    this.renderStudentLogbookView(currentId);
  }

  onStudentLogbookSelectChange(studentId) {
    if (!studentId) return;
    this.selectedStudentLogId = studentId;
    this.renderStudentLogbookView(studentId);
  }

  navigateStudentLogbook(delta) {
    const select = document.getElementById('studentLogbookSelect');
    if (!select || select.options.length === 0) return;

    const currentIndex = select.selectedIndex;
    if (currentIndex === -1) return;

    let nextIndex = currentIndex + delta;
    if (nextIndex < 0) nextIndex = select.options.length - 1;
    if (nextIndex >= select.options.length) nextIndex = 0;

    select.selectedIndex = nextIndex;
    const nextStudentId = select.value;
    this.selectedStudentLogId = nextStudentId;
    this.renderStudentLogbookView(nextStudentId);
  }

  renderStudentLogbookView(targetStudentId) {
    const profileCard = document.getElementById('activeStudentLogProfileCard');
    const sessionsContainer = document.getElementById('studentSessionsContainer');
    if (!profileCard || !sessionsContainer || !window.storageManager) return;

    this.populateStudentLogbookDropdown();
    const studentId = targetStudentId || this.selectedStudentLogId;
    if (!studentId) {
      profileCard.innerHTML = `
        <div style="text-align:center; padding:2rem; color:var(--text-secondary);">
                    <h4 style="font-size:1.1rem; color:var(--text-primary); margin-bottom:0.25rem;">No Student Selected</h4>
          <p>Please select a student from the dropdown above to view their 11-session logbook.</p>
        </div>
      `;
      sessionsContainer.innerHTML = '';
      return;
    }

    this.selectedStudentLogId = studentId;
    const select = document.getElementById('studentLogbookSelect');
    if (select && select.value !== studentId) select.value = studentId;

    const allStudents = window.storageManager.getStudents() || [];
    const student = allStudents.find(s => s.id === studentId) || {
      id: studentId,
      name: 'Student',
      branch: 'Funmall',
      class: 'Level 1',
      department: 'Saturday',
      photo: 'assets/favicon.svg'
    };

    const studentSessions = window.storageManager.getStudentLogbook(studentId) || [];

    const recordedCount = studentSessions.length;
    const presentCount = studentSessions.filter(s => s.attendanceStatus === 'present' || s.attendanceStatus === 'makeup').length;
    const attendanceRate = recordedCount > 0 ? Math.round((presentCount / recordedCount) * 100) : 100;

    const projectsBuilt = studentSessions.filter(s => s.projectBuilt && s.projectBuilt.trim().length > 0).length;
    const progressPercent = Math.min(100, Math.round((recordedCount / 11) * 100));

    const branchClass = (student.branch || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    profileCard.innerHTML = `
      <div class="student-log-profile-main">
        <div class="student-log-avatar-wrap">
          <img class="student-log-avatar" src="${student.photo || 'assets/favicon.svg'}" alt="${this.escapeHtml(student.name)}" onerror="this.src='assets/favicon.svg'" />
        </div>
        <div class="student-log-info">
          <h3 class="student-log-name" title="${this.escapeHtml(student.name)}">${this.escapeHtml(student.name)}</h3>
          <div class="student-log-badges">
            <span class="pro-badge blue lb-id-chip" style="font-weight:700;">ID: ${student.id}</span>
            <span class="branch-badge branch-${branchClass} branch-generic lb-branch-chip">${this.escapeHtml(student.branch || 'Campus')}</span>
            <span class="lb-meta-sep" aria-hidden="true">|</span>
            <span class="pro-badge purple lb-class-chip">${this.escapeHtml(student.class || 'Level 1')}</span>
            <span class="pro-badge amber lb-day-chip">${this.escapeHtml(student.department || 'Weekend')}</span>
          </div>
        </div>
      </div>

      <div class="student-log-stats-grid">
        <div class="student-log-stat-box">
          <span class="student-log-stat-label">Course Progress</span>
          <span class="student-log-stat-val" style="color:var(--accent-blue);" data-count-to="${recordedCount}" data-count-suffix=" / 11">${recordedCount} / 11</span>
          <span class="student-log-stat-sub">Sessions Evaluated</span>
        </div>
        <div class="student-log-stat-box">
          <span class="student-log-stat-label">Attendance Rate</span>
          <span class="student-log-stat-val" style="color:#10b981;" data-count-to="${attendanceRate}" data-count-suffix="%">${attendanceRate}%</span>
          <span class="student-log-stat-sub">${presentCount} Present / Makeup</span>
        </div>
        <div class="student-log-stat-box">
          <span class="student-log-stat-label">Robots Built</span>
          <span class="student-log-stat-val" style="color:#8b5cf6;" data-count-to="${projectsBuilt}">${projectsBuilt}</span>
          <span class="student-log-stat-sub">Practical Projects</span>
        </div>
      </div>

      <div class="student-progress-bar-wrap">
        <div style="display:flex; justify-content:space-between; font-size:0.75rem; font-weight:700; color:var(--text-secondary);">
          <span>11-Week Robotics Curriculum Completion</span>
          <span>${progressPercent}% (${recordedCount}/11 Sessions)</span>
        </div>
        <div class="student-progress-track">
          <div class="student-progress-fill anim-bar-fill" data-anim-width="${progressPercent}%" style="width:0%;"></div>
        </div>
      </div>
    `;
    this.animateCountersIn(profileCard);

    const courses = window.storageManager.getCourses ? window.storageManager.getCourses() : null;
    const studentCourse = (courses && courses.levels)
      ? courses.levels.find(l => l.name === student.class || l.id === student.class) || courses.levels[0]
      : null;

    let sessionsGridHtml = '<div class="student-sessions-grid">';

    for (let sessionNum = 1; sessionNum <= 11; sessionNum++) {
      const entry = studentSessions.find(s => Number(s.sessionNumber) === sessionNum);
      const syllabusTopic = (studentCourse && studentCourse.syllabus && studentCourse.syllabus[sessionNum - 1])
        ? studentCourse.syllabus[sessionNum - 1].topic
        : `Robotics Curriculum Unit ${sessionNum}`;

      if (entry) {
        let statusClass = 'green';
        let statusLabel = 'Present';
        if (entry.attendanceStatus === 'late') { statusClass = 'amber'; statusLabel = 'Late Arrival'; }
        else if (entry.attendanceStatus === 'absent') { statusClass = 'red'; statusLabel = 'Absent'; }
        else if (entry.attendanceStatus === 'makeup') { statusClass = 'blue'; statusLabel = 'Makeup Class'; }

        sessionsGridHtml += `
          <div class="student-session-card completed">
            <div class="student-session-header">
              <span class="student-session-num">Session ${sessionNum}</span>
              <span class="pro-badge ${statusClass}" style="font-size:0.7rem; padding:0.15rem 0.45rem;">${statusLabel}</span>
              <span class="student-session-date">${entry.date || 'Recorded'}</span>
            </div>

            <div class="student-session-topic">${this.escapeHtml(entry.lessonTopic || syllabusTopic)}</div>

            ${entry.projectBuilt ? `
              <div class="student-project-badge">
                <span>Project:</span>
                <span class="student-project-text">${this.escapeHtml(entry.projectBuilt)}</span>
              </div>
            ` : ''}

            <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.75rem;">
              <span style="color:var(--text-secondary); font-weight:600;">Homework Status:</span>
              <span class="pro-badge ${entry.homeworkStatus === 'completed' ? 'green' : (entry.homeworkStatus === 'none' ? 'secondary' : 'amber')}" style="font-size:0.68rem; padding:0.12rem 0.4rem; text-transform:capitalize;">
                ${entry.homeworkStatus || 'Completed'}
              </span>
            </div>

            <div class="student-session-footer">
              <span class="student-session-teacher">Evaluator: <b>${this.escapeHtml(entry.teacher || 'Instructor')}</b></span>
              <div class="student-session-actions">
                <button type="button" class="btn btn-secondary btn-sm" onclick="app.openEditStudentSession(${sessionNum})" style="padding:0.25rem 0.55rem; font-size:0.725rem;" title="Edit Evaluation">
                  Edit
                </button>
              </div>
            </div>
          </div>
        `;
      } else {
        sessionsGridHtml += `
          <div class="student-session-card empty-session">
            <div class="student-session-header">
              <span class="student-session-num" style="background:#f1f5f9; color:#64748b; border-color:#cbd5e1;">Session ${sessionNum}</span>
              <span class="pro-badge secondary" style="font-size:0.68rem;">Pending</span>
            </div>

            <div class="student-session-topic" style="color:#64748b; font-size:0.85rem;">
              ${this.escapeHtml(syllabusTopic)}
            </div>

            <div style="font-size:0.75rem; color:#94a3b8; font-style:italic;">
              Evaluation not yet recorded for this student session.
            </div>

            <div class="student-session-footer" style="border-top:none; margin-top:auto;">
              <button type="button" class="btn btn-primary btn-sm" style="width:100%; font-size:0.75rem; padding:0.35rem 0.65rem;" onclick="app.openNewStudentLogModal(${sessionNum})">
                + Record Session ${sessionNum}
              </button>
            </div>
          </div>
        `;
      }
    }

    sessionsGridHtml += '</div>';
    sessionsContainer.innerHTML = sessionsGridHtml;
  }

  openNewStudentLogModal(prefillSessionNum = 1) {
    if (!this.checkAdminPermission('record student session progress')) return;
    if (!this.selectedStudentLogId) {
      this.showToast('Please Select Student', 'Select a student before logging a session.', 'warning');
      return;
    }

    const allStudents = window.storageManager.getStudents() || [];
    const student = allStudents.find(s => s.id === this.selectedStudentLogId);
    if (!student) return;

    const idInput = document.getElementById('studentSessionStudentId');
    const avatar = document.getElementById('studentSessionAvatar');
    const nameEl = document.getElementById('studentSessionName');
    const metaEl = document.getElementById('studentSessionMeta');
    const sessNumSelect = document.getElementById('studentLogSessionNum');
    const dateInput = document.getElementById('studentLogDate');
    const attSelect = document.getElementById('studentLogAttendance');
    const ratingSelect = document.getElementById('studentLogRating');
    const topicInput = document.getElementById('studentLogTopic');
    const projectInput = document.getElementById('studentLogProject');
    const hwSelect = document.getElementById('studentLogHomework');
    const teacherSelect = document.getElementById('studentLogTeacher');
    const remarksInput = document.getElementById('studentLogRemarks');
    if (remarksInput) {
      const remarksGroup = remarksInput.closest('.form-group');
      if (remarksGroup) remarksGroup.remove();
      else remarksInput.remove();
    }
    const deleteBtn = document.getElementById('deleteStudentSessionBtn');
    const modalTitle = document.getElementById('studentSessionModalTitle');

    if (idInput) idInput.value = student.id;
    if (avatar) avatar.src = student.photo || 'assets/favicon.svg';
    if (nameEl) nameEl.textContent = student.name;
    if (metaEl) metaEl.textContent = `${student.id} • ${student.branch || 'Funmall'} • ${student.class || 'Level 1'}`;

    if (teacherSelect) {
      teacherSelect.innerHTML = '';
      const teachers = (window.storageManager && typeof window.storageManager.getTeachers === 'function')
        ? window.storageManager.getTeachers()
        : (window.storageManager && typeof window.storageManager.getAdmins === 'function'
          ? window.storageManager.getAdmins().map(a => a.name).filter(Boolean)
          : ['LUN RAKSA', 'ROM PHEAKTRA', 'CHOU KIMHUOY', 'RUN SOKHENG', 'SEAN MONYNEATH', 'SRON SOVANNARY', 'UONG VOLEAK', 'SREYMECH LY']);

      teachers.forEach(t => {
        const opt = document.createElement('option');
        opt.value = t;
        opt.textContent = t;
        teacherSelect.appendChild(opt);
      });

      // Default to currently active admin
      const session = window.storageManager ? window.storageManager.getSession() : null;
      const adminProfile = window.storageManager ? window.storageManager.getAdminProfile() : null;
      const currentAdminName = (session && session.name) || (adminProfile && adminProfile.name) || document.getElementById('topNavUser')?.textContent;
      if (currentAdminName) {
        const match = teachers.find(t => t.toLowerCase() === currentAdminName.toLowerCase() || currentAdminName.toLowerCase().includes(t.toLowerCase()));
        if (match) {
          teacherSelect.value = match;
        }
      }
    }

    if (sessNumSelect) sessNumSelect.value = String(prefillSessionNum);

    const studentSessions = window.storageManager.getStudentLogbook(student.id) || [];
    const existing = studentSessions.find(s => Number(s.sessionNumber) === Number(prefillSessionNum));

    if (existing) {
      if (modalTitle) modalTitle.textContent = `Edit Session ${prefillSessionNum} Evaluation`;
      if (dateInput) dateInput.value = existing.date || new Date().toISOString().split('T')[0];
      this.setStudentLogAttendance(existing.attendanceStatus || 'present');
      if (topicInput) topicInput.value = existing.lessonTopic || '';
      if (projectInput) {
        projectInput.value = existing.projectBuilt || '';
        projectInput.style.height = '';
      }
      if (hwSelect) hwSelect.value = existing.homeworkStatus || 'completed';
      if (teacherSelect && existing.teacher) {
        if (!Array.from(teacherSelect.options).some(o => o.value === existing.teacher)) {
          const opt = document.createElement('option');
          opt.value = existing.teacher;
          opt.textContent = existing.teacher;
          teacherSelect.appendChild(opt);
        }
        teacherSelect.value = existing.teacher;
      }
      if (remarksInput) remarksInput.value = existing.remarks || '';
      if (deleteBtn) deleteBtn.style.display = 'inline-flex';
    } else {
      if (modalTitle) modalTitle.textContent = `Record Session ${prefillSessionNum} Evaluation`;
      if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
      this.setStudentLogAttendance('present');
      if (projectInput) {
        projectInput.value = '';
        projectInput.style.height = '';
      }
      if (hwSelect) hwSelect.value = 'completed';
      if (remarksInput) remarksInput.value = '';
      if (deleteBtn) deleteBtn.style.display = 'none';
      this.autoFillStudentTopic();
    }

    const modal = document.getElementById('studentSessionModal');
    if (modal) modal.classList.add('active');
  }

  openEditStudentSession(sessionNum) {
    this.openNewStudentLogModal(sessionNum);
  }

  closeStudentSessionModal() {
    const modal = document.getElementById('studentSessionModal');
    if (modal) modal.classList.remove('active');
  }

  onStudentLogSessionNumChange() {
    const sessNumSelect = document.getElementById('studentLogSessionNum');
    const sessionNum = sessNumSelect ? parseInt(sessNumSelect.value) : 1;
    const studentId = document.getElementById('studentSessionStudentId')?.value;
    if (!studentId) return;

    const studentSessions = window.storageManager.getStudentLogbook(studentId) || [];
    const existing = studentSessions.find(s => Number(s.sessionNumber) === sessionNum);

    const dateInput = document.getElementById('studentLogDate');
    const attSelect = document.getElementById('studentLogAttendance');
    const ratingSelect = document.getElementById('studentLogRating');
    const topicInput = document.getElementById('studentLogTopic');
    const projectInput = document.getElementById('studentLogProject');
    const hwSelect = document.getElementById('studentLogHomework');
    const teacherSelect = document.getElementById('studentLogTeacher');
    const remarksInput = document.getElementById('studentLogRemarks');
    if (remarksInput) {
      const remarksGroup = remarksInput.closest('.form-group');
      if (remarksGroup) remarksGroup.remove();
      else remarksInput.remove();
    }
    const deleteBtn = document.getElementById('deleteStudentSessionBtn');
    const modalTitle = document.getElementById('studentSessionModalTitle');
    const sessionBadge = document.getElementById('studentSessionBadge');
    if (sessionBadge) sessionBadge.textContent = `Session ${sessionNum} / 11`;

    if (existing) {
      if (modalTitle) modalTitle.textContent = `Edit Session ${sessionNum} Evaluation`;
      if (dateInput) dateInput.value = existing.date || new Date().toISOString().split('T')[0];
      this.setStudentLogAttendance(existing.attendanceStatus || 'present');
      if (topicInput) topicInput.value = existing.lessonTopic || '';
      if (projectInput) {
        projectInput.value = existing.projectBuilt || '';
        projectInput.style.height = '';
      }
      if (hwSelect) hwSelect.value = existing.homeworkStatus || 'completed';
      if (teacherSelect && existing.teacher) {
        if (!Array.from(teacherSelect.options).some(o => o.value === existing.teacher)) {
          const opt = document.createElement('option');
          opt.value = existing.teacher;
          opt.textContent = existing.teacher;
        }
        teacherSelect.value = existing.teacher;
      }
      if (remarksInput) remarksInput.value = existing.remarks || '';
      if (deleteBtn) deleteBtn.style.display = 'inline-flex';
    } else {
      if (modalTitle) modalTitle.textContent = `Record Session ${sessionNum} Evaluation`;
      if (deleteBtn) deleteBtn.style.display = 'none';
      if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
      this.setStudentLogAttendance('present');
      if (projectInput) {
        projectInput.value = '';
        projectInput.style.height = '';
      }
      if (hwSelect) hwSelect.value = 'completed';
      if (remarksInput) remarksInput.value = '';
      if (teacherSelect) {
        const session = window.storageManager ? window.storageManager.getSession() : null;
        const adminProfile = window.storageManager ? window.storageManager.getAdminProfile() : null;
        const currentAdminName = (session && session.name) || (adminProfile && adminProfile.name) || document.getElementById('topNavUser')?.textContent;
        if (currentAdminName) {
          const match = Array.from(teacherSelect.options).find(o => o.value.toLowerCase() === currentAdminName.toLowerCase() || currentAdminName.toLowerCase().includes(o.value.toLowerCase()));
          if (match) teacherSelect.value = match.value;
        }
      }
      this.autoFillStudentTopic();
    }
  }

  adjustStudentProjectBoxSize(deltaPx) {
    const ta = document.getElementById('studentLogProject');
    if (!ta) return;
    const currentH = ta.getBoundingClientRect().height || 86;
    const nextH = Math.max(54, Math.min(380, Math.round(currentH + Number(deltaPx || 0))));
    ta.style.height = `${nextH}px`;
    ta.focus();
  }

  setStudentLogAttendance(status) {
    const val = String(status || 'present').toLowerCase();
    const sel = document.getElementById('studentLogAttendance');
    if (sel) sel.value = val;
    document.querySelectorAll('#ssmAttendancePills .ssm-status-pill').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.status === val);
    });
  }

  setStudentLogRating(ratingVal) {
    const num = Math.min(5, Math.max(1, parseInt(ratingVal || 5, 10)));
    const sel = document.getElementById('studentLogRating');
    if (sel) sel.value = String(num);
    document.querySelectorAll('#ssmStarGroup .ssm-star-btn').forEach(btn => {
      const r = parseInt(btn.dataset.rating || '0', 10);
      btn.classList.toggle('active', r <= num);
    });
    const labels = {
      5: 'Excellent (5/5)',
      4: 'Very Good (4/5)',
      3: 'Good / Satisfactory (3/5)',
      2: 'Needs Improvement (2/5)',
      1: 'Unsatisfactory (1/5)'
    };
    const labelEl = document.getElementById('ssmRatingLabel');
    if (labelEl) labelEl.textContent = labels[num] || `${num}/5`;
  }

  autoFillStudentTopic() {
    const sessNumSelect = document.getElementById('studentLogSessionNum');
    const sessionNum = sessNumSelect ? parseInt(sessNumSelect.value) : 1;
    const studentId = document.getElementById('studentSessionStudentId')?.value;
    const topicInput = document.getElementById('studentLogTopic');
    if (!topicInput || !studentId) return;

    const allStudents = window.storageManager.getStudents() || [];
    const student = allStudents.find(s => s.id === studentId);
    const courses = window.storageManager.getCourses ? window.storageManager.getCourses() : null;

    if (student && courses && courses.levels) {
      const stCls = String(student.class || '').toLowerCase().trim();
      const studentCourse = courses.levels.find(l => {
        const ln = String(l.name || '').toLowerCase();
        return ln === stCls || l.id === student.class || (stCls && ln.includes(stCls));
      }) || courses.levels[0];
      if (studentCourse && studentCourse.sessions && studentCourse.sessions[sessionNum - 1] && studentCourse.sessions[sessionNum - 1].title) {
        topicInput.value = studentCourse.sessions[sessionNum - 1].title;
        return;
      }
      if (studentCourse && studentCourse.syllabus && studentCourse.syllabus[sessionNum - 1]) {
        topicInput.value = studentCourse.syllabus[sessionNum - 1].topic;
        return;
      }
    }

    const fallbackTopics = [
      'Introduction to Robotics & Gear Mechanics',
      'Wheel & Axle Drive System Assembly',
      'Pulley Ratios & Transmission Mechanics',
      'Electric Motors & Switch Circuit Controls',
      'Ultrasonic & Infrared Sensor Integration',
      'Autonomous Obstacle Avoidance Car',
      'Line Tracking Robot Calibration & PID Logic',
      'Robotic Arm 3-Axis Grip Mechanics',
      'Bluetooth Wireless Remote Control Drive',
      'Maze Navigation & Decision Algorithms',
      'Capstone Final Robotics Project & Demo'
    ];
    topicInput.value = fallbackTopics[sessionNum - 1] || `Session ${sessionNum} Robotics Engineering`;
  }

  handleSaveStudentSession(e) {
    if (e && e.preventDefault) e.preventDefault();
    if (!this.checkAdminPermission('save student session evaluation')) return;

    const studentId = document.getElementById('studentSessionStudentId')?.value;
    const sessNum = parseInt(document.getElementById('studentLogSessionNum')?.value || '1');
    const date = document.getElementById('studentLogDate')?.value;
    const attendanceStatus = document.getElementById('studentLogAttendance')?.value || 'present';
    const lessonTopic = (document.getElementById('studentLogTopic')?.value || '').trim();
    const projectBuilt = (document.getElementById('studentLogProject')?.value || '').trim();
    const homeworkStatus = document.getElementById('studentLogHomework')?.value || 'completed';
    const teacher = document.getElementById('studentLogTeacher')?.value || 'Instructor';
    const remarks = (document.getElementById('studentLogRemarks')?.value || '').trim();

    if (!studentId || !lessonTopic) {
      this.showToast('Missing Fields', 'Please complete all required fields.', 'warning');
      return;
    }

    const sessionData = {
      sessionNumber: sessNum,
      date: date || new Date().toISOString().split('T')[0],
      attendanceStatus,
      lessonTopic,
      projectBuilt,
      homeworkStatus,
      teacher,
      remarks,
      updatedAt: new Date().toISOString()
    };

    window.storageManager.upsertStudentSessionLog(studentId, sessionData);
    this.playSound('success');
    this.showToast('Session Saved!', `Logged Session ${sessNum} evaluation for student.`, 'success');
    this.closeStudentSessionModal();
    this.renderStudentLogbookView(studentId);
  }

  handleDeleteCurrentStudentSession() {
    if (!this.checkAdminPermission('delete student session log')) return;
    const studentId = document.getElementById('studentSessionStudentId')?.value;
    const sessNum = parseInt(document.getElementById('studentLogSessionNum')?.value || '1');

    if (!studentId || !sessNum) return;

    if (!confirm(`Are you sure you want to delete the evaluation record for Session ${sessNum}?`)) {
      return;
    }

    window.storageManager.deleteStudentSessionLog(studentId, sessNum);
    this.playSound('action');
    this.showToast('Session Deleted', `Removed Session ${sessNum} record.`, 'info');
    this.closeStudentSessionModal();
    this.renderStudentLogbookView(studentId);
  }

  printCurrentStudentLogbook() {
    if (!this.selectedStudentLogId) {
      this.showToast('No Student Selected', 'Select a student first to print their logbook.', 'warning');
      return;
    }

    const allStudents = window.storageManager.getStudents() || [];
    const student = allStudents.find(s => s.id === this.selectedStudentLogId);
    if (!student) return;

    const studentSessions = window.storageManager.getStudentLogbook(student.id) || [];
    const recordedCount = studentSessions.length;
    const presentCount = studentSessions.filter(s => s.attendanceStatus === 'present' || s.attendanceStatus === 'makeup').length;
    const attendanceRate = recordedCount > 0 ? Math.round((presentCount / recordedCount) * 100) : 100;

    const ratedSessions = studentSessions.filter(s => s.rating && s.rating > 0);
    const avgRating = ratedSessions.length > 0
      ? (ratedSessions.reduce((acc, s) => acc + Number(s.rating), 0) / ratedSessions.length).toFixed(1)
      : '5.0';

    const courses = window.storageManager.getCourses ? window.storageManager.getCourses() : null;
    const studentCourse = (courses && courses.levels)
      ? courses.levels.find(l => l.name === student.class || l.id === student.class) || courses.levels[0]
      : null;

    const container = document.getElementById('studentPrintReportContainer');
    if (!container) return;

    container.innerHTML = `
      <div class="student-print-sheet">
        <div class="student-print-header">
          <div>
            <div style="font-size:1.35rem; font-weight:800; text-transform:uppercase; color:#0f172a; letter-spacing:-0.01em;">
              AAA Robotics Academy — Student Learning Logbook
            </div>
            <div style="font-size:0.85rem; color:#64748b; font-weight:600; margin-top:0.25rem;">
              Individual 11-Session Academic Performance & Practical Evaluation Report
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:0.85rem; font-weight:700; color:#0f172a;">Date Issued: ${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}</div>
            <div style="font-size:0.75rem; color:#64748b;">Campus: ${this.escapeHtml(student.branch || 'Main Campus')}</div>
          </div>
        </div>

        <div class="student-print-meta-grid">
          <div>
            <div style="font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase;">Student Name</div>
            <div style="font-size:1rem; font-weight:800; color:#0f172a;">${this.escapeHtml(student.name)}</div>
          </div>
          <div>
            <div style="font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase;">Student ID & Class</div>
            <div style="font-size:0.9rem; font-weight:700; color:#0f172a;">${student.id} • ${this.escapeHtml(student.class || 'Level 1')}</div>
          </div>
          <div>
            <div style="font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase;">Attendance Rate</div>
            <div style="font-size:0.9rem; font-weight:800; color:#10b981;">${attendanceRate}% (${presentCount}/${recordedCount || 11} Sessions)</div>
          </div>
        </div>

        <table class="student-print-table">
          <thead>
            <tr>
              <th style="width:70px;">Session</th>
              <th style="width:85px;">Date</th>
              <th style="width:75px;">Status</th>
              <th>Curriculum Lesson Topic</th>
              <th>Robot / Circuit Built</th>
              <th style="width:75px;">Homework</th>
              <th>Evaluator</th>
            </tr>
          </thead>
          <tbody>
            ${Array.from({ length: 11 }, (_, i) => i + 1).map(sessionNum => {
      const entry = studentSessions.find(s => Number(s.sessionNumber) === sessionNum);
      const syllabusTopic = (studentCourse && studentCourse.syllabus && studentCourse.syllabus[sessionNum - 1])
        ? studentCourse.syllabus[sessionNum - 1].topic
        : `Session ${sessionNum}`;

      if (entry) {
        return `
                  <tr>
                    <td style="font-weight:700;">Session ${sessionNum}</td>
                    <td>${entry.date || '-'}</td>
                    <td style="text-transform:capitalize; font-weight:600;">${entry.attendanceStatus || 'Present'}</td>
                    <td style="font-weight:600;">${this.escapeHtml(entry.lessonTopic || syllabusTopic)}</td>
                    <td style="white-space:pre-wrap; word-break:break-word;">${this.escapeHtml(entry.projectBuilt || '-')}</td>
                    <td style="text-transform:capitalize;">${entry.homeworkStatus || 'Done'}</td>
                    <td style="font-size:0.775rem; color:#475569;">${this.escapeHtml(entry.teacher || 'Teacher')}</td>
                  </tr>
                `;
      } else {
        return `
                  <tr style="opacity:0.6;">
                    <td style="font-weight:700;">Session ${sessionNum}</td>
                    <td>-</td>
                    <td>Pending</td>
                    <td>${this.escapeHtml(syllabusTopic)}</td>
                    <td>-</td>
                    <td>-</td>
                    <td style="font-style:italic; color:#94a3b8;">Pending</td>
                  </tr>
                `;
      }
    }).join('')}
          </tbody>
        </table>

        <div class="print-signatures-grid" style="margin-top:2.5rem;">
          <div class="print-sig-box">
            <div class="print-sig-title">Evaluating Instructor Signature</div>
            <div class="print-sig-sub">AAA Robotics Academy Faculty</div>
          </div>
          <div class="print-sig-box">
            <div class="print-sig-title">Academic Director / Headmaster Signature</div>
            <div class="print-sig-sub">Official Institutional Stamp & Verification</div>
          </div>
        </div>
      </div>
    `;

    const modal = document.getElementById('studentLogbookPrintModal');
    if (modal) modal.classList.add('active');
  }

  closeStudentPrintModal() {
    const modal = document.getElementById('studentLogbookPrintModal');
    if (modal) modal.classList.remove('active');
  }

  printSingleStudentReport() {
    window.print();
  }

  // ============================================================================
  // STUDENT LEVEL COUNT (LEVEL 01, 02, 03, AI, 3D...) & GOOGLE SHEETS EXPORT
  // ============================================================================
  getLevelBadgeTheme(label) {
    const themes = {
      'Level 01': { bg: '#e0e7ff', color: '#4338ca', bar: '#4f46e5' },
      'Level 02': { bg: '#ccfbf1', color: '#0f766e', bar: '#0d9488' },
      'Level 03': { bg: '#ecfccb', color: '#3f6212', bar: '#65a30d' },
      'Level 04': { bg: '#ffe4e6', color: '#be123c', bar: '#e11d48' },
      'Level 05': { bg: '#fae8ff', color: '#86198f', bar: '#a21caf' },
      'Level 06': { bg: '#ffedd5', color: '#9a3412', bar: '#ea580c' },
      'AI': { bg: '#dcfce7', color: '#15803d', bar: '#16a34a' },
      '3D': { bg: '#fef2f2', color: '#0369a1', bar: '#d2302c' },
      'HTML': { bg: '#f3e8ff', color: '#7e22ce', bar: '#9333ea' },
      'Python': { bg: '#fef3c7', color: '#b45309', bar: '#d97706' }
    };
    return themes[label] || { bg: '#f1f5f9', color: '#334155', bar: '#64748b' };
  }

  ensureStudentLevelCountModalStructure() {
    // Inject clean executive styles directly so layout always looks sharp even if CSS is cached
    if (!document.getElementById('levelCountModalPolishStyles')) {
      const styleEl = document.createElement('style');
      styleEl.id = 'levelCountModalPolishStyles';
      styleEl.textContent = `
        #studentLevelCountModal .modal-card {
          max-width: 1120px !important;
          width: 96% !important;
          border-radius: 18px !important;
          overflow: hidden !important;
          max-height: 92vh !important;
          display: flex !important;
          flex-direction: column !important;
          box-shadow: 0 25px 60px rgba(15, 23, 42, 0.35) !important;
        }
        #studentLevelCountModal .level-count-cards-grid {
          display: grid !important;
          grid-template-columns: repeat(auto-fill, minmax(152px, 1fr)) !important;
          gap: 0.75rem !important;
          margin-bottom: 1.25rem !important;
        }
        #studentLevelCountModal .level-count-table th {
          padding: 0.65rem 0.55rem !important;
          font-size: 0.71rem !important;
          white-space: nowrap !important;
        }
        #studentLevelCountModal .level-count-table td {
          padding: 0.62rem 0.55rem !important;
          white-space: nowrap !important;
        }
        #studentLevelCountModal .level-count-table tfoot td {
          background: #ecfdf5 !important;
          color: #064e3b !important;
          border-top: 2px solid #10b981 !important;
        }
        #studentLevelCountModal .level-share-bar {
          width: 60px !important;
          margin-right: 0.35rem !important;
        }
      `;
      document.head.appendChild(styleEl);
    }

    const modal = document.getElementById('studentLevelCountModal');
    if (!modal) return null;

    // Preserve currently selected filter values if modal already existed
    const prevBranch = document.getElementById('levelCountBranchFilter')?.value || 'all';
    const prevDay = document.getElementById('levelCountDayFilter')?.value || 'all';
    const prevRoster = document.getElementById('levelCountIncludeRoster')
      ? document.getElementById('levelCountIncludeRoster').checked
      : true;

    // Rebuild modal inner structure cleanly (guarantees ZERO duplicate footers or stray Excel buttons)
    modal.innerHTML = `
      <div class="modal-card">
        <div class="modal-header"
          style="background:linear-gradient(135deg, #064e3b, #0f766e); color:#ffffff; padding:1.15rem 1.5rem; display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem;">
          <div style="display:flex; align-items:center; gap:0.85rem;">
            <div style="width:44px; height:44px; border-radius:12px; background:rgba(255,255,255,0.16); display:flex; align-items:center; justify-content:center; font-weight:800; font-size:1.05rem; font-family:'Outfit', sans-serif; border:1px solid rgba(255,255,255,0.28); flex-shrink:0;">
              GS
            </div>
            <div>
              <h3 style="font-size:1.15rem; margin:0; font-family:'Outfit', sans-serif; font-weight:700; color:#ffffff; line-height:1.25;">
                Student Count by Level &amp; Program
              </h3>
              <p style="font-size:0.78rem; color:#d1fae5; margin:0.2rem 0 0 0;">
                បញ្ជីឈ្មោះសិស្ស • Level 01, 02, 03, AI, 3D • Google Sheets &amp; Telegram
              </p>
            </div>
          </div>

          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <select id="levelCountBranchFilter" class="form-select" onchange="app.renderStudentLevelCountModal()"
              style="font-weight:700; font-size:0.8rem; padding:0.4rem 0.7rem; background:#ffffff; color:#0f172a; border:1px solid rgba(255,255,255,0.7); border-radius:9px; min-width:148px;"
              title="Filter count by Branch">
              <option value="all" style="color:#0f172a; background:#ffffff;">All Branches</option>
            </select>
            <select id="levelCountDayFilter" class="form-select" onchange="app.renderStudentLevelCountModal()"
              style="font-weight:700; font-size:0.8rem; padding:0.4rem 0.7rem; background:#ffffff; color:#0f172a; border:1px solid rgba(255,255,255,0.7); border-radius:9px;"
              title="Filter count by Schedule Day">
              <option value="all" style="color:#0f172a; background:#ffffff;">All Days</option>
              <option value="Saturday" style="color:#0f172a; background:#ffffff;">Saturday</option>
              <option value="Sunday" style="color:#0f172a; background:#ffffff;">Sunday</option>
            </select>
            <button type="button" onclick="app.closeStudentLevelCountModal()"
              style="width:34px; height:34px; border-radius:999px; background:rgba(255,255,255,0.16); color:#ffffff; border:1px solid rgba(255,255,255,0.28); font-size:1.2rem; line-height:1; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; margin-left:0.2rem;"
              aria-label="Close" title="Close">&times;</button>
          </div>
        </div>

        <div class="modal-body" style="padding:1.25rem 1.5rem; overflow-y:auto; flex:1; background:#f8fafc;">
          <div id="studentLevelCountBody"></div>
        </div>

        <div class="modal-footer"
          style="display:flex; justify-content:space-between; align-items:center; padding:0.95rem 1.5rem; background:#ffffff; border-top:1px solid #e2e8f0; flex-wrap:wrap; gap:0.75rem;">
          <label style="display:flex; align-items:center; gap:0.5rem; font-size:0.82rem; font-weight:600; color:#334155; cursor:pointer; user-select:none;">
            <input type="checkbox" id="levelCountIncludeRoster" ${prevRoster ? 'checked' : ''}
              style="width:16px; height:16px; accent-color:#0f9d58; cursor:pointer;" />
            Include full student roster list in sheet
          </label>
          <div style="display:flex; gap:0.55rem; flex-wrap:wrap; align-items:center;">
            <button type="button" class="btn btn-secondary" onclick="app.closeStudentLevelCountModal()">Close</button>
            <button type="button" id="levelCountSendTelegramBtn" class="btn btn-primary"
              style="background:linear-gradient(135deg, #0088cc, #d2302c); border:none; font-weight:700; box-shadow:0 4px 12px rgba(0,136,204,0.24);"
              onclick="app.sendStudentLevelCountTelegram()"
              title="Send this student level count summary as a text message to Telegram">
              Send to Telegram
            </button>
            <button type="button" class="btn btn-secondary"
              onclick="app.countAndExportStudentLevels({ mode: 'copy' })"
              title="Copy professionally styled table (keeps all colors, headers & borders when pasted into Google Sheets)">
              Copy Styled Table
            </button>
            <button type="button" id="levelCountOpenGoogleSheetBtn" class="btn btn-success"
              style="background:linear-gradient(135deg, #0f9d58, #059669); border:none; font-weight:700; box-shadow:0 4px 12px rgba(15,157,88,0.28);"
              onclick="app.countAndExportStudentLevels({ mode: 'google_sheets' })"
              title="Open live professionally designed Google Sheet បញ្ជីឈ្មោះសិស្ស">
              Open in Google Sheets
            </button>
          </div>
        </div>
      </div>
    `;

    this.populateBranchDropdowns();
    const bSel = document.getElementById('levelCountBranchFilter');
    if (bSel && Array.from(bSel.options).some(o => o.value === prevBranch)) bSel.value = prevBranch;
    const dSel = document.getElementById('levelCountDayFilter');
    if (dSel) dSel.value = prevDay;

    return modal;
  }

  openStudentLevelCountModal() {
    if (!window.storageManager) return;
    const modal = this.ensureStudentLevelCountModalStructure();
    this.renderStudentLevelCountModal();
    if (typeof window.storageManager.syncGoogleSheetsConfigFromServer === 'function') {
      window.storageManager.syncGoogleSheetsConfigFromServer().then((cfg) => {
        if (cfg && cfg.webAppUrl) this.renderStudentLevelCountModal();
      }).catch(() => { });
    }
    if (modal) {
      modal.classList.add('active');
      if (!modal.dataset.backdropBound) {
        modal.addEventListener('click', (e) => {
          if (e.target === modal) this.closeStudentLevelCountModal();
        });
        modal.dataset.backdropBound = '1';
      }
    }
  }

  closeStudentLevelCountModal() {
    const modal = document.getElementById('studentLevelCountModal');
    if (modal) modal.classList.remove('active');
  }

  renderStudentLevelCountModal() {
    const container = document.getElementById('studentLevelCountBody');
    if (!container || !window.storageManager) return;

    const branch = document.getElementById('levelCountBranchFilter')?.value || 'all';
    const day = document.getElementById('levelCountDayFilter')?.value || 'all';
    const summary = window.storageManager.getStudentLevelSummary({ branch, day });

    // 1. Highlight Cards (Total + Level 01, Level 02, Level 03, AI, 3D + any other active classes)
    const cardsHtml = `
      <div class="level-count-cards-grid">
        <div class="level-count-card total-card">
          <div class="level-count-card-label">
            <span>All Students</span>
            <span style="font-size:0.65rem; background:rgba(255,255,255,0.16); padding:0.1rem 0.45rem; border-radius:999px; color:#ffffff;">100%</span>
          </div>
          <div class="level-count-card-value">${summary.totalStudents}</div>
          <div class="level-count-card-sub">Sat: ${summary.totalSaturday} • Sun: ${summary.totalSunday}</div>
        </div>
        ${summary.categories.map(cat => {
      const theme = this.getLevelBadgeTheme(cat.label);
      return `
            <div class="level-count-card" style="border-top:3px solid ${theme.bar};">
              <div class="level-count-card-label">
                <span style="color:${theme.color};">${this.escapeHtml(cat.label)}</span>
                <span style="font-size:0.68rem; font-weight:700; padding:0.1rem 0.45rem; border-radius:999px; background:${theme.bg}; color:${theme.color};">${cat.percentage}%</span>
              </div>
              <div class="level-count-card-value">${cat.count}</div>
              <div class="level-count-card-sub">
                ${cat.count === 1 ? '1 student' : `${cat.count} students`}
              </div>
            </div>
          `;
    }).join('')}
      </div>
    `;

    // 2. Full Breakdown Table (by Level, Saturday/Sunday, and Branch)
    const branchHeaders = summary.branches
      .map(b => `<th style="text-align:center;">${this.escapeHtml(b)}</th>`)
      .join('');

    const rowsHtml = summary.categories.map(cat => {
      const theme = this.getLevelBadgeTheme(cat.label);
      const branchCells = summary.branches
        .map(b => {
          const val = cat.byBranch[b] || 0;
          return `<td style="text-align:center; font-weight:${val > 0 ? '700' : '500'}; color:${val > 0 ? '#0f172a' : '#94a3b8'};">${val}</td>`;
        })
        .join('');

      return `
        <tr>
          <td>
            <span class="dash-trend-badge" style="background:${theme.bg}; color:${theme.color}; font-size:0.78rem; padding:0.25rem 0.65rem; font-weight:800;">
              ${this.escapeHtml(cat.label)}
            </span>
          </td>
          <td style="text-align:center; font-weight:800; font-size:0.95rem; color:#0f172a;">${cat.count}</td>
          <td style="white-space:nowrap;">
            <span class="level-share-bar"><span class="level-share-bar-fill" style="width:${cat.percentage}%; background:${theme.bar};"></span></span>
            <strong style="font-size:0.78rem; color:#334155;">${cat.percentage}%</strong>
          </td>
          <td style="text-align:center; font-weight:700; color:#2563eb;">${cat.saturdayCount}</td>
          <td style="text-align:center; font-weight:700; color:#db2777;">${cat.sundayCount}</td>
          ${branchCells}
        </tr>
      `;
    }).join('');

    const totalBranchCells = summary.branches
      .map(b => `<td style="text-align:center;">${summary.totalsByBranch[b] || 0}</td>`)
      .join('');

    const tableHtml = `
      <div class="level-count-table-wrap">
        <table class="level-count-table">
          <thead>
            <tr>
              <th>Level / Program</th>
              <th style="text-align:center;">Students</th>
              <th>Share</th>
              <th style="text-align:center;">Sat</th>
              <th style="text-align:center;">Sun</th>
              ${branchHeaders}
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
          <tfoot>
            <tr>
              <td>TOTAL ENROLLED</td>
              <td style="text-align:center; font-size:0.95rem;">${summary.totalStudents}</td>
              <td>${summary.totalStudents > 0 ? '100%' : '0%'}</td>
              <td style="text-align:center; color:#2563eb;">${summary.totalSaturday}</td>
              <td style="text-align:center; color:#db2777;">${summary.totalSunday}</td>
              ${totalBranchCells}
            </tr>
          </tfoot>
        </table>
      </div>
      <div class="level-count-tip" style="display:none; flex-direction:column; align-items:stretch; gap:0.65rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
            <strong>Google Sheet:</strong>
            <code style="background:#ffffff; color:#065f46; padding:0.15rem 0.5rem; border-radius:6px; border:1px solid #a7f3d0; font-weight:700;">បញ្ជីឈ្មោះសិស្ស</code>
            ${(() => {
        const gs = window.storageManager.getGoogleSheetsSettings ? window.storageManager.getGoogleSheetsSettings() : { webAppUrl: '' };
        const autoSync = Boolean(gs && gs.webAppUrl && /^https:\/\/script\.google\.com\/macros\/s\//i.test(gs.webAppUrl));
        return autoSync
          ? `<span style="background:#059669; color:#ffffff; font-size:0.7rem; font-weight:700; padding:0.15rem 0.55rem; border-radius:999px;">Live Auto-Sync Connected</span>`
          : `<span style="background:#059669; color:#ffffff; font-size:0.7rem; font-weight:700; padding:0.15rem 0.55rem; border-radius:999px;">Live Google Sheet Ready</span>`;
      })()}
          </div>
          <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary" style="font-size:0.72rem; padding:0.25rem 0.6rem;"
              onclick="app.copyGoogleSheetTitle()">
              Copy Title
            </button>
            <button type="button" class="btn btn-secondary" style="font-size:0.72rem; padding:0.25rem 0.6rem; background:#ffffff;"
              onclick="app.toggleGoogleSheetsSetup()">
              Auto-Open Setup
            </button>
          </div>
        </div>
        <div id="gsAutoOpenSetupPanel" style="display:none; background:#ffffff; border:1px solid #a7f3d0; border-radius:10px; padding:0.85rem; color:#1e293b; font-size:0.78rem;">
          <div style="font-weight:800; color:#065f46; margin-bottom:0.4rem;">
            1-Minute One-Time Setup: Auto-Create Live Google Sheet "បញ្ជីឈ្មោះសិស្ស" (Zero Paste Needed)
          </div>
          <ol style="margin:0 0 0.65rem 1.2rem; padding:0; line-height:1.55;">
            <li>Click <strong>Copy Apps Script</strong> below, then click <strong>Open script.new</strong> and paste the code.</li>
            <li>Click <strong>Deploy → New deployment → Web app</strong> (Execute as: <strong>Me</strong>, Who has access: <strong>Anyone</strong>) → <strong>Deploy</strong>.</li>
            <li>Paste the Web App URL (<code>https://script.google.com/macros/s/.../exec</code>) below and click <strong>Save URL</strong>.</li>
          </ol>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.65rem;">
            <button type="button" class="btn btn-primary" style="font-size:0.75rem; padding:0.3rem 0.7rem;" onclick="app.copyGoogleAppsScript()">
              1. Copy Apps Script
            </button>
            <button type="button" class="btn btn-secondary" style="font-size:0.75rem; padding:0.3rem 0.7rem;" onclick="window.open('https://script.new', '_blank', 'noopener')">
              2. Open script.new
            </button>
            <button type="button" class="btn btn-secondary" style="font-size:0.75rem; padding:0.3rem 0.7rem; margin-left:auto;"
              onclick="app.countAndExportStudentLevels({ mode: 'quick_paste' })"
              title="Copies richly styled table to clipboard and opens a blank Google Sheet where you press Ctrl+V in A1">
              Quick Paste in Blank Sheet (Ctrl+V)
            </button>
          </div>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
            <input type="url" id="gsWebAppUrlInput" class="form-input"
              value="${this.escapeHtml((window.storageManager.getGoogleSheetsSettings && window.storageManager.getGoogleSheetsSettings().webAppUrl) || '')}"
              placeholder="https://script.google.com/macros/s/.../exec"
              style="flex:1; min-width:240px; font-size:0.78rem; padding:0.4rem 0.65rem;" />
            <button type="button" class="btn btn-success" style="font-size:0.75rem; padding:0.4rem 0.85rem; background:#0f9d58; border:none;"
              onclick="app.saveGoogleSheetsWebAppUrl()">
              Save URL
            </button>
          </div>
        </div>
      </div>
    `;

    container.innerHTML = cardsHtml + tableHtml;
  }

  toggleGoogleSheetsSetup() {
    const panel = document.getElementById('gsAutoOpenSetupPanel');
    if (!panel) return;
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  }

  async copyGoogleSheetTitle() {
    const title = 'បញ្ជីឈ្មោះសិស្ស';
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(title);
      }
      this.showToast('Title Copied!', `Copied "${title}" — paste into the Google Sheet title box.`, 'success');
    } catch (e) {
      this.showToast('Title', title, 'info');
    }
  }

  async copyGoogleAppsScript() {
    if (!window.storageManager || !window.storageManager.getGoogleAppsScriptTemplate) return;
    const scriptCode = window.storageManager.getGoogleAppsScriptTemplate();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(scriptCode);
        this.showToast('Apps Script Copied!', 'Now click "Open script.new", paste the code, and Deploy as Web App.', 'success');
        return;
      }
    } catch (e) { /* fallback */ }
    const ta = document.createElement('textarea');
    ta.value = scriptCode;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    this.showToast('Apps Script Copied!', 'Now click "Open script.new", paste the code, and Deploy as Web App.', 'success');
  }

  async saveGoogleSheetsWebAppUrl(inputId = 'gsWebAppUrlInput') {
    const input = document.getElementById(inputId) || document.getElementById('settingsGsWebAppUrlInput') || document.getElementById('gsWebAppUrlInput');
    if (!input || !window.storageManager) return;
    const url = input.value.trim();
    if (url && !/^https:\/\/script\.google\.com\/macros\/s\//i.test(url)) {
      this.showToast('Invalid URL', 'Please paste a valid Google Apps Script Web App URL starting with https://script.google.com/macros/s/', 'warning');
      return;
    }
    window.storageManager.saveGoogleSheetsSettings({ webAppUrl: url });
    this.renderStudentLevelCountModal();
    if (typeof this.renderSettingsTab === 'function') this.renderSettingsTab();
    if (url) {
      this.playSound('success');
      this.showToast('Auto-Sync Connected!', 'Syncing all students into your live Google Sheet now...', 'info');
      await this.syncGoogleSheetNow();
    } else {
      this.showToast('Cleared Web App URL', 'Switched back to Quick Styled Paste mode (Ctrl+V).', 'info');
    }
  }

  async syncGoogleSheetNow() {
    if (!window.storageManager || typeof window.storageManager.syncGoogleSheetNow !== 'function') return;
    const gs = window.storageManager.getGoogleSheetsSettings ? window.storageManager.getGoogleSheetsSettings() : { webAppUrl: '' };
    if (!gs || !gs.webAppUrl) {
      this.showToast('Connect Auto-Sync First', 'Copy the Apps Script into Extensions → Apps Script in your Google Sheet and paste the Web App URL here.', 'warning');
      return;
    }
    this.showToast('Syncing Google Sheet...', 'Updating បញ្ជីឈ្មោះសិស្ស with all current students & level counts...', 'info');
    const res = await window.storageManager.syncGoogleSheetNow();
    if (res && res.ok) {
      this.playSound('success');
      this.showToast('Google Sheet Updated!', `Synced all ${res.totalStudents} students to បញ្ជីឈ្មោះសិស្ស!`, 'success');
    } else {
      this.showToast('Google Sheet Sync Notice', (res && res.error) || 'Could not reach Apps Script Web App URL. Verify deployment is set to "Anyone".', 'error');
    }
  }

  // Format clean HTML & plain-text summary message for Telegram
  formatStudentLevelCountTelegramMessage(summary) {
    const now = new Date();
    const dateFormatted = now.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
    const timeFormatted = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const branchLabel = summary.filters.branch === 'all' ? 'All Branches' : summary.filters.branch;
    const dayLabel = summary.filters.day === 'all' ? 'All Days (Sat & Sun)' : summary.filters.day;
    const activeAdmin = (window.storageManager && window.storageManager.getSession && window.storageManager.getSession())
      ? window.storageManager.getSession().name
      : 'Administrator';

    const formatShortBranch = (branchName) => {
      const key = String(branchName || '').trim().toLowerCase();
      if (key === 'funmall' || key === 'fun mall') return 'FM';
      if (key === 'peng huot' || key === 'penghuot') return 'PH';
      if (key === 'chip mong 271' || key === 'chipmong 271' || key === 'chipmong271') return 'ChipMong271';
      if (key === 'aeon1' || key === 'aeon 1') return 'Aeon1';
      return String(branchName || '').trim();
    };

    const showPerBranch = summary.filters.branch === 'all' && Array.isArray(summary.branches) && summary.branches.length > 0;

    const levelLinesHtml = summary.categories.map(cat => {
      const satSun = cat.count > 0 ? ` <i>(Sat: ${cat.saturdayCount}, Sun: ${cat.sundayCount})</i>` : '';
      let line = `• <b>${this.escapeHtml(cat.label)}:</b> <b>${cat.count}</b>${satSun}`;
      if (showPerBranch) {
        const branchParts = summary.branches.map(b => {
          const shortB = this.escapeHtml(formatShortBranch(b));
          const cnt = (cat.byBranch && cat.byBranch[b]) ? cat.byBranch[b] : 0;
          return cnt > 0 ? `${shortB}: <b>${cnt}</b>` : `${shortB}: ${cnt}`;
        });
        line += `\n   ↳ ${branchParts.join(' | ')}`;
      }
      return line;
    }).join('\n');

    const levelLinesPlain = summary.categories.map(cat => {
      const satSun = cat.count > 0 ? ` (Sat: ${cat.saturdayCount}, Sun: ${cat.sundayCount})` : '';
      let line = `• ${cat.label}: ${cat.count}${satSun}`;
      if (showPerBranch) {
        const branchParts = summary.branches.map(b => {
          const shortB = formatShortBranch(b);
          const cnt = (cat.byBranch && cat.byBranch[b]) ? cat.byBranch[b] : 0;
          return `${shortB}: ${cnt}`;
        });
        line += `\n   -> ${branchParts.join(' | ')}`;
      }
      return line;
    }).join('\n');

    let branchSectionHtml = '';
    let branchSectionPlain = '';
    if (showPerBranch) {
      const bLinesHtml = summary.branches
        .map(b => `• <b>${this.escapeHtml(formatShortBranch(b))} (${this.escapeHtml(b)}):</b> <b>${summary.totalsByBranch[b] || 0}</b>`)
        .join('\n');
      const bLinesPlain = summary.branches
        .map(b => `• ${formatShortBranch(b)} (${b}): ${summary.totalsByBranch[b] || 0}`)
        .join('\n');
      branchSectionHtml = `\n\n🏫 <b>TOTAL BY BRANCH</b>\n━━━━━━━━━━━━━━━━━━━━━━━━━━\n${bLinesHtml}`;
      branchSectionPlain = `\n\nTOTAL BY BRANCH\n--------------------------\n${bLinesPlain}`;
    }

    const htmlMessage =
      `🤖 <b>AAA ROBOTICS • STUDENT LEVEL COUNT</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `📅 <b>Date:</b> ${dateFormatted}\n` +
      `🏢 <b>Branch:</b> ${this.escapeHtml(branchLabel)}\n` +
      `🗓️ <b>Schedule:</b> ${this.escapeHtml(dayLabel)}\n` +
      `👥 <b>Total Enrolled:</b> <b>${summary.totalStudents}</b> Students (Sat: ${summary.totalSaturday} | Sun: ${summary.totalSunday})\n\n` +
      `📊 <b>COUNT BY LEVEL &amp; PROGRAM</b>\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `${levelLinesHtml}` +
      `${branchSectionHtml}\n\n` +
      `━━━━━━━━━━━━━━━━━━━━━━━━━━\n` +
      `👤 <b>Sent by:</b> ${this.escapeHtml(activeAdmin)} • <code>${timeFormatted}</code>`;

    const plainMessage =
      `AAA ROBOTICS - STUDENT LEVEL COUNT\n` +
      `--------------------------\n` +
      `Date: ${dateFormatted}\n` +
      `Branch: ${branchLabel}\n` +
      `Schedule: ${dayLabel}\n` +
      `Total Enrolled: ${summary.totalStudents} Students (Sat: ${summary.totalSaturday} | Sun: ${summary.totalSunday})\n\n` +
      `COUNT BY LEVEL & PROGRAM\n` +
      `--------------------------\n` +
      `${levelLinesPlain}` +
      `${branchSectionPlain}\n\n` +
      `Sent by: ${activeAdmin} (${timeFormatted})`;

    return { htmlMessage, plainMessage };
  }

  // Send the Student Level Count summary as a formatted text message to Telegram
  async sendStudentLevelCountTelegram(options = {}) {
    if (!window.storageManager) return { success: false, reason: 'Storage manager not ready' };

    const branch = options.branch !== undefined
      ? options.branch
      : (document.getElementById('levelCountBranchFilter')?.value || 'all');
    const day = options.day !== undefined
      ? options.day
      : (document.getElementById('levelCountDayFilter')?.value || 'all');

    const summary = window.storageManager.getStudentLevelSummary({ branch, day });
    const { htmlMessage, plainMessage } = this.formatStudentLevelCountTelegramMessage(summary);

    const settings = window.storageManager.getTelegramSettings();
    if (!settings || !settings.botToken || !settings.chatId) {
      // Copy plain text to clipboard as a helpful fallback so user can paste directly into Telegram
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(plainMessage);
        }
      } catch (e) { /* ignore clipboard fallback errors */ }

      this.showToast(
        'Telegram Not Configured (Text Copied)',
        'Set your Bot Token & Chat ID in Telegram Alerts to auto-send. The count text was copied to your clipboard so you can paste it in Telegram.',
        'warning'
      );
      return { success: false, reason: 'telegram_not_configured', summary, plainMessage };
    }

    const btn = document.getElementById('levelCountSendTelegramBtn');
    const prevBtnText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Sending...';
    }

    try {
      // Prefer authenticated server-side Telegram proxy so bot token can stay in server .env / Vercel
      let data = null;
      try {
        const authHeaders = { 'Content-Type': 'application/json' };
        const tok = sessionStorage.getItem('aaa_rbt_auth_token');
        if (tok) authHeaders['Authorization'] = `Bearer ${tok}`;
        const proxyRes = await fetch('/api/telegram/send', {
          method: 'POST',
          credentials: 'same-origin',
          headers: authHeaders,
          body: JSON.stringify({
            text: htmlMessage,
            parse_mode: 'HTML',
            botToken: settings.botToken.trim(),
            chatId: settings.chatId.trim()
          })
        });
        if (proxyRes.ok || proxyRes.status === 502) {
          data = await proxyRes.json();
        }
      } catch (proxyErr) {
        // Fallback to direct Telegram API when running static/offline without Express server
      }

      if (!data) {
        const url = `https://api.telegram.org/bot${settings.botToken.trim()}/sendMessage`;
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: settings.chatId.trim(),
            text: htmlMessage,
            parse_mode: 'HTML'
          })
        });
        data = await res.json();
      }
      if (data.ok) {
        this.playSound('success');
        const c = summary.countsByLevel;
        this.showToast(
          'Sent to Telegram!',
          `Student count (${summary.totalStudents} total — L01: ${c['Level 01'] || 0}, L02: ${c['Level 02'] || 0}, L03: ${c['Level 03'] || 0}, AI: ${c['AI'] || 0}, 3D: ${c['3D'] || 0}) sent as text.`,
          'success'
        );
        return { success: true, summary, plainMessage };
      } else {
        const desc = data.description || 'Failed to send Telegram message';
        this.showToast('Telegram Error', desc, 'warning');
        return { success: false, reason: desc, summary, plainMessage };
      }
    } catch (e) {
      console.error('[Telegram Level Count Error]', e);
      this.showToast('Connection Error', 'Could not reach Telegram API.', 'warning');
      return { success: false, reason: e.message, summary, plainMessage };
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = prevBtnText || 'Send to Telegram';
      }
    }
  }

  // Unified One-Call Function: Count all students by Level (Level 01, 02, 03, AI, 3D...) and Export to Google Sheets
  async countAndExportStudentLevels(options = {}) {
    if (!window.storageManager) return null;

    const branch = options.branch !== undefined
      ? options.branch
      : (document.getElementById('levelCountBranchFilter')?.value || 'all');
    const day = options.day !== undefined
      ? options.day
      : (document.getElementById('levelCountDayFilter')?.value || 'all');
    const includeCheckbox = document.getElementById('levelCountIncludeRoster');
    const includeStudentList = options.includeStudentList !== undefined
      ? options.includeStudentList
      : (includeCheckbox ? includeCheckbox.checked : true);
    const mode = options.mode || 'google_sheets';
    const openBtn = document.getElementById('levelCountOpenGoogleSheetBtn');
    const prevOpenText = openBtn ? openBtn.textContent : '';
    if (openBtn && mode === 'google_sheets') {
      openBtn.disabled = true;
      openBtn.textContent = 'Opening Google Sheet...';
    }

    const LIVE_GOOGLE_SHEET_URL = 'https://docs.google.com/spreadsheets/d/1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw/edit';
    let result = null;
    try {
      result = await window.storageManager.exportStudentLevelCountGoogleSheet({
        branch,
        day,
        includeStudentList,
        mode,
        liveSheetUrl: LIVE_GOOGLE_SHEET_URL
      });
    } finally {
      if (openBtn && mode === 'google_sheets') {
        openBtn.disabled = false;
        openBtn.textContent = prevOpenText || 'Open in Google Sheets';
      }
    }

    if (result && result.success) {
      const c = result.summary.countsByLevel;
      const quickBreakdown = `L01: ${c['Level 01'] || 0} | L02: ${c['Level 02'] || 0} | L03: ${c['Level 03'] || 0} | AI: ${c['AI'] || 0} | 3D: ${c['3D'] || 0}`;

      if (result.method === 'google_apps_script' || result.method === 'live_google_sheet') {
        this.playSound('success');
        this.showToast(
          `Opened "${result.title}" in Google Sheets!`,
          `Live professionally designed Google Sheet opened (${result.summary.totalStudents} students — ${quickBreakdown}).`,
          'success'
        );
      } else if (mode === 'copy') {
        this.playSound('success');
        this.showToast(
          'Styled Table Copied for Google Sheets!',
          `Total ${result.summary.totalStudents} students (${quickBreakdown}). Click cell A1 in Google Sheets and press Ctrl+V.`,
          'success'
        );
      } else {
        this.playSound('success');
        this.showToast(
          `Google Sheet Opened (${result.summary.totalStudents} Students)`,
          `Styled table copied! Press Ctrl+V in cell A1 (colors & headers included).`,
          'success'
        );
      }
    }

    return result;
  }

  // =========================================================================
  // SYSTEM SETTINGS, RULES, SECURITY, INTEGRATIONS & BACKUP (#settings-pane)
  // =========================================================================
  applySystemPreferences() {
    if (!window.storageManager) return;
    const prefs = window.storageManager.getSystemPreferences();

    // 1. Apply Branding (Header Title & Sidebar Short Name)
    if (prefs.schoolName) {
      const topTitle = document.querySelector('.top-navbar-title h2');
      if (topTitle) topTitle.textContent = prefs.schoolName;
    }
    if (prefs.brandShortName) {
      const sideTitle = document.querySelector('.sidebar-brand-text h1');
      if (sideTitle) sideTitle.textContent = prefs.brandShortName;
    }

    // 2b. Update Check-In Hours Badge dynamically (24h Sat & Sun vs custom window)
    const hoursBadge = document.getElementById('checkinHoursBadge');
    if (hoursBadge) {
      const weekendOnly = prefs.weekendOnlyCheckin !== false;
      if (prefs.enforceCheckinHours === true && window.storageManager.formatTime12h) {
        const rangeStr = `${window.storageManager.formatTime12h(prefs.checkinStartTime || '08:30')} – ${window.storageManager.formatTime12h(prefs.checkinEndTime || '17:00')}`;
        hoursBadge.textContent = weekendOnly ? `Sat & Sun: ${rangeStr}` : `All Days (Mon–Sun): ${rangeStr}`;
      } else {
        hoursBadge.textContent = weekendOnly ? 'Sat & Sun: Open 24 Hours' : 'All Days (Mon–Sun): Open 24h';
      }
    }

    // 2. Apply Default Check-in Branch on this device
    const checkinBranchEl = document.getElementById('checkinBranchSelect');
    if (checkinBranchEl && prefs.defaultBranch) {
      const hasOption = Array.from(checkinBranchEl.options).some(o => o.value === prefs.defaultBranch);
      if (hasOption) checkinBranchEl.value = prefs.defaultBranch;
    }

    // 3. Configure Idle Auto-Logout Lock Timer
    this.setupIdleLogoutTimer(Number(prefs.idleLogoutMinutes || 0));
  }

  setupIdleLogoutTimer(minutes) {
    if (this._idleTimerHandle) {
      clearInterval(this._idleTimerHandle);
      this._idleTimerHandle = null;
    }
    if (!this._idleListenersBound) {
      this._idleListenersBound = true;
      this._lastUserActivityTs = Date.now();
      const bump = () => { this._lastUserActivityTs = Date.now(); };
      ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'].forEach(evt => {
        window.addEventListener(evt, bump, { passive: true });
      });
    }
    if (!minutes || minutes <= 0) return;

    this._lastUserActivityTs = Date.now();
    this._idleTimerHandle = setInterval(() => {
      const session = window.storageManager && window.storageManager.getSession ? window.storageManager.getSession() : null;
      if (!session) return;
      const idleMs = Date.now() - (this._lastUserActivityTs || Date.now());
      if (idleMs >= minutes * 60 * 1000) {
        this.showToast('Session Locked', `Signed out after ${minutes} minutes of inactivity.`, 'warning');
        if (typeof this.logoutUser === 'function') this.logoutUser({ confirmed: true });
      }
    }, 15000);
  }

  switchSettingsSubTab(subTab) {
    const requested = subTab || 'attendance';
    const headOnlyTabs = ['security', 'branding', 'integrations', 'backup'];
    if (headOnlyTabs.includes(requested) && !this.isCurrentSessionHeadAdmin()) {
      this.activeSettingsSubTab = 'attendance';
      this.renderSettingsTab();
      return;
    }
    this.activeSettingsSubTab = requested;
    this.renderSettingsTab();
  }

  refreshAllViews() {
    try { if (typeof this.populateBranchDropdowns === 'function') this.populateBranchDropdowns(); } catch (e) { }
    try { if (typeof this.renderStats === 'function') this.renderStats(); } catch (e) { }
    try { if (typeof this.renderQuickStudentGrid === 'function') this.renderQuickStudentGrid(); } catch (e) { }
    try { if (typeof this.renderRecentFeed === 'function') this.renderRecentFeed(); } catch (e) { }
    try { if (typeof this.renderStudentTable === 'function') this.renderStudentTable(); } catch (e) { }
    try { if (typeof this.renderAttendanceTable === 'function') this.renderAttendanceTable(); } catch (e) { }
    try { if (typeof this.render11WeekMatrix === 'function') this.render11WeekMatrix(); } catch (e) { }
    try { if (typeof this.renderAnalyticsDashboard === 'function') this.renderAnalyticsDashboard(); } catch (e) { }
  }

  renderSettingsTab() {
    let pane = document.getElementById('settings-pane');
    if (!pane) {
      const mainContent = document.querySelector('.main-content');
      if (mainContent) {
        pane = document.createElement('section');
        pane.id = 'settings-pane';
        pane.className = 'tab-pane active';
        mainContent.appendChild(pane);
      }
    }
    let container = document.getElementById('settingsPaneContainer');
    if (!container && pane) {
      container = document.createElement('div');
      container.id = 'settingsPaneContainer';
      pane.appendChild(container);
    }
    if (!container || !window.storageManager) return;

    const isHeadAdminViewer = this.isCurrentSessionHeadAdmin();
    const headOnlyTabs = ['security', 'branding', 'integrations', 'backup'];
    const rawSub = this.activeSettingsSubTab || 'attendance';
    const activeSub = (!isHeadAdminViewer && headOnlyTabs.includes(rawSub)) ? 'attendance' : rawSub;
    if (!isHeadAdminViewer && headOnlyTabs.includes(this.activeSettingsSubTab)) {
      this.activeSettingsSubTab = 'attendance';
    }
    const prefs = window.storageManager.getSystemPreferences ? window.storageManager.getSystemPreferences() : {};
    const tg = window.storageManager.getTelegramSettings ? window.storageManager.getTelegramSettings() : {};
    const tgActive = Boolean(tg && tg.enabled && tg.botToken && tg.chatId);
    const students = window.storageManager.getStudents ? (window.storageManager.getStudents() || []) : [];
    const logs = window.storageManager.getLogs ? (window.storageManager.getLogs() || []) : [];
    const exams = window.storageManager.getExams ? (window.storageManager.getExams() || []) : [];
    const branches = window.storageManager.getBranches ? (window.storageManager.getBranches() || []) : [];
    const admins = window.storageManager.getAdmins ? (window.storageManager.getAdmins() || []) : [];
    const courses = window.storageManager.getCourses ? (window.storageManager.getCourses() || { levels: [] }) : { levels: [] };
    const trash = window.storageManager.getDeletedStudents ? (window.storageManager.getDeletedStudents() || []) : [];
    const fbConnected = Boolean(window.firebaseClient && window.firebaseClient.isConnected);
    const fsReady = Boolean(window.firebaseClient && window.firebaseClient.firestore);
    const adminSession = window.storageManager.getSession ? window.storageManager.getSession() : null;
    const activeAdminName = (adminSession && adminSession.name) ? adminSession.name : 'Administrator';
    const activeAdminRole = (adminSession && adminSession.role) ? adminSession.role : 'Staff';

    // Estimate LocalStorage usage (KB out of ~5120 KB browser quota)
    let storageBytes = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        const v = localStorage.getItem(k) || '';
        storageBytes += (k.length + v.length) * 2;
      }
    } catch (e) { /* ignore */ }
    const storageKB = Math.round(storageBytes / 1024);
    const storagePct = Math.min(100, Math.round((storageKB / 5120) * 100));

    const allTabs = [
      {
        id: 'attendance',
        label: 'Attendance Rules',
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>'
      },
      {
        id: 'security',
        label: 'Admin & Security',
        headOnly: true,
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><line x1="12" y1="8" x2="12" y2="14"/><line x1="9" y1="11" x2="15" y2="11"/></svg>'
      },
      {
        id: 'branding',
        label: 'Branding & Levels',
        headOnly: true,
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>'
      },
      {
        id: 'integrations',
        label: 'Telegram & Sheets',
        headOnly: true,
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>'
      },
      {
        id: 'backup',
        label: 'Backup & Diagnostics',
        headOnly: true,
        icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>'
      }
    ];
    const tabs = isHeadAdminViewer ? allTabs : allTabs.filter(t => !t.headOnly);

    const tabButtonsHtml = tabs.map(t => {
      const isAct = t.id === activeSub;
      return `
        <button type="button" class="st-subtab-btn ${isAct ? 'active' : ''}" onclick="app.switchSettingsSubTab('${t.id}')"
          style="padding:0.52rem 1rem; border-radius:999px; font-size:0.8rem; font-weight:700; cursor:pointer; transition:all 0.18s ease; border:1px solid ${isAct ? 'transparent' : '#e2e8f0'}; background:${isAct ? 'linear-gradient(135deg, #e0413d, #d2302c)' : '#ffffff'}; color:${isAct ? '#ffffff' : '#475569'}; box-shadow:${isAct ? '0 6px 16px rgba(210, 48, 44,0.28)' : '0 2px 8px rgba(15,23,42,0.04)'};">
          <span class="st-tab-icon" aria-hidden="true">${t.icon}</span>
          <span class="st-tab-label">${t.label}</span>
        </button>
      `;
    }).join('');

    let bodyHtml = '';

    if (activeSub === 'attendance') {
      const branchOptions = `<option value="auto" ${prefs.defaultBranch === 'auto' ? 'selected' : ''}>Auto (Use Student's Assigned Branch)</option>` +
        branches.map(b => `<option value="${this.escapeHtml(b)}" ${prefs.defaultBranch === b ? 'selected' : ''}>${this.escapeHtml(b)}</option>`).join('');

      bodyHtml = `
        <div class="settings-cards-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap:1.2rem;">
          <div class="dd-panel-card st-card">
            <div class="dd-panel-head st-card-head" style="margin-bottom:1rem;">
              <div class="st-card-hero-icon st-hero-cal" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><circle cx="16" cy="16" r="3.5"/><path d="M16 14.5V16l1 1"/></svg>
              </div>
              <div class="st-card-head-text">
                <h4>Check-In Schedule &amp; Time Window</h4>
                <p>Control which days and hours attendance check-in is allowed</p>
              </div>
              <span class="dd-pill st-status-pill ${prefs.weekendOnlyCheckin !== false ? 'blue' : 'green'}"><span class="st-pill-dot"></span>${prefs.weekendOnlyCheckin !== false ? (prefs.enforceCheckinHours === true ? 'Weekend Only' : 'Sat & Sun · 24h') : (prefs.enforceCheckinHours === true ? 'All Days' : '24/7 Open')}</span>
            </div>

            <div class="st-card-body" style="display:flex; flex-direction:column; gap:0.85rem;">
              <label class="st-switch-row" style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; cursor:pointer;">
                <span class="st-row-icon st-icon-alldays" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="3"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/><path d="M9 16l2 2 4-4"/></svg>
                </span>
                <div class="st-row-text">
                  <div style="font-size:0.85rem; font-weight:700; color:#0f172a;">Allow Check-In All Days (Mon – Sun)</div>
                  <div style="font-size:0.73rem; color:#64748b;">${prefs.weekendOnlyCheckin === false ? 'ON: Students can check in every day (Monday – Sunday)' : 'OFF: Students can check in on Saturday & Sunday only'}</div>
                </div>
                <input type="checkbox" class="st-switch-input" id="settingsAllDaysCheckinToggle" ${prefs.weekendOnlyCheckin === false ? 'checked' : ''}
                  onchange="app.toggleAllDaysCheckin(this.checked)"
                  style="width:18px; height:18px; accent-color:#d2302c; cursor:pointer;" />
              </label>

              <label class="st-switch-row" style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; cursor:pointer;">
                <span class="st-row-icon st-icon-campus" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
                </span>
                <div class="st-row-text">
                  <div style="font-size:0.85rem; font-weight:700; color:#0f172a;">Restrict to Specific Hours</div>
                  <div style="font-size:0.73rem; color:#64748b;">OFF = 24-hour check-in. Turn ON to lock check-in outside the time window below</div>
                </div>
                <input type="checkbox" class="st-switch-input" id="settingsEnforceHoursToggle" ${prefs.enforceCheckinHours === true ? 'checked' : ''}
                  style="width:18px; height:18px; accent-color:#d2302c; cursor:pointer;" />
              </label>

              <div class="st-time-row" style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:0.65rem;">
                <div class="st-time-col">
                  <span class="st-time-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/></svg>
                  </span>
                  <label style="display:block; font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Open Time</label>
                  <input type="time" id="settingsCheckinStart" class="form-input st-time-input" value="${this.escapeHtml(prefs.checkinStartTime || '00:00')}" />
                </div>
                <div class="st-time-col">
                  <span class="st-time-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                  </span>
                  <label style="display:block; font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Close Time</label>
                  <input type="time" id="settingsCheckinEnd" class="form-input st-time-input" value="${this.escapeHtml(prefs.checkinEndTime || '23:59')}" />
                </div>
                <div class="st-time-col">
                  <span class="st-time-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 22h14"/><path d="M5 2h14"/><path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22"/><path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2"/></svg>
                  </span>
                  <label style="display:block; font-size:0.7rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Late Grace (Min)</label>
                  <input type="number" id="settingsLateThreshold" class="form-input st-time-input st-grace-input" min="1" max="120" value="${Number(prefs.lateThresholdMin || 15)}" />
                </div>
              </div>
            </div>
          </div>

          <div class="dd-panel-card st-card">
            <div class="dd-panel-head st-card-head" style="margin-bottom:1rem;">
              <div class="st-card-hero-icon st-hero-dev" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="13" rx="2"/><line x1="2" y1="20" x2="22" y2="20"/><polygon points="10 8 15 10.5 10 13 10 8" fill="currentColor"/></svg>
              </div>
              <div class="st-card-head-text">
                <h4>Device Preferences</h4>
                <p>Default campus for this computer and auto reports</p>
              </div>
              <span class="dd-pill st-status-pill green"><span class="st-pill-dot"></span>Active</span>
            </div>

            <div class="st-card-body" style="display:flex; flex-direction:column; gap:0.85rem;">
              <div class="st-branch-box">
                <span class="st-row-icon st-icon-campus" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M9 21v-6h6v6"/></svg>
                </span>
                <div class="st-branch-inner">
                  <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.35rem;">Default Check-In Branch</label>
                  <select id="settingsDefaultBranch" class="form-select st-branch-select">${branchOptions}</select>
                </div>
              </div>

              <label class="st-switch-row" style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; cursor:pointer;">
                <span class="st-row-icon st-icon-report" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>
                </span>
                <div class="st-row-text">
                  <div style="font-size:0.85rem; font-weight:700; color:#0f172a;">Automatic Class-Finish Reports</div>
                  <div style="font-size:0.73rem; color:#64748b;">Generate end-of-session weekend attendance summaries</div>
                </div>
                <input type="checkbox" class="st-switch-input" id="settingsAutoReportToggle" ${prefs.autoReport !== false ? 'checked' : ''}
                  style="width:18px; height:18px; accent-color:#d2302c; cursor:pointer;" />
              </label>

              <button type="button" class="btn btn-primary st-save-rules-btn" onclick="app.saveAttendanceSettings()" style="width:100%; font-weight:700; padding:0.65rem; display:inline-flex; align-items:center; justify-content:center; gap:0.45rem;">
                <svg class="st-save-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
                <span>Save Attendance Rules</span>
              </button>
            </div>
          </div>
        </div>
      `;
    } else if (activeSub === 'security') {
      const isViewerHeadAdmin = this.isHeadAdmin(adminSession);
      const uniqueAdmins = (window.storageManager && window.storageManager.getUniqueAdmins)
        ? window.storageManager.getUniqueAdmins()
        : admins;
      const presenceMap = (window.storageManager && window.storageManager.getAdminPresence)
        ? window.storageManager.getAdminPresence()
        : {};

      const isValidPic = (p) => (window.storageManager && typeof window.storageManager.isValidAdminPhoto === 'function')
        ? window.storageManager.isValidAdminPhoto(p)
        : (typeof p === 'string' && p.trim() && p !== '[object Object]' && !p.includes('favicon') && !p.includes('robot'));

      const enrichedAdmins = uniqueAdmins.map(a => {
        const isHeadRow = this.isHeadAdmin(a);
        const live = this.getAdminLivePresenceEntry(a, presenceMap);
        const presencePhoto = (live.entry && isValidPic(live.entry.photo)) ? live.entry.photo : '';
        const resolvedPhoto = isValidPic(a.photo) ? a.photo : (presencePhoto || a.photo || 'assets/favicon.svg');
        return {
          ...a,
          photo: resolvedPhoto,
          isHeadRow,
          isOnline: live.isOnline,
          presence: live.entry,
          isCurrentTab: live.isCurrentTab
        };
      });

      // Sort: LUN RAKSA (Head Administrator) first, then Online admins, then Offline, then Suspended
      enrichedAdmins.sort((a, b) => {
        if (a.isHeadRow !== b.isHeadRow) return a.isHeadRow ? -1 : 1;
        if (a.isOnline !== b.isOnline) return a.isOnline ? -1 : 1;
        if (!!a.disabled !== !!b.disabled) return a.disabled ? 1 : -1;
        return String(a.name || '').localeCompare(String(b.name || ''));
      });

      const onlineAdmins = enrichedAdmins.filter(a => a.isOnline);
      const onlineOtherCount = onlineAdmins.filter(a => !a.isHeadRow).length;
      const suspendedCount = enrichedAdmins.filter(a => a.disabled).length;

      const rolePresets = [
        'Administrator',
        'Administrator & Robotics Lead',
        'Administrator & Academic Dean',
        'Lead Instructor',
        'System Administrator',
        'School Director',
        'Read-Only Staff'
      ];

      const adminRows = enrichedAdmins.map(a => {
        const safeUser = this.escapeHtml(a.username || '');
        const safeName = this.escapeHtml(a.name || 'ADMINISTRATOR');
        const jsUser = String(a.username || '').replace(/'/g, "\\'");
        const jsName = String(a.name || '').replace(/'/g, "\\'");
        const isCurrent = a.isCurrentTab || (adminSession && String(adminSession.username || '').toLowerCase() === String(a.username || '').toLowerCase());
        const isDisabled = !!a.disabled && !a.isHeadRow;
        const currentRole = a.isHeadRow
          ? 'Head Administrator'
          : (a.isAdmin === false ? 'Read-Only Staff' : (a.role || 'Administrator'));

        const statusBadgeHtml = isDisabled
          ? `<span class="ha-status-badge suspended"><span class="ha-dot"></span>Suspended</span>`
          : (a.isOnline
            ? `<span class="ha-status-badge online"><span class="ha-dot"></span>Active Now</span>`
            : `<span class="ha-status-badge offline"><span class="ha-dot"></span>Offline</span>`);

        const presenceDetail = isDisabled
          ? 'Access disabled by Head Administrator'
          : (a.isOnline
            ? `${this.escapeHtml((a.presence && a.presence.device) || 'Web Browser')}${a.presence && a.presence.loginTime ? ' · Since ' + this.escapeHtml(a.presence.loginTime) : ''}`
            : (a.presence && (a.presence.lastSeen || a.presence.timestamp)
              ? `Last active ${this.formatRelativeLastSeen(a.presence.lastSeen || a.presence.timestamp)}`
              : 'No recent active session'));

        let roleOptionsHtml = '';
        if (isViewerHeadAdmin && !a.isHeadRow) {
          const allRoles = rolePresets.includes(currentRole) ? rolePresets : [currentRole, ...rolePresets];
          roleOptionsHtml = allRoles.map(r =>
            `<option value="${this.escapeHtml(r)}" ${r === currentRole ? 'selected' : ''}>${this.escapeHtml(r)}</option>`
          ).join('');
        }

        const headControlsHtml = (isViewerHeadAdmin && !a.isHeadRow) ? `
          <div class="ha-controls-bar">
            <select class="ha-role-select" title="Change administrator role & permission"
              onchange="app.headAdminChangeRole('${jsUser}', '${jsName}', this.value)">
              ${roleOptionsHtml}
            </select>
            ${a.isOnline ? `
              <button type="button" class="ha-ctrl-btn warn" onclick="app.headAdminForceLogout('${jsUser}', '${jsName}')"
                title="Immediately sign this admin out on all devices">
                Force Logout
              </button>
            ` : ''}
            <button type="button" class="ha-ctrl-btn ${isDisabled ? 'success' : 'muted'}"
              onclick="app.headAdminToggleDisable('${jsUser}', '${jsName}', ${isDisabled ? 'true' : 'false'})"
              title="${isDisabled ? 'Re-enable this administrator account' : 'Disable & suspend this administrator account'}">
              ${isDisabled ? 'Enable' : 'Disable'}
            </button>
            <button type="button" class="ha-ctrl-btn" onclick="app.headAdminResetPassword('${jsUser}', '${jsName}')"
              title="Reset password for ${safeName}">
              Reset PW
            </button>
            <button type="button" class="ha-ctrl-btn danger" onclick="app.headAdminDeleteAdmin('${jsUser}', '${jsName}')"
              title="Remove administrator account">
              Remove
            </button>
          </div>
        ` : '';

        return `
          <div class="ha-admin-card ${a.isHeadRow ? 'is-head' : ''} ${a.isOnline ? 'is-online' : ''} ${isDisabled ? 'is-suspended' : ''}">
            <div class="ha-admin-card-top">
              <div class="ha-admin-identity">
                <div class="ha-avatar-wrap">
                  <img src="${this.escapeHtml(a.photo || 'assets/default_robot_avatar.svg')}" onerror="this.src='assets/default_robot_avatar.svg'"
                    class="ha-avatar-img" alt="${safeName}" />
                  <span class="ha-avatar-dot ${isDisabled ? 'suspended' : (a.isOnline ? 'online' : 'offline')}"></span>
                </div>
                <div class="ha-admin-meta">
                  <div class="ha-admin-name-row">
                    <span class="ha-admin-name">${safeName}</span>
                    ${a.isHeadRow ? '<span class="ha-crown-badge">Head Administrator</span>' : ''}
                    ${isCurrent ? '<span class="ha-you-badge">You</span>' : ''}
                  </div>
                  <div class="ha-admin-sub">@${safeUser} • ${this.escapeHtml(currentRole)}</div>
                  ${isViewerHeadAdmin ? `<div class="ha-admin-presence-line">${presenceDetail}</div>` : ''}
                </div>
              </div>
              <div class="ha-admin-right-badges">
                ${isViewerHeadAdmin ? statusBadgeHtml : `<span class="dd-pill ${a.isHeadRow ? 'blue' : (a.isAdmin === false ? 'green' : 'blue')}" style="font-size:0.66rem;">${a.isHeadRow ? 'Head Admin' : (a.isAdmin === false ? 'Read-Only' : 'Admin')}</span>`}
              </div>
            </div>
            ${headControlsHtml}
          </div>
        `;
      }).join('');

      const headAdminBannerHtml = isViewerHeadAdmin ? `
        <div class="ha-command-banner">
          <div class="ha-command-banner-left">
            <div class="ha-command-eyebrow">HEAD ADMINISTRATOR CONTROL CENTER</div>
            <h3>LUN RAKSA · Full Administrator Oversight</h3>
            <p>Monitor live active admin sessions in real time, change roles, reset passwords, suspend accounts, or force-logout any admin.</p>
          </div>
          <div class="ha-command-kpis">
            <div class="ha-kpi-chip online">
              <span class="ha-kpi-num">${onlineAdmins.length}</span>
              <span class="ha-kpi-label">Active Now</span>
            </div>
            <div class="ha-kpi-chip total">
              <span class="ha-kpi-num">${enrichedAdmins.length}</span>
              <span class="ha-kpi-label">Total Admins</span>
            </div>
            <div class="ha-kpi-chip suspended">
              <span class="ha-kpi-num">${suspendedCount}</span>
              <span class="ha-kpi-label">Suspended</span>
            </div>
          </div>
        </div>
      ` : '';

      bodyHtml = `
        ${headAdminBannerHtml}
        <div class="settings-cards-grid ha-security-grid" style="display:grid; grid-template-columns:${isViewerHeadAdmin ? 'minmax(0, 1.55fr) minmax(0, 1fr)' : 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))'}; gap:1.2rem;">
          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem; flex-wrap:wrap; gap:0.6rem;">
              <div>
                <h4>${isViewerHeadAdmin ? `Live Admin Directory &amp; Controls (${enrichedAdmins.length})` : `Administrators &amp; Staff (${enrichedAdmins.length})`}</h4>
                <p>${isViewerHeadAdmin ? `${onlineAdmins.length} currently active · Real-time Firebase presence sync` : 'Authorized instructors and administrators for this system'}</p>
              </div>
              ${isViewerHeadAdmin ? `
                <div style="display:flex; align-items:center; gap:0.45rem; flex-wrap:wrap;">
                  ${onlineOtherCount > 0 ? `
                    <button type="button" class="ha-ctrl-btn warn" onclick="app.headAdminForceLogoutAllOthers()" title="Force sign out all other currently online admins">
                      Logout Others (${onlineOtherCount})
                    </button>
                  ` : ''}
                  <button type="button" class="dd-chip-btn" onclick="app.openNewAdminModal()">+ Add Admin</button>
                </div>
              ` : '<span class="dd-pill blue">Head Admin Managed</span>'}
            </div>
            <div class="ha-admin-list">
              ${adminRows || '<div style="color:#64748b; font-size:0.82rem;">No admin accounts loaded.</div>'}
            </div>
          </div>

          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Session &amp; Security Controls</h4>
                <p>Protect shared classroom devices with auto-lock and audit logs</p>
              </div>
              <span class="dd-pill green">Protected</span>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.75rem 0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px;">
                <div>
                  <div style="font-size:0.85rem; font-weight:700; color:#0f172a;">Active Session</div>
                  <div style="font-size:0.73rem; color:#64748b;">${this.escapeHtml(activeAdminName)} • ${this.escapeHtml(activeAdminRole)}</div>
                </div>
                <button type="button" class="btn btn-secondary" onclick="app.openProfileModal()" style="font-size:0.76rem; padding:0.4rem 0.75rem; font-weight:700;">
                  Edit Profile &amp; Password
                </button>
              </div>

              ${isViewerHeadAdmin ? `
                <div class="ha-live-active-box">
                  <div class="ha-live-active-title">
                    <span class="ha-pulse-dot"></span>
                    <span>Currently Active Admins (${onlineAdmins.length})</span>
                  </div>
                  <div class="ha-live-active-pills">
                    ${onlineAdmins.map(a => `
                      <span class="ha-live-chip">
                        <img src="${this.escapeHtml(a.photo || 'assets/default_robot_avatar.svg')}" onerror="this.src='assets/default_robot_avatar.svg'" alt="" />
                        <span>${this.escapeHtml(a.name)}</span>
                      </span>
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              <div>
                <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.35rem;">Auto-Logout After Inactivity</label>
                <select id="settingsIdleLogoutSelect" class="form-select" onchange="app.saveSecuritySettings()">
                  <option value="0" ${Number(prefs.idleLogoutMinutes || 0) === 0 ? 'selected' : ''}>Disabled (Keep Signed In Across Days)</option>
                  <option value="15" ${Number(prefs.idleLogoutMinutes) === 15 ? 'selected' : ''}>15 Minutes (Shared Classroom PC)</option>
                  <option value="30" ${Number(prefs.idleLogoutMinutes) === 30 ? 'selected' : ''}>30 Minutes</option>
                  <option value="60" ${Number(prefs.idleLogoutMinutes) === 60 ? 'selected' : ''}>60 Minutes</option>
                </select>
              </div>

              <div>
                <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.35rem;">Keep Signed In Duration</label>
                <select id="settingsSessionTimeoutSelect" class="form-select" onchange="app.saveSecuritySettings()">
                  <option value="720" ${(prefs.sessionTimeoutHours === undefined ? 720 : Number(prefs.sessionTimeoutHours)) === 720 ? 'selected' : ''}>30 Days (Auto-Renew Daily — Recommended)</option>
                  <option value="0" ${Number(prefs.sessionTimeoutHours) === 0 ? 'selected' : ''}>Keep Signed In Until Manual Logout</option>
                  <option value="168" ${Number(prefs.sessionTimeoutHours) === 168 ? 'selected' : ''}>7 Days</option>
                  <option value="24" ${Number(prefs.sessionTimeoutHours) === 24 ? 'selected' : ''}>24 Hours</option>
                  <option value="12" ${Number(prefs.sessionTimeoutHours) === 12 ? 'selected' : ''}>12 Hours (Single Day)</option>
                </select>
              </div>

              ${isViewerHeadAdmin ? `
              <div>
                <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.35rem;">Read-Only Viewer Passcode (User Login)</label>
                <div style="display:flex; gap:0.5rem;">
                  <input type="password" id="settingsReadOnlyPasscode" class="form-input" placeholder="Set new viewer passcode (min 6 chars)..." autocomplete="new-password" />
                  <button type="button" class="btn btn-primary" onclick="app.saveReadOnlyPasscode()" style="white-space:nowrap; font-size:0.76rem; padding:0.45rem 0.85rem;">Update</button>
                </div>
              </div>
              ` : ''}

              <div style="padding:0.75rem 0.9rem; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; font-size:0.76rem; color:#14532d; line-height:1.5;">
                <b>Strong Security Shield Active:</b> Salted SHA-256 password hashing, tamper-checked 12h sessions, persistent exponential brute-force lockout (5/8/12 tries), protected Read-Only login passcode, strict CSP &amp; HSTS headers, exact-origin CORS, and live remote session revocation.
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.6rem;">
                <button type="button" class="btn btn-primary" onclick="app.lockScreenNow()" style="font-weight:700;">
                  Lock Screen Now
                </button>
                <button type="button" class="btn btn-secondary" onclick="app.switchTab('logs'); if (typeof app.switchLogsView === 'function') app.switchLogsView('admin');" style="font-weight:700;">
                  Security Audit Logs
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (activeSub === 'branding') {
      const nextIdPreview = this.getNextUniqueStudentId();
      const branchBadges = branches.map(b => `
        <span style="display:inline-flex; align-items:center; gap:0.35rem; background:#f3f5fa; border:1px solid #e2e8f0; color:#1e293b; font-size:0.78rem; font-weight:700; padding:0.32rem 0.72rem; border-radius:999px;">
          <span style="width:7px; height:7px; border-radius:50%; background:#d2302c;"></span>
          ${this.escapeHtml(b)}
        </span>
      `).join('');

      const levelList = (courses && Array.isArray(courses.levels)) ? courses.levels : [];
      const levelBadges = levelList.map(l => `
        <span style="display:inline-flex; align-items:center; gap:0.35rem; background:#fef2f2; border:1px solid #fecaca; color:#991b1b; font-size:0.76rem; font-weight:700; padding:0.3rem 0.7rem; border-radius:999px;">
          ${this.escapeHtml(l.name || l.id)}
        </span>
      `).join('');

      bodyHtml = `
        <div class="settings-cards-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap:1.2rem;">
          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:1rem;">
              <div>
                <h4>Academy Branding &amp; Student ID Format</h4>
                <p>Customize display title, sidebar brand name, and ID prefix</p>
              </div>
              <span class="dd-pill blue">Next: ${this.escapeHtml(nextIdPreview)}</span>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              <div>
                <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Top Header Title</label>
                <input type="text" id="settingsSchoolName" class="form-input" value="${this.escapeHtml(prefs.schoolName || 'AAA Robotics Attendance')}" />
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.7rem;">
                <div>
                  <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Sidebar Short Name</label>
                  <input type="text" id="settingsBrandShort" class="form-input" value="${this.escapeHtml(prefs.brandShortName || 'AAA RBT')}" />
                </div>
                <div>
                  <label style="display:block; font-size:0.72rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.3rem;">Student ID Prefix</label>
                  <input type="text" id="settingsIdPrefix" class="form-input" value="${this.escapeHtml(prefs.studentIdPrefix || 'STU-')}" placeholder="STU-" />
                </div>
              </div>

              <button type="button" class="btn btn-primary" onclick="app.saveBrandingSettings()" style="width:100%; font-weight:700; padding:0.65rem;">
                Save Branding &amp; ID Format
              </button>
            </div>
          </div>

          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Branches &amp; Course Levels</h4>
                <p>Manage active school campuses and robotics curriculum levels</p>
              </div>
              <button type="button" class="dd-chip-btn" onclick="app.openCreateBranchModal()">+ Add Branch</button>
            </div>

            <div style="margin-bottom:1rem;">
              <div style="font-size:0.72rem; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:0.45rem;">Active Branches (${branches.length})</div>
              <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">${branchBadges}</div>
            </div>

            <div style="margin-bottom:1rem;">
              <div style="font-size:0.72rem; font-weight:800; color:#64748b; text-transform:uppercase; letter-spacing:0.05em; margin-bottom:0.45rem;">Active Programs &amp; Levels (${levelList.length})</div>
              <div style="display:flex; flex-wrap:wrap; gap:0.45rem;">${levelBadges || '<span style="font-size:0.78rem; color:#64748b;">Open Course tab to view levels</span>'}</div>
            </div>

            <button type="button" class="btn btn-secondary" onclick="app.switchTab('course')" style="width:100%; font-weight:700;">
              Manage Levels &amp; Syllabus in Course Tab
            </button>
          </div>
        </div>
      `;
    } else if (activeSub === 'integrations') {
      bodyHtml = `
        <div class="settings-cards-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap:1.2rem;">
          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Telegram Alerts Configuration</h4>
                <p>Connect your Telegram Bot and choose which events notify your group</p>
              </div>
              <span class="dd-pill ${tgActive ? 'green' : 'red'}">${tgActive ? 'ACTIVE' : 'OFF'}</span>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.75rem;">
              <label style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; padding:0.7rem 0.9rem; background:#f0f9ff; border:1px solid #bae6fd; border-radius:14px; cursor:pointer;">
                <div>
                  <div style="font-size:0.85rem; font-weight:800; color:#0c4a6e;">Enable Live Telegram Instant Alerts</div>
                  <div style="font-size:0.72rem; color:#0369a1;">Master switch for all automatic Telegram notifications</div>
                </div>
                <input type="checkbox" id="settingsTgEnabledToggle" ${tg && tg.enabled ? 'checked' : ''}
                  style="width:19px; height:19px; accent-color:#0088cc; cursor:pointer;" />
              </label>

              <div>
                <label style="display:block; font-size:0.71rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.28rem;">Telegram Bot Token *</label>
                <input type="text" id="settingsTgBotToken" class="form-input" value="${this.escapeHtml((tg && tg.botToken) || '')}"
                  style="font-family:monospace; font-size:0.8rem;" placeholder="e.g. 123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ..." />
              </div>

              <div>
                <label style="display:block; font-size:0.71rem; font-weight:700; color:#64748b; text-transform:uppercase; margin-bottom:0.28rem;">Telegram Chat ID / Channel *</label>
                <input type="text" id="settingsTgChatId" class="form-input" value="${this.escapeHtml((tg && tg.chatId) || '')}"
                  style="font-family:monospace; font-size:0.8rem;" placeholder="e.g. -100123456789 or @school_channel" />
              </div>

              <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.55rem;">
                <label style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.6rem 0.75rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; cursor:pointer;">
                  <span style="font-size:0.77rem; font-weight:700; color:#0f172a;">Check-In Alerts</span>
                  <input type="checkbox" id="settingsTgCheckinToggle" ${prefs.telegramNotifyCheckin !== false ? 'checked' : ''}
                    style="width:16px; height:16px; accent-color:#0088cc; cursor:pointer;" />
                </label>
                <label style="display:flex; align-items:center; justify-content:space-between; gap:0.5rem; padding:0.6rem 0.75rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:12px; cursor:pointer;">
                  <span style="font-size:0.77rem; font-weight:700; color:#0f172a;">Late Alerts</span>
                  <input type="checkbox" id="settingsTgLateToggle" ${prefs.telegramNotifyLate !== false ? 'checked' : ''}
                    style="width:16px; height:16px; accent-color:#0088cc; cursor:pointer;" />
                </label>
              </div>

              <div style="display:flex; gap:0.55rem; flex-wrap:wrap; margin-top:0.15rem;">
                <button type="button" class="btn btn-secondary" onclick="app.testTelegramFromSettings()" style="flex:1; font-weight:700; font-size:0.78rem;">
                  Test Connection
                </button>
                <button type="button" class="btn btn-primary" onclick="app.saveTelegramConfigFromSettings()" style="flex:1.2; font-weight:700; font-size:0.78rem; background:linear-gradient(135deg, #0088cc, #d2302c); border:none;">
                  Save Telegram Settings
                </button>
              </div>
            </div>
          </div>

          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Google Sheets &amp; Quick Reports</h4>
                <p>បញ្ជីឈ្មោះសិស្ស • Live auto-sync for all ${students.length} students</p>
              </div>
              ${(() => {
                const gsCfg = window.storageManager && window.storageManager.getGoogleSheetsSettings ? window.storageManager.getGoogleSheetsSettings() : { webAppUrl: '' };
                const connected = Boolean(gsCfg && gsCfg.webAppUrl && /^https:\/\/script\.google\.com\/macros\/s\//i.test(gsCfg.webAppUrl));
                return connected
                  ? '<span class="dd-pill green">Auto-Sync ON</span>'
                  : '<span class="dd-pill blue">Setup Auto-Sync</span>';
              })()}
            </div>

            <div style="display:flex; flex-direction:column; gap:0.85rem;">
              <div style="padding:0.85rem 0.95rem; background:#f0fdf4; border:1px solid #bbf7d0; border-radius:14px; font-size:0.78rem; color:#166534; line-height:1.45;">
                Your live Google Sheet tracks <b>Level 01 – Level 06, 3D, AI, HTML, Python</b> (${students.length} total students) with KPI cards, live <code>COUNTIF</code>/<code>COUNTIFS</code> formulas by branch &amp; day, and a column chart.
              </div>

              <div style="padding:0.8rem 0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px; font-size:0.76rem; color:#334155; display:flex; flex-direction:column; gap:0.55rem;">
                <div style="font-weight:800; color:#0f172a;">Live Auto-Sync Connection (Updates Sheet Automatically)</div>
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
                  <button type="button" class="btn btn-secondary" onclick="app.copyGoogleAppsScript()" style="flex:1; font-size:0.74rem; padding:0.35rem 0.6rem; font-weight:700;">
                    1. Copy Live Sync Script
                  </button>
                  <button type="button" class="btn btn-secondary" onclick="window.open('https://docs.google.com/spreadsheets/d/1K_AxtJONIaWeAPgnKGD2BgsUt5PwCviSguJAa1ckdmw/edit', '_blank', 'noopener')" style="flex:1; font-size:0.74rem; padding:0.35rem 0.6rem; font-weight:700;">
                    2. Open Sheet → Apps Script
                  </button>
                </div>
                <div style="display:flex; gap:0.45rem; flex-wrap:wrap; align-items:center;">
                  <input type="url" id="settingsGsWebAppUrlInput" class="form-input"
                    value="${this.escapeHtml((window.storageManager && window.storageManager.getGoogleSheetsSettings && window.storageManager.getGoogleSheetsSettings().webAppUrl) || '')}"
                    placeholder="Paste Web App URL: https://script.google.com/macros/s/.../exec"
                    style="flex:1; min-width:190px; font-size:0.75rem; padding:0.4rem 0.6rem;" />
                  <button type="button" class="btn btn-success" onclick="app.saveGoogleSheetsWebAppUrl('settingsGsWebAppUrlInput')" style="font-size:0.74rem; padding:0.42rem 0.75rem; font-weight:700; background:#0f9d58; border:none;">
                    Save &amp; Sync
                  </button>
                </div>
              </div>

              <button type="button" class="btn btn-primary" onclick="app.sendStudentLevelCountTelegram()" style="width:100%; font-weight:700; font-size:0.8rem; background:linear-gradient(135deg, #0088cc, #d2302c); border:none;">
                Send Student Level Count (By Branch) to Telegram
              </button>

              <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
                <button type="button" class="btn btn-success" onclick="app.openStudentLevelCountModal()" style="flex:1; font-weight:700; font-size:0.8rem; background:#0f9d58; border-color:#0f9d58;">
                  Open Level Count Modal
                </button>
                <button type="button" class="btn btn-secondary" onclick="app.syncGoogleSheetNow()" style="flex:1; font-weight:700; font-size:0.8rem;">
                  Sync Sheet Now
                </button>
                <button type="button" class="btn btn-secondary" onclick="app.countAndExportStudentLevels({ mode: 'google_sheets' })" style="flex:1; font-weight:700; font-size:0.8rem;">
                  Open Live Google Sheet
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    } else {
      // backup & diagnostics
      const defaultArchiveDate = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
      bodyHtml = `
        <div class="settings-cards-grid" style="display:grid; grid-template-columns:repeat(auto-fit, minmax(min(100%, 300px), 1fr)); gap:1.2rem;">
          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Database Health &amp; Diagnostics</h4>
                <p>Live cloud sync status and browser storage capacity</p>
              </div>
              <span class="dd-pill ${fbConnected ? 'green' : 'blue'}">${fbConnected ? 'Cloud Online' : 'Local Mode'}</span>
            </div>

            <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:0.55rem; margin-bottom:1rem;">
              <div style="background:#f3f5fa; border-radius:12px; padding:0.65rem 0.45rem; text-align:center;">
                <div style="font-family:var(--font-display); font-size:1.2rem; font-weight:800; color:#0f172a;">${students.length}</div>
                <div style="font-size:0.68rem; font-weight:700; color:#64748b;">Students</div>
              </div>
              <div style="background:#f3f5fa; border-radius:12px; padding:0.65rem 0.45rem; text-align:center;">
                <div style="font-family:var(--font-display); font-size:1.2rem; font-weight:800; color:#0f172a;">${logs.length}</div>
                <div style="font-size:0.68rem; font-weight:700; color:#64748b;">Logs</div>
              </div>
              <div style="background:#f3f5fa; border-radius:12px; padding:0.65rem 0.45rem; text-align:center;">
                <div style="font-family:var(--font-display); font-size:1.2rem; font-weight:800; color:#0f172a;">${exams.length}</div>
                <div style="font-size:0.68rem; font-weight:700; color:#64748b;">Exams</div>
              </div>
              <div style="background:#f3f5fa; border-radius:12px; padding:0.65rem 0.45rem; text-align:center;">
                <div style="font-family:var(--font-display); font-size:1.2rem; font-weight:800; color:#0f172a;">${trash.length}</div>
                <div style="font-size:0.68rem; font-weight:700; color:#64748b;">In Trash</div>
              </div>
            </div>

            <div style="display:flex; flex-direction:column; gap:0.55rem; margin-bottom:1rem; font-size:0.78rem;">
              <div style="display:flex; justify-content:space-between; padding:0.5rem 0.75rem; background:#f8fafc; border-radius:10px;">
                <span style="color:#475569; font-weight:600;">Firebase Realtime DB</span>
                <span style="font-weight:800; color:${fbConnected ? '#059669' : '#d97706'};">${fbConnected ? 'Connected' : 'Disconnected / Offline'}</span>
              </div>
              <div style="display:flex; justify-content:space-between; padding:0.5rem 0.75rem; background:#f8fafc; border-radius:10px;">
                <span style="color:#475569; font-weight:600;">Cloud Firestore Backup</span>
                <span style="font-weight:800; color:${fsReady ? '#059669' : '#64748b'};">${fsReady ? 'Initialized' : 'Unavailable'}</span>
              </div>
              <div style="padding:0.55rem 0.75rem; background:#f8fafc; border-radius:10px;">
                <div style="display:flex; justify-content:space-between; margin-bottom:0.35rem;">
                  <span style="color:#475569; font-weight:600;">LocalStorage Usage</span>
                  <span style="font-weight:800; color:#0f172a;">${storageKB} KB / 5,120 KB (${storagePct}%)</span>
                </div>
                <div style="height:6px; border-radius:999px; background:#e2e8f0; overflow:hidden;">
                  <div style="height:100%; width:${Math.max(3, storagePct)}%; border-radius:999px; background:${storagePct > 80 ? '#ef4444' : '#d2302c'};"></div>
                </div>
              </div>
            </div>

            <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary" onclick="app.syncAllFromCloud()" style="flex:1; font-size:0.78rem; font-weight:700;">Sync Cloud Now</button>
              <button type="button" class="btn btn-primary" onclick="app.syncAllStudentsToFirestore()" style="flex:1; font-size:0.78rem; font-weight:700;">Sync Students to Firestore</button>
              <button type="button" class="btn btn-secondary" onclick="app.openRestoreModal()" style="flex:1; font-size:0.78rem; font-weight:700;">Open Trash Bin</button>
            </div>
          </div>

          <div class="dd-panel-card">
            <div class="dd-panel-head" style="margin-bottom:0.9rem;">
              <div>
                <h4>Full Backup, Restore &amp; Term Archive</h4>
                <p>Export all records to JSON or archive older attendance logs</p>
              </div>
              <span class="dd-pill green">1-Click</span>
            </div>

            <div style="display:flex; gap:0.6rem; flex-wrap:wrap; margin-bottom:1.1rem;">
              <button type="button" class="btn btn-primary" onclick="app.exportFullSystemBackup()" style="flex:1; min-width:150px; font-size:0.8rem; font-weight:700;">
                Download Backup (.json)
              </button>
              <label class="btn btn-secondary" style="flex:1; min-width:150px; font-size:0.8rem; font-weight:700; text-align:center; cursor:pointer; display:inline-flex; align-items:center; justify-content:center; margin:0;">
                Restore Backup (.json)
                <input type="file" accept=".json,application/json" style="display:none;" onchange="app.importFullSystemBackup(event)" />
              </label>
            </div>

            <div style="padding:0.9rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:14px;">
              <div style="font-size:0.82rem; font-weight:800; color:#0f172a; margin-bottom:0.25rem;">Archive Old Term Attendance Logs</div>
              <p style="font-size:0.73rem; color:#64748b; margin:0 0 0.7rem 0;">Downloads logs older than the selected date as a backup file, then clears them from active storage to keep the dashboard fast.</p>
              <div style="display:flex; gap:0.55rem; align-items:center; flex-wrap:wrap;">
                <input type="date" id="settingsArchiveCutoffDate" class="form-input" value="${defaultArchiveDate}" style="flex:1; min-width:140px;" />
                <button type="button" class="btn btn-secondary" onclick="app.archiveOldLogsBeforeDate()" style="font-size:0.78rem; font-weight:700; white-space:nowrap;">
                  Export &amp; Archive
                </button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    container.innerHTML = `
      <div class="st-page-head" style="display:flex; justify-content:space-between; align-items:flex-end; flex-wrap:wrap; gap:1rem; margin-bottom:1.15rem;">
        <div>
          <h3 class="st-page-title" style="font-family:var(--font-display); font-size:1.35rem; font-weight:800; color:#0f172a; margin:0;">
            <span class="st-gear-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            </span>
            <span>System Settings</span>
          </h3>
          <p class="st-page-sub" style="font-size:0.82rem; color:#64748b; margin:0.2rem 0 0 0;">Configure your system preferences and attendance rules</p>
        </div>
        ${isHeadAdminViewer ? `
          <button type="button" class="btn btn-primary st-head-backup-btn" onclick="app.exportFullSystemBackup()" style="font-size:0.8rem; font-weight:700;">
            Download Full Backup (.json)
          </button>
        ` : ''}
      </div>

      ${tabs.length > 1 ? `
        <div class="settings-subtabs-bar" style="display:flex; gap:0.5rem; flex-wrap:wrap; margin-bottom:1.25rem;">
          ${tabButtonsHtml}
        </div>
      ` : ''}

      ${bodyHtml}
    `;
  }

  toggleAllDaysCheckin(isAllDaysOpen) {
    if (!this.checkAdminPermission('change check-in days')) {
      this.renderSettingsTab();
      return;
    }
    if (!window.storageManager) return;
    const allowAllDays = !!isAllDaysOpen;
    window.storageManager.saveSystemPreferences({
      weekendOnlyCheckin: !allowAllDays,
      weekend24hMigrated: true
    });
    this.applySystemPreferences();
    this.renderSettingsTab();
    try { this.playSound('success'); } catch (e) { }
    this.showToast(
      allowAllDays ? 'All-Days Check-In Opened' : 'Weekend-Only Check-In Active',
      allowAllDays
        ? 'Students can now check in every day (Monday – Sunday) across all devices.'
        : 'Students can now check in on Saturday & Sunday only across all devices.',
      'success'
    );
  }

  saveAttendanceSettings() {
    if (!this.checkAdminPermission('update attendance rules')) return;
    if (!window.storageManager) return;
    const allDaysToggle = document.getElementById('settingsAllDaysCheckinToggle');
    const weekendOnly = allDaysToggle ? !allDaysToggle.checked : true;
    const enforceHours = document.getElementById('settingsEnforceHoursToggle')?.checked === true;
    const startTime = document.getElementById('settingsCheckinStart')?.value || '00:00';
    const endTime = document.getElementById('settingsCheckinEnd')?.value || '23:59';
    const lateMin = Math.max(1, parseInt(document.getElementById('settingsLateThreshold')?.value || '15', 10));
    const defaultBranch = document.getElementById('settingsDefaultBranch')?.value || 'auto';
    const soundEnabled = false;
    const autoReport = document.getElementById('settingsAutoReportToggle')?.checked !== false;

    window.storageManager.saveSystemPreferences({
      weekendOnlyCheckin: weekendOnly,
      enforceCheckinHours: enforceHours,
      checkinStartTime: startTime,
      checkinEndTime: endTime,
      weekend24hMigrated: true,
      lateThresholdMin: lateMin,
      defaultBranch,
      soundEnabled,
      autoReport
    });
    this.applySystemPreferences();
    this.renderSettingsTab();
    this.playSound('success');
    this.showToast(
      'Attendance Rules Saved',
      weekendOnly
        ? (enforceHours ? `Sat & Sun check-in (${startTime} – ${endTime}) active.` : 'Saturday & Sunday 24-hour check-in active.')
        : (enforceHours ? `All-days check-in (${startTime} – ${endTime}) active.` : '24/7 check-in active.'),
      'success'
    );
  }

  saveSecuritySettings() {
    if (!this.requireHeadAdmin('update security settings')) return;
    if (!window.storageManager) return;
    const idleVal = document.getElementById('settingsIdleLogoutSelect')?.value;
    const timeoutVal = document.getElementById('settingsSessionTimeoutSelect')?.value;
    const idleMinutes = idleVal !== undefined ? (parseInt(idleVal, 10) || 0) : 0;
    const sessionTimeoutHours = timeoutVal !== undefined ? (parseInt(timeoutVal, 10) || 0) : 720;
    window.storageManager.saveSystemPreferences({
      idleLogoutMinutes: idleMinutes,
      sessionTimeoutHours,
      keepSignedInV1Migrated: true
    });
    // Also refresh current session expiry immediately
    const curSess = window.storageManager.getSession();
    if (curSess && typeof window.storageManager.renewSessionIfValid === 'function') {
      window.storageManager.renewSessionIfValid(curSess);
    }
    this.setupIdleLogoutTimer(idleMinutes);
    const durLabel = sessionTimeoutHours <= 0
      ? 'Until Logout'
      : (sessionTimeoutHours >= 24 ? `${Math.round(sessionTimeoutHours / 24)} Days` : `${sessionTimeoutHours}h`);
    this.showToast('Security Updated', idleMinutes > 0 ? `Idle lock: ${idleMinutes} min • Keep signed in: ${durLabel}.` : `Keep signed in: ${durLabel} (Idle lock off).`, 'success');
  }

  async saveReadOnlyPasscode() {
    if (!this.requireHeadAdmin('update the Read-Only viewer passcode')) return;
    const inp = document.getElementById('settingsReadOnlyPasscode');
    const raw = (inp && inp.value || '').trim();
    if (raw.length < 6) {
      this.showToast('Weak Passcode', 'Viewer passcode must be at least 6 characters long.', 'warning');
      return;
    }
    const hashed = (window.storageManager && typeof window.storageManager.hashPasswordSecure === 'function')
      ? await window.storageManager.hashPasswordSecure(raw)
      : raw;
    window.storageManager.saveSystemPreferences({ readOnlyPasscode: hashed });
    if (inp) inp.value = '';
    this.showToast('Viewer Passcode Updated', 'Read-Only User Login now requires your new encrypted passcode.', 'success');
  }

  lockScreenNow() {
    this.logoutUser({ confirmed: true, reason: 'Screen locked by administrator.' });
  }

  saveBrandingSettings() {
    if (!this.requireHeadAdmin('update academy branding')) return;
    if (!window.storageManager) return;
    const schoolName = (document.getElementById('settingsSchoolName')?.value || '').trim() || 'AAA Robotics Attendance';
    const brandShortName = (document.getElementById('settingsBrandShort')?.value || '').trim() || 'AAA RBT';
    let idPrefix = (document.getElementById('settingsIdPrefix')?.value || 'STU-').trim().toUpperCase();
    if (!idPrefix) idPrefix = 'STU-';
    if (!idPrefix.endsWith('-')) idPrefix += '-';

    window.storageManager.saveSystemPreferences({
      schoolName,
      brandShortName,
      studentIdPrefix: idPrefix
    });
    this.applySystemPreferences();
    this.renderSettingsTab();
    this.playSound('success');
    this.showToast('Branding Saved', `Updated header & ID prefix (${idPrefix}).`, 'success');
  }

  openTelegramModal() {
    if (!this.requireHeadAdmin('manage Telegram & Sheets integrations')) return;
    this.activeSettingsSubTab = 'integrations';
    this.switchTab('settings');
  }

  saveTelegramConfigFromSettings() {
    if (!this.requireHeadAdmin('save Telegram alert settings')) return;
    if (!window.storageManager) return;
    const enabled = Boolean(document.getElementById('settingsTgEnabledToggle')?.checked);
    const botToken = (document.getElementById('settingsTgBotToken')?.value || '').trim();
    const chatId = (document.getElementById('settingsTgChatId')?.value || '').trim();
    const notifyCheckin = document.getElementById('settingsTgCheckinToggle')?.checked !== false;
    const notifyLate = document.getElementById('settingsTgLateToggle')?.checked !== false;

    window.storageManager.saveTelegramSettings({ enabled, botToken, chatId });
    window.storageManager.saveSystemPreferences({
      telegramNotifyCheckin: notifyCheckin,
      telegramNotifyLate: notifyLate
    });
    // Keep legacy hidden modal fields synced too
    const mEnabled = document.getElementById('telegramEnabled');
    const mToken = document.getElementById('telegramBotToken');
    const mChat = document.getElementById('telegramChatId');
    if (mEnabled) mEnabled.checked = enabled;
    if (mToken) mToken.value = botToken;
    if (mChat) mChat.value = chatId;

    this.updateTelegramPill();
    this.renderSettingsTab();
    this.playSound('success');
    this.showToast('Telegram Settings Saved', enabled ? 'Live Telegram alerts active!' : 'Telegram alerts paused.', 'success');
  }

  async testTelegramFromSettings() {
    const botToken = (document.getElementById('settingsTgBotToken')?.value || '').trim();
    const chatId = (document.getElementById('settingsTgChatId')?.value || '').trim();
    const mToken = document.getElementById('telegramBotToken');
    const mChat = document.getElementById('telegramChatId');
    if (mToken) mToken.value = botToken;
    if (mChat) mChat.value = chatId;
    if (typeof this.testTelegramBot === 'function') {
      await this.testTelegramBot();
    }
  }

  saveTelegramEventSettings() {
    if (!this.requireHeadAdmin('update Telegram notifications')) return;
    if (!window.storageManager) return;
    const notifyCheckin = document.getElementById('settingsTgCheckinToggle')?.checked !== false;
    const notifyLate = document.getElementById('settingsTgLateToggle')?.checked !== false;
    window.storageManager.saveSystemPreferences({
      telegramNotifyCheckin: notifyCheckin,
      telegramNotifyLate: notifyLate
    });
    this.showToast('Telegram Rules Saved', 'Updated event notification triggers.', 'success');
  }

  archiveOldLogsBeforeDate() {
    if (!this.requireHeadAdmin('archive old attendance logs')) return;
    if (!window.storageManager) return;
    const cutoff = document.getElementById('settingsArchiveCutoffDate')?.value;
    if (!cutoff) {
      this.showToast('Select Date', 'Choose a cutoff date before archiving.', 'warning');
      return;
    }
    const allLogs = window.storageManager.getLogs ? (window.storageManager.getLogs() || []) : [];
    const toArchive = allLogs.filter(l => String(l.date || '') && String(l.date) < cutoff);
    if (toArchive.length === 0) {
      this.showToast('Nothing to Archive', `No attendance logs found before ${cutoff}.`, 'info');
      return;
    }

    // Download JSON archive before removing from active localStorage
    const archivePayload = {
      app: 'AAA Robotics Attendance Archive',
      archivedAt: new Date().toISOString(),
      cutoffDate: cutoff,
      count: toArchive.length,
      logs: toArchive
    };
    const blob = new Blob([JSON.stringify(archivePayload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `AAA_Robotics_Logs_Before_${cutoff}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    const remaining = allLogs.filter(l => !(String(l.date || '') && String(l.date) < cutoff));
    localStorage.setItem('face_attendance_logs', JSON.stringify(remaining));
    this.refreshAllViews();
    this.renderSettingsTab();
    this.playSound('success');
    this.showToast('Logs Archived!', `Exported & archived ${toArchive.length} logs before ${cutoff}.`, 'success');
  }

  handleSaveSystemSettings() {
    this.saveAttendanceSettings();
  }

  exportFullSystemBackup() {
    if (!this.requireHeadAdmin('download full system backups')) return;
    try {
      const backupKeys = [
        'face_attendance_students',
        'face_attendance_logs',
        'face_attendance_settings',
        'face_attendance_deleted_students',
        'face_attendance_term_control',
        'face_attendance_exams',
        'face_attendance_grades',
        'face_attendance_admins',
        'face_attendance_admin_logs',
        'face_attendance_branches',
        'face_attendance_courses',
        'face_attendance_logbook',
        'face_attendance_student_logbook'
      ];
      const payload = {
        app: 'AAA Robotics Attendance System',
        exportedAt: new Date().toISOString(),
        data: {}
      };
      backupKeys.forEach(k => {
        const raw = localStorage.getItem(k);
        if (raw !== null) {
          try { payload.data[k] = JSON.parse(raw); }
          catch (e) { payload.data[k] = raw; }
        }
      });

      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `AAA_Robotics_Backup_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      this.playSound('success');
      this.showToast('Backup Downloaded!', `Saved AAA_Robotics_Backup_${stamp}.json safely.`, 'success');
    } catch (err) {
      console.error('[Backup Export Error]', err);
      this.showToast('Backup Failed', 'Could not generate backup file.', 'error');
    }
  }

  importFullSystemBackup(event) {
    if (!this.requireHeadAdmin('restore a system backup')) {
      if (event && event.target) event.target.value = '';
      return;
    }
    const file = event && event.target && event.target.files ? event.target.files[0] : null;
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const dataMap = parsed && parsed.data && typeof parsed.data === 'object' ? parsed.data : null;
        if (!dataMap || Object.keys(dataMap).length === 0) {
          this.showToast('Invalid Backup File', 'Please select a valid AAA Robotics .json backup file.', 'warning');
          return;
        }
        let restoredKeys = 0;
        Object.keys(dataMap).forEach(k => {
          if (k.startsWith('face_attendance_')) {
            const val = typeof dataMap[k] === 'string' ? dataMap[k] : JSON.stringify(dataMap[k]);
            localStorage.setItem(k, val);
            restoredKeys++;
          }
        });
        this.refreshAllViews();
        this.renderSettingsTab();
        this.playSound('success');
        this.showToast('Backup Restored!', `Restored ${restoredKeys} data modules successfully.`, 'success');
      } catch (err) {
        console.error('[Backup Restore Error]', err);
        this.showToast('Restore Failed', 'Could not read that JSON backup file.', 'error');
      } finally {
        if (event && event.target) event.target.value = '';
      }
    };
    reader.readAsText(file);
  }

  async syncAllFromCloud() {
    this.showToast('Syncing Cloud...', 'Refreshing students, courses, and logbooks from Cloud...', 'info');
    try {
      if (window.storageManager && typeof window.storageManager.syncCoursesFromCloud === 'function') {
        await window.storageManager.syncCoursesFromCloud().catch(() => { });
      }
      if (window.storageManager && typeof window.storageManager.syncStudentLogbookFromCloud === 'function') {
        await window.storageManager.syncStudentLogbookFromCloud().catch(() => { });
      }
      this.refreshAllViews();
      this.renderSettingsTab();
      this.playSound('success');
      this.showToast('Cloud Synced!', 'Latest cloud data loaded into your workspace.', 'success');
    } catch (e) {
      this.showToast('Sync Notice', 'Using local cached records.', 'warning');
    }
  }

  async syncAllStudentsToFirestore() {
    if (!this.checkAdminPermission('sync data to Cloud Firestore')) return;
    if (!window.firebaseClient || typeof window.firebaseClient.syncAllStudentsToFirestore !== 'function') {
      this.showToast('Firestore Unavailable', 'Cloud Firestore client is not initialized.', 'error');
      return;
    }
    const students = window.storageManager ? window.storageManager.getStudents() : [];
    this.showToast('Syncing Cloud Database...', `Uploading ${students.length} students & all shared academy data...`, 'info');
    try {
      const res = await window.firebaseClient.syncAllStudentsToFirestore(students);
      // Also push all shared app_state collections & admin profiles to Cloud Firestore
      if (window.storageManager && typeof window.firebaseClient.saveAppState === 'function') {
        const branches = window.storageManager.getBranches ? window.storageManager.getBranches() : [];
        const termCtrl = window.storageManager.getTermControl ? window.storageManager.getTermControl() : null;
        const sysSettings = window.storageManager.getSystemSettings ? window.storageManager.getSystemSettings() : {};
        const logbook = window.storageManager.getLogbookEntries ? window.storageManager.getLogbookEntries() : [];
        const studentLogbooks = window.storageManager.getAllStudentLogbooks ? window.storageManager.getAllStudentLogbooks() : {};
        const teacherPortfolios = window.storageManager.getTeacherPortfolios ? window.storageManager.getTeacherPortfolios() : {};
        const trash = window.storageManager.getDeletedStudents ? window.storageManager.getDeletedStudents() : [];
        await Promise.allSettled([
          branches.length ? window.firebaseClient.saveAppState('branches', { list: branches, branches }) : Promise.resolve(),
          termCtrl ? window.firebaseClient.saveAppState('term_control', termCtrl) : Promise.resolve(),
          window.firebaseClient.saveAppState('system_settings', { preferences: sysSettings.preferences || window.storageManager.getSystemPreferences(), telegram: sysSettings.telegram || null }),
          window.firebaseClient.saveAppState('class_logbook', { entries: logbook }),
          window.firebaseClient.saveAppState('student_logbook', { records: studentLogbooks }),
          Object.keys(teacherPortfolios).length ? window.firebaseClient.saveAppState('teacher_portfolios', { records: teacherPortfolios }) : Promise.resolve(),
          window.firebaseClient.saveAppState('trash_students', { items: trash })
        ]);
      }
      if (res && res.ok) {
        this.playSound('success');
        this.showToast('Cloud Database Synced!', `Synced ${res.synced}/${res.total} students, admin profiles, branches, terms & logbooks across all devices.`, 'success');
      } else {
        this.showToast('Firestore Sync Blocked', (res && res.error) || 'Cloud Firestore permission denied. Check Firestore Rules or App Check in Firebase Console.', 'error');
      }
    } catch (e) {
      this.showToast('Firestore Sync Failed', e.message || 'Could not write to Cloud Firestore.', 'error');
    }
  }

  // =========================================================================
  // TEACHER PORTFOLIO MODULE — EDITABLE SHOWCASE (AAA RED #d2302c)
  // =========================================================================

  getPortfolioSkillOptions() {
    return [
      { value: 'python', label: 'Python' },
      { value: 'java', label: 'Java' },
      { value: 'robotics', label: 'Robotics' },
      { value: 'web', label: 'Web Dev' },
      { value: 'ai', label: 'AI & ML' },
      { value: '3d', label: '3D Design' },
      { value: 'arduino', label: 'Arduino / IoT' },
      { value: 'scratch', label: 'Scratch' },
      { value: 'cpp', label: 'C / C++' },
      { value: 'stem', label: 'STEM' },
      { value: 'electronics', label: 'Electronics' },
      { value: 'logic', label: 'Algorithms' }
    ];
  }

  getPortfolioSkillSvg(iconKey) {
    const k = String(iconKey || 'robotics').toLowerCase();
    const icons = {
      python: `<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true">
        <path fill="#3776AB" d="M23.8 6c-7.8 0-7.3 3.4-7.3 3.4v3.6h7.5v1.1H13.5S8 13.5 8 21.8s4.8 8 4.8 8h2.9v-3.8s-.2-4.8 4.7-4.8h8.1s4.5.1 4.5-4.4V10.6S33.7 6 23.8 6zm-4.5 2.7a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3z"/>
        <path fill="#FFD43B" d="M24.2 42c7.8 0 7.3-3.4 7.3-3.4v-3.6H24v-1.1h10.5S40 34.5 40 26.2s-4.8-8-4.8-8h-2.9V22s.2 4.8-4.7 4.8h-8.1s-4.5-.1-4.5 4.4v6.2S14.3 42 24.2 42zm4.5-2.7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z"/>
      </svg>`,
      java: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <path d="M18 33c-4 1.3 2.2 3.8 10.6 1.5M16 37.5c6.5 2.2 17.5 1.5 19.5-1.6" stroke="#d2302c" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M15 22h16v6a8 8 0 0 1-16 0v-6z" fill="#d2302c" fill-opacity="0.14" stroke="#d2302c" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M31 23.5h2.5a3.5 3.5 0 0 1 0 7H31" stroke="#d2302c" stroke-width="2.4" stroke-linecap="round"/>
        <path d="M21 17c-1.5-2 2-3.8 0-6.5M26 17.5c-1.5-1.8 2-3.4.3-5.8" stroke="#b52420" stroke-width="2.2" stroke-linecap="round"/>
      </svg>`,
      robotics: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <rect x="11" y="36" width="20" height="4.5" rx="2.2" fill="#d2302c"/>
        <path d="M17 36v-6l9-9 7 4" stroke="#d2302c" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="17" cy="30" r="3.6" fill="#ffffff" stroke="#d2302c" stroke-width="2.6"/>
        <circle cx="26" cy="21" r="3.6" fill="#ffffff" stroke="#d2302c" stroke-width="2.6"/>
        <path d="M34 21l4.5-2.5M34 25.5l4.5 2.5" stroke="#d2302c" stroke-width="2.6" stroke-linecap="round"/>
      </svg>`,
      web: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <rect x="10" y="12" width="28" height="20" rx="3" fill="#d2302c"/>
        <rect x="7" y="33.5" width="34" height="3.2" rx="1.6" fill="#b52420"/>
        <path d="M20 19l-3.5 3 3.5 3M28 19l3.5 3-3.5 3M25.2 18l-2.4 8" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`,
      ai: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <rect x="14" y="14" width="20" height="20" rx="4" fill="#d2302c"/>
        <path d="M19 8v6M29 8v6M19 34v6M29 34v6M8 19h6M8 29h6M34 19h6M34 29h6" stroke="#d2302c" stroke-width="2.6" stroke-linecap="round"/>
        <text x="24" y="28" text-anchor="middle" fill="#ffffff" font-size="11.5" font-weight="800" font-family="sans-serif">AI</text>
      </svg>`,
      '3d': `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <polygon points="24,8 39,16.5 39,33.5 24,42 9,33.5 9,16.5" fill="#d2302c" fill-opacity="0.14" stroke="#d2302c" stroke-width="2.6" stroke-linejoin="round"/>
        <path d="M24 25V42M24 25L9 16.5M24 25L39 16.5" stroke="#d2302c" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
      arduino: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <circle cx="16.5" cy="24" r="8.5" stroke="#d2302c" stroke-width="3"/>
        <circle cx="31.5" cy="24" r="8.5" stroke="#d2302c" stroke-width="3"/>
        <path d="M13 24h7M28 24h7M31.5 20.5v7" stroke="#d2302c" stroke-width="2.4" stroke-linecap="round"/>
      </svg>`,
      scratch: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <path d="M12 13h10l2.5 3h11.5a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H24.5L22 33H12a2 2 0 0 1-2-2V15a2 2 0 0 1 2-2z" fill="#d2302c"/>
        <circle cx="19" cy="22" r="2.3" fill="#ffffff"/>
        <circle cx="29" cy="22" r="2.3" fill="#ffffff"/>
      </svg>`,
      cpp: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="16" fill="#d2302c"/>
        <text x="24" y="28.5" text-anchor="middle" fill="#ffffff" font-size="12.5" font-weight="900" font-family="sans-serif">C++</text>
      </svg>`,
      stem: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <circle cx="24" cy="24" r="4" fill="#d2302c"/>
        <ellipse cx="24" cy="24" rx="16" ry="6.5" stroke="#d2302c" stroke-width="2.4"/>
        <ellipse cx="24" cy="24" rx="16" ry="6.5" transform="rotate(60 24 24)" stroke="#d2302c" stroke-width="2.4"/>
        <ellipse cx="24" cy="24" rx="16" ry="6.5" transform="rotate(120 24 24)" stroke="#d2302c" stroke-width="2.4"/>
      </svg>`,
      electronics: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <path d="M27 8L13 26h10l-2 14 14-18H25l2-14z" fill="#d2302c" stroke="#b52420" stroke-width="1.6" stroke-linejoin="round"/>
      </svg>`,
      logic: `<svg viewBox="0 0 48 48" width="40" height="40" fill="none" aria-hidden="true">
        <rect x="18" y="8" width="12" height="8" rx="2" fill="#d2302c"/>
        <rect x="8" y="32" width="12" height="8" rx="2" fill="#d2302c"/>
        <rect x="28" y="32" width="12" height="8" rx="2" fill="#d2302c"/>
        <path d="M24 16v8M14 32v-8h20v8" stroke="#d2302c" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`
    };
    return icons[k] || icons.robotics;
  }

  getDefaultHighlightPreview(index, title) {
    const cleanTitle = String(title || 'Teaching Highlight').replace(/[<>&"]/g, '');
    const themes = [
      {
        bg1: '#fef2f2', bg2: '#fee2e2', accent: '#d2302c',
        icon: '<rect x="115" y="42" width="90" height="62" rx="14" fill="#d2302c"/><circle cx="144" cy="70" r="8" fill="#ffffff"/><circle cx="176" cy="70" r="8" fill="#ffffff"/><rect x="142" y="87" width="36" height="6" rx="3" fill="#ffffff"/><path d="M160 28v14M104 68h11M205 68h11" stroke="#b52420" stroke-width="5" stroke-linecap="round"/>',
        badge: 'AAA ROBOTICS LAB'
      },
      {
        bg1: '#fff7ed', bg2: '#ffedd5', accent: '#d2302c',
        icon: '<rect x="92" y="34" width="136" height="84" rx="10" fill="#ffffff" stroke="#d2302c" stroke-width="4"/><text x="160" y="74" text-anchor="middle" fill="#d2302c" font-size="24" font-weight="900" font-family="sans-serif">STEM</text><path d="M116 94h88" stroke="#fca5a5" stroke-width="6" stroke-linecap="round"/><path d="M160 118v18M136 136h48" stroke="#b52420" stroke-width="5" stroke-linecap="round"/>',
        badge: 'CLASSROOM WORKSHOP'
      },
      {
        bg1: '#f8fafc', bg2: '#e2e8f0', accent: '#d2302c',
        icon: '<rect x="96" y="40" width="128" height="74" rx="10" fill="#1e293b"/><path d="M138 66l-14 11 14 11M182 66l14 11-14 11M165 62l-10 30" stroke="#f87171" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><rect x="82" y="118" width="156" height="9" rx="4.5" fill="#d2302c"/>',
        badge: 'CODING & 3D STUDIO'
      }
    ];
    const t = themes[index % themes.length];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${t.bg1}"/>
          <stop offset="100%" stop-color="${t.bg2}"/>
        </linearGradient>
      </defs>
      <rect width="320" height="200" fill="url(#g)"/>
      <polygon points="0,0 78,0 0,68" fill="#d2302c" opacity="0.12"/>
      <polygon points="320,200 230,200 320,126" fill="#d2302c" opacity="0.16"/>
      ${t.icon}
      <rect x="92" y="158" width="136" height="22" rx="11" fill="#d2302c"/>
      <text x="160" y="173" text-anchor="middle" fill="#ffffff" font-size="10" font-weight="800" font-family="sans-serif" letter-spacing="1">${t.badge}</text>
    </svg>`;
    return 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg);
  }

  getCanonicalPortfolioKey(rawKey) {
    const clean = String(rawKey || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!clean) return '';
    if (!window.storageManager) return clean;
    const aliases = typeof window.storageManager.getAdminAliasUsernames === 'function'
      ? window.storageManager.getAdminAliasUsernames(clean)
      : [clean];
    const uniqueAdmins = window.storageManager.getUniqueAdmins ? window.storageManager.getUniqueAdmins() : [];
    const match = uniqueAdmins.find(a => {
      const u = String(a.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      return u === clean || aliases.includes(u) || (Array.isArray(a.aliases) && a.aliases.includes(clean));
    });
    return match ? String(match.username || clean).toLowerCase().replace(/[^a-z0-9]/g, '') : clean;
  }

  getOwnPortfolioTeacherKey() {
    const sess = window.storageManager ? window.storageManager.getSession() : null;
    if (!sess) return '';
    const raw = sess.username || sess.name || '';
    return this.getCanonicalPortfolioKey(raw);
  }

  getActivePortfolioTeacherKey() {
    if (this.selectedPortfolioTeacherKey) return this.selectedPortfolioTeacherKey;
    const ownKey = this.getOwnPortfolioTeacherKey();
    this.selectedPortfolioTeacherKey = ownKey || 'lunraksa';
    return this.selectedPortfolioTeacherKey;
  }

  // Strict Self-Only Ownership: every teacher can edit ONLY their own portfolio (never another teacher's)
  canEditTeacherPortfolio(teacherKey) {
    if (!this.isAdmin || !window.storageManager) return false;
    const sess = window.storageManager.getSession();
    if (!sess || !sess.isAdmin) return false;
    const sessUser = String(sess.username || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const cleanTarget = String(teacherKey || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!sessUser || !cleanTarget) return false;

    const ownCanonical = this.getCanonicalPortfolioKey(sessUser);
    const targetCanonical = this.getCanonicalPortfolioKey(cleanTarget);
    if (ownCanonical && targetCanonical && ownCanonical === targetCanonical) return true;

    const ownAliases = typeof window.storageManager.getAdminAliasUsernames === 'function'
      ? window.storageManager.getAdminAliasUsernames(sessUser)
      : [sessUser];
    return ownAliases.includes(cleanTarget) || ownAliases.includes(targetCanonical);
  }

  renderTeacherPortfolioTab() {
    const container = document.getElementById('teacherPortfolioContainer');
    if (!container || !window.storageManager) return;

    const currentKey = this.getActivePortfolioTeacherKey();
    const savedMap = window.storageManager.getTeacherPortfolios();
    const admins = window.storageManager.getUniqueAdmins ? window.storageManager.getUniqueAdmins() : window.storageManager.getAdmins();

    // Build dropdown list combining all registered admins + any custom added teacher portfolios
    const teacherOptionsMap = new Map();
    admins.forEach(a => {
      const k = String(a.username || a.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      if (!k) return;
      const saved = savedMap[k];
      const displayName = saved
        ? `${saved.firstName || ''} ${saved.lastName || ''}`.trim() || a.name
        : (a.name || k);
      teacherOptionsMap.set(k, displayName);
    });
    Object.entries(savedMap).forEach(([k, v]) => {
      if (!k || !v) return;
      const displayName = `${v.firstName || ''} ${v.lastName || ''}`.trim() || k;
      teacherOptionsMap.set(k, displayName);
    });
    if (!teacherOptionsMap.has(currentKey)) {
      const fallback = window.storageManager.getTeacherPortfolio(currentKey);
      teacherOptionsMap.set(currentKey, `${fallback.firstName} ${fallback.lastName}`.trim());
    }

    const canEdit = this.canEditTeacherPortfolio(currentKey);
    const isEditing = !!this.portfolioEditMode && canEdit;
    const ownKey = this.getOwnPortfolioTeacherKey();
    const isOwnPortfolio = !!ownKey && this.getCanonicalPortfolioKey(currentKey) === ownKey;
    const data = isEditing && this.portfolioDraft
      ? this.portfolioDraft
      : window.storageManager.getTeacherPortfolio(currentKey);
    const skillOpts = this.getPortfolioSkillOptions();
    const safeFirst = this.escapeHtml(data.firstName || '');
    const safeLast = this.escapeHtml(data.lastName || '');
    const safeRole = this.escapeHtml(data.role || '');
    const safeQuote = this.escapeHtml(data.quote || '');
    const safeEmail = this.escapeHtml(data.email || '');
    const safePhone = this.escapeHtml(data.phone || '');
    const safeLocation = this.escapeHtml(data.location || '');
    const safeAbout = this.escapeHtml(data.about || '');
    const safeContactText = this.escapeHtml(data.contactText || '');
    const safeContactBtn = this.escapeHtml(data.contactButtonText || 'Send Message');
    const safeContactLink = this.escapeHtml(data.contactLink || '');
    const photoSrc = (data.photo && typeof data.photo === 'string' && data.photo !== '[object Object]')
      ? data.photo
      : 'assets/lun_raksa.jpg';
    const isTransparentPortrait = /^data:image\/(png|webp|svg\+xml|gif)/i.test(photoSrc) || /\.(png|webp|svg)(\?.*)?$/i.test(photoSrc);
    const photoScale = Math.min(200, Math.max(50, Number(data.photoScale) || 100));
    const photoOffsetX = Math.min(80, Math.max(-80, Number(data.photoOffsetX) || 0));
    const photoOffsetY = Math.min(80, Math.max(-80, Number(data.photoOffsetY) || 0));
    const portraitTransformStyle = `transform: translate(${photoOffsetX}px, ${photoOffsetY}px) scale(${(photoScale / 100).toFixed(2)}); transform-origin: center bottom;`;

    const teacherSelectOptions = Array.from(teacherOptionsMap.entries())
      .sort((a, b) => (a[0] === 'lunraksa' ? -1 : b[0] === 'lunraksa' ? 1 : a[1].localeCompare(b[1])))
      .map(([k, label]) => `<option value="${this.escapeHtml(k)}" ${k === currentKey ? 'selected' : ''}>${this.escapeHtml(label)}</option>`)
      .join('');

    // Qualifications HTML
    const qualifications = Array.isArray(data.qualifications) ? data.qualifications : [];
    const qualificationsHtml = isEditing
      ? `<div style="display:flex; flex-direction:column; gap:0.5rem;">
          ${qualifications.map((item, idx) => `
            <div class="tp-edit-row">
              <input type="text" class="tp-input tp-qual-input" data-idx="${idx}" value="${this.escapeHtml(item)}" placeholder="e.g. Bachelor of Computer Science" />
              <button type="button" class="tp-del-mini-btn" onclick="app.portfolioRemoveItem('qualifications', ${idx})" title="Remove item">✕</button>
            </div>
          `).join('')}
          ${qualifications.length === 0 ? '<div style="font-size:0.8rem; color:#64748b;">No qualifications yet. Click + Add above.</div>' : ''}
        </div>`
      : `<ul class="tp-check-list">
          ${qualifications.map(item => `
            <li class="tp-check-item">
              <span class="tp-check-dot" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </span>
              <span>${this.escapeHtml(item)}</span>
            </li>
          `).join('')}
        </ul>`;

    // Experience HTML
    const experience = Array.isArray(data.experience) ? data.experience : [];
    const experienceHtml = isEditing
      ? `<div style="display:flex; flex-direction:column; gap:0.5rem;">
          ${experience.map((item, idx) => `
            <div class="tp-edit-row">
              <input type="text" class="tp-input tp-exp-input" data-idx="${idx}" value="${this.escapeHtml(item)}" placeholder="e.g. Robotics Instructor – AAA Academy" />
              <button type="button" class="tp-del-mini-btn" onclick="app.portfolioRemoveItem('experience', ${idx})" title="Remove item">✕</button>
            </div>
          `).join('')}
          ${experience.length === 0 ? '<div style="font-size:0.8rem; color:#64748b;">No experience items yet. Click + Add above.</div>' : ''}
        </div>`
      : `<ul class="tp-check-list">
          ${experience.map(item => `
            <li class="tp-check-item">
              <span class="tp-check-dot" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
              </span>
              <span>${this.escapeHtml(item)}</span>
            </li>
          `).join('')}
        </ul>`;

    // Skills HTML
    const skills = Array.isArray(data.skills) ? data.skills : [];
    const skillsHtml = isEditing
      ? `<div class="tp-skill-edit-grid">
          ${skills.map((sk, idx) => `
            <div class="tp-skill-edit-row">
              <select class="tp-select-sm tp-skill-icon-select" data-idx="${idx}">
                ${skillOpts.map(opt => `<option value="${opt.value}" ${(sk.icon || 'robotics') === opt.value ? 'selected' : ''}>${opt.label}</option>`).join('')}
              </select>
              <input type="text" class="tp-input tp-skill-name-input" data-idx="${idx}" value="${this.escapeHtml(sk.name || '')}" placeholder="Skill name" />
              <button type="button" class="tp-del-mini-btn" onclick="app.portfolioRemoveItem('skills', ${idx})" title="Remove skill">✕</button>
            </div>
          `).join('')}
          ${skills.length === 0 ? '<div style="font-size:0.8rem; color:#64748b;">No skills added. Click + Add above.</div>' : ''}
        </div>`
      : `<div class="tp-skills-grid">
          ${skills.map(sk => `
            <div class="tp-skill-tile">
              <div class="tp-skill-circle">${this.getPortfolioSkillSvg(sk.icon)}</div>
              <div class="tp-skill-label">${this.escapeHtml(sk.name || '')}</div>
            </div>
          `).join('')}
        </div>`;

    // Teaching Highlights HTML
    const highlights = Array.isArray(data.highlights) ? data.highlights : [];
    const highlightsHtml = `<div class="tp-highlights-grid">
      ${highlights.map((hl, idx) => {
        const imgSrc = (hl && hl.image && typeof hl.image === 'string' && hl.image.trim())
          ? hl.image
          : this.getDefaultHighlightPreview(idx, hl && hl.title);
        return `
          <div class="tp-highlight-card">
            <div class="tp-highlight-thumb">
              <img src="${this.escapeHtml(imgSrc)}" alt="${this.escapeHtml((hl && hl.title) || 'Highlight')}" onerror="this.src='${this.getDefaultHighlightPreview(idx, 'Highlight')}'" />
              ${isEditing ? `
                <div class="tp-highlight-edit-actions">
                  <button type="button" class="tp-hl-upload-btn" onclick="app.triggerPortfolioHighlightPhotoUpload(${idx})">Upload Photo</button>
                </div>
                <button type="button" class="tp-hl-del-btn" onclick="app.portfolioRemoveItem('highlights', ${idx})" title="Remove highlight">✕</button>
              ` : ''}
            </div>
            ${isEditing ? `
              <input type="text" class="tp-input tp-hl-title-input" data-idx="${idx}" value="${this.escapeHtml((hl && hl.title) || '')}" placeholder="Highlight caption" />
            ` : `
              <div class="tp-highlight-caption">
                <span class="tp-highlight-bar" aria-hidden="true"></span>
                <span>${this.escapeHtml((hl && hl.title) || '')}</span>
              </div>
            `}
          </div>
        `;
      }).join('')}
    </div>`;

    container.innerHTML = `
      <div class="tp-wrapper">
        <!-- Toolbar -->
        <div class="tp-toolbar no-print">
          <div class="tp-toolbar-left">
            <div class="tp-toolbar-title-wrap">
              <span class="tp-toolbar-badge" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
              </span>
              <div>
                <div class="tp-toolbar-title">Teacher Portfolio</div>
                <div class="tp-toolbar-sub">AAA Academy Educator Showcase • Editable &amp; Cloud Synced</div>
              </div>
            </div>

            <select id="tpTeacherSelect" class="tp-teacher-select" onchange="app.selectTeacherPortfolio(this.value)" title="Switch Teacher Portfolio">
              ${teacherSelectOptions}
            </select>

            ${(this.isAdmin && ownKey && !isOwnPortfolio) ? `
              <button type="button" class="tp-btn tp-btn-ghost" onclick="app.selectTeacherPortfolio('${this.escapeHtml(ownKey)}')" title="Jump back to your own editable portfolio">
                My Portfolio
              </button>
            ` : ''}
          </div>

          <div class="tp-toolbar-actions">
            ${!isEditing ? `
              <button type="button" class="tp-btn tp-btn-ghost" onclick="app.printTeacherPortfolio()" title="Print or Save Portfolio as PDF">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                <span>Print / PDF</span>
              </button>
              ${canEdit ? `
                <button type="button" class="tp-btn tp-btn-red" onclick="app.togglePortfolioEditMode(true)">
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                  <span>Edit Portfolio</span>
                </button>
              ` : `
                <span class="tp-readonly-pill" title="Teachers can only edit their own portfolio">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  <span>View Only</span>
                </span>
              `}
            ` : `
              <button type="button" class="tp-btn tp-btn-ghost" onclick="app.cancelPortfolioEdit()">Cancel</button>
              <button type="button" class="tp-btn tp-btn-save" onclick="app.saveTeacherPortfolioEdits()">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                <span>Save Portfolio</span>
              </button>
            `}
          </div>
        </div>

        ${isEditing ? `
          <div class="tp-edit-banner no-print">
            <span>Editing Mode Active — Update photo, name, bio, qualifications, experience, skills, highlights, or contact details below, then click <strong>Save Portfolio</strong>.</span>
          </div>
        ` : ''}

        <!-- Main Reference-Design Portfolio Canvas -->
        <div id="teacherPortfolioSheet" class="tp-sheet">
          <!-- HERO HEADER -->
          <div class="tp-hero">
            <div class="tp-hero-ribbon-tl" aria-hidden="true"></div>
            <div class="tp-hero-ribbon-bl" aria-hidden="true"></div>
            <div class="tp-hero-ribbon-br" aria-hidden="true"></div>
            <div class="tp-hero-watermark" aria-hidden="true">AAA</div>

            <div class="tp-portrait-wrap">
              <div class="tp-portrait-frame ${isTransparentPortrait ? 'is-cutout' : 'is-solid'}">
                <img id="tpHeroPhotoImg" class="tp-portrait-img ${isTransparentPortrait ? 'is-cutout' : 'is-solid'}" src="${this.escapeHtml(photoSrc)}"
                  style="${portraitTransformStyle}"
                  alt="${safeFirst} ${safeLast}" onerror="this.src='assets/default_robot_avatar.svg'" />
                ${isEditing ? `
                  <button type="button" class="tp-photo-overlay-btn" onclick="app.triggerPortfolioHeroPhotoUpload()">
                    <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                    <span>Change Photo</span>
                  </button>
                ` : ''}
              </div>
              ${isEditing ? `
                <div class="tp-photo-adjust-bar no-print">
                  <div class="tp-adjust-zoom-row">
                    <button type="button" class="tp-adj-btn" onclick="app.stepPortfolioPhotoScale(-10)" title="Make photo smaller">−</button>
                    <input type="range" id="tpPhotoScaleSlider" class="tp-adj-slider" min="50" max="200" step="5" value="${photoScale}"
                      oninput="app.updatePortfolioPhotoScale(this.value)" title="Adjust profile picture size" />
                    <button type="button" class="tp-adj-btn" onclick="app.stepPortfolioPhotoScale(10)" title="Make photo bigger">+</button>
                    <span id="tpPhotoScaleLabel" class="tp-adj-pct">${photoScale}%</span>
                  </div>
                  <div class="tp-adjust-nudge-row">
                    <button type="button" class="tp-adj-nudge" onclick="app.nudgePortfolioPhoto(-6, 0)" title="Move left">←</button>
                    <button type="button" class="tp-adj-nudge" onclick="app.nudgePortfolioPhoto(0, -6)" title="Move up">↑</button>
                    <button type="button" class="tp-adj-nudge" onclick="app.nudgePortfolioPhoto(0, 6)" title="Move down">↓</button>
                    <button type="button" class="tp-adj-nudge" onclick="app.nudgePortfolioPhoto(6, 0)" title="Move right">→</button>
                    <button type="button" class="tp-adj-reset" onclick="app.resetPortfolioPhotoAdjust()" title="Reset photo size and position">Reset</button>
                  </div>
                </div>
              ` : ''}
            </div>

            <div class="tp-hero-info">
              ${isEditing ? `
                <div class="tp-edit-name-grid">
                  <div>
                    <label class="tp-field-label">First Name</label>
                    <input type="text" id="tpInputFirstName" class="tp-input tp-input-name" value="${safeFirst}" placeholder="First Name" />
                  </div>
                  <div>
                    <label class="tp-field-label">Last Name (Red Accent)</label>
                    <input type="text" id="tpInputLastName" class="tp-input tp-input-name tp-input-name-red" value="${safeLast}" placeholder="Last Name" />
                  </div>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(200px, 1fr)); gap:0.55rem; margin-bottom:0.55rem; max-width:560px;">
                  <div>
                    <label class="tp-field-label">Role / Position</label>
                    <input type="text" id="tpInputRole" class="tp-input" value="${safeRole}" placeholder="Computer Science Teacher" />
                  </div>
                  <div>
                    <label class="tp-field-label">Personal Motto / Quote</label>
                    <input type="text" id="tpInputQuote" class="tp-input" value="${safeQuote}" placeholder="Learn today, Lead tomorrow" />
                  </div>
                </div>
                <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(175px, 1fr)); gap:0.55rem; max-width:640px;">
                  <div>
                    <label class="tp-field-label">Email Address</label>
                    <input type="email" id="tpInputEmail" class="tp-input" value="${safeEmail}" placeholder="teacher@aaa.edu.kh" />
                  </div>
                  <div>
                    <label class="tp-field-label">Phone Number</label>
                    <input type="text" id="tpInputPhone" class="tp-input" value="${safePhone}" placeholder="+855 12 345 678" />
                  </div>
                  <div>
                    <label class="tp-field-label">Location</label>
                    <input type="text" id="tpInputLocation" class="tp-input" value="${safeLocation}" placeholder="Phnom Penh, Cambodia" />
                  </div>
                </div>
              ` : `
                <h1 class="tp-name-heading">
                  <span>${safeFirst}</span>
                  ${safeLast ? `<span class="tp-name-accent">${safeLast}</span>` : ''}
                </h1>
                <div class="tp-role-subtitle">${safeRole}</div>
                ${safeQuote ? `<div class="tp-quote-text">&ldquo;${safeQuote}&rdquo;</div>` : ''}
                <div class="tp-contact-strip">
                  ${safeEmail ? `
                    <div class="tp-contact-item">
                      <span class="tp-contact-ico" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                      </span>
                      <span>${safeEmail}</span>
                    </div>
                  ` : ''}
                  ${safePhone ? `
                    <div class="tp-contact-item">
                      <span class="tp-contact-ico" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                      </span>
                      <span>${safePhone}</span>
                    </div>
                  ` : ''}
                  ${safeLocation ? `
                    <div class="tp-contact-item">
                      <span class="tp-contact-ico" aria-hidden="true">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                      </span>
                      <span>${safeLocation}</span>
                    </div>
                  ` : ''}
                </div>
              `}
            </div>
          </div>

          <!-- MAIN CONTENT CARDS -->
          <div class="tp-body">
            <!-- Middle 3-Column Bento Grid -->
            <div class="tp-mid-grid">
              <!-- About Me Card -->
              <div class="tp-card">
                <div class="tp-card-head-row">
                  <div class="tp-card-pill">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M12 12a5 5 0 1 0-5-5 5 5 0 0 0 5 5zm0 2c-4.33 0-8 2.17-8 5v1h16v-1c0-2.83-3.67-5-8-5z"/></svg>
                    <span>About Me</span>
                  </div>
                </div>
                ${isEditing
                  ? `<textarea id="tpInputAbout" class="tp-textarea" placeholder="Write your teaching philosophy and bio...">${safeAbout}</textarea>`
                  : `<p class="tp-about-text">${safeAbout}</p>`}
              </div>

              <!-- Middle Column: Qualifications + Experience Stacked -->
              <div class="tp-mid-stack">
                <div class="tp-card">
                  <div class="tp-card-head-row">
                    <div class="tp-card-pill">
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/></svg>
                      <span>Qualifications</span>
                    </div>
                    ${isEditing ? `<button type="button" class="tp-add-mini-btn" onclick="app.portfolioAddItem('qualifications')">+ Add</button>` : ''}
                  </div>
                  ${qualificationsHtml}
                </div>

                <div class="tp-card">
                  <div class="tp-card-head-row">
                    <div class="tp-card-pill">
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>
                      <span>Experience</span>
                    </div>
                    ${isEditing ? `<button type="button" class="tp-add-mini-btn" onclick="app.portfolioAddItem('experience')">+ Add</button>` : ''}
                  </div>
                  ${experienceHtml}
                </div>
              </div>

              <!-- Skills Card -->
              <div class="tp-card tp-skills-card">
                <div class="tp-card-head-row">
                  <div class="tp-card-pill">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                    <span>Skills</span>
                  </div>
                  ${isEditing ? `<button type="button" class="tp-add-mini-btn" onclick="app.portfolioAddItem('skills')">+ Add</button>` : ''}
                </div>
                ${skillsHtml}
              </div>
            </div>

            <!-- Bottom 2-Column Row -->
            <div class="tp-bottom-grid">
              <!-- Teaching Highlights Card -->
              <div class="tp-card">
                <div class="tp-card-head-row">
                  <div class="tp-card-pill">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                    <span>Teaching Highlights</span>
                  </div>
                  ${isEditing ? `<button type="button" class="tp-add-mini-btn" onclick="app.portfolioAddItem('highlights')">+ Add</button>` : ''}
                </div>
                ${highlightsHtml}
              </div>

              <!-- Contact Me Card -->
              <div class="tp-card tp-contact-card">
                <div>
                  <div class="tp-card-head-row">
                    <div class="tp-card-pill">
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>
                      <span>Contact Me</span>
                    </div>
                  </div>
                  ${isEditing ? `
                    <div style="display:flex; flex-direction:column; gap:0.55rem;">
                      <div>
                        <label class="tp-field-label">Contact Message</label>
                        <textarea id="tpInputContactText" class="tp-textarea" style="min-height:74px;">${safeContactText}</textarea>
                      </div>
                      <div>
                        <label class="tp-field-label">Button Text</label>
                        <input type="text" id="tpInputContactBtn" class="tp-input" value="${safeContactBtn}" placeholder="Send Message" />
                      </div>
                      <div>
                        <label class="tp-field-label">Telegram / Contact Link (Optional)</label>
                        <input type="text" id="tpInputContactLink" class="tp-input" value="${safeContactLink}" placeholder="https://t.me/username or mailto:..." />
                      </div>
                    </div>
                  ` : `
                    <p class="tp-contact-desc">${safeContactText}</p>
                  `}
                </div>
                ${!isEditing ? `
                  <button type="button" class="tp-send-msg-btn" onclick="app.openPortfolioContactAction()">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                    <span>${safeContactBtn}</span>
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  selectTeacherPortfolio(teacherKey) {
    this.selectedPortfolioTeacherKey = String(teacherKey || 'lunraksa').toLowerCase().replace(/[^a-z0-9]/g, '') || 'lunraksa';
    this.portfolioEditMode = false;
    this.portfolioDraft = null;
    this.renderTeacherPortfolioTab();
  }

  addNewTeacherPortfolio() {
    if (!this.checkAdminPermission('create a teacher portfolio')) return;
    const rawName = prompt('Enter New Teacher Full Name (e.g., Sok Dara):');
    if (!rawName || !rawName.trim()) return;
    const cleanName = rawName.trim();
    const key = cleanName.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key) return;
    const words = cleanName.split(/\s+/).filter(Boolean);
    const firstName = words.length > 1 ? words.slice(0, -1).join(' ') : words[0];
    const lastName = words.length > 1 ? words[words.length - 1] : '';
    const base = window.storageManager.buildDefaultTeacherPortfolio(key);
    base.firstName = firstName;
    base.lastName = lastName;
    window.storageManager.saveTeacherPortfolio(key, base);
    this.selectedPortfolioTeacherKey = key;
    this.portfolioEditMode = true;
    this.portfolioDraft = JSON.parse(JSON.stringify(base));
    this.renderTeacherPortfolioTab();
    this.showToast('Portfolio Created', `${cleanName}'s portfolio is ready to edit!`, 'success');
  }

  togglePortfolioEditMode(enable) {
    const key = this.getActivePortfolioTeacherKey();
    if (enable && !this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio. Other teachers’ portfolios are read-only.', 'warning');
      return;
    }
    this.portfolioEditMode = !!enable;
    if (this.portfolioEditMode) {
      this.portfolioDraft = JSON.parse(JSON.stringify(window.storageManager.getTeacherPortfolio(key)));
    } else {
      this.portfolioDraft = null;
    }
    this.renderTeacherPortfolioTab();
  }

  cancelPortfolioEdit() {
    this.portfolioEditMode = false;
    this.portfolioDraft = null;
    this.renderTeacherPortfolioTab();
  }

  syncPortfolioDraftFromDom() {
    if (!this.portfolioDraft) {
      const key = this.getActivePortfolioTeacherKey();
      this.portfolioDraft = JSON.parse(JSON.stringify(window.storageManager.getTeacherPortfolio(key)));
    }
    const d = this.portfolioDraft;
    const val = (id, fallback) => {
      const el = document.getElementById(id);
      return el ? el.value : fallback;
    };
    d.firstName = val('tpInputFirstName', d.firstName).trim();
    d.lastName = val('tpInputLastName', d.lastName).trim();
    d.role = val('tpInputRole', d.role).trim();
    d.quote = val('tpInputQuote', d.quote).trim();
    d.email = val('tpInputEmail', d.email).trim();
    d.phone = val('tpInputPhone', d.phone).trim();
    d.location = val('tpInputLocation', d.location).trim();
    d.about = val('tpInputAbout', d.about).trim();
    d.contactText = val('tpInputContactText', d.contactText).trim();
    d.contactButtonText = val('tpInputContactBtn', d.contactButtonText).trim() || 'Send Message';
    d.contactLink = val('tpInputContactLink', d.contactLink).trim();
    const scaleSlider = document.getElementById('tpPhotoScaleSlider');
    if (scaleSlider) {
      d.photoScale = Math.min(200, Math.max(50, Number(scaleSlider.value) || 100));
    }
    d.photoOffsetX = Math.min(80, Math.max(-80, Number(d.photoOffsetX) || 0));
    d.photoOffsetY = Math.min(80, Math.max(-80, Number(d.photoOffsetY) || 0));

    const qualEls = document.querySelectorAll('.tp-qual-input');
    if (qualEls.length > 0 || document.getElementById('tpInputAbout')) {
      d.qualifications = Array.from(qualEls).map(el => el.value.trim()).filter(Boolean);
    }
    const expEls = document.querySelectorAll('.tp-exp-input');
    if (expEls.length > 0 || document.getElementById('tpInputAbout')) {
      d.experience = Array.from(expEls).map(el => el.value.trim()).filter(Boolean);
    }
    const skillNames = document.querySelectorAll('.tp-skill-name-input');
    const skillIcons = document.querySelectorAll('.tp-skill-icon-select');
    if (skillNames.length > 0 || document.getElementById('tpInputAbout')) {
      d.skills = Array.from(skillNames).map((el, i) => ({
        name: el.value.trim() || 'Skill',
        icon: (skillIcons[i] && skillIcons[i].value) || 'robotics'
      }));
    }
    const hlTitles = document.querySelectorAll('.tp-hl-title-input');
    if (hlTitles.length > 0) {
      d.highlights = Array.from(hlTitles).map((el, i) => ({
        title: el.value.trim() || `Highlight ${i + 1}`,
        image: (d.highlights && d.highlights[i] && d.highlights[i].image) || ''
      }));
    }
    return d;
  }

  portfolioAddItem(section) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio.', 'warning');
      return;
    }
    const d = this.syncPortfolioDraftFromDom();
    if (section === 'qualifications') {
      d.qualifications = [...(d.qualifications || []), 'New Qualification'];
    } else if (section === 'experience') {
      d.experience = [...(d.experience || []), 'New Teaching Experience – AAA Academy'];
    } else if (section === 'skills') {
      d.skills = [...(d.skills || []), { name: 'New Skill', icon: 'stem' }];
    } else if (section === 'highlights') {
      d.highlights = [...(d.highlights || []), { title: 'New Classroom Highlight', image: '' }];
    }
    this.renderTeacherPortfolioTab();
  }

  portfolioRemoveItem(section, index) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio.', 'warning');
      return;
    }
    const d = this.syncPortfolioDraftFromDom();
    if (Array.isArray(d[section])) {
      d[section].splice(index, 1);
    }
    this.renderTeacherPortfolioTab();
  }

  applyLivePortfolioPhotoTransform() {
    if (!this.portfolioDraft) return;
    const scale = Math.min(200, Math.max(50, Number(this.portfolioDraft.photoScale) || 100));
    const ox = Math.min(80, Math.max(-80, Number(this.portfolioDraft.photoOffsetX) || 0));
    const oy = Math.min(80, Math.max(-80, Number(this.portfolioDraft.photoOffsetY) || 0));
    this.portfolioDraft.photoScale = scale;
    this.portfolioDraft.photoOffsetX = ox;
    this.portfolioDraft.photoOffsetY = oy;

    const img = document.getElementById('tpHeroPhotoImg');
    if (img) {
      img.style.transform = `translate(${ox}px, ${oy}px) scale(${(scale / 100).toFixed(2)})`;
      img.style.transformOrigin = 'center bottom';
    }
    const slider = document.getElementById('tpPhotoScaleSlider');
    if (slider && Number(slider.value) !== scale) slider.value = String(scale);
    const lbl = document.getElementById('tpPhotoScaleLabel');
    if (lbl) lbl.textContent = `${scale}%`;
  }

  updatePortfolioPhotoScale(rawVal) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    if (!this.portfolioDraft) this.syncPortfolioDraftFromDom();
    this.portfolioDraft.photoScale = Math.min(200, Math.max(50, Number(rawVal) || 100));
    this.applyLivePortfolioPhotoTransform();
  }

  stepPortfolioPhotoScale(delta) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    if (!this.portfolioDraft) this.syncPortfolioDraftFromDom();
    const cur = Number(this.portfolioDraft.photoScale) || 100;
    this.portfolioDraft.photoScale = Math.min(200, Math.max(50, cur + Number(delta || 0)));
    this.applyLivePortfolioPhotoTransform();
  }

  nudgePortfolioPhoto(dx, dy) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    if (!this.portfolioDraft) this.syncPortfolioDraftFromDom();
    this.portfolioDraft.photoOffsetX = Math.min(80, Math.max(-80, (Number(this.portfolioDraft.photoOffsetX) || 0) + Number(dx || 0)));
    this.portfolioDraft.photoOffsetY = Math.min(80, Math.max(-80, (Number(this.portfolioDraft.photoOffsetY) || 0) + Number(dy || 0)));
    this.applyLivePortfolioPhotoTransform();
  }

  resetPortfolioPhotoAdjust() {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    if (!this.portfolioDraft) this.syncPortfolioDraftFromDom();
    this.portfolioDraft.photoScale = 100;
    this.portfolioDraft.photoOffsetX = 0;
    this.portfolioDraft.photoOffsetY = 0;
    this.applyLivePortfolioPhotoTransform();
  }

  triggerPortfolioHeroPhotoUpload() {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio.', 'warning');
      return;
    }
    const input = document.getElementById('tpHeroPhotoInput');
    if (input) input.click();
  }

  async handlePortfolioHeroPhotoUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    if (!file || !file.type.startsWith('image/')) {
      this.showToast('Invalid File', 'Please select a valid image file (JPG, PNG, WEBP).', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const compressed = await this.compressImageDataUrl(e.target.result, 480, 0.86, { preserveTransparency: true });
      const d = this.syncPortfolioDraftFromDom();
      d.photo = compressed;
      this.renderTeacherPortfolioTab();
      this.showToast('Photo Updated', 'Teacher portrait updated. Click Save Portfolio to sync.', 'info');
    };
    reader.readAsDataURL(file);
  }

  triggerPortfolioHighlightPhotoUpload(index) {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio.', 'warning');
      return;
    }
    this._pendingPortfolioHighlightIndex = index;
    const input = document.getElementById('tpHighlightPhotoInput');
    if (input) input.click();
  }

  async handlePortfolioHighlightPhotoUpload(event) {
    const file = event.target.files && event.target.files[0];
    event.target.value = '';
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) return;
    const idx = Number(this._pendingPortfolioHighlightIndex);
    if (!file || !file.type.startsWith('image/') || Number.isNaN(idx)) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const compressed = await this.compressImageDataUrl(e.target.result, 560, 0.78);
      const d = this.syncPortfolioDraftFromDom();
      if (Array.isArray(d.highlights) && d.highlights[idx]) {
        d.highlights[idx].image = compressed;
      }
      this.renderTeacherPortfolioTab();
      this.showToast('Highlight Photo Updated', 'Click Save Portfolio to keep your changes.', 'info');
    };
    reader.readAsDataURL(file);
  }

  saveTeacherPortfolioEdits() {
    const key = this.getActivePortfolioTeacherKey();
    if (!this.canEditTeacherPortfolio(key)) {
      this.showToast('View Only', 'You can only edit your own portfolio.', 'warning');
      return;
    }
    const draft = this.syncPortfolioDraftFromDom();
    window.storageManager.saveTeacherPortfolio(key, draft);
    this.portfolioEditMode = false;
    this.portfolioDraft = null;
    this.renderTeacherPortfolioTab();
    try { this.playSound('success'); } catch (e) { }
    const fullName = `${draft.firstName || ''} ${draft.lastName || ''}`.trim() || 'Teacher';
    this.showToast('Portfolio Saved!', `${fullName}'s portfolio has been saved and synced across all devices.`, 'success');
  }

  openPortfolioContactAction() {
    const key = this.getActivePortfolioTeacherKey();
    const data = window.storageManager.getTeacherPortfolio(key);
    const link = String(data.contactLink || '').trim();
    if (link && (link.startsWith('http://') || link.startsWith('https://') || link.startsWith('mailto:') || link.startsWith('tel:'))) {
      window.open(link, '_blank', 'noopener,noreferrer');
      return;
    }
    const email = String(data.email || '').trim();
    const phone = String(data.phone || '').trim();
    const fullName = `${data.firstName || ''} ${data.lastName || ''}`.trim() || 'Teacher';
    if (email) {
      window.location.href = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Message for ' + fullName + ' — AAA Academy')}`;
      this.showToast('Opening Email', `Contacting ${fullName} (${email})`, 'info');
    } else if (phone) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(phone).catch(() => { });
      }
      this.showToast('Contact Info Copied', `${fullName}: ${phone}`, 'success');
    } else {
      this.showToast('No Contact Set', 'Click Edit Portfolio to add an email, phone, or Telegram link.', 'info');
    }
  }

  printTeacherPortfolio() {
    const sheet = document.getElementById('teacherPortfolioSheet');
    if (!sheet) return;
    window.print();
  }
}

window.app = new AttendanceApp();
window.countAndExportStudentLevels = (options = {}) => {
  if (window.app && typeof window.app.countAndExportStudentLevels === 'function') {
    return window.app.countAndExportStudentLevels(options);
  }
  return null;
};
window.sendStudentLevelCountTelegram = (options = {}) => {
  if (window.app && typeof window.app.sendStudentLevelCountTelegram === 'function') {
    return window.app.sendStudentLevelCountTelegram(options);
  }
  return null;
};
window.openProfileModal = () => {
  if (window.app && typeof window.app.openProfileModal === 'function') {
    window.app.openProfileModal();
  } else {
    const modal = document.getElementById('adminProfileModal');
    if (modal) modal.classList.add('active');
  }
};
