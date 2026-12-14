import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  build: { chunkSizeWarningLimit: 3000 }, // the engine carries its rule tables
  test: { environment: 'node' },
} as never);
