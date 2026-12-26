/**
 * One pack, drawn the way the bot does it (Game.summon in the bot), draw by draw and in the same order:
 * five rarities, the guarantee, the Lucky Summon, then a hero for each card.
 * `rng(n)` gives a whole number from 0 to n - 1. The numbers come from packs-data.js.
 */
export const RARITIES = ['R', 'SR', 'UR', 'LR'];
const rank = (r) => RARITIES.indexOf(r);

function rarity(rates, roll) {
  for (const r of RARITIES) {
    roll -= rates[r];
    if (roll < 0) return r;
  }
  throw new Error('rates must add up to 10000');
}

export function openPack(pack, { size, lucky, heroes }, rng) {
  const drawn = Array.from({ length: size }, () => rarity(pack.rates, rng(10000)));
  if (pack.guarantee && !drawn.some((r) => rank(r) >= rank(pack.guarantee))) drawn[rng(size)] = pack.guarantee;
  const isLucky = rng(10000) >= 10000 - lucky;
  if (isLucky) drawn.push(rng(pack.rates.UR + pack.rates.LR) < pack.rates.LR ? 'LR' : 'UR');
  const stars = heroes.filter((h) => h.lr);
  return drawn.map((r, i) => {
    const pool = r === 'LR' ? stars : heroes;
    return { hero: pool[rng(pool.length)], rarity: r, lucky: isLucky && i === drawn.length - 1 };
  });
}
