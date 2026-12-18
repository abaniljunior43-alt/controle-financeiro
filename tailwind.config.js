export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: { extend: {
    fontFamily: { sans: ['"Schibsted Grotesk"', 'system-ui', 'sans-serif'] },
    colors: { petrol: { DEFAULT: '#0E4D5C', dark: '#0A3A46' }, mint: '#2F9E83', brass: '#B8892B', rust: '#B4452F',
      paper: '#F2F5F7', night: '#0C1317', slab: '#131D22' }
  } },
  plugins: []
}
