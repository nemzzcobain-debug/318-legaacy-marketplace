import type { Config } from 'tailwindcss'

/**
 * Les couleurs suivent les variables du thème (globals.css) : une seule palette
 * pour tout le site, qui s'inverse d'elle-même en thème clair.
 * ink = texte, paper = fond, mut = texte secondaire, live = rouge des enchères et des erreurs.
 */
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`
const shades = (from: string, to = from) =>
  Object.fromEntries(
    [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((n) => [n, v(n <= 300 ? from : to)])
  )

const neutralText = shades('ink', 'mut')
const surface = {
  ...shades('ink', 'mut'),
  600: v('panel2'),
  700: v('panel2'),
  800: v('panel2'),
  900: v('panel'),
  950: v('paper'),
}
const base = {
  ink: v('ink'),
  paper: v('paper'),
  mut: v('mut'),
  panel: v('panel'),
  panel2: v('panel2'),
}
const accents = {
  red: shades('livetext'),
  rose: shades('livetext'),
  green: shades('good'),
  emerald: shades('good'),
  amber: shades('warn'),
  yellow: shades('warn'),
  orange: shades('warn'),
  // Couleurs décoratives d'avant : elles deviennent neutres.
  blue: shades('ink'),
  sky: shades('ink'),
  cyan: shades('ink'),
  teal: shades('ink'),
  indigo: shades('ink'),
  violet: shades('ink'),
  purple: shades('ink'),
  fuchsia: shades('ink'),
  pink: shades('ink'),
}

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/contexts/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: { ...base, ...accents },
      textColor: { white: v('ink'), black: v('paper'), gray: neutralText, zinc: neutralText },
      backgroundColor: {
        white: v('ink'),
        black: 'rgb(0 0 0 / <alpha-value>)',
        gray: surface,
        zinc: surface,
      },
      borderColor: {
        white: v('ink'),
        line: 'rgb(var(--c-ink) / 0.15)',
        gray: { ...neutralText, 700: 'rgb(var(--c-ink) / 0.2)', 800: 'rgb(var(--c-ink) / 0.15)' },
        zinc: {
          ...neutralText,
          600: 'rgb(var(--c-ink) / 0.3)',
          700: 'rgb(var(--c-ink) / 0.2)',
          800: 'rgb(var(--c-ink) / 0.15)',
        },
      },
      ringColor: { line: 'rgb(var(--c-ink) / 0.15)' },
      divideColor: { line: 'rgb(var(--c-ink) / 0.15)' },
      borderRadius: {
        sm: '3px',
        DEFAULT: '3px',
        md: '3px',
        lg: '3px',
        xl: '3px',
        '2xl': '3px',
        '3xl': '3px',
      },
      fontSize: { xs: ['13px', '18px'], sm: ['15px', '22px'] },
      fontFamily: {
        sans: ['var(--font-geist)', 'system-ui', 'sans-serif'],
        display: ['var(--font-318)', 'Arial Narrow', 'sans-serif'],
        mono: ['SF Mono', 'Fira Code', 'monospace'],
      },
      animation: {
        'pulse-slow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'slide-in': 'slideIn 0.3s ease-out',
      },
      keyframes: {
        slideIn: {
          from: { transform: 'translateX(100px)', opacity: '0' },
          to: { transform: 'translateX(0)', opacity: '1' },
        },
      },
    },
  },
  plugins: [],
}

export default config
