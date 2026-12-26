/**
 * The summon table on summon.html: pick a pack, open it, see what the bot would have given you.
 * Rates and heroes: packs-data.js (made from the bot). The draw: summon-sim.js. Umbra's lines go to hover.js.
 * The opening is one GSAP timeline: the pack shakes, tears, deals its cards face down and turns them, the LR last.
 * A click while it plays jumps to the end. With reduced motion, or if GSAP does not load, the cards just appear.
 */
import data from './packs-data.js';
import { openPack, RARITIES } from './summon-sim.js';

const table = document.querySelector('[data-sim]');
const t = window.UMBRAL_T, lang = window.UMBRAL_LANG || 'en';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WAIT_FOR_ART = 2500;            // a slow line never holds the pack longer than this
const PACK_LIMIT = 5000;              // the hunt for an LR gives up here

const $ = (name) => table.querySelector(`[data-${name}]`);
const cards = $('cards'), foil = $('foil'), dark = $('dark'), openButton = $('open'), untilButton = $('until'), heard = $('heard');
const number = (n) => n.toLocaleString(lang);
const percent = (n) => n.toLocaleString(lang, { style: 'percent', maximumFractionDigits: 1 });

const rng = (n) => {
  const limit = Math.floor(2 ** 32 / n) * n, box = new Uint32Array(1);
  do crypto.getRandomValues(box); while (box[0] >= limit);
  return box[0] % n;
};

/* ---------------------------------------------------------------- Umbra (game text: English) */

const LINES = {
  low: [['salty', "Good news: the merge table is always hungry."], ['tea', "I've seen worse. I printed worse."], ['popcorn', 'R stands for Really? Again?'], ['ok', "Five cards. That's the nicest true thing I can say."]],
  ur: [['smirk', 'A UR. Act normal, the others can smell it.'], ['gold', 'Ten of those merge into an LR. You are getting closer, slowly.'], ['think', "Respectable. Don't show it to anyone with an LR."]],
  lr: [['lrpull', 'An LR, and you spent it on the practice table.'], ['shock', "Of course it drops here, where it doesn't count."], ['cry', 'It came out for a website. For me it hides.']],
  many: [['whale', "More than one LR in a pack. I'm checking the machine."]],
  lucky: [['hype', "Six cards. The pack miscounted and I'm keeping quiet."]],
};
let last = '';
function speak(line) {
  last = line[1];
  document.dispatchEvent(new CustomEvent('umbral:says', { detail: line }));
}
function comment(pull) {
  const best = pull.filter((c) => c.rarity === 'LR').length;
  const key = best > 1 ? 'many' : best ? 'lr' : pull.some((c) => c.lucky) ? 'lucky' : pull.some((c) => c.rarity === 'UR') ? 'ur' : 'low';
  const fresh = LINES[key].filter((l) => l[1] !== last);
  return (fresh.length ? fresh : LINES[key])[rng(fresh.length || LINES[key].length)];
}
function huntComment(packs) {
  if (packs === 1) return ['rage', 'First pack. I had a whole speech ready about patience.'];
  return ['trophy', `${number(packs)} packs to meet one LR. Remember that number in the shop.`];
}

/* ---------------------------------------------------------------- the tally, one per pack */

const tallies = new Map(data.packs.map((p) => [p.id, { packs: 0, cards: 0, R: 0, SR: 0, UR: 0, LR: 0 }]));
const chosen = () => data.packs.find((p) => p.id === document.querySelector('[name="pack"]:checked').value);

function draw(pack) {
  const pull = openPack(pack, data, rng), sum = tallies.get(pack.id);
  sum.packs += 1;
  sum.cards += pull.length;
  for (const c of pull) sum[c.rarity] += 1;
  return pull;
}
function count(pack) {
  const sum = tallies.get(pack.id);
  $('packs').textContent = number(sum.packs);
  $('gold').textContent = number(sum.packs * pack.cost);
  for (const r of RARITIES) {
    $(`n-${r.toLowerCase()}`).textContent = number(sum[r]);
    $(`p-${r.toLowerCase()}`).textContent = sum.cards ? percent(sum[r] / sum.cards) : '';
  }
}

/* ---------------------------------------------------------------- the cards */

const FOIL_ART = { daily: 'monkey_d_luffy', basic: 'sasuke_uchiha', premium: 'satoru_gojo', lr: 'ryomen_sukuna', common: 'megumi_fushiguro' };
const SPARKS = 16;
const USED_TO_IT = 3;                 // after this many packs the opening runs faster
const src = (c) => `img/pulls/${c.hero.id}_${c.rarity.toLowerCase()}.webp`;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });
// a plain script: GSAP's file sets window.gsap and cannot run as a module
const gsapReady = calm ? Promise.resolve(null) : new Promise((done) => {
  const tag = document.createElement('script');
  tag.src = 'vendor/gsap.min.js';
  tag.onload = () => done(window.gsap ?? null);
  tag.onerror = () => { console.warn('GSAP did not load: the cards appear without the opening'); done(null); };
  document.head.append(tag);
});

function lay(faces) {
  cards.replaceChildren(...faces.map(({ rarity }) => {
    const li = document.createElement('li');
    li.className = 'sim-card';
    if (rarity) li.dataset.rarity = rarity;
    li.innerHTML = '<span class="sim-card__in"><span class="sim-card__back"></span></span>';
    return li;
  }));
}
/** A sealed pack on the table; the cards keep their room so nothing below moves. */
function seal(pack) {
  lay(Array.from({ length: data.size }, () => ({})));
  table.dataset.state = 'sealed';
  foil.dataset.pack = pack.id;
  $('foil-name').textContent = pack.name;
  $('foil-art').src = `img/char/${FOIL_ART[pack.id]}.webp`;
  foil.hidden = false;
}

let turn = 0, playing = null, opened = 0;
function stop(gsap) {
  playing?.kill();
  playing = null;
  gsap?.set([foil, ...foil.children, dark], { clearProps: 'transform,opacity,visibility' });
}

function appear(faces) {
  foil.hidden = true;
  table.dataset.state = 'open';
  [...cards.children].forEach((li, i) => { li.firstElementChild.append(faces[i]); li.classList.add('is-open'); });
}

function opening(gsap, pull, faces, wasOpen, done) {
  const lis = [...cards.children], insides = lis.map((li) => li.firstElementChild);
  const home = foil.getBoundingClientRect(), cx = home.left + home.width / 2, cy = home.top + home.height / 2;
  const from = lis.map((li) => { const r = li.getBoundingClientRect(); return { x: cx - r.left - r.width / 2, y: cy - r.top - r.height / 2 }; });
  insides.forEach((el, i) => el.append(faces[i]));
  gsap.set(insides, { transformPerspective: 900 });
  gsap.set(lis, { autoAlpha: 0 });
  table.dataset.state = 'open';
  const [body, top] = foil.children;
  const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: done });
  if (wasOpen) tl.from(foil, { y: -420, rotation: -9, duration: 0.42 });
  tl.to(foil, { keyframes: { x: [0, -5, 6, -7, 7, -4, 0], rotation: [0, -1.4, 1.6, -2, 2, -1, 0] }, duration: 0.5, ease: 'none' })
    .to(top, { x: 150, y: -70, rotation: 38, autoAlpha: 0, duration: 0.42 }, 'tear')
    .to(foil, { scale: 1.06, duration: 0.16 }, 'tear')
    .fromTo(lis, { x: (i) => from[i].x, y: (i) => from[i].y, scale: 0.7, rotation: 0 }, { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.55, stagger: 0.06 }, 'tear+=0.16')
    .to(lis, { autoAlpha: 1, duration: 0.01, stagger: 0.06 }, 'tear+=0.16')
    .to(foil, { y: 190, rotation: 5, autoAlpha: 0, duration: 0.45, ease: 'power2.in' }, 'tear+=0.36')
    .set(foil, { display: 'none' });
  const turnOver = (i, at) => tl.to(insides[i], { rotationY: 180, duration: 0.5, ease: 'power2.inOut' }, at)
    .call(() => lis[i].classList.add('is-open'), null, '<0.25');
  tl.addLabel('turn', '>-0.1');
  pull.map((c, i) => i).filter((i) => pull[i].rarity !== 'LR').forEach((i, n) => turnOver(i, `turn+=${n * 0.17}`));
  pull.forEach((c, i) => {
    if (c.rarity !== 'LR') return;
    const sparks = Array.from({ length: SPARKS }, () => lis[i].appendChild(document.createElement('i')));
    tl.to(dark, { opacity: 1, duration: 0.35 }, '>-0.1')
      .to(lis[i], { scale: 1.14, duration: 0.5, ease: 'power2.inOut' }, '<');
    turnOver(i, '>-0.05');
    tl.fromTo(sparks, { x: 0, y: 0, opacity: 1, scale: 1 }, {
      x: (n) => Math.cos((n / SPARKS) * Math.PI * 2) * gsap.utils.random(90, 170),
      y: (n) => Math.sin((n / SPARKS) * Math.PI * 2) * gsap.utils.random(110, 200),
      rotation: 'random(-180, 180)', opacity: 0, scale: 0.4, duration: 0.8, immediateRender: false, // or they would give the LR away
    }, '<')
      .to(lis[i], { scale: 1, duration: 0.45 }, '<0.35')
      .to(dark, { opacity: 0, duration: 0.45 }, '<');
  });
  return tl.timeScale(opened > USED_TO_IT ? 1.6 : 1);
}

async function show(pack, pull, line) {
  const mine = ++turn, wasOpen = table.dataset.state === 'open';
  heard.textContent = '';
  const faces = pull.map((c) => {
    const img = new Image(300, 450);
    img.className = 'sim-card__face';
    img.alt = `${c.hero.n}, ${c.rarity}`;
    img.src = src(c);
    return img;
  });
  const [gsap] = await Promise.all([gsapReady, Promise.race([Promise.allSettled(faces.map((f) => f.decode())), pause(WAIT_FOR_ART)])]);
  if (mine !== turn) return;
  stop(gsap);
  seal(pack);
  lay(pull);
  opened += 1;
  const done = () => {
    playing = null;
    foil.hidden = true;
    if (gsap) { stop(gsap); gsap.set(foil, { clearProps: 'all' }); }
    count(pack);
    heard.textContent = pull.map((c) => `${c.hero.n}, ${c.rarity}`).join('. ');
    speak(line);
  };
  if (gsap) playing = opening(gsap, pull, faces, wasOpen, done);
  else { appear(faces); done(); }
}

let waiting = false;
async function open(untilLR) {
  if (playing) { playing.progress(1); return; }
  if (waiting) return;
  waiting = true;
  const pack = chosen();
  let pull, packs = 0;
  do { pull = draw(pack); packs += 1; } while (untilLR && packs < PACK_LIMIT && !pull.some((c) => c.rarity === 'LR'));
  try { await show(pack, pull, untilLR ? huntComment(packs) : comment(pull)); } finally { waiting = false; }
}

async function pick() {
  const mine = ++turn, pack = chosen();
  openButton.textContent = t('sim.open', { p: pack.name });
  $('gold').parentElement.hidden = !pack.cost;
  heard.textContent = '';
  playing?.kill();
  playing = null;
  seal(pack);
  count(pack);
  const gsap = await gsapReady;
  if (mine !== turn || !gsap) return;
  stop(gsap);
  gsap.set(foil, { clearProps: 'all' });
  playing = null;
  gsap.from(foil, { y: -40, rotation: -4, autoAlpha: 0, duration: 0.45, ease: 'power3.out', overwrite: true });
}

openButton.addEventListener('click', () => open(false));
foil.addEventListener('click', () => open(false));
untilButton.addEventListener('click', () => open(true));
document.querySelectorAll('[name="pack"]').forEach((r) => r.addEventListener('change', pick));
pick();
table.classList.add('is-ready');
