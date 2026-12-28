(() => {
  const GOALS = { 5: 5, 6: 7, 7: 9, 8: 11 };      // words to find in a wheel of each size
  const ENOUGH = { 5: 7, 6: 11, 7: 14, 8: 17 };   // a wheel is used only if it holds at least this many well-known words
  const wheelEl = document.getElementById('wheel'), typedEl = document.getElementById('typed'), msg = document.getElementById('msg'), listEl = document.getElementById('list');
  const countEl = document.getElementById('count'), goalEl = document.getElementById('goal'), solvedEl = document.getElementById('solved');
  const backBtn = document.getElementById('back'), enterBtn = document.getElementById('enter'), mixBtn = document.getElementById('mix'), hintBtn = document.getElementById('hint'), showBtn = document.getElementById('show');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let size = MG.kids ? 5 : +MG.store.get('wheel-n') || 6;
  if (!(size >= 5 && size <= 8)) size = 6;
  // letters: the wheel, with the hub at place 0. placed: places in the order they were tapped. known: the well-known words in this wheel.
  let letters, placed, found, known, over, reached, tiles = [], last = '';

  const cut = (s, n) => s.match(new RegExp(`.{${n}}`, 'g')) || [];
  const tally = w => { const a = {}; for (const c of w) a[c] = (a[c] || 0) + 1; return a; };
  const fits = (w, have) => { const a = tally(w); return Object.keys(a).every(c => a[c] <= (have[c] || 0)); };
  const sorted = w => [...w].sort().join('');

  // Wheels never hold an S, so there are no dull plurals to list. Longer words that the shared lists leave out are in MGWheelWords.
  let lists = null;
  function words() {
    if (lists) return lists;
    const familiar = new Set(), real = new Set(), bases = {};
    for (let n = 3; n <= 8; n++) {
      const more = (window.MGWheelWords || {})[n] || ['', ''];
      const [easy, other, rest] = window.MGWords[n].map(s => cut(s.toUpperCase(), n).filter(w => !w.includes('S')));
      const [moreKnown, moreRest] = more.map(s => cut(s.toUpperCase(), n));
      for (const w of [...easy, ...other, ...moreKnown]) { familiar.add(w); real.add(w); }
      for (const w of [...rest, ...moreRest]) real.add(w);
      if (n >= 5) bases[n] = [...new Map(easy.map(w => [sorted(w), w])).values()];
    }
    return (lists = { familiar: [...familiar], real, bases });
  }

  const inside = base => { const have = tally(base); return words().familiar.filter(w => w.length <= base.length && fits(w, have)); };

  // A word that uses every letter, and a hub letter that leaves enough words to find.
  function make(n) {
    for (const base of MG.shuffle(words().bases[n].slice())) {
      const all = inside(base);
      for (const hub of MG.shuffle([...new Set(base)])) {
        const list = all.filter(w => w.includes(hub));
        if (list.length >= ENOUGH[n]) return { hub, ring: MG.shuffle([...base.replace(hub, '')]), list };
      }
    }
    return null;
  }

  const typed = () => placed.map(i => letters[i]).join('');
  const goal = () => GOALS[size];
  const say = (text = 'Make words that use the middle letter.') => { msg.textContent = text; };

  function build() {
    const ring = letters.length - 1;
    tiles = letters.map((c, i) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: i ? 'lw-tile' : 'lw-tile hub', textContent: c });
      b.setAttribute('aria-label', i ? `Letter ${c}` : `Letter ${c}, middle`);
      const turn = (i - 1) / ring * 2 * Math.PI;
      b.style.left = `${i ? 50 + 37 * Math.sin(turn) : 50}%`;
      b.style.top = `${i ? 50 - 37 * Math.cos(turn) : 50}%`;
      b.addEventListener('click', () => put(i));
      return b;
    });
    wheelEl.replaceChildren(...tiles);
  }

  function render() {
    tiles.forEach((b, i) => { const used = placed.includes(i); b.classList.toggle('used', used); b.disabled = over || used; });
    typedEl.textContent = typed();
    typedEl.classList.toggle('empty', !placed.length);
    const mine = found.slice().sort((a, b) => a.length - b.length || (a < b ? -1 : 1));
    const missed = over ? known.filter(w => !found.includes(w)).sort((a, b) => a.length - b.length || (a < b ? -1 : 1)) : [];
    listEl.replaceChildren(...[...mine.map(w => [w, 'got']), ...missed.map(w => [w, 'missed'])].map(([w, cls]) => Object.assign(document.createElement('li'), { className: `${cls}${w.length === letters.length ? ' whole' : ''}${w === last ? ' new' : ''}`, textContent: w })));
    countEl.textContent = found.length;
    goalEl.textContent = goal();
    solvedEl.textContent = +MG.store.get('wheel-solved') || 0;
    backBtn.disabled = enterBtn.disabled = over || !placed.length;
    mixBtn.disabled = hintBtn.disabled = showBtn.disabled = over;
  }

  function put(i) {
    if (over || placed.includes(i)) return;
    placed.push(i);
    last = '';
    say();
    render();
  }

  function back() {
    if (over || !placed.length) return;
    placed.pop();
    say();
    render();
  }

  function refuse(text) {
    say(text);
    typedEl.classList.remove('no'); void typedEl.offsetWidth; typedEl.classList.add('no');
  }

  function enter() {
    if (over || !placed.length) return;
    const w = typed();
    if (w.length < 3) return refuse('Words need at least 3 letters.');
    if (!placed.includes(0) && !w.includes(letters[0])) return refuse(`Use the middle letter, ${letters[0]}.`);
    if (found.includes(w)) { placed = []; render(); return refuse(`You already have ${w}.`); }
    if (!words().real.has(w)) return refuse(`${w} is not in our word list.`);
    found.push(w);
    last = w;
    placed = [];
    say(w.length === letters.length ? 'You used every letter!' : 'Good word.');
    if (!reached && found.length >= goal()) {
      reached = true;
      MG.store.set('wheel-solved', (+MG.store.get('wheel-solved') || 0) + 1);
      ov.win('Wheel solved', `You found ${found.length} words. There may be more to find.`, 'Keep going', null, 700);
    }
    render();
  }

  // Puts the next letter of a word not found yet in place, keeping the letters that already fit. Short words come first.
  function hint() {
    if (over) return;
    const left = known.filter(w => !found.includes(w)).sort((a, b) => a.length - b.length);
    if (!left.length) return say('You have found every word we know here.');
    const now = typed(), fit = w => { let k = 0; while (k < now.length && now[k] === w[k]) k++; return k; };
    const best = left.slice().sort((a, b) => fit(b) - fit(a))[0], keep = fit(best);
    placed = placed.slice(0, keep);
    if (keep < best.length) placed.push(letters.findIndex((c, i) => c === best[keep] && !placed.includes(i)));
    last = '';
    say(placed.length === best.length ? 'That is a word. Press Enter.' : 'One letter is in place for you.');
    render();
  }

  function show() {
    if (over) return;
    over = true;
    placed = [];
    last = '';
    say('Here are the words you had left.');
    render();
  }

  function newWheel(n = size) {
    size = n;
    MG.store.set('wheel-n', size);
    const m = make(size);
    letters = [m.hub, ...m.ring];
    known = m.list;
    placed = [];
    found = [];
    over = reached = false;
    last = '';
    ov.hide();
    say();
    build();
    render();
  }

  backBtn.addEventListener('click', back);
  enterBtn.addEventListener('click', enter);
  hintBtn.addEventListener('click', hint);
  showBtn.addEventListener('click', show);
  mixBtn.addEventListener('click', () => { if (over) return; letters = [letters[0], ...MG.shuffle(letters.slice(1))]; placed = []; last = ''; say(); build(); render(); });
  document.getElementById('new').addEventListener('click', () => newWheel());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach, .win.show') || document.body.classList.contains('drawer-open') || over) return;
    if (/^[a-z]$/i.test(e.key)) { const i = letters.findIndex((c, k) => c === e.key.toUpperCase() && !placed.includes(k)); if (i >= 0) { e.preventDefault(); put(i); } }
    else if (e.key === 'Backspace' && placed.length) { e.preventDefault(); back(); }
    else if (e.key === 'Enter' && placed.length && !(e.target.closest && e.target.closest('button, a, summary'))) { e.preventDefault(); enter(); }
  });

  // For the tests: read the wheel and its words.
  window.__wheel = { state: () => ({ size, letters: letters.slice(), typed: typed(), found: found.slice(), goal: goal(), over, reached }), known: () => known.slice(), words, inside, make, enough: ENOUGH };
  MG.seg(document.getElementById('size'), size, v => newWheel(+v));
  newWheel();
})();
