/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#040907',
        emeraldDark: '#071c14',
        emeraldGlow: '#10b981',
        neonGreen: '#22c55e',
        neonPurple: '#a855f7',
        neonBlue: '#3b82f6',
        neonRed: '#ef4444',
      },
      boxShadow: {
        'glow-green': '0 0 24px rgba(34, 197, 94, 0.35), inset 0 0 18px rgba(34, 197, 94, 0.14)',
        'glow-purple': '0 0 24px rgba(168, 85, 247, 0.35), inset 0 0 18px rgba(168, 85, 247, 0.14)',
        'glow-blue': '0 0 24px rgba(59, 130, 246, 0.35), inset 0 0 18px rgba(59, 130, 246, 0.14)',
        'glow-red': '0 0 24px rgba(239, 68, 68, 0.35), inset 0 0 18px rgba(239, 68, 68, 0.14)',
        'glow-emerald': '0 0 20px rgba(16, 185, 129, 0.45)',
      },
    },
  },
  plugins: [],
};
