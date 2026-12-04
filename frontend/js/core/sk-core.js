(function (w) {
  'use strict';
  var K = { users: 'skUsers', session: 'skSession', sugg: 'skSuggestions' };
  var OFFICER_ROLES = ['Chairperson', 'Treasurer', 'Committee Head', 'Administrator'];
  var PUBLIC_ROLES = ['Youth', 'Resident'];
  var CATEGORIES = ['Education', 'Sports', 'Health', 'Environment', 'Livelihood', 'Other'];
  var SESSION_MS = 8 * 60 * 60 * 1000;

  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { localStorage.setItem(k, JSON.stringify(v)); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function uid(p) { return p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

  /* ---- compact synchronous SHA-256 (works on file:// and http) ---- */
  function sha256(str) {
    var b = unescape(encodeURIComponent(str)), i, j, l = b.length, W = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var Kc = [], p = 2, n = 0;
    function r(x, c) { return (x >>> c) | (x << (32 - c)); }
    while (n < 64) { var pr = true; for (i = 2; i * i <= p; i++) if (p % i == 0) { pr = false; break; } if (pr) { Kc[n++] = (Math.pow(p, 1 / 3) % 1) * 4294967296 | 0; } p++; }
    var bytes = []; for (i = 0; i < l; i++) bytes.push(b.charCodeAt(i)); bytes.push(0x80);
    while (bytes.length % 64 != 56) bytes.push(0);
    var hi = Math.floor(l * 8 / 4294967296), lo = (l * 8) >>> 0;
    bytes.push(hi >>> 24 & 255, hi >>> 16 & 255, hi >>> 8 & 255, hi & 255, lo >>> 24 & 255, lo >>> 16 & 255, lo >>> 8 & 255, lo & 255);
    for (i = 0; i < bytes.length; i += 64) {
      for (j = 0; j < 16; j++) W[j] = bytes[i + j * 4] << 24 | bytes[i + j * 4 + 1] << 16 | bytes[i + j * 4 + 2] << 8 | bytes[i + j * 4 + 3];
      for (j = 16; j < 64; j++) { var s0 = r(W[j - 15], 7) ^ r(W[j - 15], 18) ^ (W[j - 15] >>> 3), s1 = r(W[j - 2], 17) ^ r(W[j - 2], 19) ^ (W[j - 2] >>> 10); W[j] = (W[j - 16] + s0 + W[j - 7] + s1) | 0; }
      var a = H.slice();
      for (j = 0; j < 64; j++) {
        var S1 = r(a[4], 6) ^ r(a[4], 11) ^ r(a[4], 25), ch = (a[4] & a[5]) ^ (~a[4] & a[6]), t1 = (a[7] + S1 + ch + Kc[j] + W[j]) | 0;
        var S0 = r(a[0], 2) ^ r(a[0], 13) ^ r(a[0], 22), mj = (a[0] & a[1]) ^ (a[0] & a[2]) ^ (a[1] & a[2]), t2 = (S0 + mj) | 0;
        a = [(t1 + t2) | 0, a[0], a[1], a[2], (a[3] + t1) | 0, a[4], a[5], a[6]];
      }
      for (j = 0; j < 8; j++) H[j] = (H[j] + a[j]) | 0;
    }
    return H.map(function (x) { return ('00000000' + (x >>> 0).toString(16)).slice(-8); }).join('');
  }
  function hashPw(salt, pw) { return sha256(salt + ':' + pw); }

  /* ---- users (seed keeps the existing demo officer login working) ---- */
  function users() {
    var u = read(K.users, null);
    if (!Array.isArray(u)) u = [];
    var seeds = [
      { id: 'u-treasurer', name: 'Treasurer', username: 'treasurer@sk.gov.ph', role: 'Treasurer', salt: 'seed-treasurer', password: 'sk2026' },
      { id: 'u-committeehead', name: 'Committee Head', username: 'committeehead@sk.gov.ph', role: 'Committee Head', salt: 'seed-committeehead', password: 'committee2026' },
      { id: 'u-chairperson', name: 'Chairperson', username: 'chairperson@sk.gov.ph', role: 'Chairperson', salt: 'seed-chairperson', password: 'chair2026' },
      { id: 'u-administrator', name: 'Administrator', username: 'admin@sk.gov.ph', role: 'Administrator', salt: 'seed-administrator', password: 'admin2026' }
    ];
    seeds.forEach(function (seed) {
      if (!u.some(function (x) { return x.username === seed.username; })) {
        u.push({ id: seed.id, name: seed.name, username: seed.username, role: seed.role, salt: seed.salt, hash: hashPw(seed.salt, seed.password), createdAt: 0 });
      }
    });
    write(K.users, u);
    return u;
  }
  function isOfficerRole(r) { return OFFICER_ROLES.indexOf(r) >= 0; }
  function isPublicRole(r) { return PUBLIC_ROLES.indexOf(r) >= 0; }

  /* ---- session: validated against the users store on every call ---- */
  function currentUser() {
    var s = read(K.session, null);
    if (!s || !s.uid || !s.exp || s.exp < Date.now()) { if (s) clearSession(); return null; }
    var u = users().filter(function (x) { return x.id === s.uid; })[0];
    if (!u) { clearSession(); return null; }
    return { id: u.id, name: u.name, username: u.username, role: u.role }; /* role comes from the users store, never from the session */
  }
  function setSession(u) {
    write(K.session, { uid: u.id, exp: Date.now() + SESSION_MS, at: Date.now() });
    localStorage.setItem('skLoggedIn', isOfficerRole(u.role) ? 'true' : 'false'); /* legacy flags kept for compatibility */
    localStorage.setItem('skRole', u.role);
  }
  function clearSession() { localStorage.removeItem(K.session); localStorage.removeItem('skLoggedIn'); localStorage.removeItem('skRole'); }

  var Auth = {
    OFFICER_ROLES: OFFICER_ROLES, PUBLIC_ROLES: PUBLIC_ROLES,
    current: currentUser,
    isOfficer: function () { var u = currentUser(); return !!u && isOfficerRole(u.role); },
    canParticipate: function () { var u = currentUser(); return !!u && isPublicRole(u.role); },
    login: function (username, password) {
      username = String(username || '').trim().toLowerCase();
      var u = users().filter(function (x) { return x.username === username; })[0];
      if (!u || u.hash !== hashPw(u.salt, String(password || ''))) return { ok: false, error: 'Incorrect username or password.' };
      setSession(u); if (Activity) Activity.record('Login', 'Session', u.id, 'Successful sign-in', u);
      return { ok: true, user: { id: u.id, name: u.name, role: u.role } };
    },
    logout: function () { var me = currentUser(); if (me && Activity) Activity.record('Logout', 'Session', me.id, 'User signed out', me); clearSession(); },
    register: function (d) {
      var errors = {}, name = String(d.name || '').trim().replace(/\s+/g, ' '), un = String(d.username || '').trim().toLowerCase(), pw = String(d.password || '');
      if (name.length < 2 || name.length > 60) errors.name = 'Enter your full name (2–60 characters).';
      if (!/^[a-z0-9._@+-]{3,50}$/.test(un)) errors.username = 'Use 3–50 letters, numbers or . _ @ + - (no spaces).';
      if (PUBLIC_ROLES.indexOf(d.role) < 0) errors.role = 'Choose Youth or Resident.'; /* officers can never self-register */
      if (pw.length < 6) errors.password = 'Password must be at least 6 characters.';
      if (d.confirm !== pw) errors.confirm = 'Passwords do not match.';
      if (!errors.username && users().some(function (x) { return x.username === un; })) errors.username = 'That username is already taken.';
      if (Object.keys(errors).length) return { ok: false, errors: errors };
      var salt = uid('s'), list = users(), u = { id: uid('u-'), name: name, username: un, role: d.role, salt: salt, hash: hashPw(salt, pw), createdAt: Date.now() };
      list.push(u); write(K.users, list);
      setSession(u); if (Activity) Activity.record('Login', 'Session', u.id, 'Successful sign-in', u);
      return { ok: true, user: { id: u.id, name: u.name, role: u.role } };
    }
  };

  /* ---- suggestions (all authorisation checks happen inside these functions) ---- */
  function allSugg() { var s = read(K.sugg, []); return Array.isArray(s) ? s : []; }
  var Suggestions = {
    CATEGORIES: CATEGORIES,
    list: function () {
      var me = currentUser();
      return allSugg().map(function (s) {
        var v = Array.isArray(s.votes) ? s.votes : [];
        return { id: s.id, title: s.title, category: s.category, description: s.description, proposerName: s.proposerName, createdAt: s.createdAt, votes: v.length, voted: !!me && v.indexOf(me.id) >= 0 };
      }).sort(function (a, b) { return b.votes - a.votes || b.createdAt - a.createdAt; });
    },
    submit: function (d) {
      var me = currentUser();
      if (!me) return { ok: false, code: 'AUTH_REQUIRED', error: 'Please log in to propose a project.' };
      if (!isPublicRole(me.role)) return { ok: false, code: 'FORBIDDEN', error: 'Only registered Youth and Residents can propose projects.' };
      var errors = {}, title = String(d.title || '').trim().replace(/\s+/g, ' '), desc = String(d.description || '').trim();
      if (title.length < 5 || title.length > 80) errors.title = 'Title must be 5–80 characters.';
      if (CATEGORIES.indexOf(d.category) < 0) errors.category = 'Choose a category.';
      if (desc.length < 20 || desc.length > 500) errors.description = 'Please explain in 20–500 characters.';
      var list = allSugg();
      if (!errors.title && list.some(function (s) { return String(s.title).toLowerCase() === title.toLowerCase(); })) errors.title = 'A suggestion with this title already exists. Vote for it instead.';
      if (Object.keys(errors).length) return { ok: false, code: 'INVALID', errors: errors, error: 'Please fix the highlighted fields.' };
      var suggestionRecord = { id: uid('sg-'), title: title, category: d.category, description: desc, proposerId: me.id, proposerName: me.name, createdAt: Date.now(), votes: [] };
      list.push(w.SKModels ? new w.SKModels.SuggestionModel(suggestionRecord).toRecord() : suggestionRecord);
      write(K.sugg, list); if (Activity) Activity.record('Suggestion created', 'Suggestion', suggestionRecord.id, suggestionRecord.title, me);
      return { ok: true };
    },
    delete: function (id) {
      var me = currentUser();
      if (!me || ['Chairperson', 'Administrator'].indexOf(me.role) < 0) return { ok: false, code: 'FORBIDDEN', error: 'Only the Chairperson or Administrator can delete suggestions.' };
      var list = allSugg(), before = list.length;
      list = list.filter(function (s) { return String(s.id) !== String(id); });
      if (list.length === before) return { ok: false, code: 'NOT_FOUND', error: 'Suggestion not found.' };
      write(K.sugg, list); if (Activity) Activity.record('Suggestion deleted', 'Suggestion', id, 'Suggestion removed', me); return { ok: true };
    },
    vote: function (id) { /* toggles the current user's vote */
      var me = currentUser();
      if (!me) return { ok: false, code: 'AUTH_REQUIRED', error: 'You need to log in to vote.' };
      if (!isPublicRole(me.role)) return { ok: false, code: 'FORBIDDEN', error: 'Only registered Youth and Residents can vote.' };
      var list = allSugg(), s = list.filter(function (x) { return x.id === id; })[0];
      if (!s) return { ok: false, code: 'NOT_FOUND', error: 'That suggestion no longer exists.' };
      s.votes = Array.isArray(s.votes) ? s.votes : [];
      var i = s.votes.indexOf(me.id), voted;
      if (i >= 0) { s.votes.splice(i, 1); voted = false; } else { s.votes.push(me.id); voted = true; }
      write(K.sugg, list); if (Activity) Activity.record(voted ? 'Suggestion vote added' : 'Suggestion vote removed', 'Suggestion', id, s.title, me);
      return { ok: true, voted: voted, votes: s.votes.length };
    }
  };

  /* ---- page guard for officer-only pages ---- */
  function loginUrl(next, reason) { return 'Login.html?next=' + encodeURIComponent(next) + '&reason=' + reason; }
  function thisPage() { return (location.pathname.split('/').pop() || 'Main.html') + (location.search || '') + (location.hash || ''); }
  var Guard = {
    requireOfficer: function () {
      document.documentElement.style.visibility = 'hidden'; /* nothing is shown until the check passes */
      function check() {
        var u = currentUser();
        if (!u) { location.replace(loginUrl(thisPage(), 'login')); return false; }
        if (!isOfficerRole(u.role)) { location.replace(loginUrl(thisPage(), 'officer')); return false; }
        document.documentElement.style.visibility = ''; return true;
      }
      if (!check()) return false;
      w.addEventListener('storage', function (e) { if (e.key === K.session || e.key === null) check(); }); /* sign-out in another tab */
      w.addEventListener('pageshow', function (e) { if (e.persisted) check(); }); /* back button after sign-out */
      return true;
    },
    safeNext: function (n) { return /^[A-Za-z0-9_-]+\.html(\?[A-Za-z0-9_=&%.-]*)?(#[A-Za-z0-9_-]*)?$/.test(n || '') ? n : ''; }
  };

  /* ---- UI helpers ---- */
  function toast(msg, type, action) {
    var box = document.getElementById('skToasts');
    if (!box) {
      box = document.createElement('div'); box.id = 'skToasts'; box.setAttribute('aria-live', 'polite');
      box.style.cssText = 'position:fixed;right:16px;bottom:16px;left:16px;z-index:1000;display:flex;flex-direction:column;align-items:flex-end;gap:10px;pointer-events:none';
      document.body.appendChild(box);
    }
    var c = { success: ['#D8F1EA', '#0B5D4B', '#9ED8C6'], error: ['#FDE8E8', '#8A1C1C', '#F2B8B8'], info: ['#FFF6DC', '#4A3F1A', '#F1DFA6'] }[type || 'info'];
    var t = document.createElement('div'); t.setAttribute('role', type === 'error' ? 'alert' : 'status');
    t.style.cssText = 'pointer-events:auto;max-width:420px;width:100%;box-sizing:border-box;padding:14px 16px;border-radius:12px;border:1px solid ' + c[2] + ';background:' + c[0] + ';color:' + c[1] + ';font:500 15px/1.45 Inter,system-ui,sans-serif;box-shadow:0 6px 20px rgba(18,48,107,.16);display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px';
    var m = document.createElement('span'); m.style.flex = '1 1 200px'; m.textContent = msg; t.appendChild(m);
    if (action) {
      var a = document.createElement('a'); a.href = action.href; a.textContent = action.label;
      a.style.cssText = 'display:inline-flex;align-items:center;min-height:40px;padding:0 16px;border-radius:10px;background:#12306B;color:#fff;font-weight:600;text-decoration:none';
      t.appendChild(a);
    }
    var x = document.createElement('button'); x.type = 'button'; x.setAttribute('aria-label', 'Dismiss'); x.textContent = '\u00D7';
    x.style.cssText = 'border:0;background:transparent;color:inherit;font-size:22px;line-height:1;cursor:pointer;min-width:32px;min-height:32px'; x.onclick = function () { t.remove(); };
    t.appendChild(x); box.appendChild(t);
    setTimeout(function () { if (t.parentNode) t.remove(); }, action ? 12000 : 5000);
  }

  /* Sticky public header: keep anchor targets clear of it + show session state */
  function initPublicHeader() {
    var h = document.querySelector('header'); if (!h) return;
    function setH() { document.documentElement.style.setProperty('--hdr-h', h.offsetHeight + 'px'); }
    setH(); w.addEventListener('resize', setH); if (document.fonts && document.fonts.ready) document.fonts.ready.then(setH);
    var a = document.getElementById('authLink'); if (!a) return;
    var u = currentUser(); if (!u) return;
    if (isOfficerRole(u.role)) { a.textContent = 'Officer Dashboard'; a.href = 'Officer-Dashboard.html'; }
    else { a.textContent = u.name; a.href = 'Suggestions.html'; a.title = 'Signed in as ' + u.role; }
    var so = document.createElement('a'); so.href = '#'; so.className = 'navlink'; so.textContent = 'Sign out';
    so.onclick = function (e) { e.preventDefault(); clearSession(); location.reload(); };
    a.parentNode.insertBefore(so, a.nextSibling);
  }

  /* ---- shared project approval and stage workflow ---- */
  var PROJECT_STAGES = ['Planning', 'Budget Approval', 'Implementation', 'Monitoring', 'Completed'];
  function projectList() { try { var a = JSON.parse(localStorage.getItem('skProjects') || '[]'); return Array.isArray(a) ? a.filter(function (p) { return p && p.id; }) : []; } catch (e) { return []; } }
  function persistProjects(list) { localStorage.setItem('skProjects', JSON.stringify(list)); }
  function normalizeProject(p) {
    if (!p || typeof p !== 'object') return p;
    var legacy = String(p.approvalStatus || 'Pending');
    if (!p.projectApprovalStatus) p.projectApprovalStatus = legacy === 'Approved' ? 'Approved' : legacy === 'Rejected' ? 'Rejected' : 'Pending';
    if (!p.budgetApprovalStatus) p.budgetApprovalStatus = 'Pending'; /* legacy approved projects are not assumed budget-approved */
    if (p.projectApprovalStatus === 'Rejected') { p.approvalStatus = 'Rejected'; p.status = PROJECT_STAGES.indexOf(p.status) >= 0 ? p.status : 'Planning'; }
    else if (p.budgetApprovalStatus === 'Rejected') { p.approvalStatus = 'Approved'; p.status = 'Budget Approval'; }
    else if (p.projectApprovalStatus === 'Pending') { p.approvalStatus = 'Pending'; p.status = 'Planning'; }
    else if (p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus !== 'Approved') { p.approvalStatus = 'Approved'; p.status = 'Budget Approval'; }
    else if (p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus === 'Approved') { p.approvalStatus = 'Approved'; if (PROJECT_STAGES.indexOf(p.status) < 0 || p.status === 'Planning' || p.status === 'Budget Approval') p.status = 'Implementation'; }
    if (PROJECT_STAGES.indexOf(p.status) < 0) p.status = 'Planning';
    var stageCompletion = { 'Planning': 0, 'Budget Approval': 25, 'Implementation': 50, 'Monitoring': 75, 'Completed': 100 };
    p.completion = stageCompletion[p.status];
    return p;
  }
  function normalizeAll() { var list = projectList(); list.forEach(normalizeProject); persistProjects(list); return list; }
  var ProjectWorkflow = {
    stages: PROJECT_STAGES.slice(), list: normalizeAll,
    normalize: normalizeProject,
    financialEligible: function (p) { normalizeProject(p); return p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus === 'Approved' && p.status !== 'Rejected'; },
    approveProject: function (id, approved, reason) {
      var me = currentUser(); if (!me || ['Chairperson', 'Administrator'].indexOf(me.role) < 0) return { ok: false, error: 'Only the Chairperson or Administrator may approve/reject projects.' };
      var list = normalizeAll(), idx = list.findIndex(function (x) { return String(x.id) === String(id); }); if (idx < 0) return { ok: false, error: 'Project not found.' };
      if (!w.SKModels) return { ok: false, error: 'OOP model layer is not loaded.' };
      try { var actor = new (w.SKModels.userFactory(me))(me); var model = new w.SKModels.ProjectModel(list[idx]); list[idx] = model.approveProject(actor, approved, reason); } catch (e) { return { ok: false, error: e.message }; }
      persistProjects(list); Activity.record(approved ? 'Project approved' : 'Project rejected', 'Project', list[idx].id, (reason || '') + ' · ' + list[idx].title); return { ok: true, project: list[idx] };
    },
    approveBudget: function (id, approved, reason) {
      var me = currentUser(); if (!me || me.role !== 'Chairperson') return { ok: false, error: 'Only the Chairperson may approve/reject a project budget.' };
      var list = normalizeAll(), idx = list.findIndex(function (x) { return String(x.id) === String(id); }); if (idx < 0) return { ok: false, error: 'Project not found.' };
      if (!w.SKModels) return { ok: false, error: 'OOP model layer is not loaded.' };
      try { var actor = new w.SKModels.Chairperson(me); var model = new w.SKModels.ProjectModel(list[idx]); list[idx] = model.approveBudget(actor, approved, reason); } catch (e) { return { ok: false, error: e.message }; }
      persistProjects(list); Activity.record(approved ? 'Budget approved' : 'Budget rejected', 'Budget', list[idx].id, (reason || '') + ' · ' + list[idx].title); return { ok: true, project: list[idx] };
    },
    advanceStage: function (id, stage) {
      var me = currentUser(); if (!me || ['Committee Head', 'Chairperson', 'Administrator'].indexOf(me.role) < 0) return { ok: false, error: 'Progress updates are restricted to Committee Heads, Chairperson, or Administrator.' };
      var list = normalizeAll(), idx = list.findIndex(function (x) { return String(x.id) === String(id); }); if (idx < 0) return { ok: false, error: 'Project not found.' };
      if (!w.SKModels) return { ok: false, error: 'OOP model layer is not loaded.' };
      try { var actor = new (w.SKModels.userFactory(me))(me); var model = new w.SKModels.ProjectModel(list[idx]); list[idx] = model.advance(actor, stage); } catch (e) { return { ok: false, error: e.message }; }
      persistProjects(list); Activity.record('Project stage changed', 'Project', list[idx].id, stage + ' · ' + list[idx].title); return { ok: true, project: list[idx] };
    }
  };


  /* Recent Activity feed: secondary to authoritative project/expense records. (Storage key kept as skAuditLog so existing history is retained.) */
  var Activity = {
    key: 'skAuditLog',
    list: function () { try { var a = JSON.parse(localStorage.getItem(this.key) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } },
    record: function (action, recordType, ref, details, actor) {
      actor = actor || currentUser(); if (!actor) return null;
      var entry = { id: 'act-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6), at: Date.now(), user: String(actor.name || actor.role || 'Unknown'), role: String(actor.role || ''), action: String(action), recordType: String(recordType || ''), reference: String(ref || ''), details: String(details || '') };
      var a = this.list(); a.unshift(entry); if (a.length > 2000) a = a.slice(0, 2000); localStorage.setItem(this.key, JSON.stringify(a)); return entry;
    },
    canView: function () { var u = currentUser(); return !!u && isOfficerRole(u.role); }, /* every officer role; never Youth/Resident */
    view: function () { return this.canView() ? this.list() : []; }
  };
  w.SK = { Activity: Activity, Auth: Auth, Suggestions: Suggestions, Guard: Guard, ProjectWorkflow: ProjectWorkflow, toast: toast, esc: esc, initPublicHeader: initPublicHeader, loginUrl: loginUrl, KEYS: K };
})(window);
