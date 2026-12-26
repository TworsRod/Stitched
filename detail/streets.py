# The plain drawn streets (maps/<name>.js) from the same download, for a city that has none.
# Run in the folder get.py filled: python3 <repo>/detail/streets.py ipoh
import json, os, sys
repo = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, repo)
from mapdata import build
name = sys.argv[1]
read = lambda k: (json.loads(l) for l in open(k + '.jsonl'))
def parts(g):  # every line or outer ring as a list of points
    t, c = g['type'], g.get('coordinates')
    return [c] if t == 'LineString' else c if t == 'MultiLineString' else [c[0]] if t == 'Polygon' else [p[0] for p in c] if t == 'MultiPolygon' else []
ways = lambda f, tags: [{'type': 'way', 'tags': tags, 'geometry': [{'lon': x, 'lat': y} for x, y in p]} for p in parts(f['g'])]
els = []
for f in read('segment'):
    if f['s'] == 'road' and f['c'] in ('motorway', 'trunk', 'primary', 'secondary'): els += ways(f, {'highway': f['c']})
for f in read('water'):
    if f['s'] == 'physical': continue  # a named stretch of sea, over its islands too
    line = 'Line' in f['g']['type']
    if not line or f['s'] == 'river': els += ways(f, {'waterway': 'river'} if line else {'natural': 'water'})
for f in read('land_use'):
    if f['c'] == 'park': els += ways(f, {'leisure': 'park'})
for f in read('division'):
    if f['s'] in ('neighborhood', 'macrohood') and f['n'] and f['g']['type'] == 'Point':
        lon, lat = f['g']['coordinates']
        els.append({'type': 'node', 'lat': lat, 'lon': lon, 'tags': {'name': f['n']}})
m = build({'elements': els})
assert m['major'], 'no main roads'
s = f'(window.MAPS ||= {{}}).{name} = ' + json.dumps(m, separators=(',', ':'), ensure_ascii=False) + ';\n'
open(f'{repo}/maps/{name}.js', 'w').write(s)
print(name, len(s), {k: len(v) for k, v in m.items()})
