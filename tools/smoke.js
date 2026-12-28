// A complete check of the whole site. Run it before and after every deployment, and read the result in the page
// (or in window.__smoke when driven by a script).
//
// It never trusts a clean browser: the home page and the game pages are also loaded from the saved data of
// someone who played before an update, and with a damaged progress record, because that is where breakages hide.
(async () => {
  const base = new URL('../', location.href).href;
  const params = new URLSearchParams(location.search);
  const lenient = params.has('lenient');   // only require that everything is playable
  const quick = params.has('quick');       // skip the play-throughs
  const results = [];
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const check = (group, name, ok, detail = '') => results.push({ group, name, ok: !!ok, detail: String(detail) });

  // This browser's saved data is put back at the end, whatever happens.
  const snapshot = {};
  for (const k of Object.keys(localStorage)) snapshot[k] = localStorage.getItem(k);
  // Nothing listens on this address, so by default the whole site is tested as if the server were down,
  // and a test can never reach (or create players on) the real server by accident.
  const DEAD_API = 'http://127.0.0.1:9';
  const seed = data => { try { sessionStorage.clear(); } catch {} localStorage.clear(); for (const [k, v] of Object.entries({ 'mg-api': DEAD_API, ...data })) localStorage.setItem(k, v); };
  const restore = () => { try { sessionStorage.clear(); } catch {} localStorage.clear(); for (const [k, v] of Object.entries(snapshot)) localStorage.setItem(k, v); };
  const until = async (fn, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(200); } return false; };
  // Real syncing is tested only against a server we are allowed to talk to: the one named in ?api=, or the live site's own.
  const apiUnderTest = params.has('nosync') ? '' : (params.get('api') || (location.origin === 'https://quietboard.org' ? MG_CONFIG.api : ''));   // ?nosync=1 skips the real-server checks (the server allows only 10 new players an hour from one place)
  let testCode = '';
  const w_note = g => ((g.d.querySelector('.account-note') || {}).textContent || '').trim();   // the message line of the sign-in sheet

  // A player who is signed in with Google (the Progress page is only for them).
  const SIGNED = { 'mg-google': '1', 'mg-player': JSON.stringify({ id: 'a'.repeat(32), token: 'B'.repeat(43) }) };

  // Saved data as it looked before progress tracking existed, and with damaged records.
  const LEGACY = {
    'sudoku-best-easy': '210000', 'hanoi-n': '4', 'hanoi-best-4': '19', 'fifteen-best-4': JSON.stringify({ moves: 62, ms: 90500 }),
    '2048-best': '2200', 'sequence-best': '5', 'klondike-wins': '2', 'recent': '["sudoku","hanoi"]', 'seen-sudoku': '1', 'queens-found-8': '["01234567"]',
  };
  const STATES = {
    'new visitor': {},
    'returning player (saved scores from before progress existed)': LEGACY,
    'player with a saved progress record': {
      ...LEGACY,
      'mg-progress': JSON.stringify({ state: { favourites: { sudoku: { on: true, t: 5 } }, bests: { 'hanoi-best-4': { v: 19, dir: 'min', t: 5 } }, stats: { 'plays-dabc123': 3 }, settings: {}, days: ['2026-10-01'] } }),
    },
    'player whose favourites, lists and history are removed games (card games, Find it)': {
      ...LEGACY, 'recent': '["klondike","golf","hide-and-seek","sudoku"]', 'golf-best': '4', 'klondike-draw': '3', 'seen-golf': '3',
      'mg-taste': JSON.stringify({ klondike: { n: 20, t: Date.now() }, golf: { n: 9, t: Date.now() }, sudoku: { n: 1, t: Date.now() } }),
      'mg-popular': JSON.stringify({ t: Date.now(), order: ['klondike', 'pyramid', 'sudoku'] }),
      'mg-progress': JSON.stringify({ state: { favourites: { golf: { on: true, t: 5 }, klondike: { on: true, t: 6 } }, bests: { 'golf-best': { v: 4, dir: 'min', t: 5 }, 'tripeaks-best': { v: 2, dir: 'min', t: 5 } }, stats: { 'plays-dabc123': 9, 'klondike-wins': 4 }, settings: { 'klondike-draw': { v: '3', t: 5 } }, days: ['2026-12-01'], lists: { l1: { name: 'Cards', games: ['golf', 'klondike', 'hanoi'], on: true, t: 5 }, l2: { name: 'Only cards', games: ['pyramid'], on: true, t: 5 } } } }),
    },
    'player of the ten games removed in December 2026': {
      ...LEGACY, 'recent': '["cages","lights-off","eight-queens","sudoku"]', 'cages-best-5': '61000', 'flood-best-12': '20', 'knight-best-5': '25', 'sky-best-5': '90000', 'futoshiki-best-5': '80000', 'tchouk-solved': '3', 'nonogram-best-8': '70000', 'warehouse-best-2': '40', 'nonogram-n': '8', 'lvdone-lights-off': '["3","5"]',
      'mg-taste': JSON.stringify({ cages: { n: 20, t: Date.now() }, 'colour-flood': { n: 9, t: Date.now() }, sudoku: { n: 1, t: Date.now() } }),
      'mg-popular': JSON.stringify({ t: Date.now(), order: ['nonogram', 'skyscrapers', 'futoshiki', 'sudoku'] }),
      'mg-progress': JSON.stringify({ state: { favourites: { cages: { on: true, t: 5 }, nonogram: { on: true, t: 8 }, tchoukaillon: { on: true, t: 6 }, hanoi: { on: true, t: 7 } }, bests: { 'cages-best-5': { v: 61000, dir: 'min', t: 5 }, 'flood-best-12': { v: 20, dir: 'min', t: 5 }, 'hanoi-best-4': { v: 19, dir: 'min', t: 5 } }, stats: { 'plays-dabc123': 9 }, settings: { 'cages-n': { v: '5', t: 5 } }, days: ['2026-12-01'], lists: { l1: { name: 'Mine', games: ['futoshiki', 'warehouse', 'hanoi'], on: true, t: 5 }, l2: { name: 'All gone', games: ['skyscrapers'], on: true, t: 5 } } } }),
    },
    'damaged progress record': { ...LEGACY, 'mg-progress': '{oops', 'mg-player': 'nonsense', 'mg-device': '' },
    'progress record of the wrong shape': { ...LEGACY, 'mg-progress': JSON.stringify({ state: { favourites: 5, bests: [], days: 'x' } }) },
  };

  async function open(path, wait = 450) {
    const f = document.createElement('iframe');
    f.style.cssText = 'width:375px;height:900px;position:fixed;left:-9999px;top:0;opacity:0';
    f.src = base + path;
    document.body.append(f);
    await new Promise(r => { f.onload = r; setTimeout(r, 8000); });
    await sleep(wait);
    return { d: f.contentDocument, w: f.contentWindow, close: () => f.remove() };
  }
  // Turns every tile of Pipes back to the way it was made (its own turn is in its style), which is a finished network.
  const solvePipes = d => { for (const b of d.querySelectorAll('.p')) { const t = (+(b.querySelector('svg').style.transform.match(/-?\d+/) || [0])[0] / 90) % 4; for (let k = t; k && k < 4; k++) b.click(); } };
  const winText = d => (d.querySelector('.win.show h2') || {}).textContent || '';

  try {
    // 1. Every file the site and the offline cache depend on can be fetched.
    {
      const sw = await (await fetch(base + 'sw.js', { cache: 'no-store' })).text();
      const files = new Set([...sw.matchAll(/'([^']+\.(?:js|css|png|svg|webmanifest))'/g)].map(m => m[1]).filter(p => p !== 'games.js' || true));
      files.add('index.html'); files.add('privacy/');
      for (const g of GAMES) { files.add(`games/${g.id}/`); files.add(`games/${g.id}/game.js`); }
      const bad = [];
      // A few at a time, and a missing file is tried once more: the host sometimes answers 503 when hit by a hundred requests at once.
      const queue = [...files];
      const one = async p => {
        for (let attempt = 0; attempt < 2; attempt++) {
          try { const r = await fetch(base + p, { cache: 'no-store' }); if (r.ok) return; if (attempt) bad.push(`${p} (${r.status})`); } catch { if (attempt) bad.push(`${p} (failed)`); }
          await sleep(600);
        }
      };
      await Promise.all(Array.from({ length: 8 }, async () => { for (let p; (p = queue.shift());) await one(p); }));
      check('Files', `all ${files.size} files load`, !bad.length, bad.join(', '));
      let manifest = null;
      try { manifest = await (await fetch(base + 'manifest.webmanifest', { cache: 'no-store' })).json(); } catch {}
      check('Files', 'app manifest is valid with icons', manifest && manifest.icons && manifest.icons.length >= 3 && manifest.display === 'standalone');
      const iconBad = [];
      for (const i of (manifest && manifest.icons) || []) { const r = await fetch(base + i.src, { cache: 'no-store' }).catch(() => ({ ok: false })); if (!r.ok) iconBad.push(i.src); }
      check('Files', 'every app icon loads', !iconBad.length, iconBad.join(', '));
    }

    // 2. The home page from each kind of starting state.
    for (const [label, data] of Object.entries(STATES)) {
      seed(data);
      const { d, w, close } = await open('', 700);
      // Every game must be reachable from the home page itself (the menu is not counted).
      const reachable = new Set([...d.querySelectorAll('main a[href*="games/"]')].map(a => (a.getAttribute('href').match(/games\/([a-z0-9-]+)\//) || [])[1]).filter(Boolean));
      check('Home page', `${label}: shows all ${GAMES.length} games`, reachable.size === GAMES.length, `${reachable.size} shown`);
      check('Home page', `${label}: has search`, !!d.getElementById('search'));
      if (!lenient) {
        check('Home page', `${label}: progress features are running`, w.MGProgress && !w.MGProgress._stub, `MGProgress is ${typeof w.MGProgress}${w.MGProgress && w.MGProgress._stub ? ' (fallback)' : ''}`);
        const shelves = [...d.querySelectorAll('.shelf[data-shelf]')].map(s => s.dataset.shelf);
        check('Home page', `${label}: one big pick plus a shelf for every section, and no Great for kids shelf`, !!d.querySelector('.hero') && SECTIONS.every(s => shelves.includes(s.id)) && !shelves.includes('kids'), `shelves: ${shelves.join(', ')}`);
        const height = d.documentElement.scrollHeight;
        check('Home page', `${label}: stays a sensible length (under 4.5 phone screens)`, height <= 4.5 * 812, `${height}px tall`);
        if (label.startsWith('returning')) check('Home page', 'the hero continues the last game played', d.querySelector('.hero b') && d.querySelector('.hero b').textContent.trim().startsWith('Sudoku') && /Continue/.test(d.querySelector('.hero-label').textContent));
        if (label === 'new visitor') check('Home page', 'a new visitor gets a pick for today', d.querySelector('.hero-label') && /pick/i.test(d.querySelector('.hero-label').textContent));
      }
      if (!lenient && label.startsWith('returning')) {
        const st = w.MGProgress && w.MGProgress._state();
        check('Home page', 'old scores and settings are picked up', st && st.bests['sudoku-best-easy'] && st.bests['2048-best'] && st.settings['hanoi-n'] && st.bests['fifteen-best-4'], st ? Object.keys(st.bests).join(',') : 'no state');
      }
      close();
    }

    // 3. Home page features (favourites, filters, search).
    if (!lenient) {
      seed({});
      const { d, w, close } = await open('#logic', 700);
      const logic = GAMES.filter(g => g.sec === 'logic');
      check('Home features', 'See all lists a whole section, with a heart on every row', d.querySelectorAll('.item').length === logic.length && d.querySelectorAll('.heart').length === logic.length, `${d.querySelectorAll('.item').length} rows, ${d.querySelectorAll('.heart').length} hearts`);
      check('Home features', 'See all has a way back', !!d.querySelector('.back'));
      d.querySelector('.heart[data-fav="sudoku"]').click(); await sleep(100);
      check('Home features', 'hearting a game remembers it', w.MGProgress.isFav('sudoku'));
      w.location.hash = '#all'; await sleep(300);
      check('Home features', 'the category row then shows Favourites right after All', !!d.querySelector('#cats .cat[data-chip="favs"]'));
      w.location.hash = '#favs'; await sleep(300);
      check('Home features', 'the Favourites list shows it', /Sudoku/.test((d.querySelector('.list') || {}).textContent || ''));
      w.location.hash = '#kids'; await sleep(300);
      check('Home features', 'the Kids list shows every kids game', d.querySelectorAll('.item').length === GAMES.filter(g => g.kids).length);
      w.location.hash = '#math'; await sleep(300);
      check('Home features', 'every section opens its own list', d.querySelectorAll('.item').length === GAMES.filter(g => g.sec === 'math').length);
      w.location.hash = '#all'; await sleep(300);
      const s = d.getElementById('search'); s.value = 'number'; s.dispatchEvent(new Event('input')); await sleep(150);
      check('Home features', 'search finds games', d.querySelectorAll('.item').length >= 3);
      s.value = 'zzzz'; s.dispatchEvent(new Event('input')); await sleep(100);
      check('Home features', 'search says so when nothing matches', !!d.querySelector('.empty'));
      close();
    }

    // 3b. Quiet personalisation: every game has a place on the similarity map, and play shapes the order of the home page.
    if (!lenient) {
      const secOrder = d => [...d.querySelectorAll('.shelf[data-shelf]')].map(e => e.dataset.shelf).filter(id => SECTIONS.some(x => x.id === id));
      seed({});
      const p0 = await open('', 700);
      const T0 = p0.w.MGTaste;
      check('Personalisation', 'every game has a place on the similarity map', !!T0 && GAMES.every(g => Array.isArray(T0.VEC[g.id]) && T0.VEC[g.id].length === T0.DIMS.length), T0 ? GAMES.filter(g => !T0.VEC[g.id]).map(g => g.id).join() : 'similarity.js did not load');
      check('Personalisation', 'a new visitor sees the sections in their usual order', secOrder(p0.d).join() === SECTIONS.map(x => x.id).join(), secOrder(p0.d).join());
      const allShelves = [...p0.d.querySelectorAll('.shelf[data-shelf]')].map(e => e.dataset.shelf);
      check('Personalisation', 'the home page has no Great for kids shelf (the Kids chip and the Kid mode switch cover it)', !allShelves.includes('kids'), allShelves.join());
      const logicNames = [...p0.d.querySelectorAll('.shelf[data-shelf="logic"] .gname')].map(e => e.textContent);
      check('Personalisation', 'a new visitor sees every row in plain alphabetical order, so games for children are not bunched at the start', logicNames.join() === [...logicNames].sort((a, b) => a.localeCompare(b)).join(), logicNames.join());
      const logicKids = [...p0.d.querySelectorAll('.shelf[data-shelf="logic"] .gcard')].map(a => !!a.querySelector('.kidbadge'));
      check('Personalisation', 'children\'s games are spread through the row (not all in the first places)', logicKids.indexOf(true) >= 0 && logicKids.lastIndexOf(true) > logicKids.filter(Boolean).length, logicKids.join());
      p0.close();
      seed({ 'mg-taste': JSON.stringify({ hanoi: { n: 25, t: Date.now() }, '15-puzzle': { n: 6, t: Date.now() } }) });
      const p1 = await open('', 700);
      const order1 = secOrder(p1.d);
      check('Personalisation', 'a player who plays Hanoi a lot sees the sliding section first', order1[0] === 'moves' && order1.length === SECTIONS.length, order1.join());
      const movesCards = [...p1.d.querySelectorAll('.shelf[data-shelf="moves"] .gcard')].map(a => a.getAttribute('href'));
      check('Personalisation', 'and Hanoi leads that section', /hanoi/.test(movesCards[0] || ''), movesCards.slice(0, 3).join());
      check('Personalisation', 'every game is still shown once', p1.d.querySelectorAll('.shelf[data-shelf="moves"] .gcard').length === GAMES.filter(g => g.sec === 'moves').length);
      p1.close();
      for (const bad of ['{oops', '[1,2]', '"x"', JSON.stringify({ hanoi: 'many', sudoku: { n: 'x' }, nothing: { n: 5 } })]) {
        seed({ 'mg-taste': bad });
        const pb = await open('', 600);
        check('Personalisation', 'damaged taste data (' + bad.slice(0, 12) + ') changes nothing and breaks nothing', pb.d.querySelectorAll('.gcard').length >= GAMES.filter(g => g.kids).length && secOrder(pb.d).length === SECTIONS.length);
        pb.close();
      }
      seed({});
      const pg = await open('games/hanoi/', 500);
      pg.d.querySelector('.menu-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      const before = pg.w.localStorage.getItem('mg-taste');
      pg.d.querySelector('.stage').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      const t1 = JSON.parse(pg.w.localStorage.getItem('mg-taste') || '{}');
      check('Personalisation', 'a real tap in a game is remembered, the menu is not', before === null && t1.hanoi && t1.hanoi.n === 1, pg.w.localStorage.getItem('mg-taste'));
      pg.close();
    }

    // 3c. For you tab, side-by-side cards on Home, and the menu never opens the keyboard.
    if (!lenient) {
      seed({});
      const f0 = await open('#foryou', 800);
      check('For you', 'the tab bar has For you in place of Today', !!f0.d.querySelector('.tab[data-tab="foryou"]') && !f0.d.querySelector('.tab[data-tab="today"]'));
      check('For you', 'a new visitor is invited to play a few games first', /Play a few games/.test(f0.d.querySelector('#view').textContent), f0.d.querySelector('#view').textContent.slice(0, 120));
      f0.close();
      seed({ 'mg-taste': JSON.stringify({ hanoi: { n: 30, t: Date.now() } }) });
      const f1 = await open('#foryou', 800);
      const hrefs = [...f1.d.querySelectorAll('#view .item-link')].map(a => a.getAttribute('href'));
      check('For you', 'a Hanoi player is offered close games they have not played, such as the 15-Puzzle, and not Hanoi itself', hrefs.some(h => /15-puzzle/.test(h)) && !hrefs.some(h => /\/hanoi\//.test(h)), hrefs.join());
      check('For you', 'far-away games (memory) stay below the cutoff', !hrefs.some(h => /\/memory\/|digit-span/.test(h)), hrefs.join());
      check('For you', 'each suggestion says what it is like', /Like Tower of Hanoi/.test(f1.d.querySelector('#view').textContent));
      f1.close();
      seed({});
      const hm = await open('', 700);
      const daily = hm.d.querySelector('.duo .daily'), hero = hm.d.querySelector('.duo .hero');
      const rd = daily && daily.getBoundingClientRect(), rh = hero && hero.getBoundingClientRect();
      check('Home', 'puzzle of the day and continue playing sit side by side', !!rd && !!rh && Math.abs(rd.top - rh.top) < 4 && rd.right <= rh.left + 2, rd && rh ? [rd.top, rh.top, rd.right, rh.left].join() : 'missing');
      hm.d.querySelector('.menu-btn').click(); await sleep(400);
      check('Home', 'opening the menu does not focus the search box (no phone keyboard)', hm.d.activeElement && hm.d.activeElement.tagName !== 'INPUT', hm.d.activeElement && hm.d.activeElement.tagName);
      hm.close();
    }

    // 3d. Light and dark toggle in the home header; Kid mode lives in the menu.
    if (!lenient) {
      seed({});
      const th = await open('', 700);
      const rootEl = th.d.documentElement;
      check('Theme', 'the home header has a light/dark toggle and no Kid mode switch', !!th.d.querySelector('header.top .theme-btn') && !th.d.querySelector('header.top .kidswitch') && !!th.d.querySelector('.drawer [data-sw="kid"]'));
      const before = th.w.getComputedStyle(th.d.body).backgroundColor;
      const startDark = th.w.matchMedia('(prefers-color-scheme: dark)').matches;
      th.d.querySelector('.theme-btn').click(); await sleep(250);
      const after = th.w.getComputedStyle(th.d.body).backgroundColor;
      check('Theme', 'tapping it switches the colours and remembers the choice', rootEl.getAttribute('data-theme') === (startDark ? 'light' : 'dark') && th.w.localStorage.getItem('mg-theme') === (startDark ? 'light' : 'dark') && before !== after, before + ' -> ' + after);
      th.d.querySelector('.theme-btn').click(); await sleep(250);
      check('Theme', 'tapping again goes back', th.w.getComputedStyle(th.d.body).backgroundColor === before);
      th.close();
      seed({ 'mg-theme': 'dark' });
      const td = await open('games/peg-solitaire/', 600);
      check('Theme', 'a chosen theme applies to game pages too, from the first paint', td.d.documentElement.getAttribute('data-theme') === 'dark' && /rgb\(1[0-9], 2[0-9], 3[0-9]\)/.test(td.w.getComputedStyle(td.d.body).backgroundColor), td.w.getComputedStyle(td.d.body).backgroundColor);
      td.close();
      seed({ 'mg-theme': 'banana' });
      const tb = await open('', 500);
      check('Theme', 'a damaged theme value is ignored', !tb.d.documentElement.getAttribute('data-theme') && tb.d.querySelectorAll('.gcard').length > 10);
      tb.close();
    }

    // 3e. The About page.
    if (!lenient) {
      seed({});
      const ab = await open('#about', 700);
      const txt = ab.d.querySelector('#view').textContent;
      check('About', 'the About page says what the app is, who we are and why it is free', /What this is/.test(txt) && /Who we are/.test(txt) && /Why it is free/.test(txt) && /no ads/i.test(txt));
      check('About', 'the About page has a way back and hides the search and category row', !!ab.d.querySelector('#view .back') && ab.d.body.dataset.view === 'sub' && ab.d.getElementById('cats').hidden);
      check('About', 'the menu links to it', !!ab.d.querySelector('.drawer a[href$="#about"]'));
      ab.close();
      // The menu closes after a link that stays on the same page (no page load does it for us)
      const mn = await open('', 700);
      for (const [sel, hash] of [['.drawer-about', '#about'], ['.drawer-stats', '#stats'], ['.drawer-favs', '#favs'], ['.drawer-lists', '#lists']]) {
        mn.d.querySelector('.menu-btn').click(); await sleep(250);
        const wasOpen = mn.d.body.classList.contains('drawer-open');
        mn.d.querySelector(sel).click(); await sleep(400);
        check('Menu', 'tapping ' + hash + ' in the menu opens it and closes the menu', wasOpen && !mn.d.body.classList.contains('drawer-open') && mn.w.location.hash === hash, 'open before: ' + wasOpen + ', open after: ' + mn.d.body.classList.contains('drawer-open') + ', hash ' + mn.w.location.hash);
      }
      mn.d.querySelector('.menu-btn').click(); await sleep(250);
      mn.d.querySelector('.drawer-about').click(); await sleep(400);
      check('Menu', 'tapping the link for the page you are already on still closes the menu', !mn.d.body.classList.contains('drawer-open'));
      mn.close();
    }

    // 3f. Surprise me is always in the home header; the streak is on the Progress page only.
    if (!lenient) {
      seed({});
      const hs = await open("", 600);
      check("Home header", "a new visitor sees Surprise me", !!hs.d.querySelector("header.top .sub #surprise"));
      hs.close();
      const today = new Date().toISOString().slice(0, 10);
      seed({ "mg-progress": JSON.stringify({ state: { favourites: {}, bests: {}, stats: { "plays-dabc123": 3 }, settings: {}, days: [today], lists: {} } }) });
      const hp = await open("", 700);
      check("Home header", "a player with a streak still sees Surprise me, and no streak line", !!hp.d.querySelector("header.top .sub #surprise") && !/streak/.test(hp.d.querySelector("header.top").textContent), hp.d.querySelector("header.top").textContent.replace(/s+/g, " "));
      hp.close();
      for (const [k, v] of Object.entries(SIGNED)) localStorage.setItem(k, v);
      const sp = await open("#stats", 1200);
      check("Home header", "the Progress page shows the streak", /streak/i.test(sp.d.querySelector("#view").textContent));
      sp.close();
    }

    // 3g. Languages: English is the default, the choice is remembered, game names and game art stay as they are,
    // and every game's rules, tips and history exist in Hindi (a new game without Hindi text fails here).
    if (!lenient) {
      const DEV = /[ऀ-ॿ]/;
      seed({});
      const en = await open('', 600);
      check('Fonts', 'the fonts come from our own site: no page asks Google for them', ![...en.d.querySelectorAll('link[href*="googleapis"],link[href*="gstatic"]')].length && [...en.d.styleSheets].some(s => /fonts\/fonts\.css/.test(s.href || '') && s.cssRules.length >= 4), [...en.d.styleSheets].map(s => s.href).join());
      check('Languages', 'a new visitor gets English (no language set on the page)', !en.d.documentElement.hasAttribute('data-lang') && !DEV.test(en.d.body.textContent.replace(/हिन्दी/g, '')), en.d.documentElement.getAttribute('data-lang'));
      en.w.document.querySelector('.menu-btn, #menuBtn, [aria-label="Open games menu"]').click(); await sleep(400);
      const row = en.d.querySelector('.lang-row');
      check('Languages', 'the menu has a Language row with English selected', !!row && row.querySelector('[data-lang="en"][aria-pressed="true"]') && !!row.querySelector('[data-lang="hi"]'));
      if (row) row.querySelector('[data-lang="hi"]').click();
      await sleep(900);
      check('Languages', 'choosing हिन्दी is remembered on this device', en.w.localStorage.getItem('mg-lang') === 'hi');
      en.close();

      seed({ 'mg-lang': 'hi' });
      const hi = await open('', 900);
      check('Languages', 'the saved choice is used on the next visit', hi.d.documentElement.getAttribute('lang') === 'hi' && hi.d.documentElement.getAttribute('data-lang') === 'hi');
      const tabs = [...hi.d.querySelectorAll('.tabbar a, .tabbar button, nav a')].map(e => e.textContent.trim()).join(' ');
      check('Languages', 'the tab bar and headings are in Hindi', DEV.test(tabs) && DEV.test(hi.d.querySelector('header.top').textContent), tabs);
      const names = [...hi.d.querySelectorAll('.gname')].map(e => e.textContent.trim());
      check('Languages', 'game names stay in English', names.length > 5 && names.every(n => !DEV.test(n)), names.filter(n => DEV.test(n)).join());
      const reachableHi = new Set([...hi.d.querySelectorAll('main a[href*="games/"]')].map(a => (a.getAttribute('href').match(/games\/([a-z0-9-]+)\//) || [])[1]).filter(Boolean));
      check('Languages', `Hindi home page still shows all ${GAMES.length} games`, reachableHi.size === GAMES.length, `${reachableHi.size} shown`);
      check('Languages', 'Hindi home page has no sideways overflow at phone width', hi.d.documentElement.scrollWidth <= 376, hi.d.documentElement.scrollWidth);
      const pk = hi.w.MGLang && hi.w.MGLang.pack;
      check('Languages', 'the Hindi pack covers every game and section', !!pk && GAMES.every(g => pk.games[g.id] && pk.games[g.id].how && pk.games[g.id].history && pk.games[g.id].origin) && SECTIONS.every(s => pk.sections[s.id]), pk ? GAMES.filter(g => !pk.games[g.id]).map(g => g.id).join() : 'no pack');
      hi.close();

      seed({ 'mg-lang': 'zz' });
      const bad = await open('', 500);
      check('Languages', 'an unknown saved language falls back to English', !bad.d.documentElement.hasAttribute('data-lang'));
      bad.close();

      const missing = [];
      for (const g of GAMES) {
        seed({ 'mg-lang': 'hi', ['seen-' + g.id]: '9' });
        const p = await open(`games/${g.id}/`, 350);
        const how = p.d.querySelector('details.howto');
        const all = how ? [...how.querySelectorAll('h3, p, li')].filter(e => !e.closest('.demo-btn') && !e.querySelector('.demo-btn')) : [];
        const els = all.filter(e => !all.some(o => o !== e && o.contains(e)));
        const want = p.w.MGLang && p.w.MGLang.pack.games[g.id] && p.w.MGLang.pack.games[g.id].how.length;
        const plain = els.filter(e => !DEV.test(e.textContent));
        const hist = p.d.querySelector('#history p');
        const title = (p.d.querySelector('h1') || {}).textContent || '';
        if (!how || els.length !== want || plain.length || !hist || !DEV.test(hist.textContent) || !title.includes(g.name) || DEV.test(title)) missing.push(`${g.id} (${els.length}/${want}${plain.length ? ', English left: ' + plain[0].textContent.slice(0, 30) : ''})`);
        p.close();
      }
      check('Languages', `every game's rules, tips and history are in Hindi, and the name stays English (${GAMES.length} games)`, !missing.length, missing.join('; '));

      seed({ 'mg-lang': 'hi' });
      const cw = await open('games/colour-word/', 600);
      const inkNames = [...cw.d.querySelectorAll('#keys button')].map(b => b.textContent.trim());
      check('Languages', 'Colour Word keeps its English colour names (they are what the game tests)', inkNames.length >= 3 && inkNames.every(n => ['Red', 'Blue', 'Green', 'Yellow'].includes(n)), inkNames.join());
      cw.close();
      const ws = await open('games/word-search/', 600);
      const letters = [...ws.d.querySelectorAll('#grid > *')].map(e => e.textContent.trim()).join('');
      check('Languages', 'Word Search letters and words stay in English', letters.length > 20 && !DEV.test(letters) && !DEV.test([...ws.d.querySelectorAll('#words .ww')].map(e => e.textContent).join('')));
      ws.close();
    }

    // 3h. Anonymous usage counts: counted for a normal player, and never in Kid mode, with Do Not Track, or when switched off.
    if (!lenient) {
      const counted = async (data, path = 'games/pipes/') => {
        seed(data);
        const g = await open(path, 400);
        g.d.querySelector('.p').dispatchEvent(new g.w.PointerEvent('pointerdown', { bubbles: true }));
        await sleep(200);
        const raw = g.w.localStorage.getItem('mg-usage');
        const sharing = g.w.MGProgress.usageSharing();
        g.close();
        let c = {}; try { c = JSON.parse(raw).c; } catch {}
        return { c, sharing };
      };
      const normal = await counted({});
      check('Analytics', 'a normal play is counted per game and level (visit and attempt), with no player or personal detail', Object.keys(normal.c).length === 2 && Object.keys(normal.c).every(k => /^[ps]\.pipes\.[a-z0-9_]+$/.test(k)), JSON.stringify(normal.c));
      const kid = await counted({ 'mg-kidmode': 'on' });
      check('Analytics', 'nothing is counted in Kid mode', !Object.keys(kid.c).length, JSON.stringify(kid.c));
      const kidLink = await counted({}, 'games/pipes/?kids');
      check('Analytics', 'nothing is counted for a game opened from the Kids section', !Object.keys(kidLink.c).length, JSON.stringify(kidLink.c));
      const off = await counted({ 'mg-usage-off': '1' });
      check('Analytics', 'nothing is counted when the player switched sharing off', !Object.keys(off.c).length && off.sharing === false, JSON.stringify(off.c));
      seed({ 'mg-usage': JSON.stringify({ c: { 'p.hanoi.4': 2 }, e: [] }) });
      const sw = await open('', 500);
      sw.w.MGProgress.setUsageSharing(false);
      check('Analytics', 'switching sharing off also clears what was waiting to be sent', !Object.keys(JSON.parse(sw.w.localStorage.getItem('mg-usage')).c).length && sw.w.localStorage.getItem('mg-usage-off') === '1');
      const box = await open('#stats', 900);
      check('Analytics', 'the Progress page links to the About page, and has no sharing switch', !!box.d.querySelector('#view .about-link a[href="#about"]') && !box.d.querySelector('#p-usage'));
      box.close(); sw.close();
      seed({ 'mg-usage': '{oops', 'mg-env-sent': '5' });
      const dmg = await open('games/pipes/', 500);
      dmg.d.querySelector('.p').dispatchEvent(new dmg.w.PointerEvent('pointerdown', { bubbles: true }));
      await sleep(200);
      check('Analytics', 'damaged saved counts are ignored and the game still plays', !!dmg.d.querySelector('.p') && !!JSON.parse(dmg.w.localStorage.getItem('mg-usage')).c, '');
      dmg.close();
    }

    // 3h1. Getting around: a back button on game pages and a home link in the home title (desktop has no swipe-back).
    if (!lenient) {
      seed({});
      const gp = await open('games/hanoi/', 400);
      const bb = gp.d.querySelector('header.top .back-btn');
      check('Navigation', 'game pages have a Back to all games button that leads home', !!bb && bb.getAttribute('aria-label') === 'Back to all games' && new URL(bb.getAttribute('href'), gp.w.location.href).pathname === new URL('../../', gp.w.location.href).pathname, bb ? bb.getAttribute('href') : 'missing');
      const shouldShow = gp.w.matchMedia('(min-width: 640px), (min-width: 560px) and (hover: hover) and (pointer: fine)').matches;
      check('Navigation', 'it shows on wide screens (and from 560px with a mouse), and stays out of the way on a touch phone and in very narrow windows', (gp.w.getComputedStyle(bb).display !== 'none') === shouldShow, gp.w.getComputedStyle(bb).display + ' / expected ' + shouldShow);
      gp.close();
      const hp = await open('#about', 700);
      const hl = hp.d.querySelector('header.top h1 a.home-link');
      check('Navigation', 'the home title is a link', !!hl && hl.getAttribute('href') === '#all');
      if (hl) { hl.click(); await sleep(400); }
      check('Navigation', 'clicking it from the About page returns to the home page', hp.w.location.hash === '#all' && !!hp.d.querySelector('.hero, .shelf'), hp.w.location.hash);
      hp.close();
      for (const hash of ['#stats', '#lists', '#foryou']) {
        const sp = await open(hash, 700);
        const l = sp.d.querySelector('header.top h1 a.home-link');
        if (l) { l.click(); await sleep(300); }
        check('Navigation', 'the home title works from ' + hash, sp.w.location.hash === '#all', sp.w.location.hash);
        sp.close();
      }
    }

    // 3h2. Board cells keep their shape: a page-level style once padded every element named "home", which stretched the cells of a board into tall bars.
    if (!lenient) {
      seed({});
      const cf = await open('games/pipes/', 500);
      const cells = [...cf.d.querySelectorAll('.p')];
      const off = cells.filter(c => { const r = c.getBoundingClientRect(); return !r.width || Math.abs(r.height - r.width) > 3; });
      const padded = cells.filter(c => cf.w.getComputedStyle(c).paddingTop !== '0px');
      check('Board shape', 'Pipes cells are square, with no stray padding', cells.length >= 16 && !off.length && !padded.length, cells.length + ' cells, ' + off.length + ' not square, ' + padded.length + ' padded');
      cf.close();
      const home = await open('', 500);
      check('Board shape', 'the home page still has its own top and bottom space', parseFloat(home.w.getComputedStyle(home.d.querySelector('main.home')).paddingBottom) >= 90);
      home.close();
    }

    // 3j. The global ranking: a new visitor sees the most loved games first; a player's own taste takes over as they play; damaged data is ignored.
    if (!lenient) {
      const firstOf = (d, shelf) => { const a = d.querySelector('.shelf[data-shelf="' + shelf + '"] .gname'); return a ? a.textContent.trim() : ''; };
      const order = ['hanoi', 'sudoku', 'peg-solitaire'];
      seed({ 'mg-popular': JSON.stringify({ t: Date.now(), order }) });
      const gp = await open('', 700);
      check('Global ranking', 'a new visitor sees the most loved game first in its shelf', firstOf(gp.d, 'moves') === 'Tower of Hanoi' && firstOf(gp.d, 'logic') === 'Sudoku', firstOf(gp.d, 'moves') + ' / ' + firstOf(gp.d, 'logic'));
      gp.close();
      seed({ 'mg-popular': JSON.stringify({ t: Date.now(), order }), 'mg-taste': JSON.stringify({ maze: { n: 30, t: Date.now() } }) });
      const pp = await open('', 700);
      check('Global ranking', 'someone who plays a lot gets their own taste first (Maze, not the globally loved Hanoi)', firstOf(pp.d, 'moves') === 'Maze', firstOf(pp.d, 'moves'));
      pp.close();
      for (const bad of ['{oops', '[1,2]', '"x"', JSON.stringify({ t: Date.now(), order: 'sudoku' }), JSON.stringify({ t: Date.now(), order: [1, null, {}, 'not-a-game'] })]) {
        seed({ 'mg-popular': bad });
        const bp = await open('', 600);
        const names = [...bp.d.querySelectorAll('.shelf[data-shelf="logic"] .gname')].map(e => e.textContent.trim());
        check('Global ranking', 'a damaged ranking (' + bad.slice(0, 12) + ') changes nothing and breaks nothing', names.length > 3 && names.join() === [...names].sort((a, b) => a.localeCompare(b)).join(), names.join().slice(0, 80));
        bp.close();
      }
      seed({ 'mg-popular': JSON.stringify({ t: Date.now(), order }) });
      const fy = await open('#foryou', 700);
      check('Global ranking', 'For you offers the most loved games to someone with no taste yet', /Loved by players/.test(fy.d.querySelector('#view').textContent) && fy.d.querySelectorAll('#view .item').length === 3, fy.d.querySelectorAll('#view .item').length);
      fy.close();
      seed({});
      const none = await open('#foryou', 700);
      check('Global ranking', 'without a published ranking, For you keeps its usual invitation', !/Loved by players/.test(none.d.querySelector('#view').textContent));
      none.close();
    }

    // 3k. Attempts (for the solve rate): one puzzle from first move to solved, given up, or left behind; a visit can hold many.
    if (!lenient) {
      const usageOf = w => { try { return JSON.parse(w.localStorage.getItem('mg-usage')); } catch { return null; } };
      const touch = (g, sel) => g.d.querySelector(sel).dispatchEvent(new g.w.PointerEvent('pointerdown', { bubbles: true }));
      seed({});
      const at = await open('games/hanoi/', 400);
      touch(at, '.peg'); touch(at, '.peg'); await sleep(150);
      let u = usageOf(at.w);
      const sKey = Object.keys(u.c).find(k => k.startsWith('s.hanoi.'));
      check('Attempts', 'the first touch of a board starts one attempt (and more touches do not start more)', !!sKey && u.c[sKey] === 1 && !!u.o, JSON.stringify(u));
      touch(at, '#new, #restart'); await sleep(100);
      u = usageOf(at.w);
      check('Attempts', 'New game before solving counts as giving up', Object.keys(u.c).some(k => k.startsWith('a.hanoi.')) && !u.o, JSON.stringify(u));
      touch(at, '.peg'); await sleep(100);
      check('Attempts', 'the next touch starts a fresh attempt', usageOf(at.w).c[sKey] === 2);
      at.close();

      seed({ 'mg-usage': JSON.stringify({ c: {}, e: [], o: { k: 'hanoi.4' } }) });
      const left = await open('games/peg-solitaire/', 400);
      u = usageOf(left.w);
      check('Attempts', 'a puzzle left open when the page closed counts as given up on the next visit', u.c['a.hanoi.4'] === 1 && !u.o, JSON.stringify(u));
      left.close();

      seed({});
      const won = await open('games/hanoi/', 500);
      won.d.querySelector('#size [data-value="3"]').click();
      const pegs = [...won.d.querySelectorAll('.peg')], moves = [];
      (function h(n, a, b, c) { if (!n) return; h(n - 1, a, c, b); moves.push([a, b]); h(n - 1, c, b, a); })(3, 0, 2, 1);
      touch(won, '.peg');
      for (const [a, b] of moves) { pegs[a].click(); pegs[b].click(); }
      await sleep(900);
      u = usageOf(won.w);
      const sk = Object.keys(u.c).filter(k => k.startsWith('s.hanoi.')), wk = Object.keys(u.c).filter(k => k.startsWith('w.hanoi.')), dk = Object.keys(u.c).filter(k => /^d\.hanoi\..+\.\d$/.test(k));
      check('Attempts', 'a solve counts as started and solved, with its time in a coarse bucket, and is never more than started', sk.length === 1 && wk.length === 1 && dk.length === 1 && u.c[wk[0]] <= u.c[sk[0]] && !u.o, JSON.stringify(u.c));
      won.close();

      seed({ 'mg-kidmode': 'on' });
      const kid = await open('games/hanoi/', 400);
      touch(kid, '.peg'); await sleep(100);
      const ku = usageOf(kid.w);
      check('Attempts', 'nothing is counted in Kid mode', !ku || !Object.keys(ku.c).length, JSON.stringify(ku));
      kid.close();
    }

    // 3i. The visitor count: a page view is sent without cookies or stored markers, and never in Kid mode, with sharing off, or by automation.
    if (!lenient) {
      const body = async (data, path = 'games/hanoi/') => { seed({ 'mg-api': 'https://example.invalid', ...data }); const g = await open(path, 300); const b = g.w.MGProgress._visitBody(true); const keys = Object.keys(g.w.localStorage); g.close(); return { b, keys }; };
      const norm = await body({});
      check('Visitors', 'a normal page view carries only the page, a coarse source, time zone, language, device kind and a first-ever flag', !!norm.b && norm.b.p === 'hanoi' && norm.b.src === 'direct' && ['n', 'p', 'src', 'tz', 'lang', 'os', 'device'].every(k => k in norm.b) && Object.keys(norm.b).length === 7, JSON.stringify(norm.b));
      check('Visitors', 'counting stores no new marker on the device (no visitor id or cookie)', !norm.keys.some(k => /visit|uid|visitor|_ga/i.test(k)) && !(await open('', 100).then(p => { const c = p.d.cookie; p.close(); return c; })), norm.keys.join());
      check('Visitors', 'nothing is sent in Kid mode', (await body({ 'mg-kidmode': 'on' })).b === null);
      check('Visitors', 'nothing is sent for a game opened from the Kids section', (await body({}, 'games/hanoi/?kids')).b === null);
      check('Visitors', 'nothing is sent when sharing is off', (await body({ 'mg-usage-off': '1' })).b === null);
      if (['localhost', '127.0.0.1'].includes(location.hostname)) {
        seed({}); localStorage.removeItem('mg-api');
        const g = await open('games/hanoi/', 300); const r = g.w.MGProgress._visitBody(true), syncs = g.w.MGProgress.configured(); g.close();
        check('Saving online', 'a local copy of the site never talks to the real server', !syncs, 'it would sync');
        check('Visitors', 'nothing is sent from a local copy of the site unless a test server is named', r === null, JSON.stringify(r));
      }
      const first = await body({ 'mg-device': 'abc123' });
      check('Visitors', 'a returning device is not flagged as new, a first-ever device is', first.b && first.b.n === 0 && norm.b.n === 1, JSON.stringify([first.b && first.b.n, norm.b && norm.b.n]));
    }

    // 4. Every game page, from a new visitor and from a returning player.
    for (const label of ['new visitor', 'returning player']) {
      seed(label === 'new visitor' ? {} : LEGACY);
      const bad = [];
      for (const g of GAMES) {
        const { d, w, close } = await open(`games/${g.id}/`, 380);
        const problems = [];
        if (!(d.querySelector('h1') && d.querySelector('h1').textContent === g.name)) problems.push('title');
        if (!(w.MG && d.querySelectorAll('.howto h3').length >= 3)) problems.push('how to play');
        if (d.querySelectorAll('main button').length < 3) problems.push('controls');
        if (d.documentElement.scrollWidth > 376) problems.push('too wide for a phone');
        if (!lenient) {
          if (!(w.MGProgress && !w.MGProgress._stub)) problems.push('progress features');
          if (!d.querySelector('.fav-btn')) problems.push('heart');
          if (d.querySelector('#time') || /\bTime\b/.test((d.querySelector('.stats') || { textContent: '' }).textContent)) problems.push('a clock is still shown');
          const hist = d.querySelector('section.history');
          if (!(hist && hist.querySelector('h2') && hist.querySelector('p') && hist.textContent.trim().length > 80)) problems.push('history section');
          if (!d.querySelector('meta[name="description"]') || !d.querySelector('link[rel="canonical"]')) problems.push('description or canonical address');
          try { const ld = JSON.parse(d.querySelector('script[type="application/ld+json"]').textContent); if (!ld['@graph'].some(x => x['@type'] === 'FAQPage') || !ld['@graph'].some(x => x['@type'] === 'VideoGame')) problems.push('structured data'); } catch { problems.push('structured data'); }
        }
        if (!lenient && label === 'new visitor') {
          if (!w.MGTutorial) { const demoBtn = d.querySelector('.demo-btn'); if (demoBtn) demoBtn.click(); await sleep(900); }   // the demo only loads when asked for
          const miss = w.MGTutorial ? w.MGTutorial.missing() : ['tutorial did not load'];
          if (miss.length) problems.push('tutorial points at ' + miss.join(' and '));
          if (g.kids && !(d.querySelector('.sub .kidbadge') && /Ages \d+–\d+/.test(d.querySelector('.sub .kidbadge').textContent))) problems.push('kids badge');
          if (!g.kids && d.querySelector('.sub .kidbadge')) problems.push('kids badge on a game that is not for kids');
        }
        if (problems.length) bad.push(`${g.name}: ${problems.join(', ')}`);
        close();
      }
      check('Game pages', `all ${GAMES.length} games work for a ${label}`, !bad.length, bad.join(' | '));
    }

    // 5. Favourites and scores from inside a game.
    if (!lenient) {
      seed({});
      const a = await open('games/peg-solitaire/', 500);
      const btn = a.d.querySelector('.fav-btn');
      btn.click(); await sleep(100);
      check('Inside a game', 'the heart toggles and remembers', btn.getAttribute('aria-pressed') === 'true' && a.w.MGProgress.isFav('peg-solitaire'));
      a.w.MG.store.set('hanoi-best-5', '40'); a.w.MG.store.set('hanoi-best-5', '33'); a.w.MG.store.set('hanoi-best-5', '45');
      check('Inside a game', 'only the better score is kept', a.w.MGProgress._state().bests['hanoi-best-5'].v === 33);
      a.d.querySelector('.menu-btn').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      check('Inside a game', 'opening the menu does not count as playing', a.w.MGProgress.summary().plays === 0);
      a.d.querySelector('.hole:not(.off)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      check('Inside a game', 'a real tap counts one play', a.w.MGProgress.summary().plays === 1);
      a.close();
      const b = await open('games/peg-solitaire/', 500);
      check('Inside a game', 'it is all still there after reopening', b.w.MGProgress.isFav('peg-solitaire') && b.d.querySelector('.fav-btn').getAttribute('aria-pressed') === 'true');
      b.close();
    }

    // Optional Google sign-in, with Google and the server played by the test.
    if (!lenient) {
      const row = g => g.d.querySelector('.drawer-account'), sheet = g => g.d.querySelector('.sheet-wrap.account .sheet');
      const signIn = async g => { row(g).click(); await until(() => sheet(g), 5000); };
      seed({ 'mg-kidmode': 'on' });
      let g = await open('games/hanoi/', 300);
      check('Sign-in', 'is not offered in Kid mode', !row(g)); g.close();
      seed({});
      g = await open('games/hanoi/?kids', 300);
      check('Sign-in', 'is not offered in a game opened from the Kids section', !row(g)); g.close();
      g = await open('games/hanoi/', 300);
      check('Sign-in', 'is offered in the menu otherwise, and nothing opens by itself', !!row(g) && !sheet(g) && !g.d.querySelector('script[src*="google"]'));
      await signIn(g);
      const tick = g => { const b = sheet(g).querySelector('.account-age input'); b.click(); return b; };
      check('Sign-in', 'is all on one screen, and without the 18+ tick the button is off and nothing is loaded from Google', !!sheet(g).querySelector('.account-age input') && !sheet(g).querySelector('.account-age input').checked && sheet(g).querySelector('.account-google button').disabled && !g.d.querySelector('script[src*="google"]'));
      g.close();

      seed({ 'hanoi-best-5': '40' });
      g = await open('games/hanoi/', 300);
      const calls = [], real = g.w.fetch, id = 'a'.repeat(32), token = 'B'.repeat(43);
      let gone = false;
      g.w.fetch = async (url, o = {}) => {
        const path = String(url).replace(/^https?:\/\/[^/]+/, '');
        if (!path.startsWith('/v1/')) return real.call(g.w, url, o);
        calls.push(o.method + ' ' + path + ' ' + ((o.headers && o.headers.authorization) || ''));
        const reply = (status, body) => new g.w.Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
        if (gone) return reply(401, {});
        if (path === '/v1/google') return JSON.parse(o.body).credential === 'good' ? reply(200, { id, token, state: {} }) : reply(401, {});
        if (path === '/v1/sync') { const st = JSON.parse(o.body).state; st.bests = { ...st.bests, 'hanoi-best-6': { v: 70, dir: 'min', t: 5 } }; return reply(200, { state: st }); }
        return reply(204);
      };
      // Google's own button script is replaced, so the test never talks to Google.
      let callback = null;
      g.w.google = { accounts: { id: { initialize: o => { callback = o.callback; }, renderButton: el => { el.textContent = 'G'; } } } };
      await signIn(g); const box = tick(g); await until(() => callback, 3000);
      const shown = sheet(g).querySelector('.account-google button').hidden; tick(g);
      check('Sign-in', 'taking the tick away takes Google\'s button away too', shown && !box.checked && !sheet(g).querySelector('.account-google button').hidden && sheet(g).querySelector('.account-google button').disabled);
      tick(g);
      check('Sign-in', 'an adult gets the Google button and a link to the privacy policy', !!callback && /privacy/.test((sheet(g).querySelector('a') || {}).href || ''));
      callback({ credential: 'bad' });
      check('Sign-in', 'a refused sign-in says so and changes nothing', await until(() => /Could not sign you in/.test(w_note(g)), 5000) && !g.w.MGProgress.signedIn());
      callback({ credential: 'good' });
      check('Sign-in', 'signing in brings the account progress here and keeps what was on the device', await until(() => g.w.MGProgress.signedIn() && /signed in/i.test(w_note(g)), 5000) && g.w.localStorage.getItem('hanoi-best-6') === '70' && g.w.localStorage.getItem('hanoi-best-5') === '40' && calls.some(c => c === 'POST /v1/sync Bearer ' + id + '.' + token));
      check('Sign-in', 'the menu then shows the account', /Your account/.test(row(g).textContent));
      sheet(g).querySelector('[data-do="out"]').click();
      check('Sign-in', 'signing out keeps the progress on the device and stops saving online', await until(() => !g.w.MGProgress.signedIn() && /Signed out/.test(sheet(g).textContent), 5000) && calls.some(c => c.startsWith('POST /v1/signout')) && g.w.localStorage.getItem('hanoi-best-6') === '70' && !g.w.MGProgress.syncEnabled());
      await g.w.MGProgress.signInGoogle('good');
      gone = true; const before = calls.length; g.w.localStorage.setItem('mg-sync', 'on');
      await g.w.MGProgress.sync();
      check('Sign-in', 'an account deleted on another device is not put back online', !g.w.MGProgress.signedIn() && !g.w.MGProgress.syncEnabled() && !calls.slice(before).some(c => c.startsWith('POST /v1/players')) && g.w.localStorage.getItem('hanoi-best-5') === '40');
      g.close();
    }

    // 6. Saving to a real server and moving progress to another device.
    if (!lenient && apiUnderTest) {
      const authed = code => ({ headers: { authorization: `Bearer ${code}` } });
      seed({ 'mg-api': apiUnderTest, 'mg-usage-off': '1' });   // usage counting is off so test runs never reach the real dashboard
      const a = await open('games/peg-solitaire/', 600);
      a.d.querySelector('.fav-btn').click();
      a.d.querySelector('.hole:not(.off)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      a.w.MG.store.set('hanoi-best-5', '33');
      a.w.MGProgress.createList('Smoke list', 'peg-solitaire');
      const saved = await until(() => a.w.MGProgress.status().status === 'ok' && a.w.MGProgress.status().hasPlayer);
      check('Saving online', 'a first play is saved to the server', saved, `status: ${a.w.MGProgress.status().status}`);
      testCode = a.w.MGProgress.exportCode();
      let server = null;
      try { server = (await (await fetch(`${apiUnderTest}/v1/me`, authed(testCode))).json()).state; } catch {}
      check('Saving online', 'the server holds the favourite and the score', server && server.favourites['peg-solitaire'] && server.favourites['peg-solitaire'].on && server.bests['hanoi-best-5'] && server.bests['hanoi-best-5'].v === 33);
      check('Saving online', 'the server holds the player\'s own game list', server && server.lists && Object.values(server.lists).some(l => l.name === 'Smoke list' && l.on && l.games.includes('peg-solitaire')));
      a.close();

      seed({ 'mg-api': apiUnderTest, 'mg-usage-off': '1' });   // usage counting is off so test runs never reach the real dashboard
      const b = await open('games/sudoku/', 500);
      check('Saving online', 'a wrong or malformed code is refused and changes nothing', (await b.w.MGProgress.useCode('not a code')) === 'invalid' && (await b.w.MGProgress.useCode('0'.repeat(32) + '.' + 'A'.repeat(43))) === 'unknown' && !b.w.MGProgress.status().hasPlayer);
      const joined = await b.w.MGProgress.useCode(testCode);
      check('Saving online', 'a second device can use the progress code', joined === 'ok', `result: ${joined}`);
      check('Saving online', 'the second device gets the game list', b.w.MGProgress.lists().some(l => l.name === 'Smoke list' && l.games.includes('peg-solitaire')));
      check('Saving online', 'the second device gets the favourite and the score', b.w.MGProgress.isFav('peg-solitaire') && b.w.localStorage.getItem('hanoi-best-5') === '33');
      await b.w.MGProgress.eraseOnline();
      const after = await fetch(`${apiUnderTest}/v1/me`, authed(testCode)).then(r => r.status).catch(() => 0);
      check('Saving online', 'erasing online data really erases it and stops syncing', after === 401 && !b.w.MGProgress.status().hasPlayer && !b.w.MGProgress.syncEnabled(), `server answered ${after}`);
      check('Saving online', 'progress stays on the device after erasing', b.w.MGProgress.isFav('peg-solitaire'));
      b.close();
      testCode = '';
    }
    if (!lenient) {
      // With the server unreachable, the site must carry on and keep everything on the device.
      seed({});
      const c = await open('games/peg-solitaire/', 500);
      c.d.querySelector('.fav-btn').click();
      c.d.querySelector('.hole:not(.off)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await sleep(2500);
      check('Saving online', 'with the server unreachable, everything still works and is kept on the device', c.w.MGProgress.isFav('peg-solitaire') && c.w.MGProgress.summary().plays === 1 && ['error', 'offline', 'idle'].includes(c.w.MGProgress.status().status), `status: ${c.w.MGProgress.status().status}`);
      c.close();
    }

    // 7. Play some games to a win.
    if (!quick) {
      seed({});
      const play = async (name, path, fn) => {
        try { const g = await open(path, 500); const text = await fn(g.d, g.w); check('Play-throughs', `${name} can be won`, text, text || 'no win screen'); g.close(); }
        catch (err) { check('Play-throughs', `${name} can be won`, false, err.message); }
      };
      await play('Tower of Hanoi', 'games/hanoi/', async d => {
        d.querySelector('#size [data-value="3"]').click();
        const pegs = [...d.querySelectorAll('.peg')], moves = [];
        (function h(n, a, b, c) { if (!n) return; h(n - 1, a, c, b); moves.push([a, b]); h(n - 1, c, b, a); })(3, 0, 2, 1);
        for (const [a, b] of moves) { pegs[a].click(); pegs[b].click(); }
        await sleep(900); return winText(d);
      });
      await play('Schulte Table', 'games/schulte-table/', async d => {
        d.querySelector('#size [data-value="3"]').click();
        const B = [...d.querySelectorAll('.sn')];
        for (let v = 1; v <= 9; v++) B.find(b => +b.textContent === v).click();
        await sleep(800); return winText(d);
      });
      await play('Shinkei-suijaku', 'games/memory/', async d => {
        const C = [...d.querySelectorAll('.card-m')], groups = {};
        C.forEach((c, i) => { (groups[c.querySelector('.front').textContent] ||= []).push(i); });
        for (const [x, y] of Object.values(groups)) { C[x].click(); C[y].click(); }
        await sleep(1200); return winText(d);
      });
      await play('Pipes', 'games/pipes/', async (d, w2) => {
        d.querySelector('#size [data-value="4"]').click();
        solvePipes(d);
        await sleep(1700);
        if (!lenient) check('Tutorial', 'winning a level retires the tutorial for that game', w2.localStorage.getItem('tut-done-pipes') === '1');
        if (!lenient) check('Rewards', 'a win shows the celebration and offers the next size', d.querySelector('.win.celebrate .badge') && d.querySelector('.win .next') && !d.querySelector('.win .next').hidden && /6/.test(d.querySelector('.win .next').textContent), (d.querySelector('.win') || {}).className);
        return winText(d);
      });
      await play('15-Puzzle (and its score is saved)', 'games/15-puzzle/', async (d, w) => {
        d.querySelector('[data-size="3"]').click(); await sleep(100);
        const step = (d.getElementById('board').clientWidth - 16 - 12) / 3 + 6;
        const read = () => { const c = Array(9).fill(0); d.querySelectorAll('.tile').forEach(t => { const m = t.style.transform.match(/translate\(([\d.]+)px, ([\d.]+)px\)/); c[Math.round((m[2] - 8) / step) * 3 + Math.round((m[1] - 8) / step)] = +t.textContent; }); return c; };
        const start = read(), goal = '1,2,3,4,5,6,7,8,0', prev = new Map([[start.join(), null]]);
        let layer = [start], found = null;
        while (layer.length && !found) {
          const next = [];
          for (const s of layer) {
            const g = s.indexOf(0), r = Math.floor(g / 3), c = g % 3;
            for (const p of [r > 0 ? g - 3 : -1, r < 2 ? g + 3 : -1, c > 0 ? g - 1 : -1, c < 2 ? g + 1 : -1]) {
              if (p < 0) continue;
              const t = s.slice(); [t[g], t[p]] = [t[p], t[g]];
              const k = t.join(); if (prev.has(k)) continue;
              prev.set(k, [s.join(), s[p]]);
              if (k === goal) { found = k; break; }
              next.push(t);
            }
            if (found) break;
          }
          layer = next;
        }
        const path = []; for (let k = found; prev.get(k);) { const [p, tile] = prev.get(k); path.unshift(tile); k = p; }
        for (const v of path) [...d.querySelectorAll('.tile')].find(t => +t.textContent === v).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        await sleep(1200);
        const saved = JSON.parse(w.localStorage.getItem('fifteen-best-3') || 'null');
        return d.querySelector('.win.show') && saved && saved.moves === path.length && w.MGProgress._state().bests['fifteen-best-3'] ? 'Well done' : '';
      });
    }

    // 8. Newer behaviour: levels, the how-to box, coming back with Back.
    if (!lenient) {
      const pressed = d => { const b = d.querySelector('#size button[aria-pressed="true"], #level button[aria-pressed="true"]'); return b ? b.dataset.value : null; };
      seed({ 'hanoi-n': '3', 'hanoi-best-3': '7', 'hanoi-best-4': '15' });
      const h = await open('games/hanoi/', 500);
      check('Levels', 'a game opens one level above the highest one won (3 and 4 won, so 5)', pressed(h.d) === '5', 'on level ' + pressed(h.d));
      h.close();
      seed({ 'hanoi-n': '3', 'hanoi-best-3': '7' });
      const hk = await open('games/hanoi/?kids', 500);
      check('Levels', 'from the Kids section it still starts on the easiest level', pressed(hk.d) === '3', 'on level ' + pressed(hk.d));
      hk.close();
      seed({ 'hanoi-best-7': '127' });
      const ht = await open('games/hanoi/', 500);
      check('Levels', 'after the hardest level it stays on the hardest', pressed(ht.d) === '7', 'on level ' + pressed(ht.d));
      ht.close();
      seed({ 'sudoku-best-mini': '100000' });
      const su = await open('games/sudoku/', 500);
      check('Levels', 'a game with named levels moves on too (mini won, so easy)', pressed(su.d) === 'easy', 'on level ' + pressed(su.d));
      su.close();
      seed({ 'fifteen-best-3': JSON.stringify({ moves: 20, ms: 30000 }) });
      const fp = await open('games/15-puzzle/', 500);
      const fpOn = fp.d.querySelector('.seg [aria-pressed="true"]');
      check('Levels', '15-Puzzle moves on after a 3x3 win (to 4x4)', fpOn && fpOn.dataset.size === '4', fpOn ? fpOn.dataset.size : 'none pressed');
      fp.close();
      seed({ 'lvdone-cryptogram': '["medium"]' });
      const lo = await open('games/cryptogram/', 500);
      check('Levels', 'a game without saved scores remembers wins too (Medium won, so Hard)', pressed(lo.d) === 'hard', 'on level ' + pressed(lo.d));
      lo.close();

      seed({});
      const seen = [];
      for (let i = 0; i < 3; i++) { const g = await open('games/peg-solitaire/', 300); seen.push(g.d.querySelector('.howto').open); g.close(); }
      check('How to play', 'open on the first two visits, folded from the third', seen.join() === 'true,true,false', seen.join());
      const g3 = await open('games/peg-solitaire/', 300);
      g3.d.querySelector('.help-btn').click();
      check('How to play', 'the ? button opens it again', g3.d.querySelector('.howto').open);
      g3.close();

      seed({});
      const home = await open('', 600);
      const game = await open('games/peg-solitaire/', 500);
      game.d.querySelector('.fav-btn').click();
      await sleep(400);
      check('Back button', 'a favourite chosen on a game page shows on the open home page without a refresh', !!home.d.querySelector('#cats .cat[data-chip="favs"]'));
      home.w.localStorage.setItem('recent', '["peg-solitaire"]');
      home.w.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      await sleep(200);
      check('Back button', 'a page restored by Back redraws with current data', /Peg Solitaire/.test((home.d.querySelector('.hero b') || {}).textContent || ''));
      game.close(); home.close();
    }

    // 9. Kids badge and kid mode, game lists, focus while playing, and the gesture tutorial.
    if (!lenient) {
      const nonKidLinks = d => [...d.querySelectorAll('#view a[href*="games/"]')].map(a => (a.getAttribute('href').match(/games\/([a-z0-9-]+)\//) || [])[1]).filter(id => id && !GAMES.find(g => g.id === id).kids);

      seed({});
      let h = await open('', 700);
      const kl = await open('#kids', 700);
      check('Kids badge', 'every game on the Kids page has a badge with its ages, and no star is used', kl.d.querySelectorAll('#view .item .kidbadge').length === GAMES.filter(g => g.kids).length && !/★/.test(kl.d.body.textContent));
      kl.close();
      h.w.location.hash = '#kids'; await sleep(300);
      check('Kids badge', 'the kids list shows the age range on every row', [...h.d.querySelectorAll('.item')].every(r => /Ages \d+–\d+/.test(r.textContent)) && h.d.querySelectorAll('.item').length === GAMES.filter(g => g.kids).length);
      h.close();

      seed({ 'mg-kidmode': 'on' });
      h = await open('', 700);
      check('Kid mode', 'when on, the home page offers only games for children', nonKidLinks(h.d).length === 0 && h.d.querySelectorAll('.gcard').length > 10 && h.d.body.classList.contains('kidmode'), nonKidLinks(h.d).join());
      check('Kid mode', 'the menu lists only games for children too', [...h.d.querySelectorAll('.drawer-item')].every(a => GAMES.find(g => a.getAttribute('href').includes('/' + g.id + '/')).kids));
      const sInput = h.d.getElementById('search'); sInput.value = 'sudoku'; sInput.dispatchEvent(new Event('input')); await sleep(100);
      const found1 = h.d.querySelectorAll('.item').length;
      sInput.value = 'pentominoes'; sInput.dispatchEvent(new Event('input')); await sleep(100);
      check('Kid mode', 'search finds children\'s games but not the others', found1 === 1 && !!h.d.querySelector('.empty'));
      sInput.value = ''; sInput.dispatchEvent(new Event('input'));
      h.d.querySelector('[data-sw="kid"]').click(); await sleep(500);
      check('Kid mode', 'switching it off brings every game back', !h.d.body.classList.contains('kidmode') && h.w.localStorage.getItem('mg-kidmode') === 'off' && nonKidLinks(h.d).length > 0);
      h.close();

      seed({ 'mg-kidmode': 'on', 'hanoi-best-3': '7', 'hanoi-best-4': '15' });
      const kh = await open('games/hanoi/', 500);
      const kOn = kh.d.querySelector('#size button[aria-pressed="true"]');
      check('Kid mode', 'a kids game starts on its easiest level', kOn && kOn.dataset.value === '3', kOn && kOn.dataset.value);
      kh.close();
      const kn = await open('games/pentominoes/', 500);
      check('Kid mode', 'a game for older players says so and offers a way back', !!kn.d.querySelector('.kidbar a') && !!kn.d.querySelector('.kidbar button'));
      kn.d.querySelector('.kidbar button').click();
      check('Kid mode', 'Play anyway dismisses the notice', !kn.d.querySelector('.kidbar'));
      kn.close();

      // Game lists
      seed({});
      const g1 = await open('games/peg-solitaire/', 500);
      g1.d.querySelector('.list-btn').click(); await sleep(400);
      const sheetRows0 = g1.d.querySelectorAll('.sheet-row').length;
      const nameInput = g1.d.querySelector('.sheet-new input'); nameInput.value = '  Train <b>rides</b> '; g1.d.querySelector('.sheet-new').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); await sleep(200);
      const made = g1.w.MGProgress.lists();
      check('Game lists', 'a game can be saved to a new list from its page, and a list name is kept as plain text', sheetRows0 === 1 && made.length === 1 && made[0].games.join() === 'peg-solitaire' && !/[<>]/.test(made[0].name), JSON.stringify(made));
      const emptyName = g1.d.querySelector('.sheet-new input'); emptyName.value = '   '; g1.d.querySelector('.sheet-new').dispatchEvent(new Event('submit', { cancelable: true, bubbles: true })); await sleep(100);
      check('Game lists', 'a blank name makes no list', g1.w.MGProgress.lists().length === 1);
      g1.d.querySelectorAll('.sheet-row input')[0].click(); await sleep(100);
      check('Game lists', 'Favourites is one of the lists in the sheet', g1.w.MGProgress.isFav('peg-solitaire'));
      g1.close();

      const listId = made[0].id;
      h = await open('', 700);
      check('Game lists', 'the category row shows All, then Favourites and the list, before the sections', (() => { const hs = [...h.d.querySelectorAll('#cats .cat')].map(c => c.getAttribute('href')); return hs[0] === '#all' && hs[1] === '#favs' && hs[2] === '#l-' + listId && hs[hs.length - 1] === '#kids'; })());
      h.w.location.hash = '#lists'; await sleep(400);
      check('Game lists', 'Your lists shows Favourites and the new list', h.d.querySelectorAll('.item').length === 2 && !!h.d.querySelector('[data-newlist]'));
      h.w.location.hash = '#l-' + listId; await sleep(400);
      check('Game lists', 'opening a list shows its games, with a way to remove them', h.d.querySelectorAll('.item').length === 1 && !!h.d.querySelector('[data-remove]') && !!h.d.querySelector('[data-act="rename-list"]'));
      h.d.querySelector('[data-remove]').click(); await sleep(300);
      check('Game lists', 'removing a game from a list works', h.w.MGProgress.lists()[0].games.length === 0 && !!h.d.querySelector('.empty'));
      h.w.MGProgress.setInList(listId, 'sudoku', true);
      h.w.MGProgress.renameList(listId, 'Evening');
      check('Game lists', 'a list can be renamed and added to', h.w.MGProgress.lists()[0].name === 'Evening' && h.w.MGProgress.lists()[0].games.join() === 'sudoku');
      h.w.MGProgress.deleteList(listId); await sleep(200);
      const tomb = h.w.MGProgress._state().lists[listId];
      check('Game lists', 'deleting a list removes it everywhere but leaves a marker so the delete reaches other devices', h.w.MGProgress.lists().length === 0 && tomb && tomb.on === false);
      h.close();

      // Focus while playing: starts with the first real change to the board, not with a plain tap
      seed({});
      const f1 = await open('games/peg-solitaire/', 500);
      f1.d.querySelector('.hole:not(.off)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await sleep(1500);
      check('Focus', 'a plain tap does not start it', !f1.d.body.classList.contains('focus') && !f1.d.body.classList.contains('focus-in'));
      f1.d.querySelector('.stage').append(f1.d.createElement('i')); await sleep(2400);
      const handle = f1.d.querySelector('.focus-handle:not(.focus-fav):not(.focus-list)');
      check('Focus', 'the first change to the board starts it: header, rules and links step aside', f1.d.body.classList.contains('focus') && handle && f1.w.getComputedStyle(f1.d.querySelector('.focus-dock')).display !== 'none' && f1.w.getComputedStyle(f1.d.querySelector('.howto')).visibility === 'hidden' && f1.w.getComputedStyle(f1.d.querySelector('.more')).visibility === 'hidden');
      const favB = f1.d.querySelector('.focus-fav'), listB = f1.d.querySelector('.focus-list');
      check('Focus', 'the heart and list buttons stay within reach', !!favB && !!listB);
      favB.click(); await sleep(150);
      check('Focus', 'the heart works while focused', f1.w.MGProgress.isFav('peg-solitaire') && favB.getAttribute('aria-pressed') === 'true');
      listB.click(); await sleep(400);
      check('Focus', 'the list button opens the save sheet', !!f1.d.querySelector('.sheet-wrap .sheet'));
      f1.d.querySelector('.sheet-done').click(); await sleep(400);
      handle.click(); await sleep(300);
      check('Focus', 'the handle brings everything back', !f1.d.body.classList.contains('focus') && f1.w.getComputedStyle(f1.d.querySelector('.howto')).visibility !== 'hidden');
      f1.close();
      seed({ 'mg-focus': 'off' });
      const f2 = await open('games/peg-solitaire/', 500);
      f2.d.querySelector('.hole:not(.off)').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); f2.d.querySelector('.stage').append(f2.d.createElement('i')); await sleep(1500);
      check('Focus', 'it can be turned off in the menu', !f2.d.body.classList.contains('focus'));
      f2.close();

      // Gesture tutorial: only when asked for
      seed({});
      const t1 = await open('games/hanoi/', 1700);
      check('Tutorial', 'a new player is not interrupted by the demo on arrival', !t1.d.querySelector('.coach'));
      t1.d.querySelector('.demo-btn').click(); await sleep(500);
      check('Tutorial', 'the demo button plays it', !!t1.d.querySelector('.coach .coach-text') && /peg/i.test(t1.d.querySelector('.coach-text').textContent));
      const stepsBefore = t1.d.querySelectorAll('.coach-steps b').length;
      t1.d.querySelector('.coach-next').click(); await sleep(150);
      check('Tutorial', 'Next moves through the steps', stepsBefore >= 2 && t1.d.querySelector('.coach-steps b.on') === t1.d.querySelectorAll('.coach-steps b')[1]);
      t1.d.querySelector('.peg').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await sleep(600);
      check('Tutorial', 'touching the board makes the demo step aside', !t1.d.querySelector('.coach'));
      t1.close();
    }

    // 10. Folded menu, stats page, puzzle of the day, and the new games.
    if (!lenient) {
      // the menu keeps categories folded, except the one being played
      seed({});
      let m = await open('games/sudoku/', 400);
      const groups = [...m.d.querySelectorAll('.drawer-group')];
      check('Menu', 'categories are folded groups, and only the current game\'s category is open', groups.length === SECTIONS.length && groups.filter(g => g.open).length === 1 && groups.find(g => g.open).querySelector('.drawer-item.current'));
      const ms = m.d.querySelector('.drawer-search'); ms.value = 'tower'; ms.dispatchEvent(new m.w.Event('input')); await sleep(100);
      const found = groups.filter(g => !g.hidden);
      check('Menu', 'searching opens the group that holds the match and hides the rest', found.length === 1 && found[0].open && found[0].querySelector('.drawer-item:not([hidden])').textContent.includes('Hanoi'));
      ms.value = ''; ms.dispatchEvent(new m.w.Event('input')); await sleep(100);
      check('Menu', 'clearing the search folds them again', groups.filter(g => g.open).length === 1 && groups.every(g => !g.hidden));
      m.close();

      // stats page
      seed({ ...LEGACY, ...SIGNED, 'mg-progress': JSON.stringify({ state: { favourites: {}, bests: { 'sudoku-best-easy': { v: 210000, dir: 'min', t: 5 }, 'hanoi-best-4': { v: 19, dir: 'min', t: 5 }, '2048-best': { v: 2200, dir: 'max', t: 5 } }, stats: { 'plays-dabc123': 3, 'pento-solved': 2, 'klondike-wins': 7, 'freecells-wins': 7 }, settings: {}, days: ['2026-10-01', '2026-10-02', '2026-10-03', '2026-10-07'] } }) });
      let h = await open('', 700);
      h.w.location.hash = '#stats'; await until(() => h.d.querySelector('.st-num'), 10000);
      const tiles = [...h.d.querySelectorAll('.st-num')].map(b => b.textContent);
      check('Stats', 'the stats page shows streak, longest streak, days played and games played', tiles.length >= 4 && tiles[1] === '3' && tiles[2] === '4', tiles.join());
      check('Stats', 'it opens with the streak as one big number', !!h.d.querySelector('.st-big .st-num'));
      check('Stats', 'it shows a calendar of recent days', !!h.d.querySelector('.cal') && h.d.querySelectorAll('.cal i').length > 90);
      const text = h.d.getElementById('view').textContent;
      check('Stats', 'best results are shown in plain words: a time, moves, a score and wins', /Sudoku/.test(text) && /3:30/.test(text) && /19 moves/.test(text) && /2200/.test(text) && /Pentominoes/.test(text) && /Won\s*2/.test(text), text.slice(0, 900));
      check('Stats', 'games that were removed do not show up', !/Klondike|Free Cells|Won\s*7|undefined/.test(text), text.slice(0, 900));
      h.close();
      seed({ ...SIGNED });
      h = await open('#stats', 900);
      await until(() => /Finish a puzzle/.test(h.d.getElementById('view').textContent), 10000);
      check('Stats', 'with nothing played, it says so kindly instead of showing a blank page', /Finish a puzzle/.test(h.d.getElementById('view').textContent));
      h.close();

      // The Progress page is for players who are signed in: everybody else sees one message and one button.
      const seen = h => h.d.getElementById('view').textContent.replace(/\s+/g, ' ');
      seed({});
      h = await open('#stats', 700);
      check('Progress page', 'a new visitor sees only the way to sign in, and no numbers', !!h.d.querySelector('#view [data-act="account"]') && /See your progress/.test(seen(h)) && !/is safe/.test(seen(h)) && !h.d.querySelector('.st-num, .cal'), seen(h));
      check('Progress page', 'backup and progress codes are gone from it', !/backup|back up|code|on this device/i.test(seen(h)) && !h.d.getElementById('progress'), seen(h));
      h.d.querySelector('#view [data-act="account"]').click();
      check('Progress page', 'its button opens the sign-in screen with the 18+ tick box', await until(() => h.d.querySelector('.sheet-wrap.account .account-age input'), 8000));
      h.close();
      const PLAYED = { 'hanoi-best-4': '19', 'mg-progress': JSON.stringify({ state: { favourites: {}, bests: { 'hanoi-best-4': { v: 19, dir: 'min', t: 5 } }, stats: { 'plays-dabc123': 3 }, settings: {}, days: ['2026-10-01', '2026-10-02'], lists: {} } }) };
      seed({ 'hanoi-best-4': '19' });
      h = await open('#stats', 700);
      check('Progress page', 'so is a player who only has scores from long ago', /is safe/.test(seen(h)), seen(h));
      h.close();
      seed(PLAYED);
      h = await open('#stats', 700);
      check('Progress page', 'a player from before this change is told that nothing is lost', /is safe/.test(seen(h)) && !h.d.querySelector('.st-num'), seen(h));
      h.w.fetch = async (url, o = {}) => new h.w.Response(JSON.stringify(String(url).includes('/v1/google') ? { id: 'a'.repeat(32), token: 'B'.repeat(43), state: {} } : String(url).includes('/v1/sync') ? { state: JSON.parse(o.body).state } : {}), { status: 200, headers: { 'content-type': 'application/json' } });
      await h.w.MGProgress.signInGoogle('good');
      check('Progress page', 'signing in fills the page at once, with what was played before', await until(() => h.d.querySelector('.st-num') && /19 moves/.test(seen(h)), 10000), seen(h));
      check('Progress page', 'it then says where progress is kept and links to the account', /Saved to your account/.test(seen(h)) && /Your account/.test((h.d.querySelector('#view [data-act="account"]') || {}).textContent || ''), seen(h));
      await h.w.MGProgress.signOut();
      check('Progress page', 'signing out goes back to the sign-in message, and the games keep their scores', await until(() => /See your progress/.test(seen(h)), 5000) && !h.d.querySelector('.st-num') && h.w.localStorage.getItem('hanoi-best-4') === '19', seen(h));
      h.close();
      seed({ ...PLAYED, 'mg-kidmode': 'on' });
      h = await open('#stats', 700);
      check('Progress page', 'Kid mode has no Progress tab or menu link, and never offers sign-in there', h.w.getComputedStyle(h.d.querySelector('.tab[data-tab="stats"]')).display === 'none' && !h.d.querySelector('.drawer-stats') && !h.d.querySelector('#view [data-act="account"]') && !h.d.querySelector('.st-num'), seen(h));
      h.close();
      // Players who are not signed in can still erase their copy online, from the privacy page.
      seed({ ...PLAYED, 'mg-player': SIGNED['mg-player'] });
      h = await open('privacy/', 500);
      const sent = []; h.w.confirm = () => true;
      h.w.fetch = async (url, o = {}) => { sent.push(o.method + ' ' + url + ' ' + o.headers.authorization); return new h.w.Response(null, { status: sent.length === 1 ? 500 : 204 }); };
      h.d.getElementById('erase').click();
      check('Privacy page', 'when erasing fails it says so and keeps the key, so it can be tried again', await until(() => /Could not erase/.test(h.d.getElementById('erase-note').textContent), 8000) && !!h.w.localStorage.getItem('mg-player'), sent.join());
      h.d.getElementById('erase').click();
      check('Privacy page', 'anyone can erase their online data there, and the games keep their scores', await until(() => /is erased/.test(h.d.getElementById('erase-note').textContent), 8000) && sent[1] === 'DELETE ' + DEAD_API + '/v1/me Bearer ' + 'a'.repeat(32) + '.' + 'B'.repeat(43) && !h.w.localStorage.getItem('mg-player') && h.w.localStorage.getItem('mg-sync') === 'off' && h.w.localStorage.getItem('hanoi-best-4') === '19', sent.join());
      h.close();

      // puzzle of the day
      const today = dailyDate();
      seed({});
      h = await open('', 700);
      const strip = h.d.querySelector('.daily');
      check('Puzzle of the day', 'the home page offers today\'s puzzle, with a link that carries the date', strip && strip.getAttribute('href').endsWith('?daily=' + today), strip && strip.getAttribute('href'));
      const pickId = (strip.getAttribute('href').match(/games\/([a-z0-9-]+)\//) || [])[1];
      check('Puzzle of the day', 'the menu links to it as well', !!h.d.querySelector('.drawer-daily') && h.d.querySelector('.drawer-daily').getAttribute('href').includes('?daily=' + today));
      h.close();
      seed({ 'mg-kidmode': 'on' });
      h = await open('', 700);
      const kidPick = (h.d.querySelector('.daily').getAttribute('href').match(/games\/([a-z0-9-]+)\//) || [])[1];
      check('Puzzle of the day', 'in kid mode the puzzle is always a game for children', !!GAMES.find(g => g.id === kidPick && g.kids), kidPick);
      h.close();

      const sig = async path => { const f = await open(path, 450); const out = f.d.querySelector('.stage, .board').innerHTML.replace(/\s+/g, ' '); f.close(); return out; };
      seed({ 'pipes-n': '4' });
      const d1 = await sig('games/pipes/?daily=' + today), d2 = await sig('games/pipes/?daily=' + today), p1 = await sig('games/pipes/'), p2 = await sig('games/pipes/'), p3 = await sig('games/pipes/'), p4 = await sig('games/pipes/');
      // a small board can repeat by chance, so four plain games must not all be the same
      check('Puzzle of the day', 'everyone gets the same puzzle on the same day, and normal games stay random', d1 === d2 && new Set([p1, p2, p3, p4]).size > 1);
      check('Puzzle of the day', 'it is played on its own level, and the player\'s own saved level is untouched', d1.split('<svg').length - 1 === 36 && localStorage.getItem('pipes-n') === '4', localStorage.getItem('pipes-n'));
      seed({});
      const oldPage = await open('games/pipes/?daily=2001-01-01', 450);
      check('Puzzle of the day', 'a daily link for another day is ignored (a normal game opens)', !oldPage.d.querySelector('.dailybar'));
      oldPage.close();

      // play today's puzzle to the end (a 6x6 Pipes)
      seed({});
      const dp = await open('games/pipes/?daily=' + today, 600);
      check('Puzzle of the day', 'the page says it is the puzzle of the day', !!dp.d.querySelector('.dailybar') && /Puzzle of the day/.test(dp.d.querySelector('.dailybar').textContent));
      dp.d.querySelector('#new').click(); await sleep(200);
      check('Puzzle of the day', 'new-game controls ask before replacing the day\'s puzzle', !!dp.d.querySelector('.sheet-wrap') && /Leave the puzzle of the day/.test(dp.d.querySelector('.sheet-wrap').textContent));
      dp.d.querySelector('.sheet-wrap button').click(); await sleep(400);
      solvePipes(dp.d);
      await sleep(1700);
      check('Puzzle of the day', 'solving it marks the day as done and says so on the win card', JSON.parse(dp.w.localStorage.getItem('mg-daily') || '[]').includes(today) && /Puzzle of the day done/.test((dp.d.querySelector('.win .extra') || {}).textContent || ''), (dp.d.querySelector('.win .extra') || {}).textContent);
      dp.close();
      h = await open('', 700);
      check('Puzzle of the day', 'the home page then shows today as done, with a streak', !!h.d.querySelector('.daily.done') && /✓/.test(h.d.querySelector('.daily small').textContent), (h.d.querySelector('.daily') || {}).className);
      h.close();

      // the new games
      seed({});
      const playNew = async (name, path, fn) => {
        try { const g = await open(path, 500); const text = await fn(g.d, g.w); check('New games', name + ' can be played to the end', text, text || 'no result'); g.close(); }
        catch (err) { check('New games', name + ' can be played to the end', false, err.message); }
      };
      await playNew('Drop and Merge (a chain of joins, a triple, undo, a full column, the goal and the end)', 'games/drop-and-merge/', async (d, w) => {
        const g = w.__dropMerge, col = i => d.querySelectorAll('.dm-col')[i].click(), at = () => JSON.stringify(g.state().cols);
        const bad = [];
        g.load({ cols: [[], [], [32, 16, 8, 4], [], []], now: 4, next: 2 }); col(2);
        if (at() !== '[[],[],[64],[],[]]' || g.state().score !== 8 + 16 + 32 + 64) bad.push('chain ' + at() + ' ' + g.state().score);
        d.getElementById('undo').click();
        if (at() !== '[[],[],[32,16,8,4],[],[]]' || g.state().now !== 4 || g.state().score !== 0) bad.push('undo ' + at());
        g.load({ cols: [[8], [], [8], [], []], now: 8, next: 2 }); col(1);
        if (at() !== '[[],[32],[],[],[]]') bad.push('triple ' + at());
        g.load({ cols: [[2, 4, 2], [4, 8], [], [], []], now: 8, next: 2 }); col(1);   // 8 on 8 makes 16, nothing else moves
        if (at() !== '[[2,4,2],[4,16],[],[],[]]') bad.push('no false joins ' + at());
        const full = [2, 4, 8, 16, 32, 64, 128];
        g.load({ cols: [full.slice(), [], [], [], []], now: 2, next: 2 }); col(0);
        if (g.state().cols[0].length !== 7 || g.state().now !== 2) bad.push('a full column took a tile that does not match');
        g.load({ cols: [full.slice(), [], [], [], []], now: 128, next: 2 }); col(0);
        if (at() !== '[[2,4,8,16,32,64,256],[],[],[],[]]') bad.push('full column ' + at());
        const a = [4, 8, 4, 8, 4, 8, 4], b = [16, 32, 16, 32, 16, 32, 16];
        g.load({ cols: [a.slice(), b.slice(), a.slice(), b.slice(), a.slice(0, 6)], now: 64, next: 2 }); col(4); await sleep(1500);
        if (!g.state().over || !/No room left/.test(d.querySelector('.win.show').textContent)) bad.push('the end was not noticed');
        // Hundreds of random drops: the board never holds two equal touching tiles, never overflows and never holds an odd value.
        for (let game = 0; game < 30; game++) {
          d.getElementById('new').click();
          for (let k = 0; k < 400 && !g.state().over; k++) {
            col(Math.floor(Math.random() * 5));
            const c = g.state().cols;
            for (let x = 0; x < 5; x++) for (let y = 0; y < c[x].length; y++) if (y > 6 || !Number.isInteger(Math.log2(c[x][y])) || c[x][y] === c[x][y + 1] || (c[x + 1] && c[x][y] === c[x + 1][y])) { bad.push('bad board ' + JSON.stringify(c)); k = 1e9; game = 1e9; x = 9; break; }
          }
        }
        g.load({ cols: [[512, 256], [], [], [], []], now: 256, next: 2 }); col(0); await sleep(1600);
        if (!/You made 1024/.test((d.querySelector('.win.show') || { textContent: '' }).textContent)) bad.push('the goal was not celebrated');
        if (bad.length) throw new Error(bad.join('; '));
        return +w.localStorage.getItem('dropmerge-best') > 0 ? 'Played' : '';
      });
      await playNew('Block Fit (placing, crossing lines, undo, tapping and dragging, a fair deal and the end)', 'games/block-fit/', async (d, w) => {
        const g = w.__blockFit, bad = [], one = g.shapes.findIndex(s => s.cells.length === 1), bar = g.shapes.findIndex(s => s.w === 4 && s.h === 1), big = g.shapes.findIndex(s => s.cells.length === 9);
        const empty = () => new Array(64).fill(0), sqs = () => [...d.querySelectorAll('.bf-sq')];
        // One square that finishes a row and a column at the same time.
        const cross = empty(); for (let k = 0; k < 8; k++) { if (k !== 3) cross[3 * 8 + k] = 1; if (k !== 3) cross[k * 8 + 3] = 1; }
        g.load({ board: cross.slice(), tray: [one, one, one] }); g.place(0, 3, 3);
        if (g.state().board.some(Boolean) || g.state().score !== 41) bad.push('a crossing row and column: score ' + g.state().score);
        d.getElementById('undo').click();
        if (g.state().board.filter(Boolean).length !== 14 || g.state().score !== 0 || g.state().tray[0] !== one) bad.push('undo');
        if (g.place(0, 3, 4) || g.place(0, 8, 0) || g.place(0, -1, 0)) bad.push('a shape was placed on a filled square or off the board');
        // Tap a shape, then a square.
        g.load({ board: empty(), tray: [bar, one, one] });
        d.querySelectorAll('.bf-piece')[0].click(); sqs()[7].click();
        if (g.state().board.slice(4, 8).filter(Boolean).length !== 4) bad.push('tap to place: ' + g.state().board.slice(0, 8));
        // Drag a shape with a mouse.
        g.load({ board: empty(), tray: [big, one, one] });
        const from = d.querySelectorAll('.bf-piece')[0].getBoundingClientRect(), to = sqs()[4 * 8 + 4].getBoundingClientRect();
        const ev = (type, el, x, y) => el.dispatchEvent(new w.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, clientX: x, clientY: y }));
        ev('pointerdown', d.querySelectorAll('.bf-piece')[0], from.left + 40, from.top + 40);
        ev('pointermove', w, from.left + 40, from.top - 30); ev('pointermove', w, to.left + to.width / 2, to.top + to.height / 2);
        if (d.querySelectorAll('.bf-sq.aim').length !== 9) bad.push('dragging shows where the shape lands: ' + d.querySelectorAll('.bf-sq.aim').length);
        ev('pointerup', w, to.left + to.width / 2, to.top + to.height / 2);
        const want = []; for (let r = 3; r < 6; r++) for (let c = 3; c < 6; c++) want.push(r * 8 + c);
        if (!want.every(i => g.state().board[i]) || g.state().score !== 9 || d.querySelector('.bf-ghost')) bad.push('drag to place');
        // Whole games played at random: a fresh deal always has room, and the end is only called when nothing fits.
        let longest = 0;
        for (let game = 0; game < 12; game++) {
          d.getElementById('new').click();
          for (let k = 0; k < 400 && !g.state().over; k++) {
            const can = [0, 1, 2].map(i => [i, g.spots(i)]).filter(x => x[1].length);
            if (!can.length) { bad.push('stuck without being told'); break; }
            const t0 = w.performance.now(), [i, list] = can[Math.floor(Math.random() * can.length)];
            g.place(i, ...list[Math.floor(Math.random() * list.length)]);
            longest = Math.max(longest, w.performance.now() - t0);
          }
          if (g.state().over && [0, 1, 2].some(i => g.spots(i).length)) bad.push('ended too early');
        }
        if (longest > 400) bad.push('a move took ' + Math.round(longest) + ' ms');
        const tight = empty().map((_, i) => ((Math.floor(i / 8) + i) % 2 ? 1 : 0)); tight[1] = 0;
        g.load({ board: tight, tray: [one, big, big] }); g.place(0, 0, 1); await sleep(1100);
        if (!g.state().over || !/No room left/.test((d.querySelector('.win.show') || { textContent: '' }).textContent)) bad.push('the end was not noticed');
        if (bad.length) throw new Error(bad.join('; '));
        return +w.localStorage.getItem('blockfit-best') > 0 ? 'Played' : '';
      });
      await playNew('Word Ladder (fair puzzles at every length, wrong words refused, hint, undo, answer and a win)', 'games/word-ladder/', async (d, w) => {
        const g = w.__wordLadder, bad = [], key = c => [...d.querySelectorAll('.wl-keys button')].find(b => b.textContent === c), step = word => { const now = g.state().path.slice(-1)[0], i = [...word].findIndex((c, k) => c !== now[k]); d.querySelectorAll('.wl-row.now .wl-tile')[i].click(); key(word[i]).click(); };
        for (const n of [3, 4, 5]) {
          d.querySelector('#size [data-value="' + n + '"]').click();
          const { known, real } = g.words(n);
          for (let k = 0; k < 12; k++) {
            d.getElementById('new').click();
            const p = g.state(), way = g.route();
            if (p.size !== n || p.start.length !== n || !way || way.length !== p.fewest || way[way.length - 1] !== p.goal || !way.every(x => known.has(x) && real.has(x))) { bad.push('unfair puzzle ' + p.start + ' ' + p.goal + ' ' + p.fewest + ' ' + way); break; }
          }
        }
        for (const x of ['SHIT', 'FUCK', 'SLUT']) if (g.words(4).real.has(x)) bad.push('a rude word is accepted');
        if (!g.words(5).real.has('SPICE') || !g.words(3).real.has('CAT')) bad.push('an ordinary word is missing');
        const p = g.state(); let wrong = null;
        for (const c of 'QXZJVK') { const x = c + p.start.slice(1); if (!g.words(5).real.has(x)) { wrong = x; break; } }
        step(wrong);
        if (g.state().path.length !== 1 || !/not in our word list/.test(d.getElementById('msg').textContent)) bad.push('a made-up word: ' + wrong + ' ' + d.getElementById('msg').textContent);
        const first = g.route()[0];
        d.getElementById('hint').click();
        if (first[g.state().pos] === p.start[g.state().pos]) bad.push('the hint marks the wrong letter');
        step(first); d.getElementById('undo').click();
        if (g.state().path.length !== 1) bad.push('undo');
        d.getElementById('show').click();
        if (!g.state().done || g.state().path.slice(-1)[0] !== p.goal || d.querySelector('.win.show')) bad.push('show answer');
        d.getElementById('new').click();
        const q = g.state(); for (const x of g.route()) step(x);
        await sleep(1300);
        if (!g.state().done || !new RegExp('You reached ' + q.goal).test(d.querySelector('.win.show').textContent) || !/fewest possible/.test(d.querySelector('.win p').textContent)) bad.push('the win');
        if (bad.length) throw new Error(bad.join('; '));
        return w.localStorage.getItem('ladder-solved') === '1' ? 'Solved' : '';
      });
      await playNew('Anagrams (every set has an answer, any real word counts, hint, answer, and a full round)', 'games/anagrams/', async (d, w) => {
        const g = w.__anagrams, bad = [], click = id => d.getElementById(id).click();
        const spell = word => { for (const c of word) { const b = [...d.querySelectorAll('#tiles .an-tile')].find(x => !x.disabled && x.textContent === c); if (!b) throw new Error('no tile for ' + c + ' in ' + word); b.click(); } };
        for (const n of [3, 4, 6, 7, 8, 5]) {
          const { sets, familiar, real } = g.words(n);
          if (['GENOCIDE', 'SUICIDE', 'RACIST'].some(x => sets.includes([...x].sort().join('')))) bad.push('a gloomy word is used');
          if (sets.length < 200 || !sets.every(k => familiar[k] && familiar[k].every(x => real.has(x) && [...x].sort().join('') === k))) bad.push('word sets of ' + n);
          d.querySelector('#size [data-value="' + n + '"]').click();
          if (g.state().letters.length !== n || !g.answers().length) bad.push('a round of ' + n);
        }
        const p = g.state(), wrong = [...p.letters].join('');
        if (!g.words(5).real.has(wrong)) { spell(wrong); if (g.state().over || !/not in our word list/.test(d.getElementById('msg').textContent)) bad.push('a made-up word: ' + wrong); }
        click('clear'); if (g.state().placed.length) bad.push('clear');
        click('hint');
        if (g.state().placed.length !== 1 || !g.answers().some(a => a[0] === g.state().letters[g.state().placed[0]])) bad.push('hint');
        click('skip');
        if (!g.state().over || !g.answers().includes(g.state().placed.map(i => g.state().letters[i]).join('')) || g.state().alone !== 0) bad.push('show answer');
        click('new');
        for (let k = 0; k < 5; k++) { spell(g.answers()[g.answers().length - 1]); if (!g.state().over) { bad.push('word ' + (k + 1)); break; } if (k < 4) click('next'); }
        await sleep(1700);
        if (g.state().alone !== 5 || !/all 5 words without help/.test((d.querySelector('.win.show') || {}).textContent || '')) bad.push('the win');
        if (bad.length) throw new Error(bad.join('; '));
        return w.localStorage.getItem('anagrams-solved') === '5' ? 'Round finished' : '';
      });
      await playNew('Letter Wheel (fair wheels at every size, the rules, hint, answers and reaching the goal)', 'games/letter-wheel/', async (d, w) => {
        const g = w.__wheel, bad = [], click = id => d.getElementById(id).click(), told = () => d.getElementById('msg').textContent;
        const spell = word => { for (const c of word) { const b = [...d.querySelectorAll('#wheel .lw-tile')].find(x => !x.disabled && x.textContent === c); if (!b) throw new Error('no tile for ' + c + ' in ' + word); b.click(); } };
        const { real, familiar } = g.words();
        if (familiar.some(x => x.includes('S')) || !familiar.every(x => real.has(x)) || familiar.includes('GENOCIDE') || real.has('AVTTRE'.replace(/[A-Z]/g, c => String.fromCharCode((c.charCodeAt(0) - 52) % 26 + 65)))) bad.push('the word lists');
        for (const n of [5, 7, 8, 6]) {
          for (let k = 0; k < 6; k++) { const m = g.make(n), all = [m.hub, ...m.ring].sort().join(''); if (m.ring.length !== n - 1 || m.list.length < g.enough[n] || !m.list.every(x => x.includes(m.hub) && x.length >= 3) || !m.list.some(x => [...x].sort().join('') === all)) bad.push('a wheel of ' + n); }
          d.querySelector('#size [data-value="' + n + '"]').click();
          if (g.state().letters.length !== n || d.querySelectorAll('#wheel .lw-tile').length !== n) bad.push('a board of ' + n);
        }
        const p = g.state();
        spell(p.letters[0] + p.letters[1]); click('enter'); if (!/at least 3/.test(told())) bad.push('a short word');
        click('back'); if (g.state().typed.length !== 1) bad.push('delete'); click('back');
        const [hub, ...ring] = p.letters;
        if (!ring.includes(hub)) { spell(ring.slice(0, 3)); click('enter'); if (!/middle letter/.test(told())) bad.push('a word without the hub'); click('mix'); }
        const nonsense = [hub, ...g.state().letters.slice(1)].join('');
        if (!real.has(nonsense)) { spell(nonsense); click('enter'); if (!/not in our word list/.test(told()) || g.state().found.length) bad.push('a made-up word'); }
        click('mix');
        for (let k = 0; k < 8 && !/That is a word/.test(told()); k++) click('hint');
        click('enter'); if (g.state().found.length !== 1) bad.push('a word from hints');
        spell(g.state().found[0]); click('enter'); if (!/already/.test(told()) || g.state().found.length !== 1) bad.push('the same word twice');
        const left = g.known().filter(x => !g.state().found.includes(x)).sort((a, b) => b.length - a.length);
        spell(left[0]); click('enter');
        if (left[0].length === 6 && !/every letter/.test(told())) bad.push('the word with every letter');
        for (const x of left.slice(1, g.state().goal - 1)) { spell(x); click('enter'); }
        await sleep(1300);
        const won = /Wheel solved/.test((d.querySelector('.win.show') || {}).textContent || '') && g.state().reached && w.localStorage.getItem('wheel-solved') === '1';
        if (!won) bad.push('the win');
        [...d.querySelectorAll('.win.show button')].find(b => /Keep going/.test(b.textContent)).click();
        if (g.state().over || g.state().found.length !== g.state().goal) bad.push('keep going');
        click('show');
        if (!g.state().over || d.querySelectorAll('#list li').length !== g.known().length) bad.push('show answers');
        if (bad.length) throw new Error([...new Set(bad)].join('; '));
        return won ? 'Wheel solved' : '';
      });
      await playNew('Letter Crossword (sound crosswords at every size, wrong and extra words, hint, answers and a win)', 'games/letter-crossword/', async (d, w) => {
        const g = w.__letterCrossword, bad = [], click = id => d.getElementById(id).click(), told = () => d.getElementById('msg').textContent;
        const spell = word => { for (const c of word) { const b = [...d.querySelectorAll('#wheel .lc-tile')].find(x => !x.disabled && x.textContent === c); if (!b) throw new Error('no tile for ' + c + ' in ' + word); b.click(); } };
        const { real, familiar } = g.words();
        // Every run of letters in the grid, across and down, must be one of its words, and nothing else.
        const sound = (m, n) => {
          const p = m.plan, at = {}, runs = [], line = cells => { let r = ''; for (const c of [...cells, -1]) if (at[c]) r += at[c]; else { if (r.length > 1) runs.push(r); r = ''; } };
          for (const x of p.words) x.cells.forEach((c, i) => { at[c] = at[c] && at[c] !== x.word[i] ? '?' : x.word[i]; });
          for (let y = 0; y < p.h; y++) line(Array.from({ length: p.w }, (_, x) => y * p.w + x));
          for (let x = 0; x < p.w; x++) line(Array.from({ length: p.h }, (_, y) => y * p.w + x));
          return p.words.length === g.count[n] && p.w <= g.max && p.h <= g.max && runs.sort().join() === p.words.map(x => x.word).sort().join() && p.words.every(x => familiar.includes(x.word) && x.word.length >= 3);
        };
        for (const n of [4, 7, 6, 5]) {
          for (let k = 0; k < 12; k++) if (!sound(g.make(n), n)) bad.push('a crossword of ' + n);
          d.querySelector('#size [data-value="' + n + '"]').click();
          if (d.querySelectorAll('#wheel .lc-tile').length !== n || !sound(g.state(), n)) bad.push('a board of ' + n);
        }
        const p = g.state(), list = p.plan.words.map(x => x.word), nonsense = p.letters.join('');
        spell(p.letters.slice(0, 2)); click('enter'); if (!/at least 3/.test(told())) bad.push('a short word');
        click('back'); click('back'); if (g.state().typed) bad.push('delete');
        if (!real.has(nonsense)) { spell(nonsense); click('enter'); if (!/not in our word list/.test(told())) bad.push('a made-up word'); click('mix'); if (g.state().typed) bad.push('mix'); }
        const have = [...p.letters].sort().join(''), inWheel = x => { let i = 0; for (const c of [...x].sort()) { i = have.indexOf(c, i); if (i < 0) return false; i++; } return true; };
        const other = [...real].find(x => x.length >= 3 && x.length <= 5 && inWheel(x) && !list.includes(x));
        if (other) { spell(other); click('enter'); if (g.state().extra.length !== 1 || !/not in this crossword/.test(told()) || g.state().open.length) bad.push('an extra word'); }
        spell(list[0]); click('enter');
        if (g.state().open.length !== list[0].length || d.querySelectorAll('#grid .on').length !== list[0].length) bad.push('a word in its place');
        spell(list[0]); click('enter'); if (!/already/.test(told())) bad.push('the same word twice');
        const before = g.state().open.length; click('hint'); if (g.state().open.length !== before + 1 || !g.state().helped) bad.push('hint');
        click('show'); if (!g.state().over || d.querySelectorAll('#grid .lc-cell:not(.on)').length || w.localStorage.getItem('lettercross-solved')) bad.push('show answers');
        click('new'); if (g.state().over || g.state().open.length) bad.push('a new crossword');
        for (const x of g.state().plan.words) { if (g.state().over) break; spell(x.word); click('enter'); }
        await sleep(1600);
        const won = /Crossword finished/.test((d.querySelector('.win.show') || {}).textContent || '') && w.localStorage.getItem('lettercross-solved') === '1';
        if (!won) bad.push('the win');
        if (bad.length) throw new Error([...new Set(bad)].join('; '));
        return 'Crossword finished';
      });
      await playNew('Cryptogram (fair codes at every level, moving a letter, a wrong end, hint, answer and a win)', 'games/cryptogram/', async (d, w) => {
        const g = w.__cryptogram, bad = [], click = id => d.getElementById(id).click(), told = () => d.getElementById('msg').textContent;
        const key = c => [...d.querySelectorAll('#keys button')].find(b => b.textContent === c), cells = () => [...d.querySelectorAll('#text .cg-cell')];
        const choose = c => cells().find(b => b.querySelector('i').textContent === c).click(), wrongs = s => Object.keys(s.code).filter(l => s.saying.includes(l) && s.guess[s.code[l]] !== l);
        if (g.sayings.length < 100 || new Set(g.sayings).size !== g.sayings.length || g.sayings.some(x => !/^[A-Z ,]+$/.test(x) || x.split(' ').some(y => y.length > 12))) bad.push('the sayings');
        for (let k = 0; k < 30; k++) { const c = g.cipher(); if (new Set(Object.values(c)).size !== 26 || Object.entries(c).some(([a, b]) => a === b)) bad.push('a code'); }
        for (const l of ['medium', 'hard', 'easy']) {
          d.querySelector('#level [data-value="' + l + '"]').click();
          const s = g.state(), letters = new Set(s.saying.replace(/[^A-Z]/g, '')).size;
          if (s.level !== l || s.saying.length < g.levels[l].min || s.fixed.length !== Math.round(letters * g.levels[l].given) || cells().length !== s.saying.replace(/[^A-Z]/g, '').length) bad.push('a message of ' + l);
          if (cells().some(b => b.scrollWidth > b.clientWidth + 1)) bad.push('letters that do not fit');
        }
        d.querySelector('#level [data-value="hard"]').click();
        let s = g.state(), [a, b] = wrongs(s);
        choose(s.code[a]); key(b).click();
        if (g.state().guess[s.code[a]] !== b || cells().filter(x => x.querySelector('b').textContent === b).length !== [...s.saying].filter(c => c === a).length) bad.push('filling in every place');
        choose(s.code[b]); key(b).click();
        if (g.state().guess[s.code[a]] || g.state().guess[s.code[b]] !== b || !/has moved here/.test(told())) bad.push('moving a letter');
        choose(s.code[b]); click('clear'); if (g.state().guess[s.code[b]]) bad.push('clear');
        choose(s.code[a]); click('hint'); if (g.state().guess[s.code[a]] !== a || g.state().hints !== 1 || !key(a).disabled) bad.push('hint');
        click('show'); if (!g.state().over || cells().map(x => x.querySelector('b').textContent).join('') !== s.saying.replace(/[^A-Z]/g, '') || w.localStorage.getItem('cryptogram-solved')) bad.push('show answer');
        click('new'); s = g.state();
        const all = wrongs(s), swap = { [all[0]]: all[1], [all[1]]: all[0] };
        for (const l of all) { choose(s.code[l]); key(swap[l] || l).click(); }
        if (g.state().over || !/Not quite yet/.test(told())) bad.push('two letters the wrong way round');
        for (const l of all.slice(0, 2)) { choose(s.code[l]); key(l).click(); }
        await sleep(2200);
        if (!/Message solved.*without a hint/.test(((d.querySelector('.win.show') || {}).textContent || '').replace(/\s+/g, ' ')) || w.localStorage.getItem('cryptogram-solved') !== '1') bad.push('the win');
        if (bad.length) throw new Error([...new Set(bad)].join('; '));
        return 'Message solved';
      });
      await playNew('Hidden Word (fair clues with double letters, wrong words, hint, running out, and a win)', 'games/hidden-word/', async (d, w) => {
        const g = w.__hiddenWord, bad = [], click = id => d.getElementById(id).click(), told = () => d.getElementById('msg').textContent;
        const key = c => [...d.querySelectorAll('#pad button')].find(b => b.textContent === c), guess = x => { for (const c of x) key(c).click(); click('enter'); };
        for (const [a, b, want] of [['SPEED', 'ERASE', '10110'], ['ALLOY', 'LOYAL', '11111'], ['LLAMA', 'ALLOY', '12100'], ['CRANE', 'CRANE', '22222'], ['EERIE', 'THERE', '10102'], ['TOOT', 'BOOK', '0220']]) if (g.mark(a, b).join('') !== want) bad.push('clues for ' + a + ' against ' + b + ': ' + g.mark(a, b).join(''));
        for (const n of [4, 5]) {
          const { easy, real } = g.words(n);
          if (easy.length < 500 || !easy.every(x => real.has(x) && x.length === n)) bad.push('the words of ' + n);
          d.querySelector('#size [data-value="' + n + '"]').click();
          if (g.state().word.length !== n || d.querySelectorAll('#now .hw-token').length !== n) bad.push('a round of ' + n);
        }
        g.load('CRANE'); guess('XQZJK'); if (g.state().guesses.length || !/not in our word list/.test(told())) bad.push('a made-up word');
        for (let k = 0; k < 5; k++) click('back'); if (g.state().typed) bad.push('delete');
        guess('TRAIN'); if (d.querySelectorAll('#list .right').length !== 2 || d.querySelectorAll('#list .near').length !== 1 || key('T').className !== 'none' || key('R').className !== 'right' || key('N').className !== 'near' || g.state().sure[1] !== 'R') bad.push('showing the clues');
        guess('TRAIN'); if (g.state().guesses.length !== 1 || !/already tried/.test(told())) bad.push('the same guess twice');
        for (let k = 0; k < 5; k++) click('back');
        click('hint'); if (Object.keys(g.state().sure).length !== 3 || !/^Letter \d is [A-Z]\.$/.test(told())) bad.push('hint');
        for (const x of ['HOUSE', 'MOUTH', 'BLIND', 'GHOST', 'FLUTE', 'PIANO']) guess(x);
        if (g.state().over) bad.push('ending too early');
        guess('WORLD'); await sleep(1300);
        if (!g.state().over || !/No guesses left.*CRANE/.test(((d.querySelector('.win.show') || {}).textContent || '').replace(/\s+/g, ' ')) || w.localStorage.getItem('hiddenword-solved')) bad.push('running out of guesses');
        click('new'); click('show'); if (!g.state().over || !told().includes(g.state().word)) bad.push('show answer');
        g.load('CRANE'); guess('TRAIN'); guess('CRANE'); await sleep(1700);
        if (!/Word found.*in 2 guesses/.test(((d.querySelector('.win.show') || {}).textContent || '').replace(/\s+/g, ' ')) || w.localStorage.getItem('hiddenword-solved') !== '1') bad.push('the win');
        if (bad.length) throw new Error(bad.join('; '));
        return 'Word found';
      });
      await playNew('Maze', 'games/maze/', async (d, w) => {
        d.querySelector('#size [data-value="7"]').click(); await sleep(150);
        const cells = [...d.querySelectorAll('.mc')], N = 7;
        const open = (i, dir) => { const c = cells[i].classList; const r = Math.floor(i / N), col = i % N; return dir === 'u' ? !c.contains('u') && r > 0 && i - N : dir === 'd' ? !c.contains('d') && r < N - 1 && i + N : dir === 'l' ? !c.contains('l') && col > 0 && i - 1 : !c.contains('r') && col < N - 1 && i + 1; };
        const prev = new Map([[0, null]]), queue = [0];
        for (let k = 0; k < queue.length; k++) for (const dir of ['u', 'd', 'l', 'r']) { const nx = open(queue[k], dir); if (nx !== false && nx !== 0 && !prev.has(nx)) { prev.set(nx, [queue[k], dir]); queue.push(nx); } }
        const path = []; for (let i = N * N - 1; prev.get(i); i = prev.get(i)[0]) path.unshift(prev.get(i)[1]);
        const keyOf = { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' };
        for (const dir of path) d.dispatchEvent(new w.KeyboardEvent('keydown', { key: keyOf[dir], bubbles: true }));
        await sleep(1100);
        return d.querySelector('.win.show') && /fewest possible/.test(d.querySelector('.win p').textContent) && +d.querySelector('#moves').textContent === path.length ? 'Solved' : '';
      });
      await playNew('One Stroke (every shape has a route that uses each line once)', 'games/one-stroke/', async (d, w) => {
        const shapes = w.__oneStrokeShapes;
        for (let lv = 0; lv < shapes.length; lv++) {
          d.querySelector('#level [data-value="' + lv + '"]').click(); await sleep(150);
          const { pts, edges } = shapes[lv];
          // find a route with a depth-first search: use every line exactly once
          const used = new Set(), key = (a, b) => (a < b ? a + '-' + b : b + '-' + a);
          const dfs = (cur, trail) => {
            if (used.size === edges.length) return trail;
            for (const [a, b] of edges) { const k = key(a, b); if (used.has(k) || (a !== cur && b !== cur)) continue; used.add(k); const r = dfs(a === cur ? b : a, [...trail, a === cur ? b : a]); if (r) return r; used.delete(k); }
            return null;
          };
          let route = null; for (let st = 0; st < pts.length && !route; st++) route = dfs(st, [st]);
          if (!route) return '';
          const nodes = [...d.querySelectorAll('.nd')];
          for (const p of route) { nodes[p].click(); }
          await sleep(900);
          if (!(d.querySelector('.win.show') && +d.querySelector('#moves').textContent === edges.length)) return '';
          d.querySelector('.win .btn').click(); await sleep(200);
        }
        return 'Every shape solved';
      });
      await playNew('Next in Line', 'games/next-in-line/', async (d, w) => {
        for (let k = 0; k < 4; k++) {
          const q = w.__nextInLine();
          if (!q || q.shown.length !== 5 || !q.options.includes(q.answer) || new Set(q.options).size !== 4) return '';
          [...d.querySelectorAll('.opt')].find(b => +b.textContent === q.answer).click();
          await sleep(1700);
        }
        if (+d.querySelector('#streak').textContent !== 4) return '';
        const q = w.__nextInLine();
        [...d.querySelectorAll('.opt')].find(b => +b.textContent !== q.answer).click();
        await sleep(1500);
        return d.querySelector('.win.show h2') && /4 in a row/.test(d.querySelector('.win.show h2').textContent) && w.localStorage.getItem('nextline-best') === '4' ? 'Run ended and saved' : '';
      });
      await playNew('Odd One Out', 'games/odd-one-out/', async (d, w) => {
        for (let k = 0; k < 3; k++) {
          const sq = [...d.querySelectorAll('.sq')], count = {};
          sq.forEach(b => { count[b.style.background] = (count[b.style.background] || 0) + 1; });
          const odd = sq.find(b => count[b.style.background] === 1);
          if (!odd) return '';
          odd.click(); await sleep(900);
        }
        return +d.querySelector('#level').textContent === 4 && w.localStorage.getItem('oddone-best') === '3' ? 'Three levels' : '';
      });
      await playNew('Colour Word', 'games/colour-word/', async (d, w) => {
        for (let k = 0; k < 10; k++) {
          const ink = w.getComputedStyle(d.getElementById('word')).color;
          const key = [...d.querySelectorAll('.ckey')].find(b => w.getComputedStyle(b).backgroundColor === ink);
          if (!key) return '';
          key.click(); await sleep(650);
        }
        await sleep(600);
        return d.querySelector('.win.show h2') && /10 of 10/.test(d.querySelector('.win.show h2').textContent) ? 'Ten of ten' : '';
      });
      await playNew('Word Search', 'games/word-search/', async (d, w) => {
        const { n, letters, words } = w.__wordSearch();
        const cells = [...d.querySelectorAll('.wc')];
        const press = i => { const r = cells[i].getBoundingClientRect(), o = { bubbles: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, pointerId: 3 }; cells[i].dispatchEvent(new w.PointerEvent('pointerdown', o)); cells[i].dispatchEvent(new w.PointerEvent('pointerup', o)); };
        for (const word of words) {
          let spot = null;
          for (let r = 0; r < n && !spot; r++) for (let c = 0; c < n && !spot; c++) for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1], [0, -1], [-1, 0], [-1, -1], [-1, 1]]) {
            let ok = true; for (let k = 0; k < word.length && ok; k++) { const rr = r + dr * k, cc = c + dc * k; ok = rr >= 0 && rr < n && cc >= 0 && cc < n && letters[rr * n + cc] === word[k]; }
            if (ok) { spot = [r * n + c, (r + dr * (word.length - 1)) * n + c + dc * (word.length - 1)]; break; }
          }
          if (!spot) return '';
          press(spot[0]); press(spot[1]);
        }
        await sleep(1200);
        return d.querySelector('.win.show') && +d.querySelector('#tries').textContent >= words.length ? 'All words found' : '';
      });
    }
  } catch (err) {
    check('Test run', 'finished without crashing', false, err.stack || err.message);
  } finally {
    if (testCode && apiUnderTest) { try { await fetch(`${apiUnderTest}/v1/me`, { method: 'DELETE', headers: { authorization: `Bearer ${testCode}` } }); } catch {} }
    restore();
  }

  // Report
  const failed = results.filter(r => !r.ok);
  const out = document.getElementById('out');
  let group = '';
  for (const r of results) {
    if (r.group !== group) { group = r.group; out.insertAdjacentHTML('beforeend', `<h2>${group}</h2>`); }
    const row = document.createElement('div');
    row.className = 'row' + (r.ok ? '' : ' fail');
    row.textContent = `${r.ok ? '✓' : '✗'} ${r.name}`;
    if (r.detail && !r.ok) { const s = document.createElement('small'); s.textContent = r.detail; row.append(s); }
    out.append(row);
  }
  const title = document.getElementById('title');
  title.textContent = failed.length ? `FAIL: ${failed.length} of ${results.length} checks failed` : `PASS: all ${results.length} checks passed`;
  title.className = failed.length ? 'fail' : 'pass';
  document.title = `${failed.length ? 'FAIL' : 'PASS'} · Smoke test`;
  window.__smoke = { pass: !failed.length, total: results.length, failed: failed.length, failures: failed, lenient, quick };
})();
