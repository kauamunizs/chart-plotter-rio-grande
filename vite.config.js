import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const raiz = dirname(fileURLToPath(import.meta.url))

/** Guardados na instalação, mesmo sem falhar se não existirem. */
const EXTRAS = [
  './manifest.webmanifest',
  './icone.svg',
  './icone-192.png',
  './apple-touch-icon.png',
]

/**
 * Emite o service worker com a lista de arquivos do build já embutida — é o
 * que faz o plotter abrir sem rede. O modelo vive em `tools/service-worker.js`
 * e continua legível; aqui só entram os nomes com hash, que só existem depois
 * do bundle.
 */
function serviceWorker() {
  return {
    name: 'plotter-service-worker',
    apply: 'build',
    generateBundle(_opcoes, bundle) {
      const arquivos = Object.keys(bundle)
        .filter((nome) => nome !== 'index.html')
        .map((nome) => `./${nome}`)
      const precarga = ['./', './index.html', ...arquivos]
      const versao = createHash('sha256')
        .update(precarga.join('\n'))
        .digest('hex')
        .slice(0, 12)

      const modelo = readFileSync(resolve(raiz, 'tools/service-worker.js'), 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: modelo
          .replace("'__VERSAO__'", JSON.stringify(versao))
          .replace('__PRECARGA__', JSON.stringify(precarga, null, 2))
          .replace('__EXTRAS__', JSON.stringify(EXTRAS, null, 2)),
      })
    },
  }
}

// Projeto autônomo, com deploy próprio. `base: './'` deixa o build servível
// da raiz de um domínio ou de qualquer subpasta, sem reconfigurar nada.
export default defineConfig({
  root: raiz,
  base: './',
  plugins: [serviceWorker()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: true },
})
