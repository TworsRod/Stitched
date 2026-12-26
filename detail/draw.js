// drawMap(ctx, W, H, cam): detailed streets. cam = {lat, lon, s: css px per degree}
window.drawMap = (D, c, W, H, cam, names) => { // names: a list to fill with where each name goes, drawing nothing
  const X = lon => W / 2 + (lon - cam.lon) * cam.s * (cam.str || 1), Y = lat => H / 2 - (lat - cam.lat) * cam.s;
  const mpp = 111320 / cam.s, z = mpp < 3 ? 2 : mpp < 8 ? 1 : 0; // 2 = street level
  const wide = cam.s < 5000; // a whole region: main roads and towns only
  const polys = g => g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  const lines = g => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];
  const path = r => r.forEach(([a, b], i) => i ? c.lineTo(X(a), Y(b)) : c.moveTo(X(a), Y(b)));
  const RT = {motorway:[9,'#f6c35b','#d99f2b'], trunk:[8,'#f9d272','#dcae45'], primary:[7.5,'#fde293','#e0bd5c'], secondary:[6.5,'#fff2b8','#d9cc90'], tertiary:[5.5,'#fff','#c9c4b8'], residential:[4,'#fff','#d2cdc2'], unclassified:[4,'#fff','#d2cdc2'], living_street:[3.5,'#fff','#d2cdc2'], pedestrian:[3,'#fff','#d2cdc2'], service:[2,'#fff','#ddd8ce']};
  const R = f => RT[f.c];
  const fill = (list, col, edge) => { for (const f of list) for (const p of polys(f.g)) { c.beginPath(); p.forEach(path); c.fillStyle = col; c.fill('evenodd'); if (edge) { c.strokeStyle = edge; c.lineWidth = .6; c.stroke(); } } };
  const roads = D.segment.filter(f => f.s === 'road' && R(f) && (wide ? (cam.s > 1000 ? /motorway|trunk|primary|secondary/ : /motorway|trunk|primary/).test(f.c) : z > 1 || (z && f.c !== 'service') || /motorway|trunk|primary|secondary|tertiary/.test(f.c))).sort((a, b) => R(a)[0] - R(b)[0]);
  if (!names) {
  c.fillStyle = '#f3f1ec'; c.fillRect(0, 0, W, H); c.lineJoin = c.lineCap = 'round';
  fill(D.land_use.filter(f => /school|universit|college|hospital/.test(f.c + f.s)), '#ece7f1');
  fill(D.land_use.filter(f => /park|recreation|golf|cemetery|garden|horticult|protected/.test(f.c + f.s)), '#cfe8c2');
  fill(D.land.filter(f => /forest|grass|wood|shrub|meadow/.test(f.c + f.s)), '#cfe8c2');
  fill(D.water.filter(f => f.s !== 'physical'), '#aad3f0'); // a "physical" shape is a named stretch of sea, drawn right over its islands
  c.strokeStyle = '#aad3f0'; for (const f of D.water) if (!wide || f.s === 'river') for (const l of lines(f.g)) { c.lineWidth = wide ? 1 : f.s === 'river' ? 6 : 2; c.beginPath(); path(l); c.stroke(); }
  if (z) fill(D.building, '#e4ded3', z > 1 ? '#d3cbbd' : null);
  const k = z > 1 ? Math.min(2.4, 3 / mpp + .4) : z ? .75 : wide ? .25 : .45;
  const stroke = (l, col, w, dash = []) => { c.beginPath(); path(l); c.strokeStyle = col; c.lineWidth = w; c.setLineDash(dash); c.stroke(); c.setLineDash([]); };
  if (z > 1) for (const f of D.segment) if (/footway|steps|path|cycleway/.test(f.c)) for (const l of lines(f.g)) stroke(l, '#c3b8a6', 1, [3, 3]);
  for (const pass of [0, 1]) for (const f of roads) for (const l of lines(f.g)) stroke(l, R(f)[pass ? 1 : 2], R(f)[0] * k + (pass ? 0 : wide ? .6 : 1.6));
  for (const f of D.segment) if (f.s === 'rail' && f.c !== 'subway' && z) for (const l of lines(f.g)) { stroke(l, '#aaa6ad', 2.2); stroke(l, '#fff', 1, [5, 5]); }
    return;
  }
  // Names, first come first placed
  const taken = [], free = (x, y, w, h) => !taken.some(b => x < b[2] && x + w > b[0] && y < b[3] && y + h > b[1]) && taken.push([x, y, x + w, y + h]);
  const text = (t, x, y, col, font, ang = 0) => { c.font = font; const w = c.measureText(t).width + 6, h = 14, bw = Math.abs(Math.cos(ang)) * w + Math.abs(Math.sin(ang)) * h, bh = Math.abs(Math.sin(ang)) * w + Math.abs(Math.cos(ang)) * h;
    if (x < 0 || x > W || y < 0 || y > H || !free(x - bw / 2, y - bh / 2, bw, bh)) return; names.push({t, x, y, col, font, ang, r:w / 2 + 8}); };
  if (wide) { // countries, then cities, then towns
    const rank = f => f.s === 'country' ? 0 : f.c === 'city' ? 1 : f.c === 'town' && cam.s > 1000 ? 2 : 9;
    for (const f of D.division.filter(f => f.n && f.g.type === 'Point' && rank(f) < 9).sort((a, b) => rank(a) - rank(b))) text(rank(f) ? f.n : f.n.toUpperCase(), X(f.g.coordinates[0]), Y(f.g.coordinates[1]), '#6b6577', rank(f) > 1 ? '600 11px system-ui' : '700 13px system-ui');
    return;
  }
  for (const f of D.division) if ((z > 1 ? /neighborhood|macrohood|microhood/ : /neighborhood|macrohood/).test(f.s) && f.n && f.g.type === 'Point') text(f.n.toUpperCase(), X(f.g.coordinates[0]), Y(f.g.coordinates[1]), '#6b6577', '700 11px system-ui');
  const seen = {};
  const far = (n, x, y) => { if ((seen[n] || []).some(([a, b]) => Math.hypot(a - x, b - y) < 260)) return false; (seen[n] ||= []).push([x, y]); return true; };
  if (z > 1) for (const f of [...roads].reverse()) if (f.n) for (const l of lines(f.g)) { let best = 0, m; for (let i = 1; i < l.length; i++) { const ax = X(l[i-1][0]), ay = Y(l[i-1][1]), bx = X(l[i][0]), by = Y(l[i][1]), d = Math.hypot(bx - ax, by - ay); if (d > best) { best = d; m = [(ax+bx)/2, (ay+by)/2, Math.atan2(by - ay, bx - ax)]; } }
    if (best > 40 && far(f.n, m[0], m[1])) { let a = m[2]; if (a > Math.PI/2) a -= Math.PI; if (a < -Math.PI/2) a += Math.PI; text(f.n, m[0], m[1], '#55524c', '500 10px system-ui', a); } }
  if (z > 1) { const area = r => r.reduce((s, [a, b], i) => { const [p, q] = r[(i+1) % r.length]; return s + a * q - p * b; }, 0);
    for (const f of D.building.filter(f => f.n && polys(f.g).length).map(f => ({f, r:polys(f.g)[0][0]})).sort((a, b) => Math.abs(area(b.r)) - Math.abs(area(a.r)))) text(f.f.n, f.r.reduce((s, p) => s + X(p[0]), 0) / f.r.length, f.r.reduce((s, p) => s + Y(p[1]), 0) / f.r.length, '#8a5a3c', '600 10px system-ui'); }
};
window.drawNames = (c, names, ox, oy, size) => {
  for (const n of names) { const x = n.x - ox, y = n.y - oy; if (x < -n.r || x > size + n.r || y < -n.r || y > size + n.r) continue;
    c.save(); c.translate(x, y); c.rotate(n.ang); c.font = n.font; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeText(n.t, 0, 0); c.fillStyle = n.col; c.fillText(n.t, 0, 0); c.restore(); }
};
