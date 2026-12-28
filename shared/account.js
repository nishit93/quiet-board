// Optional Google sign-in, to carry progress across devices (loaded by shell.js when its menu row is pressed).
// Nobody has to sign in: guests and playing offline work without it, but the Progress page is only for players who are signed in. It is never offered in Kid mode or in a game
// opened from the Kids section. Everything is on one screen: a tick box confirms the player is 18 or older, and until it is ticked the
// button does nothing and nothing is loaded from Google. The tick is not stored or sent anywhere.
(() => {
  const root = new URL('..', document.currentScript.src).href;
  const native = () => { const c = window.Capacitor; return c && typeof c.nativePromise === 'function' && c.isNativePlatform && c.isNativePlatform() ? c : null; };
  const P = () => window.MGProgress;

  let wrap = null;
  function close() {
    if (!wrap) return;
    const w = wrap; wrap = null;
    document.removeEventListener('keydown', onKey, true);
    w.classList.add('leaving');
    setTimeout(() => w.remove(), 250);
  }
  const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };

  // Shows one screen of the sheet. body is our own fixed markup.
  function screen(title, body) {
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'sheet-wrap account';
      wrap.innerHTML = '<div class="sheet-scrim"></div><div class="sheet" role="dialog" aria-modal="true"></div>';
      wrap.querySelector('.sheet-scrim').addEventListener('click', close);
      document.addEventListener('keydown', onKey, true);
      document.body.append(wrap);
      const w = wrap;
      requestAnimationFrame(() => w.classList.add('open'));
    }
    const sheet = wrap.querySelector('.sheet');
    sheet.setAttribute('aria-label', title);
    sheet.innerHTML = `<h2>${title}</h2>${body}<p class="account-note" aria-live="polite"></p><button class="btn ghost sheet-done" type="button">Close</button>`;
    sheet.querySelector('.sheet-done').addEventListener('click', close);
    return sheet;
  }
  const note = text => { const n = wrap && wrap.querySelector('.account-note'); if (n) n.textContent = text; };

  function loadGoogle() {
    if (window.google && google.accounts && google.accounts.id) return Promise.resolve();
    return new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = 'https://accounts.google.com/gsi/client';
      s.onload = () => (window.google && google.accounts && google.accounts.id ? ok() : fail(new Error('google')));
      s.onerror = () => fail(new Error('google'));
      document.head.append(s);
    });
  }

  function signIn() {
    const sheet = screen('Sign in with Google', `<p class="sheet-sub">Your progress will follow you to any device where you sign in. We keep a scrambled code for your account, not your name, email or photo.</p><label class="sheet-row account-age"><input type="checkbox"><span>I am 18 or older</span></label><div class="account-google"></div><p class="account-link"><a href="${root}privacy/index.html">Privacy policy</a></p>`);
    const spot = sheet.querySelector('.account-google'), box = sheet.querySelector('.account-age input'), app = native();
    const b = Object.assign(document.createElement('button'), { className: 'btn', type: 'button', textContent: 'Continue with Google', disabled: true });
    spot.append(b);
    b.addEventListener('click', async () => {
      if (!app || !box.checked) return;
      b.disabled = true;
      note('');
      try { finish((await app.nativePromise('GoogleSignIn', 'signIn', { clientId: MG_CONFIG.google })).credential); }
      catch (err) { if (!/cancel/i.test((err && (err.code || err.message)) || '')) note('Google sign-in did not open. Check your connection and try again.'); }
      b.disabled = !box.checked;
    });
    // On the web Google draws its own button. It takes the place of ours while the box is ticked.
    let google_ = null, loading = false;
    box.addEventListener('change', async () => {
      if (app) { b.disabled = !box.checked; return; }
      if (box.checked && !google_ && !loading) {
        loading = true;
        note('Loading…');
        try {
          await loadGoogle();
          google.accounts.id.initialize({ client_id: MG_CONFIG.google, callback: r => { if (box.checked) finish(r.credential); }, auto_select: false });
          google_ = document.createElement('div');
          spot.append(google_);
          google.accounts.id.renderButton(google_, { type: 'standard', theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 260, locale: window.MGLang ? MGLang.code : 'en' });
          note('');
        } catch { google_ = null; box.checked = false; note('Google sign-in did not open. Check your connection and try again.'); }
        loading = false;
      }
      if (google_) { google_.hidden = !box.checked; b.hidden = box.checked; }
    });
  }

  async function finish(credential) {
    note('Signing in…');
    const r = await P().signInGoogle(credential);
    if (r === 'ok') { P().track('f.signin'); account('You are signed in. Progress from your devices is now combined.'); }
    else note(r === 'offline' ? 'You are offline. Try again when you are connected.' : 'Could not sign you in just now. Please try again.');
  }

  function account(text = '') {
    const sheet = screen('Your account', '<p class="sheet-sub">You are signed in with Google. Your progress is saved to your account as you play.</p><div class="account-acts"><button class="btn ghost" type="button" data-do="out">Sign out</button><button class="btn ghost" type="button" data-do="delete">Delete account</button></div>');
    note(text);
    sheet.querySelector('[data-do="out"]').addEventListener('click', async () => {
      await P().signOut();
      screen('Signed out', '<p class="sheet-sub">Your progress stays in your account. Sign in again at any time to see it.</p>');
    });
    sheet.querySelector('[data-do="delete"]').addEventListener('click', async () => {
      if (!confirm('Delete your account and everything stored online?\n\nThis cannot be undone. The games on this device still remember your scores and levels.')) return;
      try { await P().eraseOnline(); screen('Account deleted', '<p class="sheet-sub">Your account and online data are deleted. The games on this device still remember your scores and levels.</p>'); }
      catch { note('Could not erase just now. Check your connection and try again.'); }
    });
  }

  window.MGAccount = {
    open() {
      return P().signedIn() ? account() : signIn();
    },
  };
})();
