# Chart Plotter — Rio Grande

Plotter de carta náutica para a **barra e o porto do Rio Grande (RS)**: traça
rotas, mede rumo e distância, acompanha a posição pelo GPS, grava a derrota,
exporta GPX e dispara alarmes de fora-de-derrota, chegada e fundeio.

> ## ⚠ Não é auxílio à navegação
>
> A carta que vem embutida é um **esboço georreferenciado** — feita para dar
> contexto ao plotter, não para navegar. Contornos, profundidades e sinalização
> são **aproximados**.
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

## O que ele faz

**Carta**
- Projeção Mercator, pan/zoom por mouse, roda e toque (arrastar, pinçar).
- Orientação norte-acima, rumo-acima ou proa-acima.
- Paletas dia / crepúsculo / noite (a noite em vermelho, para não estragar a
  visão noturna).
- Grade de latitude e longitude, barra de escala e escala aproximada (1:N).
- Áreas de profundidade com **profundidade de segurança** configurável e
  **correção de maré** aplicada às sondas.
- Sinalização com símbolos IALA (Região B, que é a do Brasil): laterais,
  cardinais, perigo isolado, águas seguras, faroletes e farol — com a **luz
  piscando no ritmo** e o rótulo da característica.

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

O esboço é montado num referencial métrico local com origem na barra
(`src/data/riogrande.js`), ancorado no que há de público:

- **ponto de espera do prático ZP-19** — 32°14'31"S 051°56'34"W (WGS-84),
  conforme a NPCP-CPRS, carta 2110. É a única coordenada **oficial** do
  conjunto;
- **Farol da Barra do Rio Grande** — 32°07'04"S 052°04'37"W, de fonte pública,
  com a característica da luz **não confirmada**;
- profundidades de projeto do canal — 18 m no externo, 16 m no interno;
- vão entre as cabeças dos molhes ≈ 725 m; molhe Leste ≈ 4.220 m e molhe Oeste
  ≈ 3.200 m; eixo do canal em 129°/309°.

Todo o resto — linha de costa, margens do estuário, isóbatas, boias, cais e
fundeadouros — é **aproximação**. Cada sinal carrega um campo `fonte` que o app
mostra na ficha, para nunca se confundir esboço com dado levantado.

Para trocar o esboço por dado de verdade, substitua a coleção GeoJSON de
`src/data/riogrande.js` ou carregue um GeoJSON pelo painel Camadas.

## Estrutura

```
src/
  core/     geodésia e projeção, câmera, estado e persistência
  data/     carta esquemática do Rio Grande e sinalização náutica
  render/   carta, sinalização, embarcação, rotas, HUD, camadas externas
  nav/      rotas, cálculos de navegação, alarmes, GPS e simulador
  io/       GPX e GeoJSON
  ui/       montagem do app e painéis
```

Sem framework e sem dependências — o desenho todo é canvas 2D.
