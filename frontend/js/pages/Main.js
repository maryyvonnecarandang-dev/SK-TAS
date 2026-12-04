SK.initPublicHeader();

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
  function load() {
    try {
      return SK.ProjectWorkflow.list().filter(function (p) { return SK.ProjectWorkflow.financialEligible(p); }).map(function (p) {
        return { id: String(p.id), title: String(p.title || 'Untitled project'), category: String(p.category || 'Other'), status: STAGES.indexOf(p.status) >= 0 ? p.status : 'Planning', budget: Math.max(0, num(p.budget)), completion: clamp(num(p.completion)), expenses: Array.isArray(p.expenses) ? p.expenses : [] };
      });
    } catch (e) { return []; }
  }
  function approvedProjectCount() { try { return SK.ProjectWorkflow.list().filter(function (p) { return p.projectApprovalStatus === 'Approved'; }).length; } catch (e) { return 0; } }
  function spent(p) { return p.expenses.reduce(function (t, e) { return t + num(e && e.amount); }, 0); }
  function budgetPct(p) { return p.budget > 0 ? clamp(spent(p) / p.budget * 100) : 0; }
  function bar(pct, h, color) {
    return '<div style="height: ' + h + 'px; border-radius: 999px; background: #E6EAF3; overflow: hidden">' +
      '<div style="height: 100%; border-radius: 999px; background: ' + color + '; width: ' + pct + '%"></div></div>';
  }

  var projects = load();
  var activeFilter = 'All';

  function renderSummary() {
    var totalBudget = projects.reduce(function (t, p) { return t + Math.max(0, num(p.budget)); }, 0);
    var totalSpent = projects.reduce(function (t, p) { return t + spent(p); }, 0);
    var hasData = projects.length > 0; var pct = totalBudget > 0 ? clamp(totalSpent / totalBudget * 100) : 0;
    document.getElementById('kBudget').textContent = hasData ? peso(totalBudget) : '—';
    document.getElementById('kSpent').textContent = hasData ? peso(totalSpent) : '—';
    document.getElementById('kRemaining').textContent = hasData ? peso(totalBudget - totalSpent) : '—';
    var approvedCount = approvedProjectCount(); document.getElementById('kCount').textContent = approvedCount ? approvedCount : '—';
    document.getElementById('totalUsedText').textContent = hasData ? peso(totalSpent) + ' of ' + peso(totalBudget) + ' (' + Math.round(pct) + '%)' : 'No data yet';
    document.getElementById('totalUsedBar').style.width = hasData ? pct + '%' : '0%';
  }

  function renderLatestReceipt() {
    var latest = null;
    projects.forEach(function (p) {
      p.expenses.forEach(function (e) {
        if (!e || !e.receipt) return;
        var t = num(e.at);
        if (!latest || t > latest.t) latest = { t: t, e: e, p: p };
      });
    });
    var box = document.getElementById('latestReceipt');
    if (!latest) {
      box.innerHTML = '<span style="color: #55607A; line-height: 1.5">No receipts uploaded yet.</span>';
      return;
    }
    var receiptVisual = latest.e.receiptType === 'application/pdf' || String(latest.e.receipt).indexOf('data:application/pdf') === 0 ? '<div class="latest-receipt-preview pdf-preview">PDF<br><span>' + esc(latest.e.receiptName || 'Receipt document') + '</span></div>' : '<a class="latest-receipt-preview" href="' + esc(latest.e.receipt) + '" target="_blank" rel="noopener"><img alt="Uploaded receipt for ' + esc(latest.e.purpose) + '" src="' + esc(latest.e.receipt) + '"></a>';
    box.innerHTML = '<div class="latest-receipt-row">' + receiptVisual + '<div class="latest-receipt-info"><strong>' + esc(latest.e.purpose) + '</strong><span>' + esc(latest.p.title) + '</span><strong class="receipt-amount">' + peso(latest.e.amount) + '</strong><small>' + esc(latest.e.date || '') + ' · ' + esc(latest.e.recordedBy || latest.e.by || '') + '</small></div></div>';
  }

  function renderFilters() {
    var box = document.getElementById('filters');
    box.innerHTML = ['All'].concat(STAGES).map(function (name) {
      var on = name === activeFilter;
      return '<button type="button" data-f="' + esc(name) + '" style="min-height: 44px; padding: 0 18px; border-radius: 999px; font-family: inherit; font-size: 15px; font-weight: 600; cursor: pointer; border: 1.5px solid ' + (on ? '#12306B' : '#C7CEDD') + '; background: ' + (on ? '#12306B' : '#FFFFFF') + '; color: ' + (on ? '#FFFFFF' : '#1A2238') + '">' + esc(name) + '</button>';
    }).join('');
  }

  function renderProjects() {
    var grid = document.getElementById('projectGrid');
    if (!projects.length) {
      grid.style.display = 'block';
      grid.innerHTML = '<div style="background: #FFFFFF; border: 1px dashed #AEB8D0; border-radius: 14px; padding: 40px 24px; text-align: center; display: flex; flex-direction: column; gap: 6px">' +
        '<span style="font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 22px">No projects yet</span>' +
        '<span style="color: #55607A">Projects will appear here once SK officers add them.</span></div>';
      return;
    }
    var list = projects.filter(function (p) { return activeFilter === 'All' || p.status === activeFilter; });
    if (!list.length) {
      grid.style.display = 'block';
      grid.innerHTML = '<div style="background: #FFFFFF; border: 1px dashed #AEB8D0; border-radius: 14px; padding: 32px 24px; text-align: center; color: #55607A">No projects in this stage.</div>';
      return;
    }
    grid.style.display = 'grid';
    grid.innerHTML = list.map(function (p) {
      var s = spent(p), bp = budgetPct(p), cp = clamp(p.completion);
      var id = encodeURIComponent(p.id);
      return '<div class="pcard" style="min-width: 0; background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 20px; display: flex; flex-direction: column; gap: 14px">' +
        '<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px">' +
        '<span style="font-size: 13px; font-weight: 500; color: #55607A">' + esc(p.category) + '</span>' +
        '<span style="flex: none; padding: 4px 12px; border-radius: 999px; font-size: 13px; font-weight: 600; ' + BADGE[p.status] + '">' + esc(p.status) + '</span>' +
        '</div>' +
        '<h3 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 22px; line-height: 1.2">' + esc(p.title) + '</h3>' +
        '<div style="display: flex; flex-direction: column; gap: 8px">' +
        '<div style="display: flex; flex-wrap: wrap; justify-content: space-between; gap: 4px 8px; font-size: 14px">' +
        '<span style="color: #55607A">' + peso(s) + ' spent of ' + peso(p.budget) + '</span>' +
        '<span style="font-weight: 600">' + Math.round(bp) + '%</span>' +
        '</div>' + bar(bp, 8, '#2457C5') +
        '</div>' +
        '<div style="display: flex; flex-direction: column; gap: 8px">' +
        '<div style="display: flex; justify-content: space-between; gap: 8px; font-size: 14px">' +
        '<span style="color: #55607A">Project progress</span>' +
        '<span style="font-weight: 600">' + Math.round(cp) + '%</span>' +
        '</div>' + bar(cp, 8, '#12306B') +
        '</div>' +
        '<div style="display: flex; flex-wrap: wrap; gap: 8px 20px">' +
        '<a href="Project-Detail-Resident.html?id=' + id + '" style="font-weight: 600; text-decoration: none">View details \u2192</a>' +
        '<a href="Project-Detail-Resident.html?id=' + id + '#receipts" style="font-weight: 600; text-decoration: none">Receipts \u2192</a>' +
        '</div>' +
        '</div>';
    }).join('');
  }

  document.getElementById('filters').addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-f]');
    if (!b) return;
    activeFilter = b.getAttribute('data-f');
    renderFilters();
    renderProjects();
  });

  renderSummary();
  renderLatestReceipt();
  window.addEventListener('storage', function (ev) { if (ev.key === 'skProjects') { projects = load(); renderSummary(); renderLatestReceipt(); renderProjects(); } });
  renderFilters();
  renderProjects();
})();
