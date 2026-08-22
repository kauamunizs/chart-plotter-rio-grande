#!/usr/bin/env python3
"""
Gera `src/data/coastline.js` a partir do GSHHG/GSHHS full resolution.

O GSHHS (Wessel & Smith, 1996) é domínio público. A resolução "full" tem como
base a World Vector Shoreline, escala 1:250.000 — precisão da ordem de centenas
de metros, e sem obras posteriores ao levantamento (os molhes não estão lá).

Uso:

    pip install numpy
    pip download --no-deps -d /tmp/gshhs basemap-data-hires
    python3 tools/gerar-costa.py /tmp/gshhs/basemap_data_hires-*.whl

Reexecutar com outra caixa de recorte é só mudar W/E/S/N abaixo.
"""

import sys
import zipfile
from pathlib import Path

import numpy as np

# Caixa da carta: longitude e latitude em graus decimais.
W, E, S, N = -53.20, -51.20, -33.00, -31.20

META = 'mpl_toolkits/basemap_data/gshhsmeta_f.dat'
DATA = 'mpl_toolkits/basemap_data/gshhs_f.dat'


def clip(poly, w, e, s, n):
    """Sutherland–Hodgman contra o retângulo."""

    def inside(p, edge):
        x, y = p
        return (x >= w, x <= e, y >= s, y <= n)[edge]

    def crossing(a, b, edge):
        x1, y1 = a
        x2, y2 = b
        if edge in (0, 1):
            xe = w if edge == 0 else e
            t = (xe - x1) / (x2 - x1)
            return (xe, y1 + t * (y2 - y1))
        ye = s if edge == 2 else n
        t = (ye - y1) / (y2 - y1)
        return (x1 + t * (x2 - x1), ye)

    out = poly
    for edge in range(4):
        if not out:
            break
        prev, inp, out = out[-1], out, []
        for cur in inp:
            here, before = inside(cur, edge), inside(prev, edge)
            if here:
                if not before:
                    out.append(crossing(prev, cur, edge))
                out.append(cur)
            elif before:
                out.append(crossing(prev, cur, edge))
            prev = cur
    return out


def shoelace(ring):
    n = len(ring)
    return abs(sum(ring[i][0] * ring[(i + 1) % n][1] - ring[(i + 1) % n][0] * ring[i][1]
                   for i in range(n))) / 2


def extract(wheel):
    with zipfile.ZipFile(wheel) as z:
        meta = z.read(META).decode().splitlines()
        raw = z.read(DATA)

    feats = []
    for line in meta:
        level, _area, _npts, south, north, off, nbytes = (
            int(line.split()[0]), *[float(v) for v in line.split()[1:5]],
            *[int(v) for v in line.split()[5:7]],
        )
        if north < S or south > N:
            continue
        arr = np.frombuffer(raw[off:off + nbytes], dtype='<f4').astype(float).reshape(-1, 2)
        lon = np.where(arr[:, 0] > 180, arr[:, 0] - 360, arr[:, 0])
        lat = arr[:, 1]
        if lon.max() < W or lon.min() > E:
            continue
        ring = clip(list(zip(lon.tolist(), lat.tolist())), W, E, S, N)
        if len(ring) < 4:
            continue
        feats.append((level, shoelace(ring), [[round(x, 5), round(y, 5)] for x, y in ring]))

    feats.sort(key=lambda f: -f[1])
    return feats


def render(feats):
    land = [r for level, _a, r in feats if level % 2 == 1]
    lakes = [r for level, _a, r in feats if level % 2 == 0]
    for group in (land, lakes):
        for ring in group:
            if ring[0] != ring[-1]:
                ring.append(ring[0])

    def dump(rings):
        body = ',\n'.join('  [' + ','.join(f'[{x},{y}]' for x, y in r) + ']' for r in rings)
        return '[\n' + body + '\n]'

    header = Path(__file__).with_name('cabecalho-costa.txt')
    out = header.read_text(encoding='utf-8') if header.exists() else ''
    out += '/** Anéis de terra, do maior para o menor. */\nexport const LAND_RINGS = ' + dump(land) + '\n\n'
    out += '/** Lagoas fechadas, desenhadas por cima da terra. */\nexport const LAKE_RINGS = ' + dump(lakes) + '\n\n'
    out += """/** Procedência, mostrada na interface. */
export const COASTLINE_SOURCE = {
  nome: 'GSHHG/GSHHS full resolution',
  base: 'World Vector Shoreline, ~1:250.000',
  autoria: 'Wessel & Smith (1996) — domínio público',
  precisao: 'centenas de metros; não inclui obras recentes',
}
"""
    return out, len(land), len(lakes)


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    feats = extract(sys.argv[1])
    js, n_land, n_lake = render(feats)
    destino = Path(__file__).resolve().parent.parent / 'src' / 'data' / 'coastline.js'
    destino.write_text(js, encoding='utf-8')
    print(f'{destino}: {n_land} anéis de terra, {n_lake} lagoas, '
          f'{sum(len(r) for _l, _a, r in feats)} pontos')
