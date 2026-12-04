(function () {
  var u = SK.Auth.current();
  if (u && !SK.Auth.isOfficer()) { document.documentElement.style.visibility = 'hidden'; location.replace('Project-Detail-Resident.html' + location.search + location.hash); return; }
  SK.Guard.requireOfficer();
})();

(function () {
  var KEY = 'skProjects';
  var STAGES = ['Planning', 'Budget Approval', 'Implementation', 'Monitoring', 'Completed'];
  var BADGE = {
    'Planning': 'background: #E6EAF3; color: #34415E',
    'Budget Approval': 'background: #FFF1C9; color: #6B4A00',
    'Implementation': 'background: #DCE8FF; color: #1B3F8F',
    'Monitoring': 'background: #EADFFB; color: #4A2D91',
    'Completed': 'background: #D8F1EA; color: #0B5D4B'
  };
  var CELL = 'padding: 14px 12px; border-bottom: 1px solid #EEF1F6';
  var CHECK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
  var RECEIPT_ICON = '<svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#55607A" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6"/></svg>';

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function num(v) { v = Number(v); return isFinite(v) ? v : 0; }
  function clamp(n) { return Math.max(0, Math.min(100, n)); }
  function peso(n) {
    n = num(n);
    var s = '\u20B1' + Math.abs(n).toLocaleString('en-PH', { maximumFractionDigits: 2 });
    return n < 0 ? '-' + s : s;
  }
  function fmtDate(v) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || ''));
    var d = m ? new Date(+m[1], +m[2] - 1, +m[3]) : new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }
  function bar(pct, h, color) {
    return '<div style="height: ' + h + 'px; border-radius: 999px; background: #E6EAF3; overflow: hidden">' +
      '<div style="height: 100%; border-radius: 999px; background: ' + color + '; width: ' + pct + '%"></div></div>';
  }
  function safeImg(src) {
    return typeof src === 'string' && /^data:image\/(jpeg|png|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(src) ? src : '';
  }

  function loadProject(id) {
    try {
      var raw = localStorage.getItem(KEY);
      var arr = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(arr)) return null;
      for (var i = 0; i < arr.length; i++) {
        var p = arr[i];
        if (p && typeof p === 'object' && String(p.id) === id) {
          return {
            id: String(p.id),
            title: String(p.title || 'Untitled project'),
            category: String(p.category || 'Other'),
            status: STAGES.indexOf(p.status) >= 0 ? p.status : 'Planning',
            projectApprovalStatus: String(p.projectApprovalStatus || p.approvalStatus || 'Pending'),
            budgetApprovalStatus: String(p.budgetApprovalStatus || 'Pending'),
            rejectionReason: String(p.rejectionReason || ''),
            budgetRejectionReason: String(p.budgetRejectionReason || ''),
            description: String(p.description || ''),
            budget: Math.max(0, num(p.budget)),
            completion: clamp(num(p.completion)),
            expenses: String(p.budgetApprovalStatus || 'Pending') === 'Approved' ? (Array.isArray(p.expenses) ? p.expenses.filter(function (e) { return e && typeof e === 'object'; }) : []) : [],
            createdBy: String(p.createdBy || ''),
            progressBy: String(p.progressBy || ''),
            approvalHistory: Array.isArray(p.approvalHistory) ? p.approvalHistory : []
          };
        }
      }
      return null;
    } catch (e) { return null; }
  }

  var app = document.getElementById('app');
  var id = new URLSearchParams(window.location.search).get('id') || '';
  var p = id ? loadProject(id) : null; var currentUser = SK.Auth.current();
  if (p && window.SK && SK.ProjectWorkflow) { var wf = SK.ProjectWorkflow.list().filter(function (x) { return String(x.id) === String(id); })[0]; if (wf) { p.status = wf.status; p.completion = wf.completion; p.projectApprovalStatus = wf.projectApprovalStatus; p.budgetApprovalStatus = wf.budgetApprovalStatus; p.rejectionReason = wf.rejectionReason; p.budgetRejectionReason = wf.budgetRejectionReason; } }

  function notFound() {
    document.title = 'Project not found';
    app.innerHTML =
      '<div style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 40px 24px; text-align: center; display: flex; flex-direction: column; align-items: center; gap: 12px">' +
      '<h1 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 700; font-size: 32px">Project not found</h1>' +
      '<p style="margin: 0; color: #55607A; line-height: 1.55">This project does not exist or has not been added by the SK officers yet.</p>' +
      '<a href="Main.html#projects" style="font-weight: 600; text-decoration: none">\u2190 Back to the public portal</a>' +
      '</div>';
  }

  function stageTracker() {
    var idx = STAGES.indexOf(p.status);
    var allDone = p.status === 'Completed';
    return STAGES.map(function (name, i) {
      var last = i === STAGES.length - 1;
      var done = i < idx || (allDone && i === idx);
      var current = i === idx && !allDone;
      var dot, label, line;
      if (done) {
        dot = '<div style="width: 32px; height: 32px; flex: none; border-radius: 999px; background: #12306B; display: flex; align-items: center; justify-content: center">' + CHECK + '</div>';
        line = '#12306B';
        label = '<span style="font-size: 13px; color: #55607A">Done</span>';
      } else if (current) {
        dot = '<div style="width: 32px; height: 32px; flex: none; border-radius: 999px; background: #FFFFFF; border: 4px solid #F5B400"></div>';
        line = '#D5DAE6';
        label = '<span style="font-size: 13px; font-weight: 600; color: #1B3F8F">Current stage</span>';
      } else {
        dot = '<div style="width: 32px; height: 32px; flex: none; border-radius: 999px; background: #E6EAF3"></div>';
        line = '#D5DAE6';
        label = '<span style="font-size: 13px; color: #55607A">Upcoming</span>';
      }
      return '<li style="flex: ' + (last ? '0 1' : '1 1') + ' 160px; min-width: 0; display: flex; flex-direction: column; gap: 10px; align-items: flex-start">' +
        '<div style="display: flex; align-items: center; width: 100%">' + dot + (last ? '' : '<div style="flex: 1; height: 3px; background: ' + line + '"></div>') + '</div>' +
        '<span style="font-weight: 600' + (done || current ? '' : '; color: #55607A') + '">' + esc(name) + '</span>' + label +
        '</li>';
    }).join('');
  }

  function render() {
    document.title = p.title + ' \u00B7 SK-TAS';
    var expenses = p.expenses.slice().sort(function (a, b) {
      return String(b.date || '').localeCompare(String(a.date || '')) || num(b.at) - num(a.at);
    });
    var spent = expenses.reduce(function (t, e) { return t + num(e.amount); }, 0);
    var bp = p.budget > 0 ? clamp(spent / p.budget * 100) : 0;
    var cp = clamp(p.completion);

    var byCat = {}, catOrder = [];
    expenses.forEach(function (e) {
      var c = String(e.category || 'Other');
      if (!(c in byCat)) { byCat[c] = 0; catOrder.push(c); }
      byCat[c] += num(e.amount);
    });
    var catRows = catOrder.length ? catOrder.map(function (c) {
      return '<div style="display: flex; justify-content: space-between; gap: 12px"><span style="color: #55607A">' + esc(c) + '</span><span style="font-weight: 600">' + peso(byCat[c]) + '</span></div>';
    }).join('') : '<span style="color: #55607A">No expenses yet.</span>';

    var lastRecorder = '';
    expenses.slice().sort(function (a, b) { return num(b.at) - num(a.at); }).some(function (e) { if (e.by) { lastRecorder = String(e.by); return true; } return false; });

    var tableRows = expenses.length ? expenses.map(function (e, i) {
      var last = i === expenses.length - 1;
      var td = last ? 'padding: 14px 12px' : CELL;
      return '<tr>' +
        '<td style="' + td + '">' + esc(fmtDate(e.date)) + '</td>' +
        '<td style="' + td + '">' + esc(e.purpose) + '</td>' +
        '<td style="' + td + '; text-align: right; font-weight: 600">' + peso(e.amount) + '</td>' +
        '<td style="' + td + '"><a href="#r-' + esc(encodeURIComponent(String(e.id || i))) + '" style="font-weight: 600; text-decoration: none">View receipt</a></td>' +
        '</tr>';
    }).join('') : '<tr><td colspan="4" style="padding: 24px 12px; text-align: center; color: #55607A">No expenses recorded yet.</td></tr>';

    var cards = expenses.length ? expenses.map(function (e, i) {
      var img = safeImg(e.receipt);
      return '<div id="r-' + esc(encodeURIComponent(String(e.id || i))) + '" style="flex: 1 1 200px; min-width: 0; display: flex; flex-direction: column; gap: 8px">' +
        (img
          ? '<img src="' + img + '" alt="Receipt for ' + esc(e.purpose) + '" style="width: 100%; max-height: 360px; object-fit: contain; border-radius: 10px; background: #EEF2FA; border: 1px solid #E1E5EE">'
          : (e.receipt && /^data:application\/pdf;base64,/.test(e.receipt) ? '<a href="' + esc(e.receipt) + '" target="_blank" rel="noopener" style="min-height:220px;display:flex;align-items:center;justify-content:center;border:1px dashed #AEB8D0;border-radius:10px;background:#EEF2FA">Open PDF receipt: ' + esc(e.receiptName || 'PDF') + '</a>' : '<div style="min-height: 220px; border-radius: 10px; background: #EEF2FA; border: 1px dashed #AEB8D0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; color: #55607A; font-size: 14px">' + RECEIPT_ICON + '<span>No photo uploaded</span></div>')) +
        '<span style="font-size: 14px"><strong>' + esc(e.purpose) + '</strong> \u00B7 ' + peso(e.amount) + ' \u00B7 ' + esc(fmtDate(e.date)) + '</span>' +
        '</div>';
    }).join('') : '<span style="color: #55607A">No receipts uploaded yet.</span>';

    app.innerHTML =
      '<div style="display: flex; flex-direction: column; gap: 12px">' +
      '<a href="Officer-Dashboard.html#projects" style="font-weight: 500; text-decoration: none">\u2190 All Projects</a>' +
      '<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 16px">' +
      '<h1 style="margin: 0; min-width: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 700; font-size: 40px; line-height: 1.1">' + esc(p.title) + '</h1>' +
      '<span style="padding: 6px 14px; border-radius: 999px; font-size: 14px; font-weight: 600; ' + BADGE[p.status] + '">' + esc(p.status) + '</span>' +
      '</div>' +
      '<p style="margin: 0; color: #55607A; font-size: 17px; line-height: 1.55; max-width: 720px">' + (p.description ? esc(p.description) : 'No description provided.') + '</p>' +
      '</div>' +

      '<section aria-label="Approval status" style="background:#FFFFFF;border:1px solid #E1E5EE;border-radius:14px;padding:20px;display:flex;flex-direction:column;gap:8px"><h2 style="margin:0;font-family:Space Grotesk,sans-serif;font-size:20px">Approval status</h2><span>Project approval: <strong>' + esc(p.projectApprovalStatus || 'Pending') + '</strong></span><span>Budget approval: <strong>' + esc(p.budgetApprovalStatus || 'Pending') + '</strong></span>' + (p.rejectionReason ? '<span style="color:#8A1C1C">Project rejection reason: ' + esc(p.rejectionReason) + '</span>' : '') + (p.budgetRejectionReason ? '<span style="color:#8A1C1C">Budget rejection reason: ' + esc(p.budgetRejectionReason) + '</span>' : '') + '<div id="approvalActions"></div>' + (Array.isArray(p.approvalHistory) && p.approvalHistory.length ? '<h3 style="margin:8px 0 0">Approval history</h3>' + p.approvalHistory.map(function (h) { return '<span>' + esc(h.stage || h.action || 'Decision') + ': ' + esc(h.status || h.decision || '') + ' · ' + esc(h.by || h.user || '') + ' · ' + esc(h.at || '') + '</span>' }).join('') : '<span style="color:#55607A">No approval history entries recorded yet.</span>') + '</section>' +
      '<section aria-label="Project stages" style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px">' +
      '<ol style="list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 20px 0">' + stageTracker() + '</ol>' +
      '</section>' +

      '<div style="display: flex; flex-wrap: wrap; gap: 24px; align-items: flex-start">' +
      '<div style="flex: 999 1 560px; min-width: 0; display: flex; flex-direction: column; gap: 24px">' +

      '<section id="receipts" style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px; display: flex; flex-direction: column; gap: 16px">' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 24px">Expenses and receipts</h2>' +
      '<table style="width: 100%; border-collapse: collapse; font-size: 15px">' +
      '<thead><tr style="text-align: left; color: #55607A; font-size: 13px">' +
      '<th style="padding: 10px 12px; border-bottom: 1px solid #E1E5EE; font-weight: 600">Date</th>' +
      '<th style="padding: 10px 12px; border-bottom: 1px solid #E1E5EE; font-weight: 600">Purpose</th>' +
      '<th style="padding: 10px 12px; border-bottom: 1px solid #E1E5EE; font-weight: 600; text-align: right">Amount</th>' +
      '<th style="padding: 10px 12px; border-bottom: 1px solid #E1E5EE; font-weight: 600">Receipt</th>' +
      '</tr></thead><tbody>' + tableRows + '</tbody>' +
      '</table>' +
      '</section>' +

      '<section id="receipt" style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px; display: flex; flex-direction: column; gap: 16px">' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 24px">Receipt preview</h2>' +
      '<div style="display: flex; flex-wrap: wrap; gap: 16px">' + cards + '</div>' +
      '</section>' +

      '<section style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px; display: flex; flex-direction: column; gap: 20px">' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 24px">Comments and feedback</h2>' +
      '<span style="color: #55607A">No comments yet.</span>' +
      '<form style="display: flex; flex-direction: column; gap: 12px; border-top: 1px solid #E1E5EE; padding-top: 20px">' +
      '<label for="cmt" style="font-weight: 600; font-size: 15px">Add a comment or ask about something unclear</label>' +
      '<textarea id="cmt" rows="3" placeholder="Write your comment here" style="width: 100%; padding: 12px 14px; border: 1.5px solid #C7CEDD; border-radius: 10px; font-family: inherit; font-size: 15px; resize: vertical"></textarea>' +
      '<button type="button" class="btn-p" style="align-self: flex-start; min-height: 44px; padding: 0 24px; border: 0; border-radius: 10px; background: #12306B; color: #FFFFFF; font-family: inherit; font-size: 15px; font-weight: 600; cursor: pointer">Post comment</button>' +
      '</form>' +
      '</section>' +
      '</div>' +

      '<aside style="flex: 1 1 320px; min-width: 0; display: flex; flex-direction: column; gap: 24px">' +
      '<section style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px; display: flex; flex-direction: column; gap: 16px">' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 20px">Budget summary</h2>' +
      '<div style="display: flex; flex-direction: column; gap: 4px">' +
      '<span style="font-size: 14px; color: #55607A">' + (p.budgetApprovalStatus === 'Approved' ? 'Approved budget' : 'Proposed budget · awaiting Chairperson approval') + '</span>' +
      '<span style="font-family: \'Space Grotesk\', sans-serif; font-weight: 700; font-size: 32px">' + peso(p.budget) + '</span>' +
      '</div>' +
      (p.budgetApprovalStatus === 'Approved' ? '<div style="display: flex; flex-direction: column; gap: 8px">' + bar(bp, 12, '#2457C5') +
        '<div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 12px; font-size: 14px">' +
        '<span><strong>' + peso(spent) + '</strong> spent (' + Math.round(bp) + '%)</span>' +
        '<span><strong>' + peso(p.budget - spent) + '</strong> remaining</span>' +
        '</div></div>' : '<span style="font-size:14px;color:#55607A">Budget utilization and remaining funds will be shown after budget approval.</span>') +
      '<div style="display: flex; flex-direction: column; gap: 8px">' +
      '<div style="display: flex; justify-content: space-between; gap: 8px; font-size: 14px"><span style="color: #55607A">Project progress</span><span style="font-weight: 600">' + Math.round(cp) + '%</span></div>' +
      bar(cp, 12, '#12306B') +
      '</div>' +
      (p.budgetApprovalStatus === 'Approved' ? '<div style="border-top: 1px solid #E1E5EE; padding-top: 16px; display: flex; flex-direction: column; gap: 10px; font-size: 14px">' +
        '<span style="font-weight: 600">Spent by category</span>' + catRows +
        '</div>' : '') +
      '</section>' +

      '<section style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 24px; display: flex; flex-direction: column; gap: 14px">' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 20px">Accountable officers</h2>' +
      '<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; color: #55607A">Project added by</span><span style="font-weight: 600">' + esc(p.createdBy || '\u2014') + '</span></div>' +
      '<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; color: #55607A">Budget last recorded by</span><span style="font-weight: 600">' + esc(lastRecorder || '\u2014') + '</span></div>' +
      '<div style="display: flex; flex-direction: column; gap: 2px"><span style="font-size: 13px; color: #55607A">Progress last updated by</span><span style="font-weight: 600">' + esc(p.progressBy || '\u2014') + '</span></div>' +
      '</section>' +
      '</aside>' +
      '</div>';

    renderApprovalActions();
    scrollToHash();
  }

  function renderApprovalActions() {
    var box = document.getElementById('approvalActions'); if (!box || !p) return; var u = SK.Auth.current(), html = '';
    if (u && ['Chairperson', 'Administrator'].indexOf(u.role) >= 0 && p.projectApprovalStatus === 'Pending') html += '<button id="approveProjectDetail" class="btn-p" type="button">Approve Project</button><button id="rejectProjectDetail" type="button">Reject Project</button>';
    if (u && u.role === 'Chairperson' && p.projectApprovalStatus === 'Approved' && p.budgetApprovalStatus === 'Pending') html += '<button id="approveBudgetDetail" class="btn-p" type="button">Approve Budget</button><button id="rejectBudgetDetail" type="button">Reject Budget</button>';
    if (html) box.innerHTML = '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:12px">' + html + '</div>';
    var ap = document.getElementById('approveProjectDetail'); if (ap) ap.onclick = function () { if (!confirm('Approve this project and move it to Budget Approval?')) return; var r = SK.ProjectWorkflow.approveProject(p.id, true, ''); if (!r.ok) { SK.toast(r.error, 'error'); return; } location.reload(); };
    var ab = document.getElementById('approveBudgetDetail'); if (ab) ab.onclick = function () { if (!confirm('Approve this budget and move the project to Implementation?')) return; var r = SK.ProjectWorkflow.approveBudget(p.id, true, ''); if (!r.ok) { SK.toast(r.error, 'error'); return; } location.reload(); };
    var rp = document.getElementById('rejectProjectDetail'); if (rp) rp.onclick = function () { if (!confirm('Reject this project?')) return; var reason = prompt('Reason for rejection:'); if (reason === null || !reason.trim()) { SK.toast('A rejection reason is required.', 'error'); return; } var r = SK.ProjectWorkflow.approveProject(p.id, false, reason.trim()); if (!r.ok) { SK.toast(r.error, 'error'); return; } location.reload(); };
    var rb = document.getElementById('rejectBudgetDetail'); if (rb) rb.onclick = function () { if (!confirm('Reject this budget?')) return; var reason = prompt('Reason for budget rejection:'); if (reason === null || !reason.trim()) { SK.toast('A rejection reason is required.', 'error'); return; } var r = SK.ProjectWorkflow.approveBudget(p.id, false, reason.trim()); if (!r.ok) { SK.toast(r.error, 'error'); return; } location.reload(); };
    var navToggle = document.getElementById('navToggle'), scrim = document.getElementById('scrim'); if (navToggle) { navToggle.onclick = function () { var o = document.body.classList.toggle('nav-open'); navToggle.setAttribute('aria-expanded', o); }; } if (scrim) scrim.onclick = function () { document.body.classList.remove('nav-open'); navToggle.setAttribute('aria-expanded', 'false'); };
  }
  function scrollToHash() {
    var h = window.location.hash;
    if (!h || h.length < 2) return;
    var el = document.getElementById(h.slice(1));
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  if (!p) notFound(); else render();
  window.addEventListener('hashchange', scrollToHash);
})();
