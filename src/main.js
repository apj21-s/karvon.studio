// Shared behaviour: which version of the page runs, product tabs, the copy button.
const root = document.documentElement;
document.querySelectorAll('[data-year]').forEach((el) => (el.textContent = String(new Date().getFullYear())));

/* The 3D site when the browser can draw it (index.html decides and sets .live), the drawn models otherwise. */
const flat = () => { root.classList.remove('live'); return import('./flat.js'); };
if (root.classList.contains('live')) import('./world/page.js').then((m) => m.start()).catch((e) => { console.warn(e); flat(); });
else flat();

/* ---------- Product screens: tabs ---------- */
for (const viewer of document.querySelectorAll('[data-viewer]')) {
  const tabs = [...viewer.querySelectorAll('[role="tab"]')];
  const caption = viewer.querySelector('.viewer__caption'); // phones show one description at a time
  const open = (i, focus) => {
    tabs.forEach((t, j) => {
      t.setAttribute('aria-selected', String(i === j));
      t.tabIndex = i === j ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).classList.toggle('is-open', i === j);
    });
    caption.textContent = tabs[i].querySelector('span').textContent;
    if (focus) tabs[i].focus();
  };
  viewer.show = open;
  tabs.forEach((t, i) => t.addEventListener('click', () => { viewer.dataset.picked = '1'; open(i); }));
  viewer.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    const i = tabs.indexOf(document.activeElement);
    const to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    open((to + tabs.length) % tabs.length, true);
  });
  // fetch the hidden screens once the viewer is close, so switching is instant
  new IntersectionObserver((entries, io) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    viewer.querySelectorAll('img').forEach((img) => (img.loading = 'eager'));
    io.disconnect();
  }, { rootMargin: '400px' }).observe(viewer);
}

/* ---------- Copy the address ---------- */
for (const button of document.querySelectorAll('[data-copy]')) {
  const label = button.querySelector('span'), idle = label.textContent;
  let timer = 0;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      label.textContent = 'Copied';
      dispatchEvent(new Event('karvon:cheer'));
    } catch {
      label.textContent = 'Press Ctrl+C';
      getSelection().selectAllChildren(button.previousElementSibling);
    }
    clearTimeout(timer);
    timer = setTimeout(() => (label.textContent = idle), 2200);
  });
}
