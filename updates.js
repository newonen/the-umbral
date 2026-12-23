// updates.html: topic buttons and search over the notes. Without this file every note is still on the page.
const notes = [...document.querySelectorAll('.note')].map((el) => ({ el, topic: el.dataset.topic, text: `${el.textContent} ${el.dataset.more || ''}`.toLowerCase() }));
const months = [...document.querySelectorAll('.month')];
const chips = [...document.querySelectorAll('.chip')];
const find = document.querySelector('[data-find]');
const count = document.querySelector('[data-count]');
const none = document.querySelector('[data-none]');
let topic = '';

function render() {
  const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const n of notes) {
    const ok = (!topic || n.topic === topic) && words.every((w) => n.text.includes(w));
    n.el.hidden = !ok;
    if (ok) shown += 1;
  }
  for (const m of months) m.hidden = !m.querySelector('.note:not([hidden])');
  count.textContent = String(shown);
  none.hidden = shown > 0;
}

function pick(chip) {
  topic = chip.dataset.topic;
  for (const c of chips) c.setAttribute('aria-pressed', String(c === chip));
  render();
}

for (const chip of chips) chip.addEventListener('click', () => pick(chip));
find.addEventListener('input', render);
// a link to a note that a filter is hiding: show everything again
window.addEventListener('hashchange', () => {
  const target = document.getElementById(location.hash.slice(1));
  if (!target?.hidden) return;
  find.value = '';
  pick(chips[0]);
  target.scrollIntoView();
});
