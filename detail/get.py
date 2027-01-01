import os, sys, json, pyarrow.dataset as ds, pyarrow.compute as pc, pyarrow.fs as fs, shapely
rel, name = sys.argv[1:]
area = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'areas.json')))[name]
so, we, no, ea = area['box']
wide = area.get('classes')  # a lighter map of a big region: main roads, big water and forest, town names
# pip install pyarrow shapely; then, in an empty folder: python3 get.py 2026-12-16.0 kualalumpur
s3 = fs.S3FileSystem(anonymous=True, region='us-west-2', proxy_options=os.environ['HTTPS_PROXY'], tls_ca_file_path='/root/.ccr/ca-bundle.crt')
step = 1024 / min(area['levels'])  # a margin of one picture, so edge pictures are whole
W, S, E, N = we - step, so - step, ea + step, no + step
tiny = .7 / max(area['levels'])  # detail finer than a picture dot
for theme, typ in [('transportation','segment'),('buildings','building'),('base','water'),('base','land_use'),('base','land'),('divisions','division')]:
    out = open(typ + '.jsonl', 'w'); n = 0
    if not (wide and typ in ('building', 'land_use')):
        d = ds.dataset(f'overturemaps-us-west-2/release/{rel}/theme={theme}/type={typ}/', filesystem=s3)
        m = 1024 / min([l for l in area['levels'] if l >= 14000] or [min(area['levels'])]) if typ == 'building' else step  # only close zooms draw buildings
        f = (pc.field('bbox','xmin') < ea + m) & (pc.field('bbox','xmax') > we - m) & (pc.field('bbox','ymin') < no + m) & (pc.field('bbox','ymax') > so - m)
        if wide and typ == 'segment': f &= pc.field('class').isin(wide)
        if wide and typ == 'land': f &= pc.field('subtype').isin(['forest'])
        if wide and typ == 'division': f &= pc.field('subtype').isin(['locality', 'country', 'region'])
        big = 12 / min(area['levels'])
        if wide and typ in ('water', 'land'): f &= (pc.field('bbox','xmax') - pc.field('bbox','xmin') > big) | (pc.field('bbox','ymax') - pc.field('bbox','ymin') > big)
        cols = [c for c in ['geometry','names','class','subtype'] if c in d.schema.names]
        for b in d.to_batches(filter=f, columns=cols):
            if not b.num_rows: continue
            g = shapely.from_wkb(b['geometry'].to_numpy(zero_copy_only=False))
            if wide: g = shapely.simplify(g, tiny)
            rows = b.drop_columns(['geometry']).to_pylist()
            for x, r in zip(g, rows):
                out.write(json.dumps(dict(g=shapely.geometry.mapping(x), n=dict((r.get('names') or {}).get('common') or []).get('en') or (r.get('names') or {}).get('primary'), c=r.get('class'), s=r.get('subtype'))) + '\n'); n += 1
    out.close()
    print(typ, n, os.path.getsize(typ + '.jsonl'), flush=True)
