import type { Config } from 'tailwindcss';

// Colours are CSS variables (see globals.css) so print can swap to a light theme.
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: {
        // The two-column layouts also apply when printing (A4 is narrower than 768px).
        md: { raw: '(min-width: 768px), print' },
      },
      colors: {
        bg: v('bg'),
        surface: v('surface'),
        line: v('line'),
        fg: v('fg'),
        muted: v('muted'),
        signal: v('signal'),
        redteam: v('redteam'),
        reverse: v('reverse'),
        defence: v('defence'),
        field: v('field'),
        medal: { gold: '#E9B949', silver: '#B9C3D3', bronze: '#C9814B' },
      },
      fontFamily: {
        sans: ['var(--font-archivo)', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        xs: ['0.78rem', { lineHeight: '1.45' }],
        sm: ['0.875rem', { lineHeight: '1.55' }],
        base: ['1rem', { lineHeight: '1.65' }],
        lg: ['1.2rem', { lineHeight: '1.5' }],
        xl: ['1.5rem', { lineHeight: '1.3' }],
        '2xl': ['2rem', { lineHeight: '1.15' }],
      },
      maxWidth: { page: '72rem', measure: '64ch' },
    },
  },
  plugins: [],
};
export default config;
