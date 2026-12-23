// Build-time HTML fragments generated from SITE (used by the Vite plugin in vite.config.js).
// Content is rendered into the static page so it is readable without JavaScript.
import { SITE } from './site.js';
import { PIECES, MARK_SIZE, TONES } from '../intro/mark-geometry.js';
import { WORDMARK } from '../model/wordmark.js';
import { modelSVG } from '../model/relief.js';
import { HERO, APPROACH, CONTACT } from '../model/scenes.js';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const isExternal = (href) => /^https?:\/\//.test(href);
const linkAttrs = (href) => (isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '');

export function markSVG({ className = '', title = '', mono = false } = {}) {
  const polys = PIECES.map((p) => {
    const pts = p.points.map(([x, y]) => `${x},${y}`).join(' ');
    const fill = mono ? 'currentColor' : TONES[p.tone];
    return `<polygon data-tone="${p.tone}" points="${pts}" fill="${fill}"/>`;
  }).join('');
  const a11y = title ? `role="img" aria-label="${esc(title)}"` : 'aria-hidden="true" focusable="false"';
  return `<svg class="${className}" viewBox="0 0 ${MARK_SIZE.w} ${MARK_SIZE.h}" ${a11y}>${polys}</svg>`;
}

export function headMeta() {
  const u = SITE.url;
  const lines = [
    `<title>${esc(SITE.title)}</title>`,
    `<meta name="description" content="${esc(SITE.description)}">`,
    `<meta name="theme-color" content="${SITE.themeColor}">`,
    `<link rel="icon" href="favicon.svg" type="image/svg+xml">`,
    `<link rel="icon" href="favicon-32.png" sizes="32x32" type="image/png">`,
    `<link rel="apple-touch-icon" href="apple-touch-icon.png">`,
    `<link rel="manifest" href="site.webmanifest">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${esc(SITE.name)}">`,
    `<meta property="og:title" content="${esc(SITE.title)}">`,
    `<meta property="og:description" content="${esc(SITE.description)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(SITE.title)}">`,
    `<meta name="twitter:description" content="${esc(SITE.description)}">`,
  ];
  if (u) {
    const org = { '@context': 'https://schema.org', '@type': 'Organization', name: SITE.name, url: u, logo: u + 'brand/karvon-mark.png' };
    if (SITE.email) org.email = SITE.email;
    lines.push(
      `<link rel="canonical" href="${esc(u)}">`,
      `<meta property="og:url" content="${esc(u)}">`,
      `<meta property="og:image" content="${esc(u)}og-image.png">`,
      `<meta property="og:image:width" content="1200">`,
      `<meta property="og:image:height" content="630">`,
      `<meta property="og:image:alt" content="The KARVON mark as an architectural model, beside the words KARVON STUDIO">`,
      `<meta name="twitter:image" content="${esc(u)}og-image.png">`,
      `<script type="application/ld+json">${JSON.stringify(org)}</script>`,
    );
  }
  return lines.join('\n    ');
}


const ARROW = '<svg class="arrow" viewBox="0 0 12 12" aria-hidden="true"><path d="M2.5 9.5 9.5 2.5M4 2.5h5.5V8" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';
const NEW_TAB = '<span class="sr-only"> (opens in a new tab)</span>';
const host = (href) => new URL(href).host.replace(/^www\./, '');
const fullName = (p) => (p.byline ? `${p.name} ${p.byline}` : p.name);
const mainLink = (p) => p.links.find((l) => l.primary) || p.links[0];

/** Logo lockup: the mark and the outlined wordmark. */
export const lockup = () =>
  `${markSVG({ className: 'lockup__mark' })}<svg class="lockup__word" viewBox="${WORDMARK.viewBox}" aria-hidden="true" focusable="false"><path d="${WORDMARK.d}" fill="currentColor"/></svg>`;

export const heroModel = () => modelSVG(HERO);
export const approachModel = () => modelSVG(APPROACH);
export const contactModel = () => modelSVG(CONTACT);

/** The two products under the hero text, as plain links. */
export function heroProducts() {
  return SITE.products.map((p) => {
    const l = mainLink(p);
    return `<li><a href="${esc(l.href)}"${linkAttrs(l.href)}><strong>${esc(fullName(p))}</strong><span class="work__what">${esc(p.category)}</span><span class="work__host">${esc(host(l.href))}${ARROW}</span>${NEW_TAB}</a></li>`;
  }).join('');
}

const picture = (s, eager) =>
  `<img src="${s.src}.webp" srcset="${s.src}-800.webp 800w, ${s.src}.webp 1600w" sizes="(min-width: 1000px) 62vw, 92vw" alt="${esc(s.alt)}" width="1600" height="900" loading="${eager ? 'eager' : 'lazy'}" decoding="async">`;

/** One case per product: the problem, what was built, its screens (tabs), and what it does. */
export function products() {
  return SITE.products.map((p) => {
    const id = `product-${p.id}`;
    const others = p.links.filter((l) => l !== mainLink(p));
    return `
        <article class="case case--${p.id}" id="${id}" aria-labelledby="${id}-name">
          <header class="case__head">
            <img class="case__logo" src="${p.logo}" alt="" width="64" height="64" decoding="async">
            <h3 class="case__name" id="${id}-name">${esc(p.name)}${p.byline ? ` <span>${esc(p.byline)}</span>` : ''}</h3>
          </header>
          <div class="case__why">
            <h4>The problem</h4>
            <p>${esc(p.problem)}</p>
          </div>
          <div class="case__built">
            <h4>What we built</h4>
            <p>${esc(p.summary)}</p>
            <p class="case__links">
              <a class="button" href="${esc(mainLink(p).href)}"${linkAttrs(mainLink(p).href)}>${esc(mainLink(p).label)}${ARROW}${NEW_TAB}</a>
              ${others.map((l) => `<a class="link" href="${esc(l.href)}"${linkAttrs(l.href)}>${esc(l.label)}${ARROW}${NEW_TAB}</a>`).join('')}
            </p>
          </div>
          <div class="viewer" data-viewer>
            <div class="viewer__tabs" role="tablist" aria-label="${esc(fullName(p))} screens" aria-orientation="vertical">
              ${p.screens.map((s, i) => `<button type="button" role="tab" id="${id}-tab-${i}" aria-controls="${id}-screen-${i}" aria-selected="${i === 0}"${i === 0 ? '' : ' tabindex="-1"'}><strong>${esc(s.label)}</strong><span>${esc(s.text)}</span></button>`).join('')}
            </div>
            <div class="slab"><div class="slab__face">
              ${p.screens.map((s, i) => `<figure role="tabpanel" id="${id}-screen-${i}" aria-labelledby="${id}-tab-${i}"${i === 0 ? ' class="is-open"' : ''}>${picture(s)}<figcaption>${esc(s.text)}</figcaption></figure>`).join('')}
            </div></div>
            <p class="viewer__caption" aria-hidden="true">${esc(p.screens[0].text)}</p>
          </div>
          <dl class="case__does">
            ${p.capabilities.map((c) => `<div><dt>${esc(c.title)}</dt><dd>${esc(c.text)}</dd></div>`).join('')}
          </dl>
        </article>`;
  }).join('');
}

export const email = () => esc(SITE.email);

export function footerLinks() {
  return SITE.products.map((p) => { const l = mainLink(p); return `<li><a href="${esc(l.href)}"${linkAttrs(l.href)}>${esc(fullName(p))}${NEW_TAB}</a></li>`; }).join('');
}

export const year = () => String(new Date().getFullYear());
