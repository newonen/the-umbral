/**
 * The summon table on summon.html: pick a pack, open it, see what the bot would have given you.
 * Rates and heroes: packs-data.js (made from the bot). The draw: summon-sim.js. Umbra's lines go to hover.js.
 */
import data from './packs-data.js';
import { openPack, RARITIES } from './summon-sim.js';

const table = document.querySelector('[data-sim]');
const t = window.UMBRAL_T, lang = window.UMBRAL_LANG || 'en';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FLIP_GAP = calm ? 60 : 130;     // ms between one card and the next
const WAIT_FOR_ART = 2500;            // a slow line never holds the pack longer than this
const PACK_LIMIT = 5000;              // the hunt for an LR gives up here

const $ = (name) => table.querySelector(`[data-${name}]`);
const cards = $('cards'), openButton = $('open'), untilButton = $('until'), heard = $('heard');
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

const src = (c) => `img/pulls/${c.hero.id}_${c.rarity.toLowerCase()}.webp`;
const pause = (ms) => new Promise((done) => { setTimeout(done, ms); });

function back() {
  const li = document.createElement('li');
  li.className = 'sim-card';
  li.innerHTML = '<span class="sim-card__in"><span class="sim-card__back"></span></span>';
  return li;
}
const lay = (n) => cards.replaceChildren(...Array.from({ length: n }, back));

let turn = 0;
async function show(pack, pull, line) {
  const mine = ++turn;
  lay(pull.length);
  heard.textContent = '';
  const arts = pull.map((c) => {
    const img = new Image(300, 450);
    img.className = 'sim-card__face';
    img.alt = `${c.hero.n}, ${c.rarity}`;
    img.src = src(c);
    return img;
  });
  await Promise.race([Promise.allSettled(arts.map((a) => a.decode())), pause(WAIT_FOR_ART)]);
  for (const [i, li] of [...cards.children].entries()) {
    if (mine !== turn) return;
    li.dataset.rarity = pull[i].rarity;
    li.firstElementChild.append(arts[i]);
    void li.offsetWidth;                // the face is in place before the card turns
    li.classList.add('is-open');
    await pause(FLIP_GAP);
  }
  if (mine !== turn) return;
  count(pack);
  heard.textContent = pull.map((c) => `${c.hero.n}, ${c.rarity}`).join('. ');
  speak(line);
}

function pick() {
  turn += 1;
  const pack = chosen();
  openButton.textContent = t('sim.open', { p: pack.name });
  $('gold').parentElement.hidden = !pack.cost;
  lay(data.size);
  heard.textContent = '';
  count(pack);
}

openButton.addEventListener('click', () => {
  const pack = chosen(), pull = draw(pack);
  show(pack, pull, comment(pull));
});
untilButton.addEventListener('click', () => {
  const pack = chosen();
  let pull, packs = 0;
  do { pull = draw(pack); packs += 1; } while (packs < PACK_LIMIT && !pull.some((c) => c.rarity === 'LR'));
  show(pack, pull, huntComment(packs));
});
document.querySelectorAll('[name="pack"]').forEach((r) => r.addEventListener('change', pick));
pick();
table.classList.add('is-ready');
