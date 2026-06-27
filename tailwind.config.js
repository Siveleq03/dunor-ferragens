/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'monospace'],
      },
      colors: {
        dunor: {
          blue: {
            DEFAULT: '#1e3a8a',
            dark: '#0f1e36',
            light: '#3b82f6',
            soft: '#f0f4f9',
            card: '#f8fafc',
            border: '#e2e8f0',
          },
          red: {
            DEFAULT: '#dc2626',
            hover: '#b91c1c',
            light: '#fef2f2',
            border: '#fca5a5',
          }
        }
      }
    },
  },
  plugins: [],
}
