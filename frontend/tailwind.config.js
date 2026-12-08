/** @type {import('tailwindcss').Config} */
// Kierunek „Sygnał”: jasny, chłodny produkt; jedyny mocny kolor to czerwień „na żywo”.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Geist', 'ui-sans-serif', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['"Geist Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      colors: {
        canvas: '#eceef3',
        surface: '#ffffff',
        sunken: '#f4f5f8',
        stage: '#dfe2eb',
        ink: '#15161a',
        muted: '#585c6a',
        line: '#e1e3ea',
        edge: '#8b8fa0',
        live: { DEFAULT: '#ff4b2b', ink: '#c2300f', tint: '#ffe4dd' },
        ok: { DEFAULT: '#22a565', ink: '#16683f', tint: '#dcf2e5' },
        warn: { DEFAULT: '#e8a317', ink: '#8a5600', tint: '#fbedcc' },
        err: { DEFAULT: '#e0434b', ink: '#b4232b', tint: '#fbe0e1' },
        idle: { tint: '#e6e8ee' },
      },
      borderRadius: { panel: '22px', stage: '30px' },
      boxShadow: {
        lift: '0 1px 2px rgba(21,22,26,.05), 0 10px 30px -18px rgba(21,22,26,.25)',
        pop: '0 2px 6px rgba(21,22,26,.08), 0 24px 60px -20px rgba(21,22,26,.35)',
      },
      letterSpacing: { display: '-0.045em', title: '-0.025em' },
    },
  },
  plugins: [],
}
