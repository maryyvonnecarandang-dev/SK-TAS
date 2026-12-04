(function () {
  SK.initPublicHeader();
  var list = document.getElementById('suggList');
  var form = document.getElementById('sForm');
  var LOGIN = { href: 'Login.html?next=Suggestions.html', label: 'Log in' };

  function card(s) {
    return '<article style="background: #FFFFFF; border: 1px solid #E1E5EE; border-radius: 14px; padding: 20px; display: flex; flex-wrap: wrap; gap: 20px; align-items: center">' +
      '<div style="width: 64px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 2px">' +
      '<span style="font-family: \'Space Grotesk\', sans-serif; font-weight: 700; font-size: 28px">' + s.votes + '</span>' +
      '<span style="font-size: 12px; color: #55607A">' + (s.votes === 1 ? 'vote' : 'votes') + '</span></div>' +
      '<div style="flex: 1 1 260px; min-width: 0; display: flex; flex-direction: column; gap: 8px">' +
      '<div style="display: flex; flex-wrap: wrap; align-items: center; gap: 8px">' +
      '<span style="padding: 3px 10px; border-radius: 999px; background: #EEF2FA; color: #34415E; font-size: 12px; font-weight: 600">' + SK.esc(s.category) + '</span>' +
      '<span style="font-size: 13px; color: #55607A">Proposed by ' + SK.esc(s.proposerName) + '</span></div>' +
      '<h2 style="margin: 0; font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 20px; line-height: 1.25">' + SK.esc(s.title) + '</h2>' +
      '<p style="margin: 0; color: #55607A; line-height: 1.5; font-size: 15px">' + SK.esc(s.description) + '</p></div>' +
      '<button type="button" class="vote-btn" data-id="' + SK.esc(s.id) + '" aria-pressed="' + s.voted + '" style="min-height: 44px; min-width: 104px; padding: 0 20px; border-radius: 10px; font-family: inherit; font-size: 15px; font-weight: 600; cursor: pointer; border: 1.5px solid #12306B; background: #FFFFFF; color: #12306B">' + (s.voted ? 'Voted \u2713' : 'Vote') + '</button>' +
      '</article>';
  }
  function render() {
    var items = SK.Suggestions.list();
    list.innerHTML = items.length ? items.map(card).join('') :
      '<div style="background: #FFFFFF; border: 1px dashed #AEB8D0; border-radius: 14px; padding: 40px 24px; text-align: center; display: flex; flex-direction: column; gap: 6px">' +
      '<span style="font-family: \'Space Grotesk\', sans-serif; font-weight: 600; font-size: 22px">No suggestions yet</span>' +
      '<span style="color: #55607A">Be the first to propose a project for your community.</span></div>';
  }
  function renderNotice() {
    var u = SK.Auth.current(), box = document.getElementById('authNotice'), t = document.getElementById('authNoticeText');
    if (SK.Auth.canParticipate()) { box.hidden = true; return; }
    box.hidden = false;
    t.textContent = u ? 'You are signed in as ' + u.role + '. Only registered Youth and Residents can vote or propose projects.' : 'Log in as a registered Youth or Resident to vote and propose projects.';
  }
  function denied(r) {
    var officer = r.code === 'FORBIDDEN';
    SK.toast(officer ? r.error + ' Log in with a Youth or Resident account to continue.' : 'You need to log in as a registered Youth or Resident to do that.', 'info', LOGIN);
  }

  list.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-id]'); if (!b) return;
    var r = SK.Suggestions.vote(b.getAttribute('data-id'));
    if (!r.ok) { if (r.code === 'AUTH_REQUIRED' || r.code === 'FORBIDDEN') denied(r); else { SK.toast(r.error, 'error'); render(); } return; }
    render();
    SK.toast(r.voted ? 'Your vote was recorded.' : 'Your vote was removed.', 'success');
  });

  var fields = ['title', 'category', 'description'];
  function showErrors(errs) {
    fields.forEach(function (f) {
      var el = document.getElementById('e-' + f); if (el) el.textContent = (errs && errs[f]) || '';
      var inp = form.elements[f]; if (inp) inp.classList.toggle('bad', !!(errs && errs[f]));
    });
  }
  var desc = document.getElementById('s-desc');
  desc.addEventListener('input', function () { document.getElementById('c-desc').textContent = desc.value.length + ' / 500'; });

  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var r = SK.Suggestions.submit({ title: form.elements.title.value, category: form.elements.category.value, description: form.elements.description.value });
    if (!r.ok) {
      if (r.code === 'INVALID') { showErrors(r.errors); SK.toast(r.error, 'error'); var first = fields.filter(function (f) { return r.errors[f]; })[0]; if (first) form.elements[first].focus(); }
      else denied(r);
      return;
    }
    showErrors(null); form.reset(); document.getElementById('c-desc').textContent = '0 / 500';
    render();
    SK.toast('Thank you! Your suggestion was submitted.', 'success');
    list.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  window.addEventListener('storage', function () { render(); renderNotice(); });
  render(); renderNotice();
})();
