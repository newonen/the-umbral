// updates.html: which week is open. The address decides it (#week-2026-12-21) and umbral.css shows it, so the page works without this file.
const cards = [...document.querySelectorAll('.week-cards a')];
const latest = document.querySelector('.week--latest');

function mark() {
  const open = document.querySelector(`.week[id="${CSS.escape(location.hash.slice(1))}"]`) ?? latest;
  for (const c of cards) {
    if (c.hash === `#${open.id}`) c.setAttribute('aria-current', 'true');
    else c.removeAttribute('aria-current');
  }
  // «skip to the content» goes to the week that is open, not back to the latest
  document.querySelector('.skip-link')?.setAttribute('href', `#${open.id}`);
  return open;
}

window.addEventListener('hashchange', () => {
  if (/^(#week-.*|#updates|)$/.test(location.hash)) mark().scrollIntoView({ block: 'start' });
});
mark();
