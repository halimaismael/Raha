import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ocean: '#6C3CE9',
        oceanDark: '#4A22B8',
        lagoon: '#8B6BF0',
        coral: '#A78BFA',
        ylang: '#F59E0B',
        sand: '#F4F0FF',
        sandDeep: '#EDE7FF',
        charcoal: '#1F1A33', onyx: '#1E1537',
        slate: '#6B6585',
        line: '#E4DDF7',
      },
      borderRadius: { xl2: '22px' },
      fontFamily: {
        display: ['Georgia', 'serif'],
        sans: [
          'Inter',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica Neue',
          'Arial',
          'ui-sans-serif',
          'system-ui',
          'sans-serif',
        ],
      },
      boxShadow: {
        soft: '0 1px 2px rgba(74, 34, 184, 0.05), 0 8px 24px -12px rgba(74, 34, 184, 0.18)',
        card: '0 1px 2px rgba(74, 34, 184, 0.05), 0 1px 1px rgba(74, 34, 184, 0.03)',
      },
    },
  },
  plugins: [],
};
export default config;
