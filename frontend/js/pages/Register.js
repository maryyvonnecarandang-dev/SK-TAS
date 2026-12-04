(function () {
  var form = document.getElementById('regForm');
  var next = SK.Guard.safeNext(new URLSearchParams(location.search).get('next'));
  if (next) document.getElementById('loginLink').href = 'Login.html?next=' + encodeURIComponent(next);
  var F = ['name', 'username', 'role', 'password', 'confirm'];
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var r = SK.Auth.register({ name: form.elements.name.value, username: form.elements.username.value, role: form.elements.role.value, password: form.elements.password.value, confirm: form.elements.confirm.value });
    F.forEach(function (f) {
      var e = document.getElementById('e-' + f); if (e) e.textContent = (r.errors && r.errors[f]) || '';
      var i = form.elements[f]; if (i && i.style) i.style.borderColor = (r.errors && r.errors[f]) ? '#B3261E' : '#C7CEDD';
    });
    if (!r.ok) { SK.toast('Please fix the highlighted fields.', 'error'); var first = F.filter(function (f) { return r.errors[f]; })[0]; if (first && form.elements[first].focus) form.elements[first].focus(); return; }
    SK.toast('Account created. Redirecting\u2026', 'success');
    setTimeout(function () { location.href = (next && !/^(Officer-|Record-Expense|Generate-Report)/.test(next)) ? next : 'Suggestions.html'; }, 700);
  });
})();
