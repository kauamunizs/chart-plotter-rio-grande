import { defineConfig } from 'vite'

// App autônomo: não usa nada do Ozne, roda em qualquer servidor estático.
// `npm run chart` sobe o servidor de desenvolvimento;
// `npm run chart:build` gera a pasta `chart-plotter/dist`.
export default defineConfig({
  root: __dirname,
  base: './',
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: true },
})
