import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        paper: '#F6F6F3',
        surface: '#FFFFFF',
        ink: {
          DEFAULT: '#1B1F24',
          muted: '#6B7280',
          faint: '#9CA3AF',
        },
        border: '#E4E3DE',
        brand: {
          DEFAULT: '#0E5C53',
          dark: '#0A4841',
          light: '#E4EFED',
        },
        status: {
          available: '#1E8E5A',
          allocated: '#2563EB',
          reserved: '#7C3AED',
          maintenance: '#D97706',
          lost: '#DC2626',
          retired: '#6B7280',
          disposed: '#3F3F46',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'sans-serif'],
        body: ['var(--font-body)', 'sans-serif'],
        mono: ['var(--font-mono)', 'monospace'],
      },
      borderRadius: {
        sm: '4px',
        DEFAULT: '6px',
        md: '8px',
        lg: '12px',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgba(27,31,36,0.04), 0 1px 3px 0 rgba(27,31,36,0.06)',
      },
    },
  },
  plugins: [],
};

export default config;
