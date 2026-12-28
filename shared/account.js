// Optional Google sign-in, to carry progress across devices (loaded by shell.js when its menu row is pressed).
// Nobody has to sign in: guests, the progress code and playing offline all work without it. It is never offered in Kid mode or in a game
// opened from the Kids section, and an age question comes first, as Google Play asks of apps that children also use. The question does not
// say which answer is needed, the year is not kept, and only the outcome is remembered (on this device).
(() => {
  const ADULT = 18, AGAIN = 30 * 86_400_000;   // years; how long a "not yet" answer stands
  const root = new URL('..', document.currentScript.src).href;
  const get = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const set = (k, v) => { try { localStorage.setItem(k, v); } catch { /* asked again next time */ } };
  const native = () => { const c = window.Capacitor; return c && typeof c.nativePromise === 'function' && c.isNativePlatform && c.isNativePlatform() ? c : null; };
  const P = () => window.MGProgress;

  // 'ok', 'no' or '' (not asked yet, or long enough ago to ask again)
  function gate() {
    const [answer, t] = (get('mg-agegate') || '').split(':');
    if (answer === 'ok') return 'ok';
    return answer === 'no' && Date.now() - Number(t) < AGAIN ? 'no' : '';
  }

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

  function askAge() {
    const sheet = screen('Before you sign in', '<form class="sheet-new"><label>What year were you born?<input inputmode="numeric" maxlength="4" autocomplete="off" placeholder="Year"></label><button class="btn" type="submit">Continue</button></form>');
    const input = sheet.querySelector('input');
    sheet.querySelector('form').addEventListener('submit', e => {
      e.preventDefault();
      const year = Number(input.value), now = new Date().getFullYear();
      if (!/^\d{4}$/.test(input.value.trim()) || year < now - 120 || year > now) { note('Please enter a year, for example 1990.'); return; }
      // Only the year is asked, so someone who may still be a year short counts as not old enough.
      const ok = now - year > ADULT;
      set('mg-agegate', (ok ? 'ok:' : 'no:') + Date.now());
      if (ok) signIn(); else notNow();
    });
    input.focus();
  }

  function notNow() {
    screen('Sign-in is not available', '<p class="sheet-sub">You can keep playing as you do now. Your progress is saved on this device, and a progress code can move it to another one. You will find the code on the Progress page.</p>');
  }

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

  async function signIn() {
    const sheet = screen('Sign in with Google', `<p class="sheet-sub">Your progress will follow you to any device where you sign in. We keep a scrambled code for your account, not your name, email or photo.</p><div class="account-google"></div><p class="account-link"><a href="${root}privacy/index.html">Privacy policy</a></p>`);
    const spot = sheet.querySelector('.account-google'), app = native();
    if (app) {
      const b = Object.assign(document.createElement('button'), { className: 'btn', type: 'button', textContent: 'Continue with Google' });
      b.addEventListener('click', async () => {
        b.disabled = true;
        note('');
        try { finish((await app.nativePromise('GoogleSignIn', 'signIn', { clientId: MG_CONFIG.google })).credential); }
        catch (err) { if (!/cancel/i.test((err && (err.code || err.message)) || '')) note('Google sign-in did not open. Check your connection and try again.'); }
        b.disabled = false;
      });
      spot.append(b);
      return;
    }
    note('Loading…');
    try {
      await loadGoogle();
      if (!spot.isConnected) return;
      google.accounts.id.initialize({ client_id: MG_CONFIG.google, callback: r => finish(r.credential), auto_select: false });
      google.accounts.id.renderButton(spot, { type: 'standard', theme: 'outline', size: 'large', text: 'signin_with', shape: 'pill', width: 260, locale: window.MGLang ? MGLang.code : 'en' });
      note('');
    } catch { note('Google sign-in did not open. Check your connection and try again.'); }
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
      screen('Signed out', '<p class="sheet-sub">Your progress stays on this device and in your account. Sign in again at any time.</p>');
    });
    sheet.querySelector('[data-do="delete"]').addEventListener('click', async () => {
      if (!confirm('Delete your account and everything stored online?\n\nYour progress on this device stays, but it will no longer be backed up. This cannot be undone.')) return;
      try { await P().eraseOnline(); screen('Account deleted', '<p class="sheet-sub">Your account and online data are deleted. Your progress stays on this device.</p>'); }
      catch { note('Could not erase just now. Check your connection and try again.'); }
    });
  }

  window.MGAccount = {
    open() {
      if (P().signedIn()) return account();
      const g = gate();
      return g === 'ok' ? signIn() : g === 'no' ? notNow() : askAge();
    },
  };
})();
