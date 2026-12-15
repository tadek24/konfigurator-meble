import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `vite build --mode jeden-plik` składa wszystko do jednego pliku HTML (podgląd bez serwera).
export default defineConfig(({ mode }) => ({
  plugins: mode === 'jeden-plik' ? [react(), viteSingleFile()] : [react()],
  build: {
    outDir: mode === 'jeden-plik' ? 'dist-podglad' : 'dist',
    chunkSizeWarningLimit: 1200,
  },
}))
