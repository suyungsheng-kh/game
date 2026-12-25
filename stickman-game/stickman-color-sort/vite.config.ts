import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const fileProtocolCompat = (): Plugin => ({
  name: 'file-protocol-compat',
  apply: 'build',
  enforce: 'post',
  transformIndexHtml(html) {
    return html
      .replace(/\s+crossorigin(?:="[^"]*")?/g, '')
      .replace(/<script type="module" src="([^"]+)"><\/script>/g, '<script defer src="$1"></script>');
  },
});

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), fileProtocolCompat()],
  build: {
    rollupOptions: {
      output: {
        format: 'iife',
        inlineDynamicImports: true,
      },
    },
  },
  server: {
    port: 5181,
    host: true,
  },
});
