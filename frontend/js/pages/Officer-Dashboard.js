SK.Guard.requireOfficer();

(function () {
  var $ = function (id) { return document.getElementById(id); };
  var projectManager = new SKModels.ProjectManager();
  var VIEWS = { projects: 'view-projects', receipts: 'view-receipts', suggestions: 'view-suggestions' };
  var ANCHORS = { dashboard: null, budget: 'budget', profiles: 'profiles', activity: 'activity' };
  var card = 'background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 18px 20px; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px';
  var empty = function (t, d) { return '<div style="background: #FFFFFF; border: 1px dashed #AEB8D0; border-radius: 14px; padding: 36px 24px; text-align: center; display: flex; flex-direction: column; gap: 6px"><span style="font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 20px">' + t + '</span><span style="color: #55607A">' + d + '</span></div>'; };
  var esc = SK.esc;
  function peso(n) { n = Number(n); return '\u20B1' + (isFinite(n) ? n : 0).toLocaleString('en-PH', { maximumFractionDigits: 2 }); }
  var selectedProjectStatus = 'All';
  function projects() { return SK.ProjectWorkflow.list(); }
  function statusLabel(p) {
    if (p.projectApprovalStatus === 'Rejected') return 'Rejected — Project';
    if (p.budgetApprovalStatus === 'Rejected') return 'Rejected — Budget';
    if (p.projectApprovalStatus === 'Pending') return 'Pending Project Approval';
    if (p.budgetApprovalStatus === 'Pending') return 'Pending Budget Approval';
    return 'Approved';
  }
  function matchesTab(p) {
    if (selectedProjectStatus === 'All') return true;
    if (selectedProjectStatus === 'PendingProject') return p.projectApprovalStatus === 'Pending';
    if (selectedProjectStatus === 'PendingBudget') return p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus === 'Pending';
    if (selectedProjectStatus === 'Rejected') return p.projectApprovalStatus === 'Rejected' || p.budgetApprovalStatus === 'Rejected';
    return SK.ProjectWorkflow.financialEligible(p);
  }
  function renderPendingSummary() {
    var count = projects().filter(function (p) { return p.projectApprovalStatus === 'Pending'; }).length;
    if ($('pendingCount')) $('pendingCount').textContent = count ? count : '—';
  }
  function renderProjects() {
    var list = projects().filter(matchesTab), current = SK.Auth.current();
    var canProjectApprove = !!current && ['Chairperson', 'Administrator'].indexOf(current.role) >= 0;
    var canBudgetApprove = !!current && current.role === 'Chairperson';
    var canAdvance = !!current && ['Committee Head', 'Chairperson', 'Administrator'].indexOf(current.role) >= 0;
    $('projectsBody').innerHTML = list.length ? list.map(function (p) {
      var spent = (p.expenses || []).reduce(function (t, e) { return t + (Number(e && e.amount) || 0); }, 0), label = statusLabel(p), actions = '';
      if (p.projectApprovalStatus === 'Pending' && canProjectApprove) actions += '<span style="font-size:13px;color:#55607A">Project decision is available on Project Details.</span>';
      if (p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus === 'Pending') actions += '<span style="font-size:13px;color:#55607A">' + (canBudgetApprove ? 'Budget decision is available on Project Details.' : 'Budget decision is reserved for the Chairperson.') + '</span>';
      if (p.budgetApprovalStatus === 'Approved' && canAdvance && p.status === 'Implementation') actions += '<button type="button" data-stage="Monitoring" data-id="' + esc(p.id) + '" style="border:1px solid #C7CEDD;border-radius:8px;padding:9px 13px;background:#fff;color:#12306B;font-weight:600;cursor:pointer">Move to Monitoring</button>';
      if (p.budgetApprovalStatus === 'Approved' && canAdvance && p.status === 'Monitoring') actions += '<button type="button" data-stage="Completed" data-id="' + esc(p.id) + '" style="border:1px solid #C7CEDD;border-radius:8px;padding:9px 13px;background:#fff;color:#12306B;font-weight:600;cursor:pointer">Mark Completed</button>';
      if (canProjectApprove) actions += '<button type="button" data-delete-project="' + esc(p.id) + '" style="border:1px solid #F2B8B8;border-radius:8px;padding:9px 13px;background:#FDE8E8;color:#8A1C1C;font-weight:600;cursor:pointer">Delete project</button>';
      var rejection = p.projectApprovalStatus === 'Rejected' ? p.rejectionReason : p.budgetApprovalStatus === 'Rejected' ? p.budgetRejectionReason : '';
      return '<article style="' + card + '"><div style="display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 300px"><strong style="font-size:17px">' + esc(p.title || 'Untitled project') + '</strong><span style="font-size:14px;color:#55607A">Category: ' + esc(p.category || 'Other') + ' · Proposed budget: ' + peso(p.budget) + '</span><span style="font-size:14px;color:#55607A">' + esc(p.description || 'No description') + '</span><span style="font-size:13px;color:#55607A">Approval: <strong>' + esc(label) + '</strong> · Current stage: <strong>' + esc(p.status) + '</strong> · Progress: ' + Math.round(Number(p.completion) || 0) + '%</span><div style="height:9px;background:#E6EAF3;border-radius:999px;overflow:hidden;max-width:500px"><div style="height:100%;width:' + Math.max(0, Math.min(100, Number(p.completion) || 0)) + '%;background:#12306B;border-radius:999px"></div></div>' + (rejection ? '<span style="font-size:13px;color:#8A1C1C">Rejection reason: ' + esc(rejection) + '</span>' : '') + (actions ? '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:6px">' + actions + '</div>' : '') + '</div><a href="Project-Detail.html?id=' + encodeURIComponent(p.id) + '" style="font-weight:600;text-decoration:none;white-space:nowrap">View details →</a></article>';
    }).join('') : empty('No projects in this view', 'Saved project records will appear here.');
  }
  function approveProject(id, approved, reason) { var result = projectManager.approve(id, SK.Auth.current(), approved, reason); if (!result.ok) { SK.toast(result.error, 'error'); return; } renderProjects(); renderPendingSummary(); renderFinancialCharts(); SK.toast(approved ? 'Project approved; awaiting budget approval.' : 'Project rejected.', 'success'); }
  function approveBudget(id, approved, reason) { var result = projectManager.approveBudget(id, SK.Auth.current(), approved, reason); if (!result.ok) { SK.toast(result.error, 'error'); return; } renderProjects(); renderPendingSummary(); renderFinancialCharts(); SK.toast(approved ? 'Budget approved; project moved to Implementation.' : 'Budget rejected.', 'success'); }
  function renderFinancialCharts() {
    var ps = projects().filter(function (p) { return SK.ProjectWorkflow.financialEligible(p); }), cats = {}, months = {};
    ps.forEach(function (p) {
      var c = p.category || 'Other'; cats[c] = cats[c] || { budget: 0, spent: 0 }; cats[c].budget += Number(p.budget) || 0;
      (p.expenses || []).forEach(function (e) { var amount = Number(e && e.amount) || 0; cats[c].spent += amount; var d = e.date || ''; var key = d.slice(0, 7); if (/^\d{4}-\d{2}$/.test(key)) months[key] = (months[key] || 0) + amount; });
    });
    var catBox = $('categoryBars'), catKeys = Object.keys(cats);
    catBox.innerHTML = catKeys.length ? catKeys.map(function (c) { var v = cats[c], pct = v.budget > 0 ? Math.min(100, v.spent / v.budget * 100) : 0; return '<div style="display:flex;flex-direction:column;gap:5px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><strong>' + esc(c) + '</strong><span>' + peso(v.spent) + ' / ' + peso(v.budget) + '</span></div><div style="height:12px;background:#E6EAF3;border-radius:999px;overflow:hidden"><div style="height:100%;width:' + pct + '%;background:#12306B;border-radius:999px"></div></div></div>'; }).join('') : '<span style="color:#55607A;text-align:center">No category data yet</span>';
    var monthBox = $('monthlyBars'), keys = Object.keys(months).sort().slice(-6), max = Math.max.apply(null, keys.map(function (k) { return months[k]; }).concat([0]));
    monthBox.innerHTML = keys.length ? keys.map(function (k) { var h = max ? Math.max(4, months[k] / max * 145) : 4; return '<div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;gap:4px"><span style="font-size:11px">' + peso(months[k]) + '</span><div style="width:60%;max-width:48px;height:' + h + 'px;background:#2457C5;border-radius:5px 5px 0 0"></div><span style="font-size:12px">' + esc(k) + '</span></div>'; }).join('') : '<span style="align-self:center">No recorded expenses yet</span>';
  }
  function renderReceipts() {
    var rows = [];
    projects().filter(function (p) { return SK.ProjectWorkflow.financialEligible(p); }).forEach(function (p) { (p.expenses || []).forEach(function (e) { if (e && e.receipt) rows.push({ p: p, e: e }); }); });
    rows.sort(function (a, b) { return (Number(b.e.at) || 0) - (Number(a.e.at) || 0); });
    $('receiptsBody').innerHTML = rows.length ? rows.map(function (r) {
      var pdf = String(r.e.receipt).indexOf('data:application/pdf') === 0 || r.e.receiptType === 'application/pdf'; var preview = pdf ? '<div class="receipt-thumb pdf">PDF</div>' : '<a class="receipt-thumb" target="_blank" rel="noopener" href="' + esc(r.e.receipt) + '"><img alt="Receipt" src="' + esc(r.e.receipt) + '"></a>'; return '<div style="' + card + '"><div class="receipt-row">' + preview + '<div style="display:flex;flex-direction:column;gap:4px;min-width:0"><span style="font-weight:600">' + esc(r.e.purpose) + ' · ' + peso(r.e.amount) + '</span><span style="font-size:14px;color:#55607A">' + esc(r.p.title) + ' · ' + esc(r.e.date || '') + ' · Recorded by ' + esc(r.e.recordedBy || r.e.by || '—') + '</span><a href="' + esc(r.e.receipt) + '" target="_blank" rel="noopener">Open original receipt ↗</a><a href="Project-Detail.html?id=' + encodeURIComponent(r.p.id) + '#receipts">Expense details →</a></div></div></div>';
    }).join('') : empty('No receipts uploaded yet', 'Receipts attached to expenses will be listed here.');
  }
  function renderSuggestions() {
    var list = SK.Suggestions.list();
    $('suggestionsBody').innerHTML = list.length ? list.map(function (s) {
      return '<div style="' + card + '"><div style="display: flex; align-items: center; gap: 16px; min-width: 0; flex: 1 1 320px"><div style="width: 56px; flex: none; text-align: center"><div style="font-family: \'Space Grotesk\', sans-serif; font-weight: 700; font-size: 26px">' + s.votes + '</div><div style="font-size: 12px; color: #55607A">' + (s.votes === 1 ? 'vote' : 'votes') + '</div></div><div style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-weight: 600">' + esc(s.title) + '</span><span style="font-size: 14px; color: #55607A">' + esc(s.category) + ' \u00B7 Proposed by ' + esc(s.proposerName) + '</span><span style="font-size: 14px; color: #55607A">' + esc(s.description) + '</span></div></div>' + (SK.Auth.current() && ['Chairperson', 'Administrator'].indexOf(SK.Auth.current().role) >= 0 ? '<button type="button" data-delete-suggestion="' + esc(s.id) + '" style="border:1px solid #F2B8B8;border-radius:8px;padding:9px 13px;background:#FDE8E8;color:#8A1C1C;font-weight:600;cursor:pointer">Delete</button>' : '') + '</div>';
    }).join('') : empty('No suggestions yet', 'Suggestions submitted by youth and residents will appear here.');
  }


  var ACT_TYPES = ['Project', 'Budget', 'Expense', 'Receipt', 'Suggestion', 'Session'];
  var ACT_ICON = { Project: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', Budget: '<path d="M12 3v18M16 7.5c-.6-1-1.8-1.5-4-1.5-2.4 0-3.8 1-3.8 2.6 0 3.6 8 1.6 8 5.4 0 1.6-1.6 2.5-4.2 2.5-2.2 0-3.6-.6-4.4-1.8"/>', Expense: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/>', Receipt: '<path d="M21 12.5 12.5 21a2 2 0 0 1-2.8 0L3 14.3V3h11.3L21 9.7a2 2 0 0 1 0 2.8z"/><circle cx="8" cy="8" r="1.3"/>', Suggestion: '<path d="M21 12a8 8 0 0 1-11.7 7L4 20l1.1-4.6A8 8 0 1 1 21 12z"/>', Session: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>' };
  var actShown = 20, actType = '';
  function actTone(a) { var t = String(a.action).toLowerCase(); if (/reject|delet/.test(t)) return 'bad'; if (/approv|created|recorded|added/.test(t)) return 'good'; return 'info'; }
  function actWhen(ts) { var d = new Date(ts), n = new Date(), s = Math.round((n - d) / 1000); if (s < 60) return 'Just now'; if (s < 3600) return Math.floor(s / 60) + ' min ago'; if (s < 86400 && d.toDateString() === n.toDateString()) return Math.floor(s / 3600) + ' hr ago'; return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }
  function actDay(ts) { var d = new Date(ts), n = new Date(), y = new Date(n.getTime() - 864e5); if (d.toDateString() === n.toDateString()) return 'Today'; if (d.toDateString() === y.toDateString()) return 'Yesterday'; return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }); }
  function renderActivity() {
    var feed = $('activityFeed'); if (!feed) return; var current = SK.Auth.current();
    if (!current || !SK.Activity.canView()) { feed.innerHTML = '<div class="ra-empty">Recent Activity is available to SK officers only.</div>'; return; }
    var all = SK.Activity.view(), q = ($('activitySearch') && $('activitySearch').value || '').toLowerCase();
    var list = all.filter(function (a) { return (!actType || a.recordType === actType) && (!q || [a.user, a.action, a.recordType, a.reference, a.details, a.role].join(' ').toLowerCase().indexOf(q) >= 0); });
    var now = Date.now(), today = new Date().toDateString(), people = {}; all.forEach(function (a) { people[a.user] = 1; });
    var stats = [['Total activity', all.length], ['Today', all.filter(function (a) { return new Date(a.at).toDateString() === today; }).length], ['Last 7 days', all.filter(function (a) { return now - a.at < 6048e5; }).length], ['People active', Object.keys(people).length]];
    $('activityStats').innerHTML = stats.map(function (s) { return '<div class="ra-stat"><strong>' + s[1] + '</strong><span>' + s[0] + '</span></div>'; }).join('');
    var counts = {}; all.forEach(function (a) { counts[a.recordType] = (counts[a.recordType] || 0) + 1; });
    $('activityChips').innerHTML = [''].concat(ACT_TYPES).map(function (t) { return '<button type="button" class="ra-chip' + (t === actType ? ' on' : '') + '" data-type="' + t + '" aria-pressed="' + (t === actType) + '">' + (t || 'All') + (t ? ' <small>' + (counts[t] || 0) + '</small>' : '') + '</button>'; }).join('');
    if (!list.length) { feed.innerHTML = '<div class="ra-empty">' + (all.length ? 'No activity matches your search or filter.' : 'No recent activity yet. Actions like adding a project, recording an expense, or approving a budget will appear here.') + '</div>'; $('activityMore').hidden = true; return; }
    var html = '', lastDay = '';
    list.slice(0, actShown).forEach(function (a) {
      var day = actDay(a.at); if (day !== lastDay) { html += '<h3 class="ra-day">' + esc(day) + '</h3>'; lastDay = day; }
      var t = ACT_ICON[a.recordType] ? a.recordType : 'Session', ref = a.reference && a.recordType !== 'Session' ? '<span class="ra-ref">' + esc(String(a.reference).slice(0, 14)) + '</span>' : '';
      html += '<article class="ra-item"><span class="ra-icon ra-' + actTone(a) + '" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + ACT_ICON[t] + '</svg></span><div class="ra-body"><div class="ra-top"><strong>' + esc(a.action) + '</strong><time datetime="' + new Date(a.at).toISOString() + '" title="' + esc(new Date(a.at).toLocaleString()) + '">' + esc(actWhen(a.at)) + '</time></div>' + (a.details ? '<p>' + esc(a.details) + '</p>' : '') + '<div class="ra-meta"><span class="ra-who">' + esc(a.user) + '</span><span class="ra-role">' + esc(a.role || '—') + '</span><span class="ra-type">' + esc(a.recordType) + '</span>' + ref + '</div></div></article>';
    });
    feed.innerHTML = html; var more = $('activityMore'); more.hidden = list.length <= actShown; more.textContent = 'Show more (' + (list.length - actShown) + ' remaining)';
  }
  var renderers = { projects: renderProjects, receipts: renderReceipts, suggestions: renderSuggestions };
  function route() {
    var r = (location.hash || '#dashboard').slice(1);
    if (!(r in VIEWS) && !(r in ANCHORS)) r = 'dashboard';
    var dash = $('view-dashboard');
    dash.style.display = (r in VIEWS) ? 'none' : 'flex';
    Object.keys(VIEWS).forEach(function (k) { var el = $(VIEWS[k]); var on = k === r; el.hidden = !on; el.style.display = on ? 'flex' : 'none'; });
    if (renderers[r]) renderers[r](); if (r === 'activity') renderActivity();
    document.querySelectorAll('#officerNav a').forEach(function (a) { var on = a.getAttribute('data-route') === r; a.classList.toggle('active', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    var t = ANCHORS[r] ? $(ANCHORS[r]) : null;
    var smooth = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) ? 'auto' : 'smooth'; if (t) t.scrollIntoView({ behavior: smooth, block: 'start' }); else window.scrollTo({ top: 0, behavior: smooth });
    closeNav();
  }

  function closeNav() { document.body.classList.remove('nav-open'); $('navToggle').setAttribute('aria-expanded', 'false'); }
  $('navToggle').addEventListener('click', function () { var o = document.body.classList.toggle('nav-open'); this.setAttribute('aria-expanded', o); });
  $('scrim').addEventListener('click', closeNav);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });

  var u = SK.Auth.current();
  if (u) $('whoami').textContent = u.role + ' ' + u.name.replace(new RegExp('^' + u.role + '\\s*', 'i'), '');
  $('signOut').addEventListener('click', function () { SK.Auth.logout(); location.replace('Login.html'); });
  var actSearch = $('activitySearch'); if (actSearch) actSearch.addEventListener('input', function () { actShown = 20; renderActivity(); }); var ar = $('activityRefresh'); if (ar) ar.addEventListener('click', function () { actShown = 20; renderActivity(); SK.toast('Recent Activity refreshed.', 'info'); }); var am = $('activityMore'); if (am) am.addEventListener('click', function () { actShown += 20; renderActivity(); }); var ac = $('activityChips'); if (ac) ac.addEventListener('click', function (e) { var b = e.target.closest('.ra-chip'); if (!b) return; actType = b.getAttribute('data-type') || ''; actShown = 20; renderActivity(); });
  $('projectStatusTabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-status]'); if (!b) return;
    selectedProjectStatus = b.getAttribute('data-status');
    document.querySelectorAll('.status-tab').forEach(function (x) { x.classList.toggle('active', x === b); });
    renderProjects();
  });
  $('projectsBody').addEventListener('click', function (e) {
    var a = e.target.closest('[data-project-approve]'), r = e.target.closest('[data-project-reject]'), ba = e.target.closest('[data-budget-approve]'), br = e.target.closest('[data-budget-reject]'), st = e.target.closest('[data-stage]'), d = e.target.closest('[data-delete-project]');
    if (a) approveProject(a.getAttribute('data-project-approve'), true, '');
    if (r) { var reason = window.prompt('Enter the reason for rejecting this project:'); if (reason === null) return; if (!reason.trim()) { SK.toast('Please provide a rejection reason.', 'error'); return; } approveProject(r.getAttribute('data-project-reject'), false, reason.trim()); }
    if (ba) approveBudget(ba.getAttribute('data-budget-approve'), true, '');
    if (br) { var reasonB = window.prompt('Enter the reason for rejecting this budget:'); if (reasonB === null) return; if (!reasonB.trim()) { SK.toast('Please provide a rejection reason.', 'error'); return; } approveBudget(br.getAttribute('data-budget-reject'), false, reasonB.trim()); }
    if (st) { var result = projectManager.advance(st.getAttribute('data-id'), SK.Auth.current(), st.getAttribute('data-stage')); if (result.ok) { renderProjects(); SK.toast('Project stage updated.', 'success'); } else SK.toast(result.error, 'error'); }
    if (d) {
      var current = SK.Auth.current();
      if (!current || ['Chairperson', 'Administrator'].indexOf(current.role) < 0) { SK.toast('Delete permission denied.', 'error'); return; }
      var id = d.getAttribute('data-delete-project');
      if (!window.confirm('Delete this project and all expenses/receipts stored under it? This cannot be undone.')) return;
      var old = projects().filter(function (p) { return String(p.id) === String(id); })[0]; if (old && SK.Activity) SK.Activity.record('Project deleted', 'Project', id, old.title); var list = projects().filter(function (p) { return String(p.id) !== String(id); });
      localStorage.setItem('skProjects', JSON.stringify(list)); renderProjects(); renderPendingSummary(); renderFinancialCharts(); SK.toast('Project and its related expense records deleted.', 'success');
    }
  });
  $('suggestionsBody').addEventListener('click', function (e) {
    var b = e.target.closest('[data-delete-suggestion]'); if (!b) return;
    var current = SK.Auth.current(); if (!current || ['Chairperson', 'Administrator'].indexOf(current.role) < 0) { SK.toast('Delete permission denied.', 'error'); return; }
    if (!window.confirm('Delete this suggestion permanently?')) return;
    var result = SK.Suggestions.delete(b.getAttribute('data-delete-suggestion'));
    if (result.ok) { renderSuggestions(); SK.toast('Suggestion deleted.', 'success'); } else SK.toast(result.error, 'error');
  });


  var addPanel = $('addProjectPanel'), addForm = $('addProjectForm');
  function showAddProject(show) { addPanel.hidden = !show; if (show) { addForm.reset(); $('addProjectMessage').textContent = ''; addPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }); } }
  $('addProjectOpen').addEventListener('click', function () { showAddProject(true); });
  $('addProjectClose').addEventListener('click', function () { showAddProject(false); });
  $('addProjectCancel').addEventListener('click', function () { showAddProject(false); });
  addForm.addEventListener('submit', function (ev) {
    ev.preventDefault(); var current = SK.Auth.current(); if (!current || !SK.Auth.isOfficer()) { SK.toast('Officer access is required to add a project.', 'error'); return; }
    var title = addForm.elements.title.value.trim(), description = addForm.elements.description.value.trim(), budget = Number(addForm.elements.budget.value);
    if (!title || !description || !isFinite(budget) || budget < 0) { $('addProjectMessage').textContent = 'Please complete required fields with a valid budget.'; return; }
    var list = projects(); var project = { id: 'proj-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7), title: title, category: addForm.elements.category.value, description: description, budget: budget, status: 'Planning', completion: 0, approvalStatus: 'Pending', projectApprovalStatus: 'Pending', budgetApprovalStatus: 'Pending', expenses: [], createdAt: Date.now(), createdBy: current.name || current.role };
    list.push(project); localStorage.setItem('skProjects', JSON.stringify(list)); if (SK.Activity) SK.Activity.record('Project created', 'Project', project.id, project.title); selectedProjectStatus = 'Pending'; document.querySelectorAll('.status-tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-status') === 'Pending'); }); renderProjects(); renderPendingSummary(); renderFinancialCharts(); $('addProjectMessage').textContent = 'Project saved as Pending Project Approval.'; SK.toast('Project \u201C' + project.title + '\u201D was added successfully and is now pending approval.', 'success', { href: 'Project-Detail.html?id=' + encodeURIComponent(project.id), label: 'View project' }); addForm.reset();
  });

  window.addEventListener('hashchange', route);
  window.addEventListener('storage', function () { if (SK.Auth.isOfficer()) { route(); renderFinancialCharts(); } });
  renderPendingSummary();
  renderFinancialCharts();
  route();
})();
