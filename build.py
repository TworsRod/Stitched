# Joins the parts into index.html. Needs STITCHED_SHEET, the id of the Google Sheet that finds are saved to.
# `python3 build.py friends` makes friends.html instead: a copy to share, with no Sheet and no saving.
import os, sys
friends = sys.argv[1:] == ['friends']
g = open('logo-guide.txt').read().strip()
assert '</script' not in g.lower()
head = open('head.html').read()
if friends: head = head.replace(' Finds can be saved to a Google Sheet.', '')
o = head.replace('%%GUIDE%%', g) + '<script>\n' + open('app.js').read().replace('/* Set-up */', open('map.js').read() + '/* Set-up */').replace('%%SHEET%%', ('' if friends else os.environ['STITCHED_SHEET'])) + '</script>\n</body>\n</html>\n'
open('friends.html' if friends else 'index.html', 'w').write(o)
print(len(o))
