import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        cad: {
          bg: '#0F172A', // Slate 900 dark CAD canvas
          grid: '#1E293B', // Slate 800
          gridMajor: '#334155', // Slate 700
          axisX: '#EF4444', // Red 500
          axisY: '#22C55E', // Green 500
          selection: '#38BDF8', // Sky 400
          measure: '#F59E0B', // Amber 500
        },
      },
    },
  },
  plugins: [],
};

export default config;
