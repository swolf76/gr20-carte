#!/usr/bin/env python3
"""Construit src/data.js à partir d'un fichier de configuration et des GPX (Python + numpy).

    python3 data/build_data.py data/gr20.config.json

Pour un autre itinéraire : nouveau fichier de configuration (GPX, arrêts, variantes, contacts).
Altitudes corrigées : ajouter "ele_csv" (profils.csv du kit gr20_alti) et "ele_col" (ex. "RGE ALTI").
"""
import csv, json, math, os, sys
import xml.etree.ElementTree as ET
import numpy as np

cfg_path = sys.argv[1]
HERE = os.path.dirname(os.path.abspath(cfg_path))
C = json.load(open(cfg_path, encoding='utf-8'))


def load(spec):
    pts = []
    for e in ET.parse(os.path.join(HERE, spec['file'])).getroot().iter():
        if e.tag.split('}')[-1] == 'trkpt':
            z = [float(c.text) for c in e if c.tag.endswith('ele')]
            pts.append((float(e.get('lat')), float(e.get('lon')), z[0]))
    a = np.array(pts[::-1] if spec.get('reverse') else pts)
    la, lo = np.radians(a[:, 0]), np.radians(a[:, 1])
    h = np.sin(np.diff(la) / 2) ** 2 + np.cos(la[:-1]) * np.cos(la[1:]) * np.sin(np.diff(lo) / 2) ** 2
    km = np.concatenate([[0], np.cumsum(12742 * np.arcsin(np.sqrt(h)))])
    if spec.get('ele_csv'):
        rows = list(csv.DictReader(open(os.path.join(HERE, spec['ele_csv']), encoding='utf-8')))
        ok = [(float(r['km']), float(r[spec['ele_col']])) for r in rows if r[spec['ele_col']]]
        a[:, 2] = np.interp(km, *zip(*ok))
    return a, km


def smooth(v, w=5):
    return np.convolve(np.pad(v, (w, w), mode='edge'), np.ones(2 * w + 1) / (2 * w + 1), 'valid')


def climb(e, thr=10):
    up = dn = 0.0; ref = e[0]
    for x in e[1:]:
        if x - ref >= thr: up += x - ref; ref = x
        elif ref - x >= thr: dn += ref - x; ref = x
    return round(up), round(dn)


def near(a, lat, lon):
    d = np.hypot((a[:, 0] - lat) * 111200, (a[:, 1] - lon) * 111200 * math.cos(math.radians(lat)))
    return int(d.argmin()), float(d.min())


def simplify(a, km, tol=3.0):
    """Douglas-Peucker : 3 m d'écart horizontal, 3 m d'écart vertical au profil."""
    x = a[:, 1] * 111200 * math.cos(math.radians(42)); y = a[:, 0] * 111200
    keep = np.zeros(len(a), bool); keep[[0, -1]] = True; st = [(0, len(a) - 1)]
    while st:
        i, j = st.pop()
        if j - i < 2: continue
        s = slice(i + 1, j); dx, dy = x[j] - x[i], y[j] - y[i]; L = math.hypot(dx, dy)
        px, py = x[s] - x[i], y[s] - y[i]
        t = np.clip((px * dx + py * dy) / (L * L), 0, 1) if L > 0 else 0
        dh = np.hypot(px - t * dx, py - t * dy)
        span = km[j] - km[i]
        dv = np.abs(a[s, 2] - (a[i, 2] + (a[j, 2] - a[i, 2]) * ((km[s] - km[i]) / span if span else 0)))
        d = np.maximum(dh, dv); k = int(d.argmax())
        if d[k] > tol: k += i + 1; keep[k] = True; st += [(i, k), (k, j)]
    return keep


def leg(a, km, sm):
    keep = simplify(a, km); up, dn = climb(sm)
    q = np.column_stack([np.round(a[keep, 0] * 1e5), np.round(a[keep, 1] * 1e5), np.round(a[keep, 2]), np.round((km[keep] - km[0]) * 1000)]).astype(int)
    return dict(km=round(float(km[-1] - km[0]), 1), up=up, dn=dn, p=np.diff(q, axis=0, prepend=np.zeros((1, 4), int)).ravel().tolist())


T = {k: load(v) for k, v in C['tracks'].items()}
SM = {k: smooth(a[:, 2]) for k, (a, _) in T.items()}


def cut(track, s0, s1):
    a, km = T[track]; i, di = near(a, s0['lat'], s0['lon']); j, dj = near(a, s1['lat'], s1['lon'])
    assert i < j and max(di, dj) < 40, (track, s0['n'], s1['n'], di, dj)
    return leg(a[i:j + 1], km[i:j + 1], SM[track][i:j + 1])


def cut_without(track, s0, s1, summit):
    """Retire un aller-retour vers un sommet : on coupe au point le plus éloigné où aller et retour se superposent (< 8 m)."""
    a, km = T[track]; i = near(a, s0['lat'], s0['lon'])[0]; j = near(a, s1['lat'], s1['lon'])[0]; s = near(a, *summit)[0]
    best = None
    for q in range(s, i, -1):
        if km[s] - km[q] > 1.5: break
        m = np.where((km > km[s]) & (km < km[s] + 1.5))[0]
        d = np.hypot((a[m, 0] - a[q, 0]) * 111200, (a[m, 1] - a[q, 1]) * 82500); k = int(d.argmin())
        if d[k] < 8 and abs((km[m[k]] - km[s]) - (km[s] - km[q])) < .25: best = (q, int(m[k]))
    q, r = best
    b = np.vstack([a[i:q + 1], a[r + 1:j + 1]])
    k = np.concatenate([km[i:q + 1], km[r + 1:j + 1] - (km[r + 1] - km[q])])
    print(f'  aller-retour retiré : {km[r] - km[q]:.2f} km, bifurcation à {a[q, 2]:.0f} m')
    return leg(b, k, smooth(b[:, 2]))


ST = C['stops']; idx = {s['n']: i for i, s in enumerate(ST)}; main = C['main']
def close(w):  # à moins de 300 m d'une des traces
    return min(near(a, w['lat'], w['lon'])[1] for a, _ in T.values()) < 300


legs = []
for s0, s1 in zip(ST, ST[1:]):
    legs.append(cut(main, s0, s1))
variants = []
for v in C['variants']:
    i = idx[v['from']]; a, b = ST[i], ST[i + 1]
    if v['kind'] == 'summit':
        alt, legs[i] = legs[i], cut_without(main, a, b, v['summit'])
    else:
        alt, legs[i] = cut(v['alt'], a, b), cut(v['base'], a, b)
    variants.append(dict(id=v['id'], label=v['label'], note=v['note'], leg=i, alt=alt))
for s in ST:
    a, _ = T[main]; s['ele'] = round(float(a[near(a, s['lat'], s['lon'])[0], 2]))
out = dict(title=C['title'], stops=ST, legs=legs, variants=variants, plans=C['plans'], contacts=C['contacts'], booking=C['booking'], sources=C['sources'],
           places=C.get('places', []), tables=C.get('tables'), ref=C.get('ref'),
           water=[w for w in C.get('water', []) if close(w)], exits=C.get('exits', []), transport=C.get('transport'), official=C.get('official'))
dst = os.path.join(HERE, '..', 'src', 'data.js')
open(dst, 'w', encoding='utf-8').write('window.GR_DATA=' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\n')
for i, l in enumerate(legs):
    print(f"{ST[i]['n']:17s} → {ST[i+1]['n']:17s} {l['km']:5.1f} km +{l['up']} −{l['dn']}  ({len(l['p'])//4} pts)")
for v in variants: print('variante', v['id'], v['alt']['km'], v['alt']['up'], v['alt']['dn'])
print('eau', len(out['water']))
print('total', round(sum(l['km'] for l in legs), 1), sum(l['up'] for l in legs), sum(l['dn'] for l in legs), 'points', sum(len(l['p']) // 4 for l in legs), os.path.getsize(dst), 'octets')
