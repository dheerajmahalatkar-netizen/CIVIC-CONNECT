/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Karnataka Institutional Government Palette
        gov: {
          navy: '#0F2137',
          navyLight: '#183354',
          navyDeep: '#091524',
          card: '#FFFFFF',
          neutralBg: '#F8FAFC',
          border: '#E2E8F0',
        },
        karnataka: {
          red: '#D32F2F',       // Karnataka Kumkuma Red
          redDark: '#991B1B',
          redLight: '#FEE2E2',
          gold: '#FFB703',      // Karnataka Arasina Golden Yellow
          goldDark: '#D97706',
          goldLight: '#FEF3C7',
          amber: '#F59E0B',
        },
        navy: {
          50: '#F0F4F8',
          100: '#D9E2EC',
          500: '#334E68',
          700: '#1A365D',
          800: '#142B4A',
          900: '#0F1F38',
          950: '#0A1526',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          500: '#14B8A6',
          600: '#0D9488',
          700: '#0F766E',
          800: '#115E59',
        },
        civic: {
          bg: '#F8FAFC',
          card: '#FFFFFF',
          text: '#0F172A',
          muted: '#64748B',
          border: '#E2E8F0',
          success: '#16A34A',
          warning: '#F59E0B',
          danger: '#DC2626',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'subtle': '0 1px 3px 0 rgba(15, 33, 55, 0.05), 0 1px 2px 0 rgba(15, 33, 55, 0.03)',
        'premium': '0 4px 20px -2px rgba(15, 33, 55, 0.08), 0 2px 6px -1px rgba(15, 33, 55, 0.04)',
        'card-hover': '0 10px 25px -5px rgba(15, 33, 55, 0.12), 0 8px 10px -6px rgba(15, 33, 55, 0.06)',
        'gov': '0 10px 30px -5px rgba(15, 33, 55, 0.15)',
      }
    },
  },
  plugins: [],
}
