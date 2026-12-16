import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// in dev the React app runs port 5173 and passes api calls to Express backend on port 3000. In production Express serves built files itself.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:3000' },
  },
});
