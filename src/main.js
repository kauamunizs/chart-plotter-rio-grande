/** Ponto de entrada do Chart Plotter — Rio Grande. */

import { App } from './ui/app.js'

const root = document.querySelector('#app')
window.plotter = new App(root)

registrarServiceWorker()

/**
 * Guarda o app pra abrir sem rede — que é a condição normal a alguma
 * distância da costa. O `sw.js` só existe no build (`npm run chart:build`);
 * rodando direto do código-fonte o registro falha e o app segue igual.
 */
function registrarServiceWorker() {
  if (!('serviceWorker' in navigator)) return
  // `import.meta.env` só existe sob o Vite; servido como arquivo estático
  // puro, o caminho relativo à página resolve do mesmo jeito.
  const base = import.meta.env?.BASE_URL || './'
  const url = new URL('sw.js', new URL(base, location.href))
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(url).catch(() => {})
  })
}
