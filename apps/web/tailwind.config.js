/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Display"',
          '"SF Pro Text"',
          'Inter',
          'system-ui',
          'sans-serif',
        ],
      },
      colors: {
        primary: {
          DEFAULT: '#FF5500',
          gradient: '#FF6B00',
        },
        accent: {
          orange: '#FF5500',
          amber: '#FF9500',
          dark: '#0B0F19',
        },
      },
      borderRadius: {
        'squircle-sm': '18px',
        'squircle-md': '24px',
        'squircle-lg': '32px',
        'squircle-xl': '44px',
      },
      boxShadow: {
        glass:
          '0 8px 30px -4px rgba(0, 0, 0, 0.05), inset 0 1px 1px 0 rgba(255, 255, 255, 0.9)',
        'glow-orange': '0 12px 28px -6px rgba(255, 85, 0, 0.38)',
        'card-soft': '0 4px 20px -2px rgba(15, 23, 42, 0.06)',
      },
    },
  },
  plugins: [],
};
