/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,ts,jsx,tsx,mdx}'],
  theme: {
    extend: {
      colors: {
        primary: '#E8315B',
        surface: '#1A1A2E',
        bg: '#0F0F1A',
        border: '#2A2A3E',
        text: '#F0F0F5',
        muted: '#6B7280',
      },
    },
  },
  plugins: [],
};
