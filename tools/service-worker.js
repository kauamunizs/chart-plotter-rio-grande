/**
 * Service worker do Chart Plotter — Rio Grande.
 *
 * Um plotter serve justamente onde não há sinal. O app inteiro tem menos de
 * 60 kB comprimidos, então ele é guardado por completo na primeira visita e
 * a partir daí abre sem rede. Os mosaicos online (OpenStreetMap e a
 * sinalização do OpenSeaMap) também ficam guardados conforme você navega:
 * carregue a área no cais, com wi-fi, e ela continua desenhando no mar.
 *
 * Gerado por `tools/gerar-sw.js` durante o build — a lista de arquivos e a
 * versão são injetadas ali. Não edite a cópia que sai em `dist/`.
 */

const VERSAO = '__VERSAO__'

/** Sem estes o app não abre — a instalação falha se algum faltar. */
const PRECARGA = __PRECARGA__

/** Bons de ter guardados, mas não impedem a instalação se faltarem. */
const EXTRAS = __EXTRAS__

const CACHE_APP = `plotter-app-${VERSAO}`
const CACHE_MOSAICO = 'plotter-mosaico-v1'

/** Hosts de mosaico que vale a pena guardar pra usar offline. */
const MOSAICOS = ['tile.openstreetmap.org', 'tiles.openseamap.org']

/** Teto do cache de mosaico. ~1500 quadros ≈ 30 MB. */
const MAX_MOSAICO = 1500

self.addEventListener('install', (evento) => {
  evento.waitUntil(
    caches.open(CACHE_APP).then(async (cache) => {
      await cache.addAll(PRECARGA)
      await Promise.all(EXTRAS.map((url) => cache.add(url).catch(() => {})))
    }),
  )
  // Sem `skipWaiting`: uma versão nova assumindo no meio de uma navegação
  // trocaria os arquivos debaixo do app em andamento. Ela espera a próxima
  // abertura.
})

self.addEventListener('activate', (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((nomes) =>
        Promise.all(
          nomes
            .filter((n) => n.startsWith('plotter-app-') && n !== CACHE_APP)
            .map((n) => caches.delete(n)),
        ),
      )
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', (evento) => {
  const req = evento.request
  if (req.method !== 'GET') return

  const url = new URL(req.url)

  if (MOSAICOS.includes(url.hostname)) {
    evento.respondWith(mosaico(req))
    return
  }

  if (url.origin !== self.location.origin) return

  if (req.mode === 'navigate') {
    evento.respondWith(navegacao(req))
    return
  }

  evento.respondWith(arquivo(req))
})

/**
 * Navegação: rede primeiro, pra que uma versão nova entre assim que houver
 * sinal; sem rede, cai no `index.html` guardado.
 */
async function navegacao(req) {
  const cache = await caches.open(CACHE_APP)
  try {
    const resposta = await fetch(req)
    if (resposta.ok) cache.put('./index.html', resposta.clone())
    return resposta
  } catch {
    return (
      (await cache.match('./index.html')) ||
      (await cache.match('./')) ||
      Response.error()
    )
  }
}

/**
 * Arquivo do app: cache primeiro. Os nomes carregam hash de conteúdo, então
 * o que está guardado nunca está errado — só velho, e a navegação acima é
 * quem traz a versão nova.
 */
async function arquivo(req) {
  const cache = await caches.open(CACHE_APP)
  const guardado = await cache.match(req)
  if (guardado) return guardado
  try {
    const resposta = await fetch(req)
    if (resposta.ok) cache.put(req, resposta.clone())
    return resposta
  } catch {
    return Response.error()
  }
}

/**
 * Mosaico: cache primeiro (um quadro de mapa não muda de um dia pro outro) e
 * a rede só pra preencher o que falta. Falha em silêncio — quadro que não
 * carrega é buraco no mosaico, não erro de aplicação.
 */
async function mosaico(req) {
  const cache = await caches.open(CACHE_MOSAICO)
  const guardado = await cache.match(req)
  if (guardado) return guardado
  try {
    const resposta = await fetch(req)
    if (resposta.ok) {
      cache.put(req, resposta.clone())
      apararMosaico(cache)
    }
    return resposta
  } catch {
    return new Response('', { status: 504, statusText: 'sem rede' })
  }
}

let aparando = false

/** Descarta os quadros mais antigos quando o cache passa do teto. */
async function apararMosaico(cache) {
  if (aparando) return
  aparando = true
  try {
    const chaves = await cache.keys()
    const sobra = chaves.length - MAX_MOSAICO
    if (sobra > 0) {
      await Promise.all(chaves.slice(0, sobra + 200).map((k) => cache.delete(k)))
    }
  } finally {
    aparando = false
  }
}
