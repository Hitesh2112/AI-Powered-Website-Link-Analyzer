export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'vintage-espresso': '#1B110B',
        'vintage-gold': '#E9C349',
        'vintage-cream': '#F3DED4',
        'space-black': '#070B14',
        'space-glass': '#0F172A',
        'cyber-cyan': '#00E5FF',
        'cyber-violet': '#8455EF',
        'dark-primary': '#C3F5FF',
        'dark-secondary': '#D0BCFF',
        'dark-tertiary-container': '#F4CD52',
        'dark-surface-container-high': '#332721',
        'dark-on-surface': '#F3DED4',
        'dark-on-surface-variant': '#BAC9CC',
        'dark-outline': '#849396',
        'dark-outline-variant': '#3B494C',
      },
      fontFamily: {
        display: ['"Cinzel Decorative"', 'Georgia', 'serif'],
        headline: ['"Playfair Display"', 'Georgia', 'serif'],
        body: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        futuristic: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
    },
  },
  plugins: [],
}
