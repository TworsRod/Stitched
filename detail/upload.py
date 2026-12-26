# Upload storage has no names of its own, so this keeps track of which uploaded file is which map picture.
#   python3 upload.py prepare <pictures> <folder>   copies each different picture to <folder>/<n>.webp, to upload
#   python3 upload.py table <pictures> <folder> <uploads.json> <tiles.json>
# uploads.json: {sha256 of an uploaded file: its asset id}. tiles.json is what build.py reads as STITCHED_TILES.
import hashlib, json, os, shutil, sys, glob
mode, pictures, folder = sys.argv[1:4]
digest = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
names = sorted(glob.glob(pictures + '/*.webp'))
if mode == 'prepare':
    os.makedirs(folder, exist_ok=True); seen = {}
    for f in names: seen.setdefault(digest(f), f)
    for n, f in enumerate(seen.values()): shutil.copy(f, f'{folder}/{n}.webp')
    print(len(names), 'pictures,', len(seen), 'different')
else:
    ids = json.load(open(sys.argv[4]))
    table = {os.path.basename(f)[:-5]: ids[digest(f)] for f in names}  # a picture not uploaded stops here
    json.dump(table, open(sys.argv[5], 'w'), separators=(',', ':'))
    print(len(table), 'pictures in the table')
