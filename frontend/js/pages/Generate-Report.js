SK.Guard.requireOfficer();

(function () {
    var $ = function (id) { return document.getElementById(id); };
    function readProjects() { return SK.ProjectWorkflow.list(); }
    function esc(s) { return SK.esc(s); }
    function peso(n) { return '₱' + Number(n || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    function iso(e) { if (e.date && /^\d{4}-\d{2}-\d{2}$/.test(e.date)) return e.date; if (e.at) return new Date(Number(e.at)).toISOString().slice(0, 10); return ''; }
    var user = SK.Auth.current(); if (user) $('whoami').textContent = user.role + ' ' + user.name.replace(new RegExp('^' + user.role + '\\s*', 'i'), '');
    var navToggle = document.getElementById('navToggle'), scrim = document.getElementById('scrim'); function closeNav() { document.body.classList.remove('nav-open'); navToggle.setAttribute('aria-expanded', 'false'); } navToggle.addEventListener('click', function () { var opened = document.body.classList.toggle('nav-open'); navToggle.setAttribute('aria-expanded', opened); }); scrim.addEventListener('click', closeNav); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
    $('signOut').addEventListener('click', function () { SK.Auth.logout(); location.replace('Login.html'); });
    var projects = readProjects().filter(function (p) { return SK.ProjectWorkflow.financialEligible(p); }), all = [];
    projects.forEach(function (p) { (Array.isArray(p.expenses) ? p.expenses : []).forEach(function (e) { if (e && typeof e === 'object') all.push({ project: p, expense: e, date: iso(e) }); }); });
    all.sort(function (a, b) { return b.date.localeCompare(a.date); });
    projects.forEach(function (p) { var o = document.createElement('option'); o.value = p.id; o.textContent = p.title || 'Untitled project'; $('projectFilter').appendChild(o); });
    var categories = {}; all.forEach(function (r) { var c = r.expense.category || 'Unspecified'; categories[c] = true; });
    Object.keys(categories).sort().forEach(function (c) { var o = document.createElement('option'); o.value = c; o.textContent = c; $('categoryFilter').appendChild(o); });
    function render() {
        var from = $('fromDate').value, to = $('toDate').value, pid = $('projectFilter').value, cat = $('categoryFilter').value;
        var rows = all.filter(function (r) { return (!from || r.date >= from) && (!to || r.date <= to) && (!pid || String(r.project.id) === pid) && (!cat || (r.expense.category || 'Unspecified') === cat); });
        var total = rows.reduce(function (t, r) { return t + (Number(r.expense.amount) || 0); }, 0), pset = {};
        rows.forEach(function (r) { pset[r.project.id] = true; });
        $('totalAmount').textContent = peso(total); $('transactionCount').textContent = rows.length; $('projectCount').textContent = Object.keys(pset).length;
        $('reportRows').innerHTML = rows.map(function (r) { return '<tr><td>' + esc(r.date || '—') + '</td><td>' + esc(r.project.title || 'Untitled project') + '</td><td>' + esc(r.expense.purpose || r.expense.description || '—') + '</td><td>' + esc(r.expense.category || 'Unspecified') + '</td><td class="amount">' + peso(r.expense.amount) + '</td></tr>'; }).join('');
        $('emptyState').hidden = rows.length > 0;
        $('rangeLabel').textContent = (from || to) ? 'Date range: ' + (from || 'Any date') + ' to ' + (to || 'Any date') : 'All recorded expenses';
    }
    $('apply').addEventListener('click', render);
    $('reset').addEventListener('click', function () { $('fromDate').value = ''; $('toDate').value = ''; $('projectFilter').value = ''; $('categoryFilter').value = ''; render(); });
    $('print').addEventListener('click', function () { window.print(); });
    render();
})();
