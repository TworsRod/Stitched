# Joins the parts into index.html. Needs STITCHED_SHEET, the id of the Google Sheet that finds are saved to, and
# STITCHED_TILES, a JSON file naming the uploaded map picture for each "zoom-column-row" (see detail/upload.py).
# `python3 build.py friends` makes friends.html instead: a copy to share, with no Sheet and no saving.
import glob, json, os, sys
friends = sys.argv[1:] == ['friends']
g = open('logo-guide.txt').read().strip()
assert '</script' not in g.lower()
head = open('head.html').read()
if friends: head = head.replace(' Finds can be saved to a Google Sheet.', '').replace('in this browser and your Google Sheet,', 'only in this browser')
# Streets go in as inert JSON, one block a city, so the browser only reads a city when the map shows it
def city(f):
    data = open(f).read().split(' = ', 1)[1].rstrip().rstrip(';')
    assert '</' not in data and '<!--' not in data
    return f'<script type="application/json" id="streets-{os.path.basename(f)[:-3]}">{data}</script>\n'
streets = '' if friends else ''.join(map(city, sorted(glob.glob('maps/*.js'))))
# Which upload-storage file holds which map picture. Kept out of the repo, like the Sheet id.
tiles = '{}' if friends else open(os.environ['STITCHED_TILES']).read().strip()
# One sheet per brand, sent to Claude only when the item is that brand
sheets = [open(f).read().split('\n## Sources')[0].strip() for f in sorted(glob.glob('brands/*.md'))]
brands = '<script type="application/json" id="brands">' + json.dumps(sheets, ensure_ascii=False).replace('<', '\\u003c') + '</script>\n'
o = head.replace('%%GUIDE%%', g) + brands + streets + '<script>\n' + open('app.js').read().replace('/* Set-up */', open('map.js').read().replace('%%TILES%%', tiles) + '/* Set-up */').replace('%%SHEET%%', ('' if friends else os.environ['STITCHED_SHEET'])) + '</script>\n</body>\n</html>\n'
open('friends.html' if friends else 'index.html', 'w').write(o)
print(len(o))
