/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#eef9ff',
          100: '#d9f0ff',
          200: '#b3dfff',
          300: '#85c7ff',
          400: '#4fa6ff',
          500: '#1f7dff',
          600: '#165fdc',
          700: '#144ab0',
          800: '#143f8c',
          900: '#14356f',
        },
      },
    },
  },
  plugins: [],
};

