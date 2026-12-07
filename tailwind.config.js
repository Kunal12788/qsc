/** Compiled Tailwind config (replaces the in-browser CDN build).
 *  Every colour resolves to a CSS variable from css/theme.css or css/palette.css,
 *  so the light ("Cupel") and dark ("Touchstone") themes switch with one attribute. */
const { HUES, SHADES } = (() => {
  // Keep in sync with scripts/gen-palette.js without re-running its file write.
  return {
    HUES: ['slate', 'emerald', 'amber', 'rose', 'red', 'blue', 'sky', 'indigo', 'orange', 'teal', 'violet', 'purple', 'green', 'yellow', 'gray', 'cyan', 'lime', 'pink', 'fuchsia', 'stone', 'zinc', 'neutral'],
    SHADES: [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]
  };
})();

const v = (name) => `rgb(var(--${name}) / <alpha-value>)`;

const MATERIAL = [
  'surface', 'surface-dim', 'surface-bright', 'surface-container-lowest', 'surface-container-low',
  'surface-container', 'surface-container-high', 'surface-container-highest', 'on-surface',
  'on-surface-variant', 'inverse-surface', 'inverse-on-surface', 'outline', 'outline-variant',
  'surface-tint', 'primary', 'on-primary', 'primary-container', 'on-primary-container',
  'inverse-primary', 'secondary', 'on-secondary', 'secondary-container', 'on-secondary-container',
  'tertiary', 'on-tertiary', 'tertiary-container', 'on-tertiary-container', 'error', 'on-error',
  'error-container', 'on-error-container', 'primary-fixed', 'primary-fixed-dim', 'on-primary-fixed',
  'on-primary-fixed-variant', 'secondary-fixed', 'secondary-fixed-dim', 'on-secondary-fixed',
  'on-secondary-fixed-variant', 'tertiary-fixed', 'tertiary-fixed-dim', 'on-tertiary-fixed',
  'on-tertiary-fixed-variant', 'background', 'on-background', 'surface-variant'
];

const colors = {
  transparent: 'transparent',
  current: 'currentColor',
  inherit: 'inherit',
  white: v('c-white'),
  black: v('c-black'),
  // New semantic tokens
  canvas: v('canvas'),
  card: v('card'),
  'card-2': v('card-2'),
  ink: v('ink'),
  'ink-2': v('ink-2'),
  'ink-3': v('ink-3'),
  line: v('line'),
  'line-strong': v('line-strong'),
  gold: v('gold'),
  'gold-ink': v('gold-ink'),
  'gold-soft': v('gold-soft'),
  ok: v('ok'),
  warn: v('warn'),
  bad: v('bad'),
  rail: v('rail'),
  'rail-2': v('rail-2'),
  'rail-ink': v('rail-ink'),
  'rail-ink-2': v('rail-ink-2'),
  'rail-line': v('rail-line')
};
for (const m of MATERIAL) colors[m] = v(`m-${m}`);
for (const hue of HUES) {
  colors[hue] = {};
  for (const s of SHADES) colors[hue][s] = v(`${hue}-${s}`);
}

const SANS = ['Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'];
const MONO = ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'];

module.exports = {
  content: ['./index.html', './js/app.js', './js/supabase-client.js', './js/shell.js', './js/motion.js'],
  darkMode: ['selector', 'html[data-theme="dark"]'],
  theme: {
    colors,
    // Text sitting on navy/gold fills must stay truly white in both themes.
    textColor: ({ theme }) => ({ ...theme('colors'), white: '#ffffff', black: '#000000' }),
    extend: {
      screens: { '3xl': '1920px', '4xl': '2560px' },
      borderRadius: {
        DEFAULT: '0.5rem', sm: '0.375rem', md: '0.625rem', lg: '0.875rem', xl: '1.125rem', '2xl': '1.5rem', '3xl': '2rem', full: '9999px'
      },
      spacing: {
        margin: '1rem', 'margin-tablet': '1.5rem', 'margin-desktop': '2rem',
        gutter: '1.25rem', 'gutter-desktop': '1.75rem',
        'space-xs': '0.25rem', 'space-sm': '0.5rem', 'space-md': '1rem', 'space-lg': '1.5rem', 'space-xl': '2.5rem'
      },
      fontFamily: {
        sans: SANS, mono: MONO,
        headline: SANS, cinzel: SANS, outfit: SANS,
        'label-sm': SANS, 'label-md': SANS, 'headline-sm': SANS, 'headline-md': SANS, 'headline-lg': SANS,
        'body-sm': SANS, 'body-md': SANS, 'body-lg': SANS,
        'display-lg': SANS, 'display-lg-mobile': SANS, 'headline-lg-mobile': SANS,
        'data-mono': MONO
      },
      fontSize: {
        'label-sm': ['11px', { lineHeight: '14px', letterSpacing: '0.01em', fontWeight: '600' }],
        'label-md': ['13px', { lineHeight: '18px', letterSpacing: '0', fontWeight: '500' }],
        'body-sm': ['12.5px', { lineHeight: '18px', letterSpacing: '0' }],
        'body-md': ['14px', { lineHeight: '21px', letterSpacing: '-0.003em' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '-0.006em' }],
        'data-mono': ['13px', { lineHeight: '18px', letterSpacing: '0', fontWeight: '500' }],
        'headline-sm': ['16px', { lineHeight: '22px', letterSpacing: '-0.012em', fontWeight: '600' }],
        'headline-md': ['20px', { lineHeight: '26px', letterSpacing: '-0.018em', fontWeight: '600' }],
        'headline-lg': ['28px', { lineHeight: '32px', letterSpacing: '-0.026em', fontWeight: '600' }],
        'headline-lg-mobile': ['22px', { lineHeight: '28px', letterSpacing: '-0.02em', fontWeight: '600' }],
        'display-lg': ['40px', { lineHeight: '44px', letterSpacing: '-0.035em', fontWeight: '600' }],
        'display-lg-mobile': ['30px', { lineHeight: '34px', letterSpacing: '-0.03em', fontWeight: '600' }]
      },
      boxShadow: {
        '2xs': 'var(--shadow-1)', xs: 'var(--shadow-1)', card: 'var(--shadow-2)', lift: 'var(--shadow-3)'
      },
      transitionTimingFunction: { out: 'var(--ease-out)', 'in-out-x': 'var(--ease-in-out)' }
    }
  },
  plugins: []
};
