/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        primary: '#FF5500',
        dark: '#0B0F19',
        surface: '#F1F3F7',
      },
      borderRadius: {
        'squircle-sm': '18px',
        'squircle-md': '24px',
        'squircle-lg': '32px',
        'squircle-xl': '44px',
      },
      boxShadow: {
        'glass': '0 8px 32px 0 rgba(11, 15, 25, 0.12), 0 1.5px 4px 0 rgba(11,15,25,0.08)',
        'glow-orange': '0 0 24px 4px rgba(255, 85, 0, 0.35)',
        'card-soft': '0 2px 16px 0 rgba(11, 15, 25, 0.08)',
      },
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', '"SF Pro Display"', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
