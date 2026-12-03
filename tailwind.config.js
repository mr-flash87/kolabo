/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        // Bleu électrique KOLABO (inspiré Juula)
        brand: { 50: '#EEF3FF', 100: '#DCE6FF', 200: '#BFD1FF', 300: '#93B1FF', 400: '#6E95FF', 500: '#4D7DFF', 600: '#3B6CF8', 700: '#235BF7', 800: '#1B49D8', 900: '#1A3CAB', 950: '#13286E' },
        accent: { 400: '#7EA2FF', 500: '#4D7DFF', 600: '#235BF7' },
        ink: { DEFAULT: '#201D1D', soft: '#3F4654', muted: '#7A808C' },
        canvas: '#ECEFF4',
        panel: '#F6F7F9',
        line: '#E3E8F1',
      },
      fontFamily: { sans: ['Urbanist', 'Inter', 'system-ui', 'sans-serif'], serif: ['"Playfair Display"', 'Georgia', 'serif'] },
      borderRadius: { '4xl': '2rem' },
      boxShadow: {
        glow: '0 10px 30px -8px rgba(35, 91, 247, 0.55)',
        soft: '0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 24px -12px rgba(15, 23, 42, 0.12)',
        float: '0 12px 40px -12px rgba(15, 23, 42, 0.18)',
      },
    },
  },
  plugins: [],
}
