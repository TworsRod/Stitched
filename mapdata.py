# Turns an Overpass "out geom" answer into maps/<name>.js, the street background for one city. Data (c) OpenStreetMap contributors, ODbL.
# Usage: python3 mapdata.py name answer.json   (answer.json is the raw JSON, or a saved page scrape with it under "rawHtml")
# Query: [out:json][bbox:s,w,n,e];(way[highway~"^(motorway|trunk|primary|secondary)$"];way[waterway=river];way[natural=water];way[leisure=park];node[place~"^(suburb|quarter)$"];);out geom qt;
import json, math, sys

def simplify(p, tol):  # Douglas-Peucker, without recursion
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        (ax, ay), (bx, by) = p[a], p[b]
        dx, dy = bx - ax, by - ay
        n = math.hypot(dx, dy)
        far, at = 0, None
        for i in range(a + 1, b):
            x, y = p[i]
            d = abs(dy * (x - ax) - dx * (y - ay)) / n if n else math.hypot(x - ax, y - ay)
            if d > far: far, at = d, i
        if far > tol: keep.add(at); todo += [(a, at), (at, b)]
    return [p[i] for i in sorted(keep)]

def pack(p):  # first point, then steps: [x, y, dx, dy, ...]
    out, lx, ly = [], 0, 0
    for x, y in p: out += [x - lx, y - ly]; lx, ly = x, y
    return out

def units(lat, lon): return (round(lon * 1e5), round(lat * 1e5))

def build(data, tol=25):
    m = {'major': [], 'minor': [], 'river': [], 'water': [], 'park': [], 'names': []}
    for e in data['elements']:
        t = e.get('tags', {})
        if e['type'] == 'node':
            name = t.get('name:en') or t.get('name')
            if name: m['names'].append([name, *units(e['lat'], e['lon'])])
            continue
        p = simplify([units(g['lat'], g['lon']) for g in e.get('geometry', []) if g], tol)
        if len(p) < 2: continue
        hw = t.get('highway')
        kind = ('major' if hw in ('motorway', 'trunk', 'primary') else 'minor') if hw else 'river' if t.get('waterway') else 'water' if t.get('natural') == 'water' else 'park'
        if kind in ('water', 'park'):
            xs, ys = [x for x, _ in p], [y for _, y in p]
            if len(p) < 4 or (max(xs) - min(xs)) * (max(ys) - min(ys)) < 25000: continue  # ponds and pocket parks don't show
        m[kind].append(pack(p))
    return m

if __name__ == '__main__':
    name, path = sys.argv[1:]
    data = json.load(open(path))
    if 'rawHtml' in data:
        raw = data['rawHtml']
        data = json.loads(raw[raw.index('{'):raw.rindex('}') + 1]) if '<pre' in raw else json.loads(raw)
    m = build(data)
    assert m['major'], 'no main roads: was the answer cut short?'
    s = f'(window.MAPS ||= {{}}).{name} = ' + json.dumps(m, separators=(',', ':'), ensure_ascii=False) + ';\n'
    open(f'maps/{name}.js', 'w').write(s)
    print(name, len(s), {k: len(v) for k, v in m.items()})
