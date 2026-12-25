/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        forest: {
          50: '#f2f7f0', 100: '#e0efe0', 200: '#c2dfc4', 300: '#97c69d',
          400: '#67a671', 500: '#45884f', 600: '#326c3c', 700: '#295631',
          800: '#224529', 900: '#123524', 950: '#0a2418',
        },
        leaf: { 400: '#7ac74f', 500: '#5dbb3a', 600: '#47992a' },
        cream: '#faf8f1',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-system', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['Fraunces', 'Georgia', 'serif'],
      },
      boxShadow: {
        soft: '0 2px 10px rgba(18,53,36,.06), 0 12px 32px -12px rgba(18,53,36,.14)',
        lift: '0 4px 16px rgba(18,53,36,.08), 0 20px 44px -16px rgba(18,53,36,.22)',
      },
      borderRadius: { '4xl': '2rem' },
    },
  },
  plugins: [],
};
