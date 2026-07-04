import type { Config } from 'tailwindcss';

// Design tokens for the "modern premium SaaS" theme (Gather/Teamflow/Notion/Linear-inspired):
// light neutral surface, white cards, a single blue primary, generous radius/whitespace.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        surface: '#F6F8FB',
        card: '#FFFFFF',
        border: '#E7EAF2',
        primary: '#2563EB',
        ink: '#111827',
        muted: '#6B7280',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(17, 24, 39, 0.04), 0 8px 24px rgba(17, 24, 39, 0.06)',
        nav: '0 2px 8px rgba(17, 24, 39, 0.06), 0 8px 24px rgba(17, 24, 39, 0.04)',
      },
      transitionDuration: {
        DEFAULT: '200ms',
      },
    },
  },
  plugins: [],
} satisfies Config;
