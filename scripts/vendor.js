// Copies runtime libraries from node_modules into js/vendor so the site
// deploys as static files (no CDN, no build on Vercel). Run: npm run vendor
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const copies = [
  ['node_modules/gsap/dist/gsap.min.js', 'js/vendor/gsap/gsap.min.js'],
  ['node_modules/gsap/dist/Flip.min.js', 'js/vendor/gsap/Flip.min.js'],
  ['node_modules/gsap/dist/ScrollTrigger.min.js', 'js/vendor/gsap/ScrollTrigger.min.js'],
  ['node_modules/gsap/dist/SplitText.min.js', 'js/vendor/gsap/SplitText.min.js'],
  ['node_modules/gsap/dist/CustomEase.min.js', 'js/vendor/gsap/CustomEase.min.js'],
  // Self-hosted fonts (OFL-1.1): no render-blocking third-party requests
  ['node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2', 'assets/fonts/geist-latin.woff2'],
  ['node_modules/@fontsource-variable/geist/files/geist-latin-ext-wght-normal.woff2', 'assets/fonts/geist-latin-ext.woff2'],
  ['node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-wght-normal.woff2', 'assets/fonts/geist-mono-latin.woff2'],
  ['node_modules/@fontsource-variable/geist-mono/files/geist-mono-latin-ext-wght-normal.woff2', 'assets/fonts/geist-mono-latin-ext.woff2']
];

for (const [from, to] of copies) {
  const dest = path.join(root, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, from), dest);
  console.log('vendored', to);
}
