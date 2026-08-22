# Chart Plotter — Rio Grande

Plotter de carta náutica para a **barra e o porto do Rio Grande (RS)**: traça
rotas, mede rumo e distância, acompanha a posição pelo GPS, grava a derrota,
exporta GPX e dispara alarmes de fora-de-derrota, chegada e fundeio.

> ## ⚠ Não é auxílio à navegação
>
> A base que vem embutida tem **linha de costa real**, mas **não tem sondagens,
> nem boias, nem os limites do canal dragado**. Não é carta náutica e não
> substitui uma.
>
> Para navegar, use as cartas oficiais da DHN/CHM — **2101** (Porto do Rio
> Grande, 1:25.000), **2110** (Proximidades do Porto do Rio Grande, 1:50.000) e
> **2102** —, a Lista de Faróis, os Avisos aos Navegantes e as normas da
> Capitania dos Portos do RS (NPCP-CPRS). A carta oficial pode ser carregada
> dentro do app (Camadas → Carta raster) e a navegação feita por cima dela.

## Rodar

Não tem build nem dependência: são módulos ES servidos estaticamente.

```bash
npm run chart          # servidor de desenvolvimento (Vite), em http://localhost:5173
npm run chart:build    # gera chart-plotter/dist, publicável em qualquer host estático
```

Sem instalar nada:

```bash
npx http-server chart-plotter -p 5599
# ou
python3 -m http.server 5599 --directory chart-plotter
```

Abrir direto pelo `file://` não funciona — módulos ES exigem um servidor.
Servindo a pasta crua assim, o manifesto e os ícones (que ficam em `public/`) e
o service worker (que só existe no build) não aparecem — o resto roda igual.

## No ar

**https://ozne.vercel.app/carta/**

Vai junto com o deploy do Ozne, mas é outro app: rota própria, service worker
próprio, cabeçalhos próprios. O `npm run build` da raiz chama `carta:build`,
que gera `dist/carta` com `--base=/carta/` — assim `/carta` e `/carta/` abrem
igual, sem depender de redirecionamento.

O que o `vercel.json` da raiz garante para `/carta`:

- `Permissions-Policy: geolocation=(self)` — sem isso o navegador bloqueia o
  GPS, e um plotter sem posição não serve para nada. O resto do site continua
  com a geolocalização desligada.
- `Content-Security-Policy` que libera `tile.openstreetmap.org` e
  `tiles.openseamap.org` (em `img-src` para a página e em `connect-src` para o
  service worker), além de `blob:` para a carta raster que você carrega do seu
  próprio aparelho. Nada mais é liberado.
- A rota fica fora do *catch-all* que manda todo o resto para o `index.html` do
  Ozne, e o service worker do Ozne ignora `/carta` (`navigateFallbackDenylist`).

### Funciona sem rede

O app inteiro tem menos de 60 kB comprimidos e é guardado na primeira visita
por `tools/service-worker.js` — que também guarda os quadros do mosaico
conforme você navega. Carregue a área no cais, com wi-fi, e ela continua
desenhando no mar. Dá para instalar na tela de início (Android e iPhone) pelo
`manifest.webmanifest`.

Versão nova só entra quando o app é fechado e aberto de novo: trocar os
arquivos debaixo de uma navegação em andamento seria pior que ficar um dia
atrasado.

### Publicar em outro lugar

`npm run chart:build` gera `chart-plotter/dist` com caminhos relativos — serve
em qualquer host estático, em qualquer subpasta. Se for para um domínio só
dele, repita ali os dois cabeçalhos acima; sem eles o GPS e os mosaicos não
funcionam.

### Ícones e cartão de link

`public/icone.svg` é a marca; os PNGs (`icone-192`, `icone-512`,
`icone-maskable-512`, `apple-touch-icon`) e o `og.png` do cartão de link são
renderizações dele.

## O que ele faz

**Carta**
- Projeção Mercator, pan/zoom por mouse, roda e toque (arrastar, pinçar).
- Orientação norte-acima, rumo-acima ou proa-acima.
- Paletas dia / crepúsculo / noite (a noite em vermelho, para não estragar a
  visão noturna).
- Grade de latitude e longitude, barra de escala e escala aproximada (1:N).
- Áreas de profundidade com **profundidade de segurança** configurável e
  **correção de maré** — a base embutida não tem sondas, então isso vale para o
  dado que você importar.
- Sinalização com símbolos IALA (Região B, que é a do Brasil): laterais,
  cardinais, perigo isolado, águas seguras, faroletes e farol — com a **luz
  piscando no ritmo** e o rótulo da característica. A base embutida só traz os
  dois sinais com posição publicada; o resto vem da camada do OpenSeaMap ou da
  carta que você carregar.

**Navegação**
- Waypoints e rotas: clicar para traçar, arrastar para mover, inserir na perna
  mais próxima, inverter, renumerar.
- Rota ativa com perna corrente, avanço automático ao passar do waypoint.
- Leitura contínua de SOG, COG, posição, DTW, BTW, XTE, TTG e ETA.
- Régua de marcação e distância (EBL/VRM) a partir do barco ou de um ponto.
- Homem ao mar (MOB): marca a posição e já aponta rumo e distância de volta.
- Vigia de fundeio com raio de borneio.
- Gravação da derrota e exportação em GPX; importação de GPX (waypoints, rotas
  e derrotas).
- Rumos em verdadeiro ou magnético, com declinação configurável.

**Fonte de posição**
- GPS do aparelho (`Geolocation`), com círculo de incerteza.
- Simulador de governo (proa, velocidade, leme e piloto automático) — dá para
  ensaiar a rota e conferir os alarmes em terra.

**Camadas de fora**
- **Carta raster oficial**: carregue a imagem da carta da DHN e informe as
  coordenadas dos cantos NO e SE; o app encaixa na projeção.
- **GeoJSON**: recorte do OpenStreetMap (as tags `seamark:*` do OpenSeaMap vêm
  junto), saída do QGIS, sondagens próprias.
- **Mosaicos online**: OpenStreetMap e OpenSeaMap (precisam de internet;
  também não são cartas oficiais).

## Atalhos

| tecla | ação |
| --- | --- |
| `C` | centrar no barco |
| `O` | norte / rumo / proa acima |
| `R` | régua de marcação e distância |
| `W` | modo traçar rota |
| `A` | largar / suspender o ferro |
| `M` | homem ao mar |
| `P` | trocar a paleta |
| `+` `−` | zoom |
| `Esc` | sair do modo atual |

## De onde vem o dado da carta

A regra é simples: **só entra o que tem procedência**, e cada feição carrega a
fonte e a precisão, mostradas no painel *Fontes e precisão*. O que não pôde ser
levantado ficou **ausente**, em vez de aparecer inventado.

| Camada | Fonte | Precisão |
| --- | --- | --- |
| Linha de costa, ilhas, lagoas | GSHHG/GSHHS *full resolution* (Wessel & Smith, 1996), base World Vector Shoreline ~1:250.000, domínio público | centenas de metros; não inclui obras posteriores ao levantamento |
| Ponto de espera do prático ZP-19 | NPCP-CPRS, carta 2110 — 32°14'31"S 051°56'34"W (WGS-84) | coordenada oficial publicada |
| Farol da Barra do Rio Grande | compêndio público de faróis — 32°07'04"S 052°04'37"W, Oc(6) W 21s, 30 M | fonte secundária; confirme na Lista de Faróis |
| Molhes da Barra | reconstrução: raiz na linha de costa + comprimento publicado (Leste ≈ 4.220 m, Oeste ≈ 3.160–3.200 m) + alinhamento da embocadura ao ZP-19 | traçado aproximado, desenhado tracejado e rotulado na própria carta |
| Sondagens, boias do canal, limites dragados, cais, fundeadouros | **ausentes** | não há fonte pública utilizável |

A reconstrução dos molhes tem uma confirmação parcial: o afastamento entre os
dois traçados sai em ≈ 770 m, perto dos 725 m publicados entre as cabeças — o
que dá confiança no **rumo**, não em **onde cada molhe termina**, já que não
está documentado de onde parte a medida publicada. Trate as cabeças com
centenas de metros de incerteza.

### Sinalização real, quando há internet

A camada do **OpenSeaMap** vem ligada por padrão: é a sinalização náutica
levantada pela comunidade (dados do OpenStreetMap), e é o que existe de boias e
faroletes aqui. Também não é oficial.

### Números publicados do porto

Canal interno com calado operacional de 15 m (profundidade ≈ 16,5 m), canal
externo ≈ 18 m, navios de até 366 m de comprimento, praticagem obrigatória.
São números de divulgação, não levantamento — profundidade muda com dragagem e
assoreamento.

### Regerar a linha de costa

O arquivo `src/data/coastline.js` é gerado, não editado à mão:

```bash
pip install numpy
pip download --no-deps -d /tmp/gshhs basemap-data-hires
python3 tools/gerar-costa.py /tmp/gshhs/basemap_data_hires-*.whl
```

Para trocar a base por dado levantado, substitua a coleção GeoJSON de
`src/data/riogrande.js` ou carregue um GeoJSON pelo painel Camadas.

## Estrutura

```
src/
  core/     geodésia e projeção, câmera, estado e persistência
  data/     linha de costa (gerada), feições com fonte e sinalização
  render/   carta, sinalização, embarcação, rotas, HUD, camadas externas
  nav/      rotas, cálculos de navegação, alarmes, GPS e simulador
  io/       GPX e GeoJSON
  ui/       montagem do app e painéis
tools/      geração da linha de costa (GSHHS) e modelo do service worker
public/     manifesto, ícones e cartão de link
```

Sem framework e sem dependências — o desenho todo é canvas 2D.
