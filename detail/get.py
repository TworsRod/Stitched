import os, sys, json, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.fs as fs, shapely
rel, name = sys.argv[1:]
so, we, no, ea = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'areas.json')))[name]['box']
# pip install pyarrow shapely; then, in an empty folder: python3 get.py 2026-12-16.0 kualalumpur
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ['HTTPS_PROXY'], tls_ca_file_path='/root/.ccr/ca-bundle.crt')
W, S, E, N = we - .034, so - .034, ea + .034, no + .034  # a margin, so edge pictures are whole
for theme, typ in [('transportation','segment'),('buildings','building'),('base','water'),('base','land_use'),('base','land'),('divisions','division'),]:
    d = ds.dataset(f'overturemaps-us-west-2/release/{rel}/theme={theme}/type={typ}/', filesystem=s3)
    f = (pc.field('bbox','xmin') < E) & (pc.field('bbox','xmax') > W) & (pc.field('bbox','ymin') < N) & (pc.field('bbox','ymax') > S)
    cols = [c for c in ['geometry','names','class','subtype','height','road_flags','rail_flags'] if c in d.schema.names]
    t = d.to_table(filter=f, columns=cols)
    g = shapely.from_wkb(t['geometry'].to_numpy(zero_copy_only=False))
    rows = t.drop(['geometry']).to_pylist()
    out = [dict(g=shapely.geometry.mapping(x), n=(r.get('names') or {}).get('primary'), c=r.get('class'), s=r.get('subtype')) for x, r in zip(g, rows)]
    json.dump(out, open(typ + '.json', 'w'))
    print(typ, len(out), os.path.getsize(typ + '.json'), flush=True)
