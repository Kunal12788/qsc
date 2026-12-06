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
  ['node_modules/gsap/dist/CustomEase.min.js', 'js/vendor/gsap/CustomEase.min.js']
];

for (const [from, to] of copies) {
  const dest = path.join(root, to);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.copyFileSync(path.join(root, from), dest);
  console.log('vendored', to);
}
