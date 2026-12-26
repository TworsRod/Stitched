// Draws the detailed map pictures. Run in the folder get.py filled: NODE_PATH=$(npm root -g) node <repo>/detail/make.js kualalumpur <out folder>
// Map data (c) OpenStreetMap contributors and Overture Maps Foundation, ODbL.
const {chromium} = require('playwright'), fs = require('fs'), path = require('path'), readline = require('readline');
const [name, out] = process.argv.slice(2), {box:BOX, levels:LEVELS} = require('./areas.json')[name], P = 1024; // map.js draws them this size
(async () => {
  const b = await chromium.launch({args:['--js-flags=--max-old-space-size=8000']}), p = await b.newPage();
  fs.mkdirSync(out, {recursive:true});
  await p.setContent(`<canvas width=${P * 2} height=${P * 2}></canvas>`); await p.addScriptTag({path:path.join(__dirname, 'draw.js')});
  await p.evaluate(() => { window.D = {}; });
  for (const k of ['segment','building','water','land_use','land','division']) {
    let part = [];
    const send = async () => { await p.evaluate(([k, part]) => {
      for (const t of part) { const f = JSON.parse(t), bb = [180, 90, -180, -90];
        (function walk(c) { if (typeof c[0] === 'number') { bb[0] = Math.min(bb[0], c[0]); bb[1] = Math.min(bb[1], c[1]); bb[2] = Math.max(bb[2], c[0]); bb[3] = Math.max(bb[3], c[1]); } else c.forEach(walk); })(f.g.coordinates);
        f.bb = bb; (D[k] ||= []).push(f); } }, [k, part]); part = []; };
    for await (const line of readline.createInterface({input:fs.createReadStream(k + '.jsonl')})) { part.push(line); if (part.length === 20000) await send(); }
    await send();
  }
  for (const s of LEVELS) {
    const [so, we, no, ea] = BOX, n = s / P, i0 = Math.floor(we * n), i1 = Math.floor(ea * n), j0 = Math.floor(-no * n), j1 = Math.floor(-so * n);
    await p.evaluate(([s, P, i0, i1, j0, j1]) => {
      const W = (i1 - i0 + 1) * P, H = (j1 - j0 + 1) * P; window.names = [];
      drawMap(D, document.querySelector('canvas').getContext('2d'), W, H, {s, lon:(i0 * P + W / 2) / s, lat:-(j0 * P + H / 2) / s}, names);
    }, [s, P, i0, i1, j0, j1]);
    let bytes = 0;
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const url = await p.evaluate(([s, P, i, j, i0, j0]) => { const cv = document.querySelector('canvas'), c = cv.getContext('2d'); c.setTransform(2, 0, 0, 2, 0, 0);
        const m = 40 / s, w = i * P / s - m, e = (i + 1) * P / s + m, no = -j * P / s + m, so = -(j + 1) * P / s - m, near = {};
        for (const k in D) near[k] = D[k].filter(f => f.bb[0] < e && f.bb[2] > w && f.bb[1] < no && f.bb[3] > so);
        for (const k of ['segment','building','water','land_use','land','division']) near[k] ||= [];
        drawMap(near, c, P, P, {s, lon:(i + .5) * P / s, lat:-(j + .5) * P / s}); drawNames(c, names, (i - i0) * P, (j - j0) * P, P); return cv.toDataURL('image/webp', .8); }, [s, P, i, j, i0, j0]);
      const data = Buffer.from(url.split(',')[1], 'base64'); bytes += data.length; fs.writeFileSync(`${out}/${s}-${i}-${j}.webp`, data);
    }
    console.log(name, s, (i1 - i0 + 1) * (j1 - j0 + 1), 'pictures', (bytes / 1e6).toFixed(1), 'MB');
  }
  await b.close();
})();
