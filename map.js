
/* The shop map. Streets are our own drawing of maps/<city>.js, built into the page (it can't load map tiles), shops come from
   Google Maps through the owner's Firecrawl connector, 10 credits for each tap that searches. */
// name: [centre lat, centre lon, box of the drawn streets (south, west, north, east), other spellings]
const PLACES = {__proto__:null,
  hanoi:['Hanoi', 21.031, 105.845, [20.96, 105.76, 21.09, 105.90], ['ha noi']],
  hcmc:['Ho Chi Minh City', 10.779, 106.694, [10.72, 106.62, 10.85, 106.74], ['ho chi minh', 'saigon', 'sai gon', 'hcmc']],
  bangkok:['Bangkok', 13.750, 100.520, [13.68, 100.46, 13.83, 100.60], ['krung thep']],
  kualalumpur:['Kuala Lumpur', 3.142, 101.695, [3.04, 101.57, 3.22, 101.76], ['kl', 'malaysia', 'petaling jaya', 'pj']],
  johorbahru:['Johor Bahru', 1.478, 103.755, [1.43, 103.68, 1.56, 103.82], ['johor', 'jb']],
  penang:['Penang', 5.414, 100.330, [5.36, 100.27, 5.45, 100.36], ['george town', 'georgetown']],
  singapore:['Singapore', 1.305, 103.850, [1.26, 103.78, 1.36, 103.91], ['sg']],
  tokyo:['Tokyo', 35.678, 139.735, [35.63, 139.68, 35.73, 139.79], ['東京']],
  osaka:['Osaka', 34.680, 135.500, [34.63, 135.45, 34.73, 135.55], ['大阪']],
  seoul:['Seoul', 37.550, 126.980, [37.49, 126.89, 37.60, 127.07], ['서울']]};
const KINDS = {__proto__:null, market:['Markets', '#c62f22'], thrift:['Thrift', '#2e9e5b'], vintage:['Vintage', '#8e4bb8'], other:['Other', '#2459c9']};
const kindOfPlace = (name, cats) => /market|chợ|bazaar|bazar|ตลาด|市場|시장/i.test(`${name} ${cats}`) ? 'market' : /vintage|古着|빈티지/i.test(`${name} ${cats}`) ? 'vintage' : /used|thrift|second.?hand|consignment|charity|bundle/i.test(`${name} ${cats}`) ? 'thrift' : 'other';
const hot = p => p.r >= 4.8 && p.rc >= 200;
// What Google Maps sent, cut down to what the map shows. Text from the web: only ever set as text, never as markup.
function toPin(x) {
  const la = Number(x?.latitude), lo = Number(x?.longitude), id = String(x?.feature_id || '');
  if (!id || !x?.name || !Number.isFinite(la) || !Number.isFinite(lo) || x.business_status === 'permanently_closed') return null;
  const n = String(x.name).slice(0, 80);
  return {id, n, a:String(x.address || '').slice(0, 160), la, lo, r:Number(x.rating) || 0, rc:Number(x.review_count) || 0,
    k:kindOfPlace(n, list(x.categories).join(' ')), shut:x.business_status === 'temporarily_closed'};
}

let pins = load('pins', {}), view0 = load('mapView', null), picked = null, hidden = new Set(), mapSay = '', mapBusy = false, nextPage = null, sheetUp = false;
let cam = null; // {lat, lon, s}: the middle of the screen, and pixels per degree of latitude
const stretch = () => Math.cos(cam.lat * Math.PI / 180);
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
  const path = (lines, shut) => { const p = new Path2D(); for (const l of lines) { let x = 0, y = 0; for (let i = 0; i < l.length; i += 2) { x += l[i]; y += l[i + 1]; p[i ? 'lineTo' : 'moveTo'](X(x), Y(y)); } if (shut) p.closePath(); } return p; };
  const out = {k, major:path(m.major), minor:path(m.minor), river:path(m.river), water:path(m.water, true), park:path(m.park, true), names:m.names};
  paths.set(key, out); return out;
}
let drawing = 0, painted = null, settle = 0; // painted: where the camera was when the canvas was last drawn
function drawSoon() { if (!drawing && mapUp) drawing = requestAnimationFrame(() => { drawing = 0; if (!slide()) drawMap(); }); }
const onMap = () => Object.values(pins).filter(p => !hidden.has(p.k));
const PAD = 160; // the canvas runs this far past each edge of the screen (head.html has it too)
const inReach = (w, ht, m) => onMap().map(p => [p, ...toXY(p.la, p.lo, w, ht)]).filter(([, x, y]) => x > -m && x < w + m && y > -m && y < ht + m) // m: how far off screen still counts
  .sort((a, b) => b[0].rc - a[0].rc);
// Drawing every street is too slow to do on each frame of a drag, so move the finished picture and draw again once it rests.
// False when the picture can't stand in: nothing drawn, another size, zoomed in far enough to blur, or its edge would show.
function slide() {
  const box = $('mapView'), w = box.clientWidth, ht = box.clientHeight;
  if (!painted || painted.w !== w || painted.ht !== ht) return false;
  const k = cam.s / painted.s, [x, y] = toXY(painted.lat, painted.lon, w, ht), dx = x - w / 2, dy = y - ht / 2;
  if (k > 1.6 || (w / 2 + PAD) * k - Math.abs(dx) < w / 2 || (ht / 2 + PAD) * k - Math.abs(dy) < ht / 2) return false;
  $('mapCanvas').style.transform = `translate(${dx}px, ${dy}px) scale(${k})`;
  placePins(inReach(w, ht, 30));
  clearTimeout(settle); settle = setTimeout(() => { painted = null; drawSoon(); }, 150);
  return true;
}
function drawMap() {
  const box = $('mapView'), w = box.clientWidth, ht = box.clientHeight, c = $('mapCanvas'), dpr = Math.min(2, devicePixelRatio || 1);
  if (!w || !cam) return;
  const cw = Math.round((w + 2 * PAD) * dpr), ch = Math.round((ht + 2 * PAD) * dpr);
  if (c.width !== cw || c.height !== ch) { c.width = cw; c.height = ch; }
  clearTimeout(settle); painted = {...cam, w, ht}; c.style.transform = '';
  const g = c.getContext('2d'), base = () => g.setTransform(dpr, 0, 0, dpr, dpr * PAD, dpr * PAD); // (0, 0) is the screen's corner
  base(); g.fillStyle = '#f3f1ea'; g.fillRect(-PAD, -PAD, w + 2 * PAD, ht + 2 * PAD);
  const ex = (w / 2 + PAD) / cam.s / stretch(), ey = (ht / 2 + PAD) / cam.s, seen = {w:cam.lon - ex, e:cam.lon + ex, s:cam.lat - ey, n:cam.lat + ey};
  let drawn = false;
  for (const [key, [, la, lo, [s, west, n, east]]] of Object.entries(PLACES)) {
    if (seen.e < west || seen.w > east || seen.n < s || seen.s > n) continue;
    const p = cityPaths(key); if (!p) continue;
    drawn = true;
    const [x, y] = toXY(la, lo, w, ht), sx = cam.s * stretch() / p.k / 1e5, sy = cam.s / 1e5;
    g.setTransform(dpr * sx, 0, 0, dpr * sy, dpr * (x + PAD), dpr * (y + PAD));
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#cde6bd'; g.fill(p.park, 'evenodd'); g.fillStyle = '#a9d3ee'; g.fill(p.water);
    const line = (path, color, px) => { g.strokeStyle = color; g.lineWidth = px / sy; g.stroke(path); };
    const big = Math.max(.5, Math.min(2.2, cam.s / 6000));
    line(p.river, '#a9d3ee', 5 * big); line(p.minor, '#cbc8bf', 3 * big); line(p.major, '#d3c08a', 5 * big);
    line(p.minor, '#fff', 1.8 * big); line(p.major, '#ffe9a3', 3.4 * big);
  }
  $('mapNote').textContent = drawn ? 'Streets © OpenStreetMap' : 'No street drawing here yet. Shops still show.';
  // Pins, then the names that fit around them
  base();
  const at = inReach(w, ht, PAD);
  const taken = [], clear = r => !taken.some(t => r[0] < t[2] && r[2] > t[0] && r[1] < t[3] && r[3] > t[1]);
  const write = (text, x, y, font, color) => {
    g.font = font; const half = g.measureText(text).width / 2 + 3, r = [x - half, y - 8, x + half, y + 8];
    if (!clear(r)) return; taken.push(r);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 3.5; g.strokeStyle = '#fff'; g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y);
  };
  for (const [, x, y] of at) taken.push([x - 17, y - 17, x + 17, y + 17]);
  for (const [p, x, y] of at) write(p.n.length > 28 ? p.n.slice(0, 27) + '…' : p.n, x, y + 27, '700 12px system-ui', '#111418');
  for (const key of paths.keys()) for (const [name, lon, lat] of paths.get(key).names) {
    const [x, y] = toXY(lat / 1e5, lon / 1e5, w, ht); if (x > -PAD && x < w + PAD && y > -PAD && y < ht + PAD && cam.s > 2500) write(name, x, y, '500 11px system-ui', '#6b7079');
  }
  placePins(inReach(w, ht, 30));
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
const rated = p => [p.r && `★ ${p.r.toFixed(1)} (${p.rc})`, KINDS[p.k]?.[0], p.shut && 'temporarily closed'].filter(Boolean).join(' · ');
function openPin(id) { picked = id; sheetUp = false; paintMap(); }
function paintMap() {
  const p = picked && pins[picked];
  $('mapCard').hidden = !p;
  if (p) $('mapCard').replaceChildren(h('button', {type:'button', className:'x', onclick:() => { picked = null; paintMap(); }}, icon('x'), h('span', {className:'sr', textContent:'Close'})),
    h('b', {textContent:p.n}), h('p', {className:'soft small', textContent:rated(p)}), h('p', {className:'small', textContent:p.a}),
    link(gmapsFor(p), 'Open in Google Maps'));
  const mid = onMap().map(p => [p, km(cam.lat, cam.lon, p.la, p.lo)]).filter(([, d]) => d < 25).sort((a, b) => a[1] - b[1]);
  $('mapCount').textContent = mid.length ? `${mid.length} ${mid.length === 1 ? 'shop' : 'shops'} nearby` : 'No shops loaded here yet';
  $('mapCount').setAttribute('aria-expanded', sheetUp);
  $('mapList').hidden = !sheetUp;
  if (sheetUp) $('mapList').replaceChildren(...mid.slice(0, 100).map(([p, d]) => h('li', {}, h('button', {type:'button', onclick:() => { moveCam(p.la, p.lo, Math.max(cam.s, 20000)); openPin(p.id); }},
    h('i', {style:`background:${(KINDS[p.k] || KINDS.other)[1]}`}), h('span', {}, h('b', {textContent:p.n}), h('span', {className:'soft small', textContent:`${rated(p)} · ${d < 1 ? Math.round(d * 1000) + ' m' : d.toFixed(1) + ' km'} from centre`}))))));
  $('mapSay').hidden = !mapSay; $('mapSay').textContent = mapSay;
  $('mapArea').disabled = mapBusy; $('mapAreaT').textContent = mapBusy ? 'Searching…' : 'Search this area';
  $('mapMore').hidden = !nextPage || mapBusy;
  painted = null; drawSoon(); // pins or their names may have changed, so draw afresh
}

/* Searching. Only ever on a tap, as each one costs Firecrawl credits. */
async function searchMap(options, then) {
  if (mapBusy) return;
  mapBusy = true; mapSay = ''; paintMap();
  try {
    const mcp = window.claude?.use ? await window.claude.use('mcp') : null; if (!mcp) throw {code:'none'};
    const r = await mcp.callTool('Firecrawl', 'firecrawl_scrape', {objective:'Show second-hand shops and markets on a map', alexandria:{provider:'firecrawl-maps', capability:'businesses/search', options:{...options, include_opening_hours:false}}});
    const one = connectorReplies(r).flatMap(x => list(x.data?.alexandria || x.alexandria))[0];
    if (!one || (one.error && one.error.code !== 'not_found')) throw {code:'bad'};
    const found = list(one.data?.results).map(toPin).filter(Boolean);
    nextPage = one.data?.has_more && typeof one.data.next_cursor === 'string' ? {options:{...options, cursor:one.data.next_cursor}, then} : null;
    for (const p of found) { delete pins[p.id]; pins[p.id] = p; }
    pins = Object.fromEntries(Object.entries(pins).slice(-400)); store('pins', pins);
    tally('searches');
    mapSay = found.length ? '' : 'Google Maps listed nothing there.';
    then?.(found);
  } catch (e) {
    mapSay = ['none', 'server_not_connected', 'not_granted', 'permission_denied'].includes(e?.code) ? 'The map search needs your Firecrawl connector, and your OK to use it.' : "That search didn't work. Try again.";
  }
  mapBusy = false; paintMap();
}
const wanted = () => GOODS[want].buy;
function searchHere() {
  const box = $('mapView'), r = Math.hypot(box.clientWidth, box.clientHeight) / 2 / cam.s * 111.2;
  searchMap({query:wanted(), latitude:Number(cam.lat.toFixed(5)), longitude:Number(cam.lon.toFixed(5)), radius_km:Math.round(Math.max(1, Math.min(30, r)) * 10) / 10});
}
function fit(found) {
  if (!found.length) return;
  const las = found.map(p => p.la).sort((a, b) => a - b), los = found.map(p => p.lo).sort((a, b) => a - b), mid = a => a[a.length >> 1];
  const span = a => Math.max(.02, a[Math.floor((a.length - 1) * .85)] - a[Math.floor((a.length - 1) * .15)]);
  moveCam(mid(las), mid(los), Math.min($('mapView').clientHeight / span(las), $('mapView').clientWidth / span(los)) * .7);
}
// A shop already loaded, then a city we know, then a search
function findOnMap(typed) {
  const t = plain(typed);
  const shop = Object.values(pins).find(p => plain(p.n).includes(t));
  const city = Object.values(PLACES).find(([name, , , , also]) => plain(name) === t || also.includes(t));
  picked = null; sheetUp = false; mapSay = '';
  if (city) { moveCam(city[1], city[2], 6000); nextPage = null; }
  else if (shop && t.length > 2) { hidden.delete(shop.k); moveCam(shop.la, shop.lo, Math.max(cam.s, 20000)); picked = shop.id; }
  else return searchMap({query:`${wanted()} in ${typed}`}, fit);
  paintMap();
}
function openMap() { mapUp = true; startCam(); sheetUp = false; mapSay = ''; paintMap(); }

/* Drag, pinch, wheel and arrow keys */
{
  const box = $('mapView'), fingers = new Map();
  let moved = 0;
  const mid = () => { const [a, b = a] = [...fingers.values()]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(a[0] - b[0], a[1] - b[1])]; };
  const local = e => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  box.addEventListener('pointerdown', e => { if (!fingers.size) moved = 0; fingers.set(e.pointerId, local(e)); });
  box.addEventListener('pointermove', e => {
    if (!fingers.has(e.pointerId)) return;
    const [x0, y0, d0] = mid(); fingers.set(e.pointerId, local(e)); const [x, y, d] = mid();
    moved += Math.abs(x - x0) + Math.abs(y - y0) + Math.abs(d - d0);
    if (moved < 6) return;
    if (!box.hasPointerCapture(e.pointerId)) box.setPointerCapture(e.pointerId);
    panBy(x - x0, y - y0); if (d0 && d) zoomAt(d / d0, x, y);
  });
  const lift = e => { if (fingers.delete(e.pointerId) && !fingers.size && moved >= 6) paintMap(); };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift); box.addEventListener('lostpointercapture', lift);
  box.addEventListener('click', e => { if (moved >= 6) { e.stopPropagation(); e.preventDefault(); } }, true);
  box.addEventListener('wheel', e => { e.preventDefault(); zoomAt(Math.exp(-e.deltaY / 400), ...local(e)); }, {passive:false});
  box.addEventListener('keydown', e => { const d = {ArrowLeft:[80, 0], ArrowRight:[-80, 0], ArrowUp:[0, 80], ArrowDown:[0, -80]}[e.key]; if (d) { e.preventDefault(); panBy(...d); } });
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
  const b = h('button', {type:'button', className:'chip', onclick:() => { hidden.has(k) ? hidden.delete(k) : hidden.add(k); b.setAttribute('aria-pressed', !hidden.has(k)); paintMap(); }}, h('i', {style:'background:' + color}), name);
  b.setAttribute('aria-pressed', true); return b;
}));
$('mapBack').onclick = () => go('camera'); $('mapPicks').onclick = () => go('shops'); $('toMap').onclick = () => go('map');
