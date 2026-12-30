
/* The shop map. Streets are our own drawing of maps/<city>.js, built into the page (it can't load map tiles), shops come from
   Google Maps through the owner's Firecrawl connector, 10 credits for each tap that searches. */
// name: [centre lat, centre lon, box of the city (where streets are drawn, for the cities with a maps/ file) (south, west, north, east), other spellings]
const PLACES = {__proto__:null,
  hanoi:['Hanoi', 21.031, 105.845, [20.96, 105.76, 21.09, 105.90], ['ha noi']],
  hcmc:['Ho Chi Minh City', 10.779, 106.694, [10.72, 106.62, 10.85, 106.74], ['ho chi minh', 'saigon', 'sai gon', 'hcmc']],
  bangkok:['Bangkok', 13.750, 100.520, [13.68, 100.46, 13.83, 100.60], ['krung thep']],
  kualalumpur:['Kuala Lumpur', 3.142, 101.695, [3.04, 101.57, 3.22, 101.76], ['kl', 'malaysia', 'petaling jaya', 'pj']],
  johorbahru:['Johor Bahru', 1.478, 103.755, [1.43, 103.68, 1.56, 103.82], ['johor', 'jb']],
  ipoh:['Ipoh', 4.598, 101.085, [4.541, 101.026, 4.659, 101.144], ['perak']],
  melaka:['Melaka', 2.196, 102.249, [2.136, 102.191, 2.254, 102.309], ['malacca']],
  penang:['Penang', 5.414, 100.330, [5.36, 100.27, 5.45, 100.36], ['george town', 'georgetown']],
  singapore:['Singapore', 1.305, 103.850, [1.23, 103.60, 1.47, 104.04], ['sg']],
  tokyo:['Tokyo', 35.678, 139.735, [35.63, 139.68, 35.73, 139.79], ['東京']],
  osaka:['Osaka', 34.680, 135.500, [34.63, 135.45, 34.73, 135.55], ['大阪']],
  seoul:['Seoul', 37.550, 126.980, [37.49, 126.89, 37.60, 127.07], ['서울']],
  genting:['Genting Highlands', 3.420, 101.790, [3.36, 101.74, 3.45, 101.81], ['genting']],
  shahalam:['Shah Alam', 3.035, 101.520, [2.98, 101.48, 3.08, 101.55], []]};
const KINDS = {__proto__:null, market:['Markets', '#c62f22'], night:['Night markets', '#a85a00'], thrift:['Thrift', '#2e9e5b'], vintage:['Vintage', '#8e4bb8'], other:['Other', '#2459c9']};
const kindOfPlace = (name, cats) => /night market|pasar malam|chợ đêm|ตลาดนัดกลางคืน|夜市|야시장/i.test(`${name} ${cats}`) ? 'night' : /market|chợ|bazaar|bazar|pasar|car boot|swap meet|brocante|flohmarkt|mercad|mercatino|ตลาด|市場|市场|夜市|蚤の市|시장/i.test(`${name} ${cats}`) ? 'market' : /vintage|古着|빈티지/i.test(`${name} ${cats}`) ? 'vintage' : /used|thrift|second.?hand|consignment|charity|bundle/i.test(`${name} ${cats}`) ? 'thrift' : 'other';
const hot = p => p.r >= 4.8 && p.rc >= 200;
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// One day's hours ("10 AM–9 PM", "12–11 PM") as minutes from midnight. Null for wording we can't read, so nothing is claimed.
function spans(text) {
  if (text === 'Closed') return [];
  if (text === 'Open 24 hours') return [[0, 1440]];
  const at = (h, m, half) => (h % 12 + (half === 'PM' ? 12 : 0)) * 60 + Number(m || 0);
  const out = text.split(', ').map(r => {
    const m = r.match(/^(\d{1,2})(?::(\d\d))?\s*([AP]M)?\s*–\s*(\d{1,2})(?::(\d\d))?\s*([AP]M)$/); if (!m) return null;
    const a = at(m[1], m[2], m[3] || m[6]), b = at(m[4], m[5], m[6]); return [a, b > a ? b : b + 1440]; // past midnight
  });
  return out.includes(null) ? null : out;
}
// The day of the week (0 is Sunday) and minutes past midnight where the shop is
function shopTime(p, now = new Date()) {
  if (!p.tz) return null;
  try {
    const part = Object.fromEntries(new Intl.DateTimeFormat('en-US', {timeZone:p.tz, weekday:'long', hour:'numeric', minute:'numeric', hourCycle:'h23'}).formatToParts(now).map(x => [x.type, x.value]));
    return {day:DAYS.indexOf(part.weekday), t:part.hour * 60 + Number(part.minute)};
  } catch { return null; } // a time zone this phone doesn't know
}
// 'Open now', 'Closed now', or nothing if we can't tell
function openWord(p, at = shopTime(p)) {
  if (p.shut || !p.h || !at) return '';
  const today = spans(p.h[at.day]), late = spans(p.h[(at.day + 6) % 7])?.some(([, b]) => b > at.t + 1440);
  if (late) return 'Open now';
  return !today || !p.h[at.day] ? '' : today.some(([a, b]) => at.t >= a && at.t < b) ? 'Open now' : 'Closed now';
}
// What Google Maps sent, cut down to what the map shows. Text from the web: only ever set as text, never as markup.
function toPin(x) {
  const la = Number(x?.latitude), lo = Number(x?.longitude), id = String(x?.feature_id || '');
  if (!id || !x?.name || !Number.isFinite(la) || !Number.isFinite(lo) || x.business_status === 'permanently_closed') return null;
  const n = String(x.name).slice(0, 80), text = (v, max) => typeof v === 'string' ? v.slice(0, max) : '';
  const h = DAYS.map(d => text(list(list(x.opening_hours).find(o => o?.day === d)?.hours).join(', '), 60));
  return {h:h.some(Boolean) ? h : undefined, tz:text(x.timezone, 40), tel:text(x.phone_e164, 20), phone:text(x.phone, 30), web:text(x.website, 300), about:text(x.editorial_summary, 200),
    cats:list(x.categories).slice(0, 3).map(c => text(c, 50)).join(' · '), id, n, a:String(x.address || '').slice(0, 160), la, lo, r:Number(x.rating) || 0, rc:Number(x.review_count) || 0,
    k:kindOfPlace(n, list(x.categories).join(' ')), shut:x.business_status === 'temporarily_closed'};
}

let pins = load('pins', {}), view0 = load('mapView', null), picked = null, hidden = new Set(), mapSay = '', mapBusy = false, nextPage = null, sheetUp = false;
let cam = null; // {lat, lon, s}: the middle of the screen, and pixels per degree of latitude
const refLat = () => Math.round(cam.lat / 5) * 5; // the same squeeze for a whole region, so tiles keep lining up
const stretch = () => Math.cos(refLat() * Math.PI / 180);
const toXY = (lat, lon, w, ht) => [w / 2 + (lon - cam.lon) * stretch() * cam.s, ht / 2 - (lat - cam.lat) * cam.s];
const km = (a, b, c, d) => 111.2 * Math.hypot(a - c, (b - d) * Math.cos(a * Math.PI / 180));
function startCam() {
  if (cam) return;
  const here = {'Asia/Ho_Chi_Minh':'hanoi', 'Asia/Saigon':'hanoi', 'Asia/Bangkok':'bangkok', 'Asia/Kuala_Lumpur':'kualalumpur', 'Asia/Singapore':'singapore', 'Asia/Tokyo':'tokyo', 'Asia/Seoul':'seoul'}[zone()] || 'singapore';
  const ok = v => v && Number.isFinite(v.lat) && Number.isFinite(v.lon) && v.s > 0;
  cam = ok(view0) ? {...view0} : {lat:PLACES[here][1], lon:PLACES[here][2], s:6000};
}
function moveCam(lat, lon, s = cam.s) { cam = {lat:Math.max(-75, Math.min(75, lat)), lon:((lon + 540) % 360) - 180, s:Math.max(200, Math.min(400000, s))}; store('mapView', cam); drawSoon(); }
const panBy = (dx, dy) => moveCam(cam.lat + dy / cam.s, cam.lon - dx / (cam.s * stretch()));
// Zoom keeping the point under (x, y) where it is
function zoomAt(k, x, y) {
  const box = $('mapView'), w = box.clientWidth, ht = box.clientHeight;
  const s = Math.max(200, Math.min(400000, cam.s * k)), dx = (x - w / 2) * (1 - cam.s / s), dy = (y - ht / 2) * (1 - cam.s / s);
  panBy(-dx, -dy); moveCam(cam.lat, cam.lon, s);
}

/* Street drawing: each city's lines are built into paths once, then only moved and scaled */
const paths = new Map();
function cityPaths(key) {
  if (paths.has(key)) return paths.get(key);
  const data = $('streets-' + key);
  if (!data) return null; // the friends' copy carries no streets
  const m = JSON.parse(data.textContent); // read on first sight of a city, so the app doesn't pay for all of them at launch
  const [la, lo] = [PLACES[key][1], PLACES[key][2]], k = Math.cos(la * Math.PI / 180), X = x => (x - lo * 1e5) * k, Y = y => la * 1e5 - y;
  const trace = (p, l, box) => { let x = 0, y = 0; for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; const a = X(x), b = Y(y); p[i ? 'lineTo' : 'moveTo'](a, b); if (box) { box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], b); box[2] = Math.max(box[2], a); box[3] = Math.max(box[3], b); } } };
  const area = rings => { const p = new Path2D(); for (const l of rings) { trace(p, l); p.closePath(); } return p; };
  // Streets go in squares about 1 km across, so only what's on screen is stroked and no one path holds a whole city (heavy work on a phone)
  const squares = lines => {
    const all = new Map();
    for (const l of lines) {
      const at = `${Math.floor(l[0] / 1000)},${Math.floor(l[1] / 1000)}`;
      if (!all.has(at)) all.set(at, {p:new Path2D(), box:[Infinity, Infinity, -Infinity, -Infinity]});
      trace(all.get(at).p, l, all.get(at).box);
    }
    return [...all.values()];
  };
  const out = {k, major:squares(m.major), minor:squares(m.minor), river:squares(m.river), water:area(m.water), park:area(m.park), names:m.names};
  paths.set(key, out); return out;
}
/* The streets are drawn once, into square tiles at the zoom you're at. Dragging only slides them (a pinch stretches them
   until it ends), and a tile already drawn isn't drawn again, so moving and tapping cost an iPhone next to nothing. */
const T = 256, KEEP = 64; // tile size, and how many to hold: about 1 MB each on a phone
const layers = new Map(); // the zoom on screen, and the one before it until the new one is drawn
let drawing = 0, resting = 0, named = '', top_ = null, down = 0; // down: fingers on the map
function drawSoon() { if (!drawing && mapUp) drawing = requestAnimationFrame(() => { drawing = 0; frame(); }); }
const onMap = () => Object.values(pins).filter(p => !hidden.has(p.k));
const inReach = (w, ht, m) => onMap().map(p => [p, ...toXY(p.la, p.lo, w, ht)]).filter(([, x, y]) => x > -m && x < w + m && y > -m && y < ht + m) // m: how far off screen still counts
  .sort((a, b) => b[0].rc - a[0].rc);
// Draws one tile, or returns null where no city has streets
function drawTile(s, ref, i, j) {
  const str = Math.cos(ref * Math.PI / 180), x0 = i * T, y0 = j * T, side = T + 1; // a pixel over, so no seams show
  const seen = {w:x0 / s / str, e:(x0 + side) / s / str, n:-y0 / s, s:-(y0 + side) / s};
  const here = Object.entries(PLACES).filter(([, [, , , [so, we, no, ea]]]) => !(seen.e < we || seen.w > ea || seen.n < so || seen.s > no));
  let c = null, g;
  for (const [key, [, la, lo]] of here) {
    const p = cityPaths(key); if (!p) continue;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (!c) {
      c = h('canvas', {width:Math.round(side * dpr), height:Math.round(side * dpr)});
      g = c.getContext('2d', {alpha:false}); g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, c.width, c.height); g.lineCap = g.lineJoin = 'round';
    }
    const x = lo * str * s - x0, y = -la * s - y0, sx = s * str / p.k / 1e5, sy = s / 1e5;
    g.setTransform(dpr * sx, 0, 0, dpr * sy, dpr * x, dpr * y);
    g.fillStyle = '#cde6bd'; g.fill(p.park, 'evenodd'); g.fillStyle = '#a9d3ee'; g.fill(p.water);
    const left = (-10 - x) / sx, right = (side + 10 - x) / sx, up = (-10 - y) / sy, low = (side + 10 - y) / sy; // the tile, in the city's own units
    const line = (parts, color, px) => { g.strokeStyle = color; g.lineWidth = px / sy; for (const {p, box} of parts) if (box[2] > left && box[0] < right && box[3] > up && box[1] < low) g.stroke(p); };
    const big = Math.max(.5, Math.min(2.2, s / 6000));
    line(p.river, '#a9d3ee', 5 * big); line(p.minor, '#cbc8bf', 3 * big); line(p.major, '#d3c08a', 5 * big);
    line(p.minor, '#fff', 1.8 * big); line(p.major, '#ffe9a3', 3.4 * big);
  }
  if (c) { c.style.left = `${x0}px`; c.style.top = `${y0}px`; }
  return c;
}
const drop = layer => { for (const c of layer.tiles.values()) if (c) c.width = 0; layer.el.remove(); }; // Safari frees a canvas's memory only when it's emptied
/* Singapore, Malaysia and around also have ready-made detailed pictures, drawn by detail/make.js and kept in the app's
   upload storage. The phone only slides them. TILES names the file for each "zoom-column-row"; open sea shares one. */
const TILES = %%TILES%%;
const DETAIL = {px:1024, levels:[500, 2000, 7000, 16000, 48000, 100000]}; // as in detail/areas.json
const detailLayers = new Map();
let detailLevel = 0, detailUp = false;
const tileAt = (s, x, y) => TILES[`${s}-${Math.floor(x * s / DETAIL.px)}-${Math.floor(-y * s / DETAIL.px)}`];
const inDetail = (la, lo) => !!tileAt(16000, lo, la);
// The zoom level to show: the nearest one whose pictures fill the screen, else a coarser one that does
function levelFor(w, ht) {
  const up = ht / 2 / cam.s, side = w / 2 / cam.s / stretch(), P = DETAIL.px;
  const has = s => {
    for (let i = Math.floor((cam.lon - side) * s / P); i <= Math.floor((cam.lon + side) * s / P); i++)
      for (let j = Math.floor(-(cam.lat + up) * s / P); j <= Math.floor(-(cam.lat - up) * s / P); j++) if (!TILES[`${s}-${i}-${j}`]) return false;
    return true;
  };
  const off = s => Math.abs(Math.log(cam.s / s)), near = DETAIL.levels.reduce((a, b) => off(b) < off(a) ? b : a);
  return DETAIL.levels.filter(s => s <= near).reverse().find(has) || 0;
}
// Puts up the pictures the screen needs. True when they fill the whole screen, so no streets need drawing under them.
function detail(w, ht, pinching) {
  const str = stretch();
  // mid-pinch the pictures already up are only stretched
  detailLevel = pinching && detailLevel ? detailLevel : levelFor(w, ht);
  if (!detailLevel) { for (const l of detailLayers.values()) l.el.remove(); detailLayers.clear(); return detailUp = false; }
  const P = DETAIL.px, s = detailLevel;
  let layer = detailLayers.get(s);
  if (!layer) detailLayers.set(s, layer = {s, el:h('div', {className:'mapLayer'}), imgs:new Map(), i0:Math.floor(cam.lon * s / P), j0:Math.floor(-cam.lat * s / P)});
  if (layer.el !== $('mapDetail').lastChild) $('mapDetail').append(layer.el);
  // The pictures are drawn with no east-west squeeze, so it is put on here
  for (const l of detailLayers.values()) { const k = cam.s / l.s; l.el.style.transform = `translate(${w / 2 + (l.i0 * P - cam.lon * l.s) * k * str}px, ${ht / 2 + (l.j0 * P + cam.lat * l.s) * k}px) scale(${k * str}, ${k})`; }
  const k = cam.s / s, cx = cam.lon * s, cy = -cam.lat * s;
  const range = m => [Math.floor((cx - (w / 2 + m) / k / str) / P), Math.floor((cx + (w / 2 + m) / k / str) / P), Math.floor((cy - (ht / 2 + m) / k) / P), Math.floor((cy + (ht / 2 + m) / k) / P)];
  const [a, b, c, d] = range(0), [e, f, g, q] = range(100), wanted = new Set();
  let ready = true;
  for (let i = e; i <= f; i++) for (let j = g; j <= q; j++) {
    const at = `${i}-${j}`, id = TILES[`${s}-${at}`];
    if (!id) continue;
    wanted.add(at);
    let img = layer.imgs.get(at);
    if (!img) {
      img = h('img', {alt:'', decoding:'async', onload:drawSoon, onerror:() => { img.remove(); layer.imgs.delete(at); $('mapNote').textContent = "Map pictures didn't load. Move the map to try again."; }, src:`/_blob/${id}`}); // a failed one is asked for again when the map next moves
      img.style.left = `${(i - layer.i0) * P}px`; img.style.top = `${(j - layer.j0) * P}px`; layer.el.append(img); layer.imgs.set(at, img);
    }
    if (i >= a && i <= b && j >= c && j <= d && !img.naturalWidth) ready = false;
  }
  for (const [at, img] of layer.imgs) { if (layer.imgs.size <= 6) break; if (!wanted.has(at)) { img.remove(); layer.imgs.delete(at); } } // each is about 16 MB once shown
  if (ready) for (const [old, l] of detailLayers) if (l !== layer) { l.el.remove(); detailLayers.delete(old); }
  return detailUp = ready || detailUp; // once up, a picture still on its way doesn't bring the drawing back
}
// Slides the layers to the camera, then draws a few of the tiles still missing
function frame() {
  const box = $('mapView'), w = box.clientWidth, ht = box.clientHeight;
  if (!w || !cam) return;
  const ref = refLat(), pinching = down > 1;
  if (detail(w, ht, pinching)) { for (const l of layers.values()) drop(l); layers.clear(); top_ = null; }
  else {
    const s = pinching && top_?.ref === ref ? top_.s : cam.s; // a pinch stretches what's there
    const key = `${s}|${ref}`;
    if (!layers.has(key)) {
      for (const [old, l] of layers) if (l !== top_) { drop(l); layers.delete(old); }
      layers.set(key, {el:h('div', {className:'mapLayer'}), s, ref, tiles:new Map(), i0:Math.floor(cam.lon * stretch() * s / T), j0:Math.floor(-cam.lat * s / T)});
    }
    const layer = layers.get(key);
    if (layer !== top_) { $('mapTiles').append(layer.el); top_ = layer; }
    for (const l of layers.values()) {
      const k = cam.s / l.s, str = Math.cos(l.ref * Math.PI / 180);
      l.el.style.transform = `translate(${w / 2 + (l.i0 * T - cam.lon * str * l.s) * k}px, ${ht / 2 + (l.j0 * T + cam.lat * l.s) * k}px)${k === 1 ? '' : ` scale(${k})`}`;
    }
    // The tiles the screen needs, and a ring beyond it while no finger is down, so a drag has somewhere to go
    const k = cam.s / s, cx = cam.lon * stretch() * s, cy = -cam.lat * s;
    const range = m => [Math.floor((cx - (w / 2 + m) / k) / T), Math.floor((cx + (w / 2 + m) / k) / T), Math.floor((cy - (ht / 2 + m) / k) / T), Math.floor((cy + (ht / 2 + m) / k) / T)];
    const [a, b, c, d] = range(0), [e, f, g, i_] = range(down ? 0 : 160), missing = [], wanted_ = new Set();
    for (let i = e; i <= f; i++) for (let j = g; j <= i_; j++) {
      const at = `${i},${j}`, shown = i >= a && i <= b && j >= c && j <= d; wanted_.add(at);
      if (!layer.tiles.has(at)) missing.push({at, i, j, shown, far:Math.hypot((i + .5) * T - cx, (j + .5) * T - cy)});
    }
    missing.sort((p, q) => q.shown - p.shown || p.far - q.far);
    for (const t of missing.splice(0, pinching ? 0 : down ? 1 : 2)) {
      const began = performance.now(), tile = drawTile(s, ref, t.i, t.j);
      layer.tiles.set(t.at, tile);
      if (tile) { tile.style.left = `${(t.i - layer.i0) * T}px`; tile.style.top = `${(t.j - layer.j0) * T}px`; layer.el.append(tile); meter?.drew(performance.now() - began); }
    }
    for (const [at, tile] of layer.tiles) { if (layer.tiles.size <= KEEP) break; if (!wanted_.has(at)) { if (tile) { tile.width = 0; tile.remove(); } layer.tiles.delete(at); } }
    if (!missing.some(t => t.shown) && !pinching) for (const [old, l] of layers) if (l !== layer) { drop(l); layers.delete(old); }
    if (missing.length && !pinching) drawSoon();
  }
  $('mapNote').textContent = detailLevel || Object.entries(PLACES).some(([key, [, , , [so, we, no, ea]]]) => $('streets-' + key) && Math.abs(cam.lat - (so + no) / 2) < (no - so) / 2 + ht / 2 / cam.s && Math.abs(cam.lon - (we + ea) / 2) < (ea - we) / 2 + w / 2 / cam.s / stretch()) ? `Streets © OpenStreetMap${detailLevel ? ', Overture Maps' : ''}` : 'No street drawing here yet. Shops still show.';
  placePins(inReach(w, ht, 30));
  placeMe(w, ht);
  placeNames(w, ht);
  $('mapNames').hidden = pinching; // names picked for another zoom would pile up mid-pinch
  // Which names fit is worked out again once the map rests
  const now = `${cam.lat},${cam.lon},${cam.s},${w},${ht},${paths.size}`;
  if (now !== named && !down) { clearTimeout(resting); resting = setTimeout(() => { named = now; pickNames(w, ht); }, 120); }
}
let mapNames = []; // shop and district names on screen
const placeNames = (w, ht) => { for (const n of mapNames) { const [x, y] = toXY(n.la, n.lo, w, ht); n.el.style.transform = `translate(${x}px, ${y + n.dy}px) translate(-50%, -50%)`; } };
const nameRuler = document.createElement('canvas').getContext('2d');
function pickNames(w, ht) {
  const at = inReach(w, ht, 160), taken = at.map(([, x, y]) => [x - 17, y - 17, x + 17, y + 17]);
  const clear = r => !taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
  mapNames = [];
  const write = (text, la, lo, dy, kind, font) => {
    const [x, y] = toXY(la, lo, w, ht); nameRuler.font = font;
    const half = nameRuler.measureText(text).width / 2 + 3, r = [x - half, y + dy - 8, x + half, y + dy + 8];
    if (!clear(r)) return; taken.push(r);
    mapNames.push({la, lo, dy, el:h('span', {className:kind, textContent:text})});
  };
  for (const [p] of at) write(p.n.length > 28 ? p.n.slice(0, 27) + '…' : p.n, p.la, p.lo, 27, 'shopName', '700 12px system-ui');
  if (cam.s > 2500 && !detailLevel) for (const city of paths.values()) for (const [name, lon, lat] of city.names) {
    const [x, y] = toXY(lat / 1e5, lon / 1e5, w, ht); if (x > -160 && x < w + 160 && y > -160 && y < ht + 160) write(name, lat / 1e5, lon / 1e5, 0, 'areaName', '500 11px system-ui');
  }
  $('mapNames').replaceChildren(...mapNames.map(n => n.el));
  placeNames(w, ht);
}
const pinEls = new Map();
function placePins(at) {
  const want_ = new Set(at.map(([p]) => p.id));
  for (const [id, e] of pinEls) if (!want_.has(id)) { e.remove(); pinEls.delete(id); }
  for (const [p, x, y] of at) {
    let e = pinEls.get(p.id);
    if (!e) {
      e = h('button', {type:'button', className:'pin', onclick:() => openPin(p.id)}, icon('hanger'), hot(p) && h('span', {textContent:'🔥'}));
      e.setAttribute('aria-label', `${p.n}, ${KINDS[p.k]?.[0] || 'Shop'}`); e.style.background = (KINDS[p.k] || KINDS.other)[1];
      pinEls.set(p.id, e); $('mapPins').append(e);
    }
    e.style.transform = `translate(${x}px, ${y}px)`; e.classList.toggle('on', picked === p.id);
  }
}
const gmapsFor = p => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(`${p.n}, ${p.a}`);
// The card for one shop. Only what Google Maps actually listed; shops loaded before this was added have less.
function shopCard(p) {
  const at = shopTime(p), open = openWord(p, at), today = p.h?.[at?.day];
  const site = /^https?:\/\//i.test(p.web) && (/instagram\.com/i.test(p.web) ? 'Instagram' : /facebook\.com/i.test(p.web) ? 'Facebook' : 'Website');
  return [h('b', {textContent:p.n}), h('p', {className:'soft small', textContent:rated(p)}),
    open && h('p', {className:'small ' + (open === 'Open now' ? 'openNow' : 'shutNow'), textContent:open + (today ? ` · today ${today}` : '')}),
    p.about && h('p', {className:'small', textContent:p.about}), p.cats && h('p', {className:'soft small', textContent:p.cats}), h('p', {className:'small', textContent:p.a}),
    p.h && h('details', {className:'small'}, h('summary', {textContent:'Opening hours'}), ...DAYS.map((d, i) => p.h[i] && h('p', {textContent:`${d}: ${p.h[i]}`})),
      h('p', {className:'soft', textContent:'As listed when this shop was last searched.'})),
    p.cats === undefined && h('p', {className:'soft small', textContent:'Saved before hours and phone were added. Search this area again to get them.'}),
    h('div', {className:'links'}, link(gmapsFor(p), 'Photos and reviews'), link('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(`${p.n}, ${p.a}`), 'Directions'),
      site && link(p.web, site), /^\+\d{5,18}$/.test(p.tel) && h('a', {href:'tel:' + p.tel, textContent:p.phone || p.tel}))];
}
const rated = p => [p.r && `★ ${p.r.toFixed(1)} (${p.rc})`, KINDS[p.k]?.[0], p.shut && 'temporarily closed'].filter(Boolean).join(' · ');
function openPin(id) { picked = id; sheetUp = false; paintMap(); }
function paintMap() {
  const p = picked && pins[picked];
  $('mapCard').hidden = !p;
  // Rebuilt only when what it shows changes, or a drag would close the hours being read
  const shown = p && JSON.stringify([p, openWord(p)]);
  if (p && $('mapCard').dataset.shown !== shown) $('mapCard').dataset.shown = shown, $('mapCard').replaceChildren(h('button', {type:'button', className:'x', onclick:() => { picked = null; paintMap(); }}, icon('x'), h('span', {className:'sr', textContent:'Close'})), ...shopCard(p).filter(Boolean));
  const mid = onMap().map(p => [p, km(cam.lat, cam.lon, p.la, p.lo)]).filter(([, d]) => d < 25).sort((a, b) => a[1] - b[1]);
  $('mapCount').textContent = mid.length ? `${mid.length} ${mid.length === 1 ? 'shop' : 'shops'} nearby` : 'No shops loaded here yet';
  $('mapCount').setAttribute('aria-expanded', sheetUp);
  $('mapList').hidden = !sheetUp;
  if (sheetUp) $('mapList').replaceChildren(...mid.slice(0, 100).map(([p, d]) => h('li', {}, h('button', {type:'button', onclick:() => { moveCam(p.la, p.lo, Math.max(cam.s, 20000)); openPin(p.id); }},
    h('i', {style:`background:${(KINDS[p.k] || KINDS.other)[1]}`}), h('span', {}, h('b', {textContent:p.n}), h('span', {className:'soft small', textContent:[openWord(p), rated(p), `${d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km'} from centre`].filter(Boolean).join(' · ')}))))));
  $('mapSay').hidden = !mapSay; $('mapSay').textContent = mapSay;
  $('mapArea').disabled = mapBusy; $('mapAreaT').textContent = mapBusy ? 'Searching…' : want === 'flea' ? 'Search flea markets here' : 'Search this area';
  $('mapMore').hidden = !nextPage || mapBusy;
  drawSoon();
}

/* Searching. Only ever on a tap, as each one costs Firecrawl credits. */
async function searchMap(options, then) {
  if (mapBusy) return;
  mapBusy = true; mapSay = ''; paintMap();
  const asked = [].concat(options); // flea markets ask twice at once, 10 credits each
  const from = cam;
  try {
    const mcp = window.claude?.use ? await window.claude.use('mcp') : null; if (!mcp) throw {code:'none'};
    const r = await mcp.callTool('Firecrawl', 'firecrawl_scrape', {objective:'Show second-hand shops and markets on a map', alexandria:(c => c.length > 1 ? c : c[0])(asked.map(o => ({provider:'firecrawl-maps', capability:'businesses/search', options:{...o}})))});
    const replies = connectorReplies(r).flatMap(x => list(x.data?.alexandria || x.alexandria)).slice(0, asked.length);
    const good = x => x && (!x.error || x.error.code === 'not_found');
    if (!replies.some(good)) throw {code:'bad'};
    const found = replies.flatMap(x => good(x) ? list(x.data?.results) : []).map(toPin).filter(Boolean);
    const more = replies.flatMap((x, i) => good(x) && x.data?.has_more && typeof x.data.next_cursor === 'string' ? [{...asked[i], cursor:x.data.next_cursor}] : []);
    nextPage = more.length ? {options:more, then} : null;
    for (const p of found) { delete pins[p.id]; pins[p.id] = p; }
    pins = Object.fromEntries(Object.entries(pins).slice(-400)); store('pins', pins); named = ''; // new names to fit
    tally('searches');
    mapSay = !found.length ? 'Google Maps listed nothing there.' : want === 'flea' ? 'Night markets are often mostly new goods and food.' : '';
    if (cam === from) then?.(found); // the map was moved while waiting: leave it where it is
  } catch (e) {
    mapSay = ['none', 'server_not_connected', 'not_granted', 'permission_denied'].includes(e?.code) ? 'The map search needs your Firecrawl connector, and your OK to use it.' : "That search didn't work. Try again.";
  }
  mapBusy = false; paintMap();
}
// Google Maps words for flea markets and night markets, by the drawn city you're near
const MAPFLEA = {__proto__:null, hanoi:['chợ trời đồ cũ', 'chợ đêm'], hcmc:['chợ trời đồ cũ', 'chợ đêm'], bangkok:['ตลาดนัด ของมือสอง', 'ตลาดนัดกลางคืน'], singapore:['flea market thrift market', 'pasar malam night market'],
  kualalumpur:['pasar karat flea market', 'pasar malam'], johorbahru:['pasar karat flea market', 'pasar malam'], ipoh:['pasar karat flea market', 'pasar malam'], melaka:['pasar karat flea market', 'pasar malam'], penang:['pasar karat flea market', 'pasar malam'],
  tokyo:['蚤の市 フリーマーケット', '夜市'], osaka:['蚤の市 フリーマーケット', '夜市'], seoul:['벼룩시장', '야시장']};
// What to ask Google Maps for: one search, or two for flea markets. at: where the map is, if the search is about that spot
function wanted(at) {
  if (want !== 'flea') return [GOODS[want].buy];
  const near = at && Object.keys(MAPFLEA).map(k => [k, km(at.lat, at.lon, PLACES[k][1], PLACES[k][2])]).sort((a, b) => a[1] - b[1])[0];
  return near && near[1] < 100 ? MAPFLEA[near[0]] : ['flea market', 'night market'];
}
function searchHere() {
  const box = $('mapView'), r = Math.hypot(box.clientWidth, box.clientHeight) / 2 / cam.s * 111.2;
  searchMap(wanted(cam).map(query => ({query, latitude:Number(cam.lat.toFixed(5)), longitude:Number(cam.lon.toFixed(5)), radius_km:Math.round(Math.max(1, Math.min(30, r)) * 10) / 10})));
}
function fit(found) {
  if (!found.length) return;
  const las = found.map(p => p.la).sort((a, b) => a - b), los = found.map(p => p.lo).sort((a, b) => a - b), mid = a => a[a.length >> 1];
  const span = a => Math.max(.02, a[Math.floor((a.length - 1) * .85)] - a[Math.floor((a.length - 1) * .15)]);
  // the map is the whole app, and unlike the map itself the app has a size when you've left while the search ran
  moveCam(mid(las), mid(los), Math.min($('app').clientHeight / span(las), $('app').clientWidth / span(los)) * .7);
}
// A city we know, then a shop already loaded, then a search
let lastFind = '';
function findOnMap(typed) {
  const t = plain(typed);
  // Asking again for the same words, with that shop's card still open, searches Google Maps instead
  const shop = !(t === lastFind && picked) && Object.values(pins).find(p => plain(p.n).includes(t));
  lastFind = t;
  const city = Object.values(PLACES).find(([name, , , , also]) => plain(name) === t || also.some(a => plain(a) === t));
  picked = null; sheetUp = false; mapSay = '';
  if (!city && mapBusy) mapSay = 'Still searching. Try again in a moment.';
  else if (city) { moveCam(city[1], city[2], inDetail(city[1], city[2]) ? 16000 : 6000); nextPage = null; }
  else if (shop && t.length > 2) { if (hidden.delete(shop.k)) named = ''; moveCam(shop.la, shop.lo, Math.max(cam.s, 20000)); picked = shop.id; mapSay = 'A shop you saved. Search again to ask Google Maps.'; }
  else return searchMap(wanted().map(q => ({query:`${q} in ${typed}`})), fit);
  paintMap();
}
/* Where you are: a blue dot with a ring as wide as the phone says it may be out. Watched only while the map is up. */
let me = null, meWatch = null;
function stopLocate() { if (meWatch !== null) navigator.geolocation.clearWatch(meWatch); meWatch = null; me = null; }
function placeMe(w, ht) {
  const el = $('mapMe'); el.hidden = !me; if (!me) return;
  const [x, y] = toXY(me.la, me.lo, w, ht), across = `${2 * me.acc / 111200 * cam.s}px`;
  el.style.transform = `translate(${x}px, ${y}px)`; el.firstChild.style.width = el.firstChild.style.height = across;
}
const goToMe = () => moveCam(me.la, me.lo, Math.max(cam.s, 16000));
function locate() {
  if (me) { goToMe(); return paintMap(); }
  if (meWatch !== null) return;
  const no = why => { stopLocate(); mapSay = why; paintMap(); }, denied = "This page isn't allowed your location here. Google Maps can still show it.";
  if (!navigator.geolocation) return no(denied);
  mapSay = 'Finding you…'; paintMap();
  meWatch = navigator.geolocation.watchPosition(({coords}) => {
    const first = !me; me = {la:coords.latitude, lo:coords.longitude, acc:coords.accuracy};
    if (first) { mapSay = ''; goToMe(); paintMap(); } else drawSoon();
  }, e => { if (e.code === 1) no(denied); else if (!me) no("Couldn't find you. Try again near a window or outside."); }, {enableHighAccuracy:true, timeout:20000, maximumAge:5000});
}
$('mapLocate').onclick = locate;
function openMap() { mapUp = true; startCam(); sheetUp = false; mapSay = ''; named = ''; paintMap(); }

/* Drag, pinch, wheel and arrow keys */
{
  const box = $('mapView'), fingers = new Map();
  let moved = 0, wheeled = 0;
  const mid = () => { const [a, b = a] = [...fingers.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
  const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', e => { if (!fingers.size) moved = 0; fingers.set(e.pointerId, local(e)); down = fingers.size; });
  box.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const [x0, y0, d0] = mid(); fingers.set(e.pointerId, local(e)); const [x, y, d] = mid();
    moved += Math.abs(x - x0) + Math.abs(y - y0) + Math.abs(d - d0);
    if (moved < 6) return;
    if (!box.hasPointerCapture(e.pointerId)) box.setPointerCapture(e.pointerId);
    panBy(x - x0, y - y0); if (d0 && d) zoomAt(d / d0, x, y);
  });
  const lift = e => { if (!fingers.delete(e.pointerId)) return; down = fingers.size; if (!down && moved >= 6) paintMap(); };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift); box.addEventListener('lostpointercapture', e => { if (e.target === box) lift(e); }); // a pin losing its own touch to the map isn't the finger lifting
  box.addEventListener('click', e => { if (moved >= 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY / 400), ...local(e)); clearTimeout(wheeled); wheeled = setTimeout(paintMap, 200); }, {passive:false}); // the count and list follow once the wheel rests
  box.addEventListener('keydown', e => { const d = {ArrowLeft:[80, 0], ArrowRight:[-80, 0], ArrowUp:[0, 80], ArrowDown:[0, -80]}[e.key]; if (d) { e.preventDefault(); panBy(...d); paintMap(); } });
}
new ResizeObserver(drawSoon).observe($('mapView'));
const zoomMid = k => () => zoomAt(k, $('mapView').clientWidth / 2, $('mapView').clientHeight / 2);
$('mapIn').onclick = zoomMid(1.6); $('mapOut').onclick = zoomMid(1 / 1.6);
$('mapArea').onclick = searchHere;
$('mapMore').onclick = () => { if (nextPage) searchMap(nextPage.options, nextPage.then); };
$('mapForm').onsubmit = e => { e.preventDefault(); const v = $('mapFind').value.trim(); if (!v) return $('mapFind').focus(); $('mapFind').blur(); findOnMap(v); };
$('mapCount').onclick = () => { sheetUp = !sheetUp; picked = null; paintMap(); };
$('mapFilterBtn').onclick = () => { const show = $('mapFilter').hidden; $('mapFilter').hidden = !show; $('mapFilterBtn').setAttribute('aria-expanded', show); };
$('mapFilter').append(...Object.entries(KINDS).map(([k, [name, color]]) => {
  const b = h('button', {type:'button', className:'chip', onclick:() => { hidden.has(k) ? hidden.delete(k) : hidden.add(k); b.setAttribute('aria-pressed', !hidden.has(k)); named = ''; paintMap(); }}, h('i', {style:'background:' + color}), name);
  b.setAttribute('aria-pressed', true); return b;
}));
/* Speed readout, to see what's slow on a real phone. Tap the line crediting OpenStreetMap three times to show or hide it. */
let meter = null, noteTaps = 0, tappedAt = 0;
function startMeter() {
  const text = h('span'), camBtn = h('button', {type:'button', style:'display:block;min-height:44px;margin-top:4px;padding:0 12px;border:0;border-radius:8px;pointer-events:auto', textContent:'Test: stop the camera'});
  const box = h('div', {id:'meter', style:'position:fixed;z-index:99;left:8px;top:30%;max-width:85%;padding:8px 10px;border-radius:10px;background:#111418e6;color:#fff;font:12px/1.5 ui-monospace,monospace;white-space:pre-wrap;pointer-events:none'}, text, camBtn);
  let last = 0, frame = 0, gap = 0, tiles = 0, slowTile = 0, tap = 0, slowTap = 0, drag = null, lastDrag = 'none yet';
  const camera = () => { const t = stream?.getVideoTracks()[0]; return t ? `${t.readyState}, ${t.enabled ? 'on' : 'disabled'}` : 'stopped'; };
  const show = () => text.textContent = [`last drag: ${lastDrag}`, `longest freeze: ${Math.round(gap)} ms`, `last touch answered in: ${Math.round(tap)} ms (worst ${Math.round(slowTap)})`,
    `tiles drawn: ${tiles} (slowest ${Math.round(slowTile)} ms)`, `camera: ${camera()}`, `shops kept: ${Object.keys(pins).length}, pins on screen: ${pinEls.size}`, `screen: ${innerWidth}x${innerHeight} @${devicePixelRatio}`].join('\n');
  const watch = now => { if (last && !document.hidden) gap = Math.max(gap, now - last); if (drag) { drag.frames++; drag.gap = Math.max(drag.gap, now - last); } last = now; frame = requestAnimationFrame(watch); };
  // While a finger moves: how often the screen refreshed, how often the phone reported the finger, and the longest hitch
  const moving = () => { drag ||= {began:performance.now(), frames:0, moves:0, gap:0}; drag.moves++; };
  // From the finger lifting to the next picture on screen after the app has answered it
  const lifted = e => {
    const t = e.timeStamp; requestAnimationFrame(() => setTimeout(() => { tap = performance.now() - t; slowTap = Math.max(slowTap, tap); }));
    const sec = drag && (performance.now() - drag.began) / 1000;
    if (sec > .2) lastDrag = `${Math.round(drag.frames / sec)} frames/s, ${Math.round(drag.moves / sec)} touches/s, hitch ${Math.round(drag.gap)} ms`;
    drag = null; show();
  };
  const on = [['pointermove', moving], ['pointerup', lifted], ['pointercancel', lifted]];
  for (const [type, fn] of on) addEventListener(type, fn, true);
  camBtn.onclick = () => { closeCamera(); sync(); show(); };
  frame = requestAnimationFrame(watch);
  const timer = setInterval(show, 500);
  document.body.append(box); show();
  return {drew:ms => { tiles++; slowTile = Math.max(slowTile, ms); },
    stop:() => { clearInterval(timer); cancelAnimationFrame(frame); for (const [type, fn] of on) removeEventListener(type, fn, true); box.remove(); }};
}
$('mapNote').onclick = () => {
  noteTaps = Date.now() - tappedAt < 800 ? noteTaps + 1 : 1; tappedAt = Date.now();
  if (noteTaps < 3) return;
  noteTaps = 0;
  if (meter) { meter.stop(); meter = null; } else meter = startMeter();
};
$('mapBack').onclick = () => go('camera'); $('mapPicks').onclick = () => go('shops'); $('toMap').onclick = () => go('map');
