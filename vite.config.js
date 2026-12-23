import { defineConfig } from 'vite';
import * as R from './src/config/render.js';

// Fills the <!--@slot--> placeholders in index.html from src/config/site.js,
// so content and metadata live in one place and the page reads without JavaScript.

function siteHtml() {
  const slots = {
    head: R.headMeta,
    lockup: R.lockup,
    heroModel: R.heroModel,
    heroProducts: R.heroProducts,
    products: R.products,
    approachModel: R.approachModel,
    contactModel: R.contactModel,
    email: R.email,
    footerLinks: R.footerLinks,
    year: R.year,
  };
  return {
    name: 'karvon-site-html',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        return html.replace(/<!--@(\w+)-->/g, (m, key) => {
          if (!slots[key]) throw new Error(`Unknown slot ${key}`);
          return slots[key]();
        });
      },
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [siteHtml()],
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    chunkSizeWarningLimit: 800,
  },
  server: { host: '127.0.0.1' },
  preview: { host: '127.0.0.1' },
});
