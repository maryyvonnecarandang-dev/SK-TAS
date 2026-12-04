SK.Guard.requireOfficer();

(function () {
  var $ = function (id) { return document.getElementById(id); };
  function projects() { return SK.ProjectWorkflow.list(); }
  function esc(s) { return SK.esc(s); }
  var user = SK.Auth.current(); if (user) $('whoami').textContent = user.role + ' ' + user.name.replace(new RegExp('^' + user.role + '\\s*', 'i'), '');
  var navToggle = document.getElementById('navToggle'), scrim = document.getElementById('scrim'); function closeNav() { document.body.classList.remove('nav-open'); navToggle.setAttribute('aria-expanded', 'false'); } navToggle.addEventListener('click', function () { var opened = document.body.classList.toggle('nav-open'); navToggle.setAttribute('aria-expanded', opened); }); scrim.addEventListener('click', closeNav); document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeNav(); });
  $('signOut').addEventListener('click', function () { SK.Auth.logout(); location.replace('Login.html'); });
  var list = projects(), select = $('project');
  list.filter(function (p) { return SK.ProjectWorkflow.financialEligible(p); }).forEach(function (p) { var o = document.createElement('option'); o.value = p.id; o.textContent = p.title || 'Untitled project'; select.appendChild(o); });
  if (!list.some(function (p) { return SK.ProjectWorkflow.financialEligible(p); })) { $('projectHint').textContent = 'No approved projects are available for expense recording.'; select.disabled = true; }
  $('date').value = new Date().toISOString().slice(0, 10);
  var receiptData = '', receiptName = '';
  $('receiptFile').addEventListener('change', function () { var f = this.files && this.files[0]; receiptData = ''; receiptName = ''; $('receiptPreview').innerHTML = ''; if (!f) return; var allowed = ['image/jpeg', 'image/png', 'application/pdf']; if (allowed.indexOf(f.type) < 0) { this.value = ''; $('formMessage').textContent = 'Invalid receipt type. Choose JPG, PNG, or PDF.'; return; } if (f.size > 1.5 * 1024 * 1024) { this.value = ''; $('formMessage').textContent = 'Receipt is too large. Maximum size is 1.5 MB.'; return; } receiptName = f.name; var reader = new FileReader(); reader.onload = function () { receiptData = String(reader.result || ''); if (f.type.indexOf('image/') === 0) { $('receiptPreview').innerHTML = '<img alt="Receipt preview" style="max-width:240px;max-height:240px;object-fit:contain" src="' + receiptData + '"><span>' + esc(receiptName) + '</span>'; } else { $('receiptPreview').textContent = 'PDF selected: ' + receiptName; } }; reader.readAsDataURL(f); });
  $('expenseForm').addEventListener('submit', function (e) {
    e.preventDefault(); var id = select.value, title = $('description').value.trim(), amount = Number($('amount').value), date = $('date').value, category = $('category').value;
    var projectsNow = projects(), p = projectsNow.filter(function (x) { return String(x.id) === String(id); })[0];
    if (!p || !SK.ProjectWorkflow.financialEligible(p)) { $('formMessage').textContent = 'Choose a project with both approvals completed to record an expense.'; return; }
    if (!receiptData || !receiptName) { $('formMessage').textContent = 'Please attach a valid receipt before saving the expense.'; return; }
    if (!title || !date || !category || !Number.isFinite(amount) || amount <= 0) { $('formMessage').textContent = 'Complete all required fields and enter an amount greater than zero.'; return; }
    p.expenses = Array.isArray(p.expenses) ? p.expenses : [];
    var u = SK.Auth.current();
    var expenseRecord = { id: 'exp-' + Date.now().toString(36), purpose: title, description: title, amount: amount, date: date, category: category, notes: $('notes').value.trim(), at: Date.now(), recordedBy: u ? u.name : 'Officer', receipt: receiptData, receiptName: receiptName, receiptType: (document.getElementById('receiptFile').files[0] || {}).type || '' };
    p.expenses.push(window.SKModels ? new SKModels.ExpenseModel(expenseRecord).toRecord() : expenseRecord);
    try { localStorage.setItem('skProjects', JSON.stringify(projectsNow)); } catch (storageError) { $('formMessage').textContent = 'Could not save. Browser storage may be full; reduce receipt size or export records first.'; return; } if (SK.Activity) SK.Activity.record('Expense recorded', 'Expense', expenseRecord.id, title + ' · ₱' + amount + ' · ' + p.title); if (SK.Activity) SK.Activity.record('Receipt uploaded', 'Receipt', expenseRecord.id, receiptName + ' attached to ' + p.title);
    $('expenseForm').reset(); receiptData = ''; receiptName = ''; $('receiptPreview').innerHTML = ''; $('date').value = new Date().toISOString().slice(0, 10);
    $('formMessage').textContent = 'Expense saved successfully under ' + (p.title || 'the selected project') + '.';
    SK.toast('Expense \u201C' + title + '\u201D (\u20B1' + amount.toLocaleString('en-PH', { maximumFractionDigits: 2 }) + ') was recorded successfully under ' + (p.title || 'the selected project') + '.', 'success', { href: 'Project-Detail.html?id=' + encodeURIComponent(p.id) + '#receipts', label: 'View receipt' });
  });
})();
