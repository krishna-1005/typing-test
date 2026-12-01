/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#f5f3ff',
          100: '#ede9fe',
          200: '#ddd6fe',
          300: '#c4b5fd',
          400: '#a78bfa',
          500: '#8b5cf6',
          600: '#7c3aed',
          700: '#6d28d9',
          800: '#5b21b6',
          900: '#4c1d95',
          950: '#2e1065',
        },
        surface: {
          light: '#f9f9fb',
          subtleLight: '#f3f3f7',
          dark: '#101016',
          darker: '#09090d',
          cardLight: '#ffffff',
          cardDark: '#16161e',
          elevatedDark: '#1e1e29',
        },
      },
      fontFamily: {
        sans: ['Plus Jakarta Sans', 'Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
        display: ['Instrument Serif', 'Georgia', 'serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Courier New', 'monospace'],
      },
      boxShadow: {
        studio: '0 1px 2px rgba(9, 9, 13, 0.04), 0 12px 32px -12px rgba(9, 9, 13, 0.08)',
        'studio-dark': '0 1px 0 rgba(255, 255, 255, 0.04) inset, 0 16px 40px -16px rgba(0, 0, 0, 0.7)',
        'accent-glow': '0 0 0 1px rgba(139, 92, 246, 0.35), 0 12px 32px -12px rgba(124, 58, 237, 0.28)',
      },
      keyframes: {
        fadeSlideUp: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        panelEnter: {
          '0%': { opacity: '0', transform: 'scale(0.985) translateY(4px)' },
          '100%': { opacity: '1', transform: 'scale(1) translateY(0)' },
        },
      },
      animation: {
        fadeSlideUp: 'fadeSlideUp 260ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
        panelEnter: 'panelEnter 220ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
      },
    },
  },
  plugins: [],
};
