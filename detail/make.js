// Draws the detailed map pictures into tiles/. Run in the folder get.py filled: NODE_PATH=$(npm root -g) node <repo>/detail/make.js
// Map data (c) OpenStreetMap contributors and Overture Maps Foundation, ODbL.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const BOX = [1.270, 103.815, 1.325, 103.880], LEVELS = [16000, 40000, 100000], P = 512; // the same as DETAIL in map.js
const D = {}; for (const k of ['segment','building','water','land_use','land','division']) D[k] = JSON.parse(fs.readFileSync(k + '.json'));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), out = path.join(__dirname, '..', 'tiles');
  fs.mkdirSync(out, {recursive:true});
  await p.setContent(`<canvas width=${P * 2} height=${P * 2}></canvas>`); await p.addScriptTag({path:path.join(__dirname, 'draw.js')});
  await p.evaluate(D => { window.D = D; }, D);
  for (const s of LEVELS) {
    const [so, we, no, ea] = BOX, n = s / P, i0 = Math.floor(we * n), i1 = Math.floor(ea * n), j0 = Math.floor(-no * n), j1 = Math.floor(-so * n);
    await p.evaluate(([s, P, i0, i1, j0, j1]) => {
      const W = (i1 - i0 + 1) * P, H = (j1 - j0 + 1) * P; window.names = [];
      drawMap(D, document.querySelector('canvas').getContext('2d'), W, H, {s, lon:(i0 * P + W / 2) / s, lat:-(j0 * P + H / 2) / s}, names);
    }, [s, P, i0, i1, j0, j1]);
    let bytes = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const url = await p.evaluate(([s, P, i, j, i0, j0]) => { const cv = document.querySelector('canvas'), c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0);
        drawMap(D, c, P, P, {s, lon:(i + .5) * P / s, lat:-(j + .5) * P / s}); drawNames(c, names, (i - i0) * P, (j - j0) * P, P); return cv.toDataURL('image/webp', .8); }, [s, P, i, j, i0, j0]);
      const data = Buffer.from(url.split(',')[1], 'base64'); bytes += data.length; fs.writeFileSync(`${out}/${s}-${i}-${j}.webp`, data);
    }
    console.log(s, (i1 - i0 + 1) * (j1 - j0 + 1), 'pictures', (bytes / 1e6).toFixed(1), 'MB');
  }
  await b.close();
})();
