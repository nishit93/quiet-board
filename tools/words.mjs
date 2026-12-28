// Builds shared/words.js, the word lists used by the word games. Only needed when the lists should change:
//   node tools/words.mjs <enable1.txt> <scowl folder>/final
// ENABLE (public domain) says which words are real. SCOWL (licence in shared/words-license.txt) says which are common.
// The two lists below are written in rot13 (each letter moved 13 places) so that this file is not itself full of rude words.
import { readFileSync, writeFileSync } from 'node:fs';
const rot = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
// Never accepted, in any game. A star also covers longer words that begin the same way.
const RUDE = 'nany* nahf* nefr* nff nffrf nffrq ovgpu* obbo* obare* obax* obfbz* ohttre* ohz ohzf ohgg ohggf pyvg* pbpx pbpxf pbpxl pbba* penc* phz phzf phag* qnza* qnexl qntb* qvpx* qvxr qvxrf qvyqb* qvyqb qbat qbatf qlxr* rarzn* snt sntf snttl snaal sneg* sngfb srpx* srypu sevt sevtf shpx* tbbx* tbl tblvz tlcfl tlc tlcf uryy uryyf ubaxl* ubzb ubzbf ubeal ubbpu ubbre* uhffl wnc wncf wvfz* wvmm* wrj wrjf xvxr* xvaxl xenhg* yrfob* yrmml yrm yrmrf ybvaf zvys zvpx zvpxf anapr anapl anmv* arteb* avtt* abbxl ahqr ahqrf ahqvr betl betv* betnf* cnxv* cnafl crpxre crr crrq crrvat crrf cravf* cvff* cbbs* cbba* cbbc* cbea* cbkl cevpx* chor* chovp chffl* chgm dhrre* dhvz* encr* encrf encre* encva* erpghz fpebg* frzra frk* fuvg* fuvgr* fxnax* fyhg* fzhg fzhgf fzhggl fbq fbqf fcrez* fcvp fcvpf fcnm* fdhnj* gneq* grng* grfgrf gvg gvgf gvggl gbxr gbxrf genaal gheq* gjng* intva* ihyin* jnax* jrapu* juber* jbt jbtf jbc jbcf lvq lvqf lbav* ub ubf uhzc uhzcf uhzcl cvzc* ghfu* ghful ovzob* fchax* fphz* srprf srpny tebva enaql yhfgl yhfg* rerpg* onyyfl pbbpu* pbbfu zbsb* qbcrq urebva bcvhz whaxl obat obatf errsre nob nobf obpur* puvax* erqfxva ylapu* wvtno* ohoon ohool tvzcl tvzc tvzcf pevcc* fcnm ergneq* zbeba* vqvbg* qhapr unerz* vaprfg crqb* encvfg zbyrfg* xnxn* pnpn* chorf pbbaf qnexvr jrgonpx cncvfg sryyng* travgny* nffubyr* wnpxnff* ohyyfuvg ubefrfuv* gvggvrf snttbg* fbqbz* rebgvp* tbanq* tlcfvrf cebfgvg*';
// Real words a player may type, but never shown as a start, a goal or part of an answer: gloomy, violent, grown-up or unkind.
const GRIM = 'xvyy* qrnq* qvr qvrq qvrf qlvat qrngu* tha thaf obzo* jne jnef fubg fubbg* fgno* zheqre* qeht* qehax* orre* jvar* ehz tva nyr nyrf one cho ibqxn cbg jrrq* penpx* pbxr* qbcr* zrgu* fzbxr* pvtne* cvyy cvyyf tbq tbqf qrivy* fngna* qrzba* rivy* ungr* htyl sng snggl qhzo* fghcvq ynzr ybfre* onat* tnat* wrex* fhpx* xabo* onyyf fgevc* fgvss funt* fynt* ubr ubrf unfu fangpu avcf genzc fpng oybj oybbql oybbq* tber* pbecfr gbzo* tenir* unat uhat abbfr fynl* fynva pnapre vyy fvpx* fva fvaf tnl gubat* oen oenf orq ynvq ynl frkl xvff* ohfg* oernfg* guvtu* jbzo ovegu ghzbe hypre ibzvg* chxr* fabg* ohec* oyrrq* jbhaq* gbegher juvc* fync* nohfr* cnavp* areq* sernx* guht* znsvn evbg* erory* fcvg* fcng hevar chf yvpr pevzr* pehry* jerpx* natel entr* srne* funzr* thvyg* ehva* ybff rivpg nefba rarzl ceb pba bcf puv eri yrjq anxrq zbna tbel ovtbg fyvg htu phyg fynir* cfv cuv rgn rgp ivn hcf uhu uhz jrr urf gul rer anl avy fvp ful qbr nobeg* nohf* nqqvpg* nypbuby* nathvfu neerfg* nffnhyg* ngebpvg* onfgneq* orngra orggvat ohyyrg* ohevrq ohelvat ohevny* pnfhnyg* pbaqbz* pbaivpg* pbecfr* pevzvany* qnzarq qnzavat qrzvfr qrcerff* qrceni* qrenatrq qrfcnve* qvfrnf* qvibep* rkrphg* snfpvfg* sngny* srghf svygul shareny* trabpvqr trfgncb tunfgyl teranqr* thasver* thafuvc* unaqvpnc* ungerq* urerfl ubeevq ubeevs* ubeevo* ubfgntr* ubfgvy* vyyarff* vasrpg* vasrevbe vawhe* vafnar* vafhyg* vainfvba yrfovna* yrguny yvdhbe* yhangvp* znqarff znqqra* znffnper* zvfrel zbnarq zbnavat zbegny* zhgvyng* anhtugl anfgvre anfgvrfg ahqvgl bofpra* bireqbfr* cnenabv* creire* cvfgby* cynth* cbvfba* cbiregl certana* cevfba* chavfu* enpv* encvat fnintr* fpernz* frqhp* fvyrapre fvashy fvaare* fzbxv* fbeqvq fgrevyr fgnei* fgenaty* fgevccre* fhssre* fhvpvq* fhetrel greebe* guehfg* gbonppb gbezrag* gbeghe* gentrq* gentvp genhzn* glenag* ivpgvz* ivbyra* ivetva* ihytne jnesner jnegvzr jrncba* juvfxl juvfxrl jerpx* jergpu* zvffvyr* oneone* qrgnvare';
// Harmless words that begin like a rude one.
const FINE = /^(analo|analy|farth)/;
const tester = list => { const exact = new Set(), starts = []; for (const w of rot(list).split(' ')) w.endsWith('*') ? starts.push(w.slice(0, -1)) : exact.add(w); return w => exact.has(w) || starts.some(s => w.startsWith(s)); };
const isRude = tester(RUDE), rude = w => isRude(w) && !FINE.test(w), grim = tester(GRIM);

const [enableFile, scowl] = process.argv.slice(2);
const ok = w => /^[a-z]{3,8}$/.test(w);
const level = {};
for (const n of [10, 20, 35]) for (const part of ['english', 'american', 'british']) {
  let text = ''; try { text = readFileSync(`${scowl}/${part}-words.${n}`, 'latin1'); } catch { /* not every part exists */ }
  for (const w of text.split(/\r?\n/)) if (ok(w) && !(w in level)) level[w] = n;
}
const real = [...new Set(readFileSync(enableFile, 'utf8').split(/\r?\n/).filter(ok))].filter(w => !rude(w)).sort();
const out = {};
for (const len of [3, 4, 5]) {
  const all = real.filter(w => w.length === len);
  // Simple plurals and he/she forms (cats, runs) are left out of the puzzles: they are dull starts and goals.
  const easy = all.filter(w => level[w] <= 20 && !grim(w) && !/[^s]s$/.test(w.length > 3 ? w : ''));
  const known = all.filter(w => level[w] <= 35 && !grim(w) && !easy.includes(w));
  const rest = all.filter(w => !easy.includes(w) && !known.includes(w));
  out[len] = [easy, known, rest].map(l => l.join(''));
  console.log(len, 'letters: easy', easy.length, 'known', known.length, 'other real words', rest.length);
}
// Longer words are used by Anagrams only, so besides the easy words just those made of the same letters are kept (a full list would
// be a quarter of a megabyte).
const letters = w => [...w].sort().join('');
for (const len of [6, 7, 8]) {
  const all = real.filter(w => w.length === len);
  const easy = all.filter(w => level[w] <= 20 && !grim(w) && !/[^s]s$/.test(w)), sets = new Set(easy.map(letters));
  const same = all.filter(w => sets.has(letters(w)) && !easy.includes(w)), known = same.filter(w => level[w] <= 35 && !grim(w));
  out[len] = [easy, known, same.filter(w => !known.includes(w))].map(l => l.join(''));
  console.log(len, 'letters: easy', easy.length, 'known', known.length, 'other words of the same letters', same.length - known.length);
}
writeFileSync(new URL('../shared/words.js', import.meta.url), `// Word lists for the word games, made by tools/words.mjs (licence: shared/words-license.txt). For each word length: easy words, other
// well-known words, and the remaining real words, each run together without spaces.
window.MGWords = ${JSON.stringify(out)};
`);

// Letter Wheel: a player can type any word that fits in the wheel, so it also needs the longer words that the lists above leave out.
// Its wheels are made from the easy words of 5 to 8 letters without an S.
const cut = (s, n) => s.match(new RegExp(`.{${n}}`, 'g')) || [];
const tally = w => { const a = new Uint8Array(26); for (const c of w) a[c.charCodeAt(0) - 97]++; return a; };
const wheels = [6, 7, 8].flatMap(n => cut(out[n][0], n)).filter(w => !w.includes('s')).map(tally), wheel = {};
for (const len of [6, 7, 8]) {
  const have = new Set(out[len].flatMap(s => cut(s, len)));
  const extra = real.filter(w => w.length === len && !w.includes('s') && !have.has(w)).filter(w => { const a = tally(w); return wheels.some(b => a.every((n, i) => n <= b[i])); });
  const known = extra.filter(w => level[w] <= 35 && !grim(w));
  wheel[len] = [known, extra.filter(w => !known.includes(w))].map(l => l.join(''));
  console.log(len, 'letters for the wheel: known', known.length, 'other', extra.length - known.length);
}
writeFileSync(new URL('../shared/wheel.js', import.meta.url), `// More words for Letter Wheel, made by tools/words.mjs (licence: shared/words-license.txt). For each word length: well-known words, and
// the remaining real words, each run together without spaces.
window.MGWheelWords = ${JSON.stringify(wheel)};
`);
