/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef4ff',
          100: '#d9e6ff',
          200: '#bcd3ff',
          300: '#8fb5ff',
          400: '#5b8cff',
          500: '#3563ff',
          600: '#1f41e6',
          700: '#1a33b4',
          800: '#1b2d8f',
          900: '#1c2b72',
        },
      },
    },
  },
  plugins: [],
};
