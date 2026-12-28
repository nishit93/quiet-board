(() => {
  const COLS = 5, ROWS = 7;
  const GOAL = MG.kids ? 256 : 1024;
  // Lagoon, then amber, then clay as the numbers grow: [background, text].
  const COLOURS = {
    2: ['#E4F1EF', '#0B3B3B'], 4: ['#C5E4E0', '#0B3B3B'], 8: ['#9BD0CA', '#0B3B3B'], 16: ['#6DB5AE', '#082C2C'],
    32: ['#2F7F79', '#FFFFFF'], 64: ['#136868', '#FFFFFF'], 128: ['#0E4646', '#FFFFFF'], 256: ['#F2C46D', '#3A2A08'],
    512: ['#E09F3E', '#2E1F05'], 1024: ['#A84A28', '#FFFFFF'], 2048: ['#7A2E1D', '#FFFFFF'],
  };
  const boardEl = document.getElementById('board');
  const nowEl = document.getElementById('now'), nextEl = document.getElementById('next');
  const scoreEl = document.getElementById('score'), bestEl = document.getElementById('best');
  const undoBtn = document.getElementById('undo');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message
  const calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // cols[c] lists the tiles of a column from the bottom up.
  let cols, now, next, score, prev, won, over, timer = 0;

  const colEls = Array.from({ length: COLS }, (_, c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'dm-col';
    b.setAttribute('aria-label', `Column ${c + 1}`);
    for (let r = 0; r < ROWS; r++) b.append(Object.assign(document.createElement('span'), { className: 'dm-sq' }));
    b.addEventListener('click', () => drop(c));
    return b;
  });
  boardEl.replaceChildren(...colEls);

  const biggest = () => Math.max(2, ...cols.flat());

  // Small numbers come up most often. Bigger ones join in as the board grows.
  function pick() {
    const top = MG.kids ? 4 : Math.min(6, Math.max(3, Math.log2(biggest()) - 2));
    const weights = Array.from({ length: Math.floor(top) }, (_, i) => 6 - Math.min(4, i));
    let x = Math.random() * weights.reduce((a, b) => a + b, 0);
    for (let i = 0; i < weights.length; i++) { x -= weights[i]; if (x < 0) return 2 ** (i + 1); }
    return 2;
  }

  const canDrop = c => cols[c].length < ROWS || cols[c][ROWS - 1] === now;

  // Every equal tile touching (c, r).
  function matches(b, c, r) {
    const v = b[c][r];
    return [[c, r - 1], [c - 1, r], [c + 1, r], [c, r + 1]].filter(([x, y]) => b[x] && y >= 0 && b[x][y] === v);
  }

  // Joins the tile at (c, r) with all its equal neighbours: one neighbour doubles it, two make it four times as big, and so on.
  function join(b, c, r, near) {
    const v = b[c][r] * 2 ** near.length;
    const below = near.some(([x, y]) => x === c && y === r - 1);
    b[c][r] = v;
    // Take away from the top down, so the places still to be removed do not move.
    for (const [x, y] of near.slice().sort((p, q) => q[1] - p[1])) b[x].splice(y, 1);
    return { v, at: [c, below ? r - 1 : r] };
  }

  // Works out the whole chain at once and returns what the board looks like after each join.
  function settle(b, c, r) {
    const steps = [];
    let gained = 0, at = [c, r];
    for (;;) {
      let near = at ? matches(b, at[0], at[1]) : [];
      if (!near.length) {
        at = null;
        for (let y = 0; y <= ROWS && !at; y++) for (let x = 0; x < COLS && !at; x++) if (b[x][y] && matches(b, x, y).length) at = [x, y];
        if (!at) return { steps, gained };
        near = matches(b, at[0], at[1]);
      }
      const j = join(b, at[0], at[1], near);
      gained += j.v;
      at = j.at;
      steps.push({ b: b.map(col => col.slice()), at });
    }
  }

  function paint(el, v, size) {
    const [bg, fg] = COLOURS[v] || (v ? ['#3B2A5A', '#FFFFFF'] : []);
    el.textContent = v || '';
    el.style.background = bg || '';
    el.style.color = fg || '';
    el.classList.toggle('big', v >= 100 && v < 1000);
    el.classList.toggle('huge', v >= 1000);
    if (size) el.classList.toggle('empty', !v);
  }

  function draw(b, mark) {
    colEls.forEach((el, c) => {
      [...el.children].forEach((sq, i) => {
        const r = ROWS - 1 - i;
        paint(sq, b[c][r]);
        sq.classList.toggle('pop', !!mark && mark[0] === c && mark[1] === r);
      });
      el.classList.toggle('full', b[c].length >= ROWS);
    });
  }

  function render() {
    draw(cols);
    paint(nowEl, now, true);
    paint(nextEl, next, true);
    scoreEl.textContent = score;
    const best = Math.max(score, +MG.store.get('dropmerge-best') || 0);
    if (score > 0) MG.store.set('dropmerge-best', best);
    bestEl.textContent = best;
    undoBtn.disabled = !prev;
  }

  // Shows the chain one join at a time. A tap during it jumps straight to the end.
  function play(steps) {
    clearTimeout(timer);
    if (calm || !steps.length) return finish();
    let i = 0;
    const tick = () => {
      if (i >= steps.length) return finish();
      draw(steps[i].b, steps[i].at);
      i++;
      timer = setTimeout(tick, 170);
    };
    tick();
  }

  function finish() {
    clearTimeout(timer);
    timer = 0;
    draw(cols);
    if (over || won !== 'now') return;
    won = true;
    ov.win(`You made ${GOAL}`, `Score ${score}. Keep going for a higher score?`, 'Keep going', null, 300);
  }

  function drop(c) {
    if (over) return;
    if (timer) finish();
    if (!canDrop(c)) {
      colEls[c].classList.remove('no'); void colEls[c].offsetWidth; colEls[c].classList.add('no');
      return;
    }
    prev = { cols: cols.map(col => col.slice()), now, next, score, won };
    cols[c].push(now);
    const landed = { b: cols.map(col => col.slice()), at: [c, cols[c].length - 1] };
    const { steps, gained } = settle(cols, c, cols[c].length - 1);
    score += gained;
    now = next;
    next = pick();
    if (!won && biggest() >= GOAL) won = 'now';
    render();
    if (cols.every((_, x) => !canDrop(x))) {
      over = true;
      ov.show('No room left', `Final score ${score}.`, 'New game', newGame, 700);
    }
    play([landed, ...steps]);
  }

  function newGame() {
    clearTimeout(timer);
    timer = 0;
    cols = Array.from({ length: COLS }, () => []);
    score = 0;
    prev = null;
    won = over = false;
    now = pick();
    next = pick();
    ov.hide();
    render();
  }

  undoBtn.addEventListener('click', () => {
    if (!prev) return;
    clearTimeout(timer);
    timer = 0;
    ({ cols, now, next, score, won } = prev);
    if (won === 'now') won = true;
    prev = null;
    over = false;
    ov.hide();
    render();
  });

  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '')) return;
    if (/^[1-5]$/.test(e.key)) { e.preventDefault(); drop(+e.key - 1); }
  });
  document.getElementById('new').addEventListener('click', newGame);

  // For the tests: set up a position and read the board.
  window.__dropMerge = {
    load(state) { clearTimeout(timer); timer = 0; ov.hide(); prev = null; won = over = false; score = 0; ({ cols, now, next } = state); render(); },
    state: () => ({ cols: cols.map(c => c.slice()), now, next, score, over }),
  };
  newGame();
})();
