/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { 50: '#f8eeee', 100: '#f2e1e1', 200: '#e7caca', 500: '#c18a8e', 600: '#b7797e', 700: '#9f6269', 800: '#815057', 900: '#684149' }
      },
      fontFamily: { sans: ['DM Sans', 'ui-sans-serif', 'system-ui', 'Segoe UI', 'Roboto', 'Helvetica Neue', 'Arial', 'sans-serif'] }
    }
  },
  plugins: []
};
