(() => {
  // Traditional proverbs only: nobody owns them and nobody can be misquoted. No word is longer than 10 letters, so that
  // it fits a narrow phone.
  const SAYINGS = `A bad workman blames his tools
A bird in the hand is worth two in the bush
A change is as good as a rest
A friend in need is a friend indeed
A good beginning makes a good ending
A good name is better than riches
A journey of a thousand miles begins with a single step
A little help is worth a great deal of pity
A little learning is a dangerous thing
A penny saved is a penny earned
A picture is worth a thousand words
A place for everything and everything in its place
A problem shared is a problem halved
A rolling stone gathers no moss
A smooth sea never made a skilled sailor
A stitch in time saves nine
A watched pot never boils
Absence makes the heart grow fonder
Actions speak louder than words
After rain comes fair weather
All good things come to those who wait
All roads lead to Rome
All that glitters is not gold
All things are easy that are done willingly
All work and no play makes Jack a dull boy
An apple a day keeps the doctor away
An early start makes easy stages
Another day, another chance to begin again
Ask me no questions and I will tell you no lies
Bad news travels fast
Be slow to promise and quick to perform
Beauty is in the eye of the beholder
Better a small fish than an empty dish
Better late than never
Better safe than sorry
Better to ask the way than go astray
Better to light a candle than to curse the darkness
Birds of a feather flock together
Constant dripping wears away the stone
Do not count your chickens before they hatch
Do not cross the bridge until you come to it
Do not judge a book by its cover
Do not make a mountain out of a molehill
Do not put all your eggs in one basket
Early to bed and early to rise makes a man healthy, wealthy and wise
Every cloud has a silver lining
Every little helps
Every path has its puddle
Fall seven times, stand up eight
Fine words butter no parsnips
First come, first served
Fortune favours the brave
From small beginnings come great things
Good company on the road is the shortest cut
Good fences make good neighbours
Great oaks from little acorns grow
Half a loaf is better than no bread
Haste makes waste
Home is where the heart is
Honesty is the best policy
If at first you do not succeed, try, try again
If the cap fits, wear it
It is never too late to learn
It never rains but it pours
It takes two to make a quarrel
Kind words cost nothing and are worth much
Knowledge is power
Laughter is the best medicine
Learn to walk before you run
Least said, soonest mended
Let sleeping dogs lie
Little and often fills the purse
Little by little the bird builds its nest
Little drops of water make the mighty ocean
Little strokes fell great oaks
Look before you leap
Make hay while the sun shines
Many hands make light work
Measure twice and cut once
Money does not grow on trees
Nature does nothing in a hurry
Never put off until tomorrow what you can do today
No news is good news
Nothing ventured, nothing gained
One good turn deserves another
One swallow does not make a summer
Out of sight, out of mind
Patience is a tree whose root is bitter, but its fruit is very sweet
Practice makes perfect
Rome was not built in a day
Seeing is believing
Slow and steady wins the race
Still waters run deep
Strike while the iron is hot
The apple never falls far from the tree
The best things in life are free
The darkest hour is just before the dawn
The early bird catches the worm
The grass is always greener on the other side of the fence
The longest day must have an end
The pen is mightier than the sword
The proof of the pudding is in the eating
The squeaky wheel gets the oil
There is no place like home
There is no time like the present
Time and tide wait for no one
Too many cooks spoil the broth
Two heads are better than one
Variety is the spice of life
We never know the worth of water until the well is dry
Well begun is half done
What goes around comes around
What the eye does not see, the heart does not grieve over
When in Rome, do as the Romans do
When one door closes, another opens
When the cat is away, the mice will play
Where there is a will there is a way
You are never too old to learn
You can lead a horse to water, but you cannot make it drink
You cannot have your cake and eat it
You cannot teach an old dog new tricks`.split('\n').map(s => s.toUpperCase());
  // given: how much of the alphabet in the message is already in place. min: the shortest message, as a short one without help can have two answers.
  const LEVELS = { easy: { given: .5, min: 0 }, medium: { given: .25, min: 24 }, hard: { given: 0, min: 34 } };
  const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];

  const textEl = document.getElementById('text'), keysEl = document.getElementById('keys'), msg = document.getElementById('msg');
  const leftEl = document.getElementById('left'), hintsEl = document.getElementById('hints'), solvedEl = document.getElementById('solved');
  const clearBtn = document.getElementById('clear'), hintBtn = document.getElementById('hint'), showBtn = document.getElementById('show');
  const ov = MG.overlay(document.querySelector('.stage'));
  if (!ov.win) ov.win = ov.show; // an older shell.js has no celebration: show the plain message

  let level = MG.kids ? 'easy' : MG.store.get('cryptogram-level');
  if (!Object.prototype.hasOwnProperty.call(LEVELS, level)) level = 'easy';
  // code: letter → code letter. guess: code letter → the player's letter. fixed: code letters that cannot be changed. at: the chosen square.
  let saying, code, guess, fixed, at, hints, over, cells = [], keys = {};

  const uncode = c => Object.keys(code).find(k => code[k] === c);
  const say = (text = 'Tap a square, then choose the letter you think it is.') => { msg.textContent = text; };

  // Every letter gets another letter as its code, never itself.
  function cipher() {
    let to;
    do to = MG.shuffle([...AZ]); while (to.some((c, i) => c === AZ[i]));
    return Object.fromEntries([...AZ].map((c, i) => [c, to[i]]));
  }

  // The last messages played are kept on this device, so that they do not come back too soon.
  function pick() {
    let recent = [];
    try { const r = JSON.parse(MG.store.get('cryptogram-recent')); if (Array.isArray(r)) recent = r.filter(Number.isInteger).slice(-40); } catch { /* none yet, or damaged */ }
    const fit = SAYINGS.map((_, i) => i).filter(i => SAYINGS[i].length >= LEVELS[level].min), fresh = fit.filter(i => !recent.includes(i));
    const i = MG.shuffle(fresh.length ? fresh : fit)[0];
    MG.store.set('cryptogram-recent', JSON.stringify([...recent.filter(x => x !== i), i]));
    return SAYINGS[i];
  }

  function build() {
    cells = [];
    textEl.replaceChildren(...saying.split(' ').map(word => {
      const w = Object.assign(document.createElement('span'), { className: 'cg-word' });
      for (const c of word) {
        if (!AZ.includes(c)) { w.append(Object.assign(document.createElement('span'), { className: 'cg-mark', textContent: c })); continue; }
        const b = Object.assign(document.createElement('button'), { type: 'button', className: 'cg-cell' });
        const top = document.createElement('b'), low = Object.assign(document.createElement('i'), { textContent: code[c] }), k = cells.length;
        b.append(top, low);
        b.addEventListener('click', () => { if (!over) { at = k; say(); render(); } });
        cells.push({ b, top, c: code[c] });
        w.append(b);
      }
      return w;
    }));
  }

  function render() {
    const chosen = over ? '' : cells[at].c, taken = new Set(Object.values(guess));
    cells.forEach(({ b, top, c }, i) => {
      const g = guess[c] || '';
      if (top.textContent !== g) top.textContent = g;
      b.className = `cg-cell${fixed.has(c) ? ' fixed' : ''}${c === chosen ? ' same' : ''}${i === at && !over ? ' at' : ''}`;
      b.setAttribute('aria-label', g ? `Code ${c}, ${g}` : `Code ${c}, empty`);
      b.disabled = over;
    });
    for (const k of AZ) { keys[k].classList.toggle('taken', taken.has(k)); keys[k].disabled = over || [...fixed].some(c => guess[c] === k); }
    leftEl.textContent = new Set(cells.filter(x => !guess[x.c]).map(x => x.c)).size;
    hintsEl.textContent = hints;
    solvedEl.textContent = +MG.store.get('cryptogram-solved') || 0;
    clearBtn.disabled = over || !guess[chosen] || fixed.has(chosen);
    hintBtn.disabled = showBtn.disabled = over;
  }

  // Goes on to the next empty square, round the end if need be.
  function next() {
    for (let k = 1; k <= cells.length; k++) { const i = (at + k) % cells.length; if (!guess[cells[i].c]) { at = i; return; } }
  }

  function type(letter) {
    if (over) return;
    const c = cells[at].c;
    if (fixed.has(c)) return say('That letter is already right.');
    const other = Object.keys(guess).find(k => guess[k] === letter);
    if (other && fixed.has(other)) return;
    say();
    if (other && other !== c) { delete guess[other]; say(`${letter} has moved here. A letter can stand for only one code.`); }
    guess[c] = letter;
    after();
  }

  function after() {
    if (cells.some(x => !guess[x.c])) next();
    else if (cells.every(x => code[guess[x.c]] === x.c)) return solved();
    else say('Not quite yet. Some letters are not right.');
    render();
  }

  function solved() {
    over = true;
    MG.store.set('cryptogram-solved', (+MG.store.get('cryptogram-solved') || 0) + 1);
    say('You can read the whole message now.');
    render();
    ov.win('Message solved', hints ? 'You worked out the message.' : 'You worked out the message without a hint.', 'New message', () => newGame(), 1600);
  }

  function clear() {
    if (over || fixed.has(cells[at].c)) return;
    delete guess[cells[at].c];
    say();
    render();
  }

  // Puts the right letter in the chosen square, or in the first one that still needs it.
  function hint() {
    if (over) return;
    const right = c => code[guess[c]] === c, c = right(cells[at].c) ? (cells.find(x => !right(x.c)) || cells[at]).c : cells[at].c, letter = uncode(c);
    const other = Object.keys(guess).find(k => guess[k] === letter && k !== c);
    if (other) delete guess[other];
    guess[c] = letter;
    fixed.add(c);
    hints++;
    say('One letter is in place for you.');
    if (guess[cells[at].c] !== letter) at = cells.findIndex(x => x.c === c);
    after();
  }

  function show() {
    if (over) return;
    for (const x of cells) guess[x.c] = uncode(x.c);
    over = true;
    say('Here is the message.');
    render();
  }

  function newGame(l = level) {
    level = l;
    MG.store.set('cryptogram-level', level);
    saying = pick();
    code = cipher();
    guess = {};
    fixed = new Set();
    hints = 0;
    over = false;
    const used = MG.shuffle([...new Set(saying)].filter(c => AZ.includes(c)));
    for (const c of used.slice(0, Math.round(used.length * LEVELS[level].given))) { guess[code[c]] = c; fixed.add(code[c]); }
    ov.hide();
    build();
    at = cells.findIndex(x => !guess[x.c]);
    say();
    render();
  }

  for (const row of ROWS) {
    const r = Object.assign(document.createElement('div'), { className: 'cg-keys' });
    for (const k of row) {
      keys[k] = Object.assign(document.createElement('button'), { type: 'button', textContent: k });
      keys[k].addEventListener('click', () => type(k));
      r.append(keys[k]);
    }
    keysEl.append(r);
  }
  clearBtn.addEventListener('click', clear);
  hintBtn.addEventListener('click', hint);
  showBtn.addEventListener('click', show);
  document.getElementById('new').addEventListener('click', () => newGame());
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName || '') || document.querySelector('.sheet-wrap, .coach, .win.show') || document.body.classList.contains('drawer-open') || over) return;
    if (/^[a-z]$/i.test(e.key)) { const k = e.key.toUpperCase(); e.preventDefault(); if (!keys[k].disabled) type(k); }
    else if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); clear(); }
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); at = (at + (e.key === 'ArrowRight' ? 1 : -1) + cells.length) % cells.length; render(); }
  });

  // For the tests: read the message and its code.
  window.__cryptogram = { state: () => ({ level, saying, code: { ...code }, guess: { ...guess }, fixed: [...fixed], at, hints, over }), sayings: SAYINGS, cipher, levels: LEVELS };
  MG.seg(document.getElementById('level'), level, v => newGame(v));
  newGame();
})();
