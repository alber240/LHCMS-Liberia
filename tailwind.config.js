/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./renderer/index.html",
    "./renderer/src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'liberia-green': '#006847',
        'liberia-red': '#BF0A30',
        'liberia-blue': '#002868',
      },
    },
  },
  plugins: [],
}