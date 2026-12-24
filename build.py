# Joins the parts into index.html. Needs STITCHED_SHEET, the id of the Google Sheet that finds are saved to.
import os
g = open('logo-guide.txt').read().strip()
assert '</script' not in g.lower()
o = open('head.html').read().replace('%%GUIDE%%', g) + '<script>\n' + open('app.js').read().replace('%%SHEET%%', os.environ['STITCHED_SHEET']) + '</script>\n</body>\n</html>\n'
open('index.html', 'w').write(o)
print(len(o))
