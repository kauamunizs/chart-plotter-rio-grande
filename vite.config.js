import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

const raiz = dirname(fileURLToPath(import.meta.url))

/** Arquivos de `public/` referenciados pelo `index.html`. */
const PUBLICOS = [
  'manifest.webmanifest',
  'icone.svg',
  'apple-touch-icon.png',
  'og.png',
]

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
  let base = './'
  return {
    name: 'plotter-service-worker',
    apply: 'build',
    configResolved(config) {
      base = config.base
    },

    // O Vite reescreve o `<script>` e o `<link rel=stylesheet>` com a base,
    // mas deixa como estão os arquivos de `public/`. Com base absoluta eles
    // precisam da mesma reescrita, senão `/carta` (sem a barra final) vai
    // procurar o ícone e o manifesto na raiz do domínio.
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        if (base === './') return html
        return PUBLICOS.reduce(
          (acc, nome) => acc.replaceAll(`"./${nome}"`, `"${base}${nome}"`),
          html,
        )
      },
    },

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

// App autônomo: não usa nada do Ozne, roda em qualquer servidor estático.
// `npm run chart` sobe o servidor de desenvolvimento;
// `npm run chart:build` gera a pasta `chart-plotter/dist`.
//
// `base: './'` deixa o build servível de qualquer pasta. O deploy no Vercel
// passa `--base=/carta/` pra que a URL sem a barra final (`/carta`) também
// carregue os arquivos certos.
export default defineConfig({
  root: raiz,
  base: './',
  plugins: [serviceWorker()],
  build: { outDir: 'dist', emptyOutDir: true },
  server: { host: true },
})
