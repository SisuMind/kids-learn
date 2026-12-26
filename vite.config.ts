import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// GitHub Pages project site: https://sisumind.org/kids-learn/
// Override with VITE_BASE_PATH=/ if deployed at a domain root.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  return {
    base: env.VITE_BASE_PATH || '/kids-learn/',
    plugins: [react()],
    build: { outDir: 'dist', sourcemap: false },
  };
});
