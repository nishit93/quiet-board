(() => {
  const ROUND = 5;   // words in one round
  const slotsEl = document.getElementById('slots'), tilesEl = document.getElementById('tiles'), msg = document.getElementById('msg'), foundEl = document.getElementById('found');
  const wordEl = document.getElementById('word'), aloneEl = document.getElementById('alone'), solvedEl = document.getElementById('solved');
  const clearBtn = document.getElementById('clear'), mixBtn = document.getElementById('mix'), hintBtn = document.getElementById('hint'), skipBtn = document.getElementById('skip'), nextBtn = document.getElementById('next');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let size = MG.kids ? 3 : +MG.store.get('anagrams-n') || 4;
  if (!(size >= 3 && size <= 8)) size = 4;
  const lists = {};
  // round: the five letter sets. letters: the mixed tiles. placed: tile numbers in the order they were chosen.
  let round, at, letters, placed, helped, over, alone, finished;

  const keyOf = w => [...w].sort().join('');

  // Letter sets with an easy word in them. familiar: the words shown as answers. real: every accepted word.
  function words(n) {
    if (lists[n]) return lists[n];
    const [easy, known, rest] = window.MGWords[n].map(s => s.toUpperCase().match(new RegExp(`.{${n}}`, 'g')) || []);
    const familiar = {}, real = new Set([...easy, ...known, ...rest]);
    for (const w of [...easy, ...known]) (familiar[keyOf(w)] = familiar[keyOf(w)] || []).push(w);
    return (lists[n] = { sets: [...new Set(easy.map(keyOf))], familiar, real });
  }

  const answers = () => words(size).familiar[round[at]];
  const built = () => placed.map(i => letters[i]).join('');

  // A mix that is not already a real word (nearly always possible: a few three-letter sets are words almost every way round).
  function mix(key) {
    const { real } = words(size);
    let out = MG.shuffle([...key]);
    for (let k = 0; k < 40 && real.has(out.join('')); k++) out = MG.shuffle([...key]);
    return out;
  }

  function button(text, label, onClick) {
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'an-tile', textContent: text });
    b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  }

  function render() {
    slotsEl.replaceChildren(...letters.map((_, k) => {
      if (k >= placed.length) return Object.assign(document.createElement('span'), { className: 'an-slot' });
      const b = button(letters[placed[k]], `Take back ${letters[placed[k]]}`, () => { if (over) return; placed.splice(k, 1); say(); render(); });
      b.disabled = over;
      return b;
    }));
    tilesEl.replaceChildren(...letters.map((c, i) => {
      const b = button(c, `Letter ${c}`, () => put(i));
      b.disabled = over || placed.includes(i);
      if (placed.includes(i)) b.classList.add('used');
      return b;
    }));
    wordEl.textContent = `${at + 1}/${ROUND}`;
    aloneEl.textContent = alone;
    slotsEl.parentNode.dataset.n = letters.length;
    solvedEl.textContent = +MG.store.get('anagrams-solved') || 0;
    clearBtn.disabled = over || !placed.length;
    mixBtn.disabled = hintBtn.disabled = skipBtn.disabled = over;
    nextBtn.hidden = !over || finished;
    slotsEl.classList.toggle('right', over);
  }

  const say = (text = 'Tap the letters to make a word. Use them all.') => { msg.textContent = text; };

  function put(i) {
    if (over || placed.includes(i)) return;
    placed.push(i);
    if (placed.length < letters.length) { say(); render(); return; }
    const w = built();
    if (words(size).real.has(w)) { solved(w); return; }
    say(`${w} is not in our word list.`);
    render();
    slotsEl.classList.remove('no'); void slotsEl.offsetWidth; slotsEl.classList.add('no');
  }

  function solved(w) {
    MG.store.set('anagrams-solved', (+MG.store.get('anagrams-solved') || 0) + 1);
    if (!helped) alone++;
    close(w);
    say(helped ? 'That is it.' : 'Well found.');
  }

  // Ends this word: shows it and any other familiar words made of the same letters.
  function close(w) {
    over = true;
    const others = answers().filter(x => x !== w);
    foundEl.textContent = others.join(' · ');
    foundEl.parentNode.hidden = !others.length;
    if (at === ROUND - 1) {
      finished = true;
      if (alone) ov.win('Round finished', alone === ROUND ? `You found all ${ROUND} words without help.` : `You found ${alone} of ${ROUND} words without help.`, 'New round', () => newRound(), 1100);
      else ov.show('Round finished', 'The next one may suit you better.', 'New round', () => newRound());
    }
    render();
  }

  // Puts one more letter of an answer in place, keeping the letters that already fit.
  function hint() {
    if (over) return;
    helped = true;
    const now = built(), fit = w => { let k = 0; while (k < now.length && now[k] === w[k]) k++; return k; };
    const best = answers().slice().sort((a, b) => fit(b) - fit(a))[0], keep = fit(best);
    placed = placed.slice(0, keep);
    say('One letter is in place for you.');
    put(letters.findIndex((c, i) => c === best[keep] && !placed.includes(i)));
    if (!over) say('One letter is in place for you.');
  }

  function skip() {
    if (over) return;
    helped = true;
    const w = answers()[0];
    placed = [];
    for (const c of w) placed.push(letters.findIndex((x, i) => x === c && !placed.includes(i)));
    say('Here is the answer.');
    close(w);
  }

  function open(k) {
    at = k;
    letters = mix(round[at]);
    placed = [];
    helped = over = false;
    foundEl.parentNode.hidden = true;
    say();
    render();
  }

  function newRound(n = size) {
    size = n;
    MG.store.set('anagrams-n', size);
    round = MG.shuffle(words(size).sets.slice()).slice(0, ROUND);
    alone = 0;
    finished = false;
    ov.hide();
    open(0);
  }

  clearBtn.addEventListener('click', () => { if (over) return; placed = []; say(); render(); });
  mixBtn.addEventListener('click', () => { if (over) return; letters = mix(round[at]); placed = []; say(); render(); });
  hintBtn.addEventListener('click', hint);
  skipBtn.addEventListener('click', skip);
  nextBtn.addEventListener('click', () => { if (over && !finished) open(at + 1); });
  document.getElementById('new').addEventListener('click', () => newRound());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach') || document.body.classList.contains('drawer-open') || over) return;
    if (/^[a-z]$/i.test(e.key)) { const i = letters.findIndex((c, k) => c === e.key.toUpperCase() && !placed.includes(k)); if (i >= 0) { e.preventDefault(); put(i); } }
    else if (e.key === 'Backspace' && placed.length) { e.preventDefault(); placed.pop(); say(); render(); }
  });

  // For the tests: read the round and its answers.
  window.__anagrams = { state: () => ({ size, at, letters: letters.slice(), placed: placed.slice(), over, helped, alone, finished }), answers: () => answers().slice(), words };
  MG.seg(document.getElementById('size'), size, v => newRound(+v));
  newRound();
})();
