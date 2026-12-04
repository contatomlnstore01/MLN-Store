/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        noite: '#080608',
        noite2: '#12090D',
        vinho: '#450D1D',
        bordo: '#70172D',
        rubi: '#9E263E',
        nevoa: '#F5EDF0',
        ouro: '#C5A66A',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
