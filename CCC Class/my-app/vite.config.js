import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // Relative asset URLs so the build works from any sub-path (GitHub Pages serves it at /my-app/).
  base: './',
  plugins: [react(), tailwindcss()],
});
