"""Prevedie surové dáta (Overture/OSM, OpenAddresses, výškové dlaždice) na data/mesto.json.
Použitie: python spracuj.py <priečinok so surovými dátami> <výstup.json>
Súradnice: metre od námestia (x = východ, y = sever), uložené v decimetroch."""
import sys, json, math, os, urllib.request, ssl, zlib
import numpy as np
from PIL import Image
from shapely.geometry import shape, Polygon, LineString, Point, box
from shapely.ops import split, unary_union, substring
from shapely.strtree import STRtree
from shapely import affinity
SRC, OUT = sys.argv[1], sys.argv[2]
LON0, LAT0 = 20.366, 48.8203
KX, KY = 111320 * math.cos(math.radians(LAT0)), 111200.0
X0, Y0, STEP, NX, NY = -2300, -2200, 16, 276, 307
X1, Y1 = X0 + STEP * (NX - 1), Y0 + STEP * (NY - 1)
AREA = box(X0, Y0, X1, Y1)
load = lambda n: json.load(open(f"{SRC}/{n}.json"))
name = lambda x: (x.get('names') or {}).get('primary')
def geo(x):
    g = shape(x['geometry'])
    g = affinity.affine_transform(g, [KX, 0, 0, KY, -LON0 * KX, -LAT0 * KY])
    return g if g.is_valid else g.buffer(0)
dm = lambda cs: [int(round(v * 10)) for c in cs for v in c[:2]]
h32 = lambda s: zlib.crc32(s.encode())

# ---------- terén ----------
def tilef(lon, lat, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
def dem(z, xs, ys):
    LO, LA = np.meshgrid(LON0 + xs / KX, LAT0 + ys / KY)
    tx, ty = tilef(LO, LA, z)
    ax, ay, bx, by = int(tx.min()), int(ty.min()), int(tx.max()) + 1, int(ty.max()) + 1
    big = np.zeros(((by - ay + 1) * 256, (bx - ax + 1) * 256))
    for x in range(ax, bx + 1):
        for y in range(ay, by + 1):
            f = f"{SRC}/dem/{z}-{x}-{y}.png"
            if not os.path.exists(f):
                os.makedirs(f"{SRC}/dem", exist_ok=True)
                open(f, 'wb').write(urllib.request.urlopen(f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png", timeout=30).read())
            a = np.asarray(Image.open(f).convert('RGB')).astype(float)
            big[(y - ay) * 256:(y - ay + 1) * 256, (x - ax) * 256:(x - ax + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
    px, py = (tx - ax) * 256 - .5, (ty - ay) * 256 - .5
    px, py = np.clip(px, 0, big.shape[1] - 2), np.clip(py, 0, big.shape[0] - 2)
    i, j = px.astype(int), py.astype(int); u, v = px - i, py - j
    return (big[j, i] * (1 - u) + big[j, i + 1] * u) * (1 - v) + (big[j + 1, i] * (1 - u) + big[j + 1, i + 1] * u) * v
def blur(a, n=1):
    for _ in range(n):
        p = np.pad(a, 1, mode='edge'); a = (p[:-2, 1:-1] + 2 * p[1:-1, 1:-1] + p[2:, 1:-1]) / 4
        p = np.pad(a, 1, mode='edge'); a = (p[1:-1, :-2] + 2 * p[1:-1, 1:-1] + p[1:-1, 2:]) / 4
    return a
H = blur(dem(14, X0 + STEP * np.arange(NX), Y0 + STEP * np.arange(NY)), 2)
FN, FS = 141, 150
FAR = dem(12, FS * (np.arange(FN) - FN // 2), FS * (np.arange(FN) - FN // 2))
def hz(x, y):
    a, b = (x - X0) / STEP, (y - Y0) / STEP
    i, j = min(max(int(a), 0), NX - 2), min(max(int(b), 0), NY - 2); u, v = a - i, b - j
    return (H[j, i] * (1 - u) + H[j, i + 1] * u) * (1 - v) + (H[j + 1, i] * (1 - u) + H[j + 1, i + 1] * u) * v

# ---------- vodné plochy: hladina a dno ----------
lakes, lg = [], []
for x in load('water'):
    if 'Polygon' not in x['geometry']['type']: continue
    g = geo(x)
    if not AREA.contains(g.centroid): continue
    pts = [hz(*g.exterior.interpolate(t, normalized=True).coords[0]) for t in np.linspace(0, 1, 60)]
    lv = float(np.percentile(pts, 25))
    for j in range(NY):
        for i in range(NX):
            p = Point(X0 + i * STEP, Y0 + j * STEP)
            if g.contains(p): H[j, i] = min(H[j, i], lv - 1.5)
    lg.append(g); lakes.append(dict(n=name(x), z=round(lv, 1), p=dm(g.simplify(.5).exterior.coords[:-1])))

# ---------- plochy ----------
land = []
def addarea(kind, g):
    g = g.intersection(AREA).simplify(.7)
    for p in getattr(g, 'geoms', [g]):
        if p.geom_type == 'Polygon' and p.area > 20:
            land.append([kind] + [dm(r.coords[:-1]) for r in [p.exterior, *p.interiors]])
for x in load('land_cover'):
    if x['subtype'] in ('forest', 'crop', 'shrub'): addarea({'forest': 'les', 'crop': 'pole', 'shrub': 'luka'}[x['subtype']], geo(x))
K = {'meadow': 'luka', 'farmland': 'pole', 'cemetery': 'cintorin', 'pitch': 'ihrisko', 'residential': 'obytne', 'industrial': 'priemysel', 'park': 'park', 'playground': 'park', 'quarry': 'lom', 'pedestrian': 'dlazba', 'farmyard': 'priemysel', 'track': 'draha'}
W = {'wood': 'les', 'forest': 'les', 'scrub': 'krovie', 'heath': 'krovie', 'wetland': 'luka'}
items = [(W[x['class']], x) for x in load('land') if x['class'] in W] + [(K[x['class']], x) for x in load('land_use') if x['class'] in K]
items += [('parkovisko', x) for x in load('infrastructure') if x['class'] == 'parking']
for k, x in sorted(((k, x) for k, x in items if 'Polygon' in x['geometry']['type']), key=lambda t: -geo(t[1]).area): addarea(k, geo(x))

# ---------- cesty, železnica, potoky ----------
WID = {'primary': 7.5, 'secondary': 6.5, 'tertiary': 6, 'unclassified': 5, 'residential': 5, 'service': 3.4, 'unknown': 3, 'track': 2.8, 'footway': 1.8, 'path': 1.1, 'steps': 1.8}
roads, rails, streams, rgeo = [], [], [], []
for x in load('segment'):
    g = geo(x)
    if not g.intersects(AREA): continue
    br = [f['between'] or [0, 1] for f in (x['road_flags'] or x['rail_flags'] or []) if 'is_bridge' in (f['values'] or [])]
    tun = [f['between'] or [0, 1] for f in (x['road_flags'] or x['rail_flags'] or []) if 'is_tunnel' in (f['values'] or [])]
    if tun and tun[0] == [0, 1]: continue
    rules = [r for r in ((x['names'] or {}).get('rules') or []) if r['variant'] == 'common' and r['between']]
    cuts = sorted({0, 1, *[b for r in rules for b in r['between']]})
    for a, b in zip(cuts, cuts[1:]):
        nm = name(x)
        if rules: nm = next((r['value'] for r in rules if r['between'][0] <= a + 1e-9 and r['between'][1] >= b - 1e-9), None)
        part = substring(g, a, b, True)
        bl = [[(max(p, a) - a) * g.length, (min(q, b) - a) * g.length] for p, q in br if q > a and p < b]
        clip = part if AREA.contains(part) else part.intersection(AREA)
        for l in getattr(clip, 'geoms', [clip]):
            if l.geom_type != 'LineString' or l.length < .5: continue
            d = dict(p=dm(l.simplify(.15).coords))
            if clip is part and bl: d['b'] = [[int(p * 10), int(q * 10)] for p, q in bl]
            if x['subtype'] == 'rail': rails.append(d); continue
            d['c'] = x['class']; d['w'] = WID.get(x['class'], 3)
            if nm: d['n'] = nm
            if any(s['value'] in ('gravel', 'unpaved', 'dirt') for s in x['road_surface'] or []): d['s'] = 1
            roads.append(d); rgeo.append((l, d))
for x in load('water'):
    if x['geometry']['type'] != 'LineString': continue
    g = geo(x).intersection(AREA).difference(unary_union(lg))
    for l in getattr(g, 'geoms', [g]):
        if l.geom_type == 'LineString' and l.length > 3:
            n = name(x) or ''
            streams.append(dict(n=n, w={'Dobšinský potok': 3.6, 'Slaná': 6, 'Vlčia': 2.4}.get(n, 1.3), p=dm(l.simplify(.25).coords)))

# ---------- budovy ----------
car = [(l, d) for l, d in rgeo if d['c'] in ('primary', 'secondary', 'tertiary', 'residential', 'unclassified', 'service')]
cart = STRtree([l for l, _ in car])
def mrr(p):
    r = p.minimum_rotated_rectangle
    if r.geom_type != 'Polygon': return 0, 1, 1, p.centroid
    c = list(r.exterior.coords); e = [(math.dist(c[i], c[i + 1]), math.atan2(c[i + 1][1] - c[i][1], c[i + 1][0] - c[i][0])) for i in (0, 1)]
    (L, a), (B, _) = max(e), min(e)
    return a, L, B, r.centroid
def pieces(p, depth=0):
    """Rozreže členitý pôdorys (L, U, T) na jednoduché krídla, každé dostane vlastnú strechu."""
    a, L, B, _ = mrr(p)
    if depth > 6 or p.area / max(L * B, .1) > .86 or p.area < 12: return [p]
    c = list(Polygon(p.exterior).exterior.coords)[:-1]
    if Polygon(c).exterior.is_ccw is False: c = c[::-1]
    best = None
    for i in range(len(c)):
        A, V, C = c[i - 1], c[i], c[(i + 1) % len(c)]
        if (V[0] - A[0]) * (C[1] - V[1]) - (V[1] - A[1]) * (C[0] - V[0]) > -.3: continue
        for q in (A, C):
            d = math.dist(q, V)
            if d < .3: continue
            u = ((V[0] - q[0]) / d, (V[1] - q[1]) / d)
            ray = LineString([(V[0] - u[0] * .001, V[1] - u[1] * .001), (V[0] + u[0] * 90, V[1] + u[1] * 90)])
            cut = ray.intersection(p)
            for s in getattr(cut, 'geoms', [cut]):
                if s.geom_type == 'LineString' and s.length > .4 and s.distance(Point(V)) < .05 and p.contains(s.interpolate(.5, normalized=True)):
                    if best is None or s.length < best.length: best = s
    if best is None: return [p]
    s = affinity.scale(best, 1 + .1 / best.length, 1 + .1 / best.length)
    r = [q for q in split(p, s).geoms if q.area > 2]
    return [p] if len(r) < 2 else [z for q in r for z in pieces(q, depth + 1)]
SPEC = {'Evanjelický a. v. kostol': 'evan', 'Kostol sv. Františka Xaverského': 'kat', 'Mestský úrad Dobšiná': 'radnica'}
B = []
for x in load('building'):
    g = geo(x)
    if g.geom_type != 'Polygon': g = max(g.geoms, key=lambda q: q.area) if hasattr(g, 'geoms') and len(g.geoms) else None
    if g is None or not AREA.buffer(-20).contains(g): continue
    g = Polygon(g.exterior).simplify(.25)
    if g.area < 5: continue
    if not g.exterior.is_ccw: g = Polygon(list(g.exterior.coords)[::-1])
    ar, cl, n = g.area, x['class'], name(x)
    a, L, W_, c = mrr(g); osm = x['sources'][0]['dataset'] == 'OpenStreetMap'
    dc = math.hypot(g.centroid.x, g.centroid.y); town = -650 < g.centroid.x < 620 and -170 < g.centroid.y < 230
    # t: 0 dom, 1 kôlňa, 2 bytovka, 3 hala, 4 verejná budova, 5 prístrešok; r: 1 sedlová, 0 plochá
    if n in SPEC: t, f, r = 4, 2, 0
    elif cl in ('garage', 'garages'): t, f, r = 1, 1, 0
    elif cl == 'roof': t, f, r = 5, 1, 0
    elif cl == 'apartments': t, f, r = 2, 4 if ar >= 200 and W_ > 10 else 3, 0
    elif cl == 'industrial' or (not osm and ar > 250): t, f, r = 3, 2, 1
    elif cl in ('kindergarten', 'retail', 'office', 'commercial') and ar > 200: t, f, r = 4, 2, 0 if ar > 380 else 1
    elif ar < 32 or (not osm and ar < 55): t, f, r = 1, 1, 1
    elif ar > 700: t, f, r = (4 if town or n else 3), 2, 0 if town else 1
    elif ar > 330 and not town: t, f, r = 3, 2, 1
    else: t, f, r = 0, 2 if (town and ar > 115) or ar > 190 else 1, 1
    if x['num_floors']: f = x['num_floors']
    B.append(dict(g=g, t=t, f=f, r=r, n=n, k=SPEC.get(n), wood=(x['facade_material'] == 'wood' or (t == 1 and not osm))))
bt = STRtree([b['g'] for b in B]); hits = 0
for x in load('address'):
    p = geo(x)
    if not AREA.contains(p) or not x['number']: continue
    c = [(B[i]['g'].distance(p) + (6 if B[i]['t'] in (1, 5) else 0), i) for i in bt.query(p.buffer(14))]
    c = [q for q in c if q[0] < 14]
    if c: B[min(c)[1]].setdefault('a', []).append((x['number'], x['street'])); hits += 1
for x in load('place'):  # škola má v mape pôdorys bez značky, spárujeme ju podľa názvu
    if (name(x) or '').startswith('ZŠ'):
        i = int(bt.nearest(geo(x))); near = [j for j in bt.query(B[i]['g'].buffer(3)) if B[j]['g'].area > 300]
        for j in {i, *near}: B[j].update(t=4, f=3 if B[j]['g'].area > 1500 else 2, r=0)
def door(g, street):
    c = g.centroid; idx = cart.query(c.buffer(70))
    cand = [(car[i][0].distance(g) - (15 if street and car[i][1].get('n', '').lower() == street.lower() else 0) + (6 if car[i][1]['c'] == 'service' else 0), i) for i in idx]
    if not cand: return None
    l = car[min(cand)[1]][0]; q = list(g.exterior.coords); best = None
    for a, b in zip(q, q[1:]):
        d = math.dist(a, b)
        if d < 2.4: continue
        m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); nx, ny = (b[1] - a[1]) / d, -(b[0] - a[0]) / d
        to = l.interpolate(l.project(m)); fac = ((to.x - m.x) * nx + (to.y - m.y) * ny) / max(m.distance(to), .1)
        s = m.distance(l) - fac * 5
        if best is None or s < best[0]: best = (s, m, math.atan2(ny, nx))
    return best and [int(best[1].x * 10), int(best[1].y * 10), round(best[2], 2)]
out = []
for i, b in enumerate(B):
    g = b['g']; d = dict(p=dm(list(g.exterior.coords)[:-1]), t=b['t'], f=b['f'], r=b['r'], s=h32(str(g.centroid)) % 9973)
    if b['n']: d['n'] = b['n']
    if b['k']: d['k'] = b['k']
    if b['wood']: d['w'] = 1
    if b.get('a'): d['a'] = b['a'][0][0]; d['u'] = b['a'][0][1] or ''
    if b['t'] not in (1, 5):
        q = door(g, d.get('u'))
        if q: d['d'] = q
    if b['r']:
        d['q'] = []
        for p in pieces(g):
            a, L, W_, c = mrr(p)
            if L / max(W_, .1) < 1.12 and d.get('d'): a = d['d'][2] + math.pi / 2 if abs(math.cos(d['d'][2] - a)) > .7 else a  # štvorcové domy: hrebeň pozdĺž ulice
            d['q'].append([dm(list(p.simplify(.1).exterior.coords)[:-1]), round(a, 3), int(c.x * 10), int(c.y * 10), int(W_ * 5)])
    out.append(d)

# ---------- drobnosti ----------
pts, wires = [], []
KK = {'power_pole': 'stlp', 'power_tower': 'stoziar', 'bench': 'lavicka', 'bus_stop': 'zastavka', 'communication_tower': 'vysielac', 'information': 'tabula', 'artwork': 'socha', 'fountain': 'fontana', 'railway_station': 'stanica', 'recycling': 'kontajner', 'bell_tower': 'zvonica', 'viewpoint': 'vyhliadka'}
for x in load('infrastructure'):
    g = geo(x)
    if x['class'] in KK and AREA.contains(g.centroid):
        pts.append([KK[x['class']], int(g.centroid.x * 10), int(g.centroid.y * 10)] + ([name(x)] if name(x) else []))
    if x['class'] in ('minor_line', 'power_line'):
        g = g.intersection(AREA)
        for l in getattr(g, 'geoms', [g]):
            if l.geom_type == 'LineString': wires.append([1 if x['class'] == 'power_line' else 0, dm(l.coords)])
pois = []
SKIP = ('Z-Box', 'E58', 'DALIOIL', 'Lekáreň', 'Mesto Dob', 'Dobšiná - Kopec', 'Kalix', 'Marvin')
for x in load('place'):
    n = name(x); g = geo(x)
    if n and ((x['confidence'] or 0) >= .7 or n.startswith('ZŠ')) and AREA.contains(g) and not n.startswith(SKIP): pois.append([n.strip(), int(g.x * 10), int(g.y * 10)])
for x in load('land'):
    if x['class'] == 'peak' and name(x) and AREA.contains(geo(x)): g = geo(x); pois.append(['▲ ' + name(x), int(g.x * 10), int(g.y * 10)])
def delta(a):
    a = np.rint(a * 10).astype(int); d = a.copy(); d[:, 1:] = a[:, 1:] - a[:, :-1]; return d.ravel().tolist()
json.dump(dict(grid=dict(x0=X0, y0=Y0, step=STEP, nx=NX, ny=NY, h=delta(H)), far=dict(n=FN, step=FS, h=delta(FAR)),
    land=land, roads=roads, rails=rails, streams=streams, lakes=lakes, buildings=out, points=pts, wires=wires, pois=pois),
    open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print('budovy', len(out), Counter(b['t'] for b in out), 'adresy', hits, 'cesty', len(roads), 'plochy', len(land), 'KB', os.path.getsize(OUT) // 1024, 'výšky', H.min(), H.max(), 'námestie', hz(0, 0))
print(pois, lakes and [(l['n'], l['z']) for l in lakes], len(rails), len(streams), Counter(p[0] for p in pts))
