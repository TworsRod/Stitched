// Draws the detailed map pictures into tiles/. Run in the folder get.py filled: NODE_PATH=$(npm root -g) node <repo>/detail/make.js kualalumpur
// Map data (c) OpenStreetMap contributors and Overture Maps Foundation, ODbL.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
const {box:BOX, levels:LEVELS} = require('./areas.json')[process.argv[2]], P = 512; // map.js lists the same
// The app squeezes east to west by the latitude rounded to 5 degrees
const str = Math.cos(Math.round((BOX[0] + BOX[2]) / 10) * 5 * Math.PI / 180);
const D = {}; for (const k of ['segment','building','water','land_use','land','division']) D[k] = JSON.parse(fs.readFileSync(k + '.json'));
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), out = path.join(__dirname, '..', 'tiles');
  fs.mkdirSync(out, {recursive:true});
  await p.setContent(`<canvas width=${P * 2} height=${P * 2}></canvas>`); await p.addScriptTag({path:path.join(__dirname, 'draw.js')});
  await p.evaluate(() => { window.D = {}; });
  for (const [k, v] of Object.entries(D)) for (let i = 0; i < v.length || !i; i += 20000) // in pieces: a big city is too much for one message
    await p.evaluate(([k, part]) => { (D[k] ||= []).push(...part); }, [k, v.slice(i, i + 20000)]);
  for (const s of LEVELS) {
    const [so, we, no, ea] = BOX, n = s / P, i0 = Math.floor(we * str * n), i1 = Math.floor(ea * str * n), j0 = Math.floor(-no * n), j1 = Math.floor(-so * n);
    await p.evaluate(([s, P, i0, i1, j0, j1, str]) => {
      const W = (i1 - i0 + 1) * P, H = (j1 - j0 + 1) * P; window.names = [];
      drawMap(D, document.querySelector('canvas').getContext('2d'), W, H, {s, str, lon:(i0 * P + W / 2) / s / str, lat:-(j0 * P + H / 2) / s}, names);
    }, [s, P, i0, i1, j0, j1, str]);
    let bytes = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const url = await p.evaluate(([s, P, i, j, i0, j0, str]) => { const cv = document.querySelector('canvas'), c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0);
        drawMap(D, c, P, P, {s, str, lon:(i + .5) * P / s / str, lat:-(j + .5) * P / s}); drawNames(c, names, (i - i0) * P, (j - j0) * P, P); return cv.toDataURL('image/webp', .8); }, [s, P, i, j, i0, j0, str]);
      const data = Buffer.from(url.split(',')[1], 'base64'); bytes += data.length; fs.writeFileSync(`${out}/${s}-${i}-${j}.webp`, data);
    }
    console.log(s, (i1 - i0 + 1) * (j1 - j0 + 1), 'pictures', (bytes / 1e6).toFixed(1), 'MB');
  }
  await b.close();
})();
