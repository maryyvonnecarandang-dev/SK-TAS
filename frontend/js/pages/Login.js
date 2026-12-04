(function () {
  var params = new URLSearchParams(location.search);
  var next = SK.Guard.safeNext(params.get('next'));
  var reason = params.get('reason');
  var notice = document.getElementById('loginNotice');
  var errorMsg = document.getElementById('errorMsg');
  var msgs = { login: 'Please log in to continue.', officer: 'That page is for SK officers only. Log in with an officer account.' };
  if (msgs[reason]) { notice.textContent = msgs[reason]; notice.hidden = false; }
  if (next) document.getElementById('regLink').href = 'Register.html?next=' + encodeURIComponent(next);

  // Already signed in as an officer? Go straight to the dashboard.
  if (SK.Auth.isOfficer() && !reason) { location.replace('Officer-Dashboard.html'); return; }

  document.getElementById('loginForm').addEventListener('submit', function (event) {
    event.preventDefault();
    var r = SK.Auth.login(document.getElementById('username').value, document.getElementById('password').value);
    if (!r.ok) { errorMsg.textContent = r.error; errorMsg.style.display = 'block'; return; }
    errorMsg.style.display = 'none';
    var officer = SK.Auth.OFFICER_ROLES.indexOf(r.user.role) >= 0;
    var officerOnly = /^(Officer-|Record-Expense|Generate-Report)/;
    if (officer) {
      // officers continue to the page they were heading to (e.g. a project's details), else the dashboard
      window.location.href = next || 'Officer-Dashboard.html';
    } else {
      window.location.href = (next && !officerOnly.test(next)) ? next : 'Suggestions.html';
    }
  });
})();
