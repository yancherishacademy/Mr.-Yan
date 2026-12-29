// Gaspol Jakarta: balap motor 3D. Kota dibuat prosedural dari 6 bentuk dasar + instancing.
(() => {
'use strict';
const $ = id => document.getElementById(id);
if (!window.THREE) { $('loading').textContent = 'Three.js gagal dimuat. Periksa koneksi internet, lalu muat ulang halaman ini.'; return; }
if (!window.WebGL2RenderingContext) { $('loading').textContent = 'Game ini butuh WebGL 2. Perbarui browser, lalu buka lagi halaman ini.'; return; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const isTouch = matchMedia('(pointer:coarse)').matches;
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
if (isTouch) document.body.classList.add('touch');
const store = {
  get(k, d) { try { const v = localStorage.getItem('gaspol-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('gaspol-' + k, JSON.stringify(v)); } catch (e) {} }
};
let seed = 1527; // ganti angka ini untuk mendapat kota yang berbeda
const rand = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const rr = (a, b) => a + rand() * (b - a), ri = (a, b) => Math.floor(rr(a, b + 1)), pick = a => a[Math.floor(rand() * a.length)], chance = p => rand() < p;

// ---------- sirkuit: poligon jalan kota dengan tikungan membulat ----------
const N = 1000, HW = 8, EDGE = 9.9, FRONT = 13.6; // setengah lebar jalan, batas motor, muka ruko
const CORNERS = [[-365, 0, 0], [-360, -220, 50], [-90, -220, 36], [-40, -320, 36], [250, -320, 60], [330, -120, 60], [250, 20, 45], [340, 160, 45], [240, 320, 60], [-60, 250, 70], [-200, 330, 45], [-370, 200, 70]];
const PX = new Float32Array(N), PZ = new Float32Array(N), PY = new Float32Array(N), TX = new Float32Array(N), TZ = new Float32Array(N), CURV = new Float32Array(N), VLIM = new Float32Array(N);
let SP;
{
  const pts = [], n = CORNERS.length;
  CORNERS.forEach(([x, z, r], i) => {
    if (!r) return pts.push([x, z]);
    const a = CORNERS[(i + n - 1) % n], b = CORNERS[(i + 1) % n];
    const la = Math.hypot(a[0] - x, a[1] - z), lb = Math.hypot(b[0] - x, b[1] - z);
    const ux = (a[0] - x) / la, uz = (a[1] - z) / la, vx = (b[0] - x) / lb, vz = (b[1] - z) / lb;
    const half = Math.acos(clamp(ux * vx + uz * vz, -1, 1)) / 2, t = r / Math.tan(half);
    const bx = ux + vx, bz = uz + vz, bl = Math.hypot(bx, bz), cx = x + bx / bl * r / Math.sin(half), cz = z + bz / bl * r / Math.sin(half);
    const a0 = Math.atan2(z + uz * t - cz, x + ux * t - cx); let da = Math.atan2(z + vz * t - cz, x + vx * t - cx) - a0;
    if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
    for (let k = 0; k <= 30; k++) pts.push([cx + Math.cos(a0 + da * k / 30) * r, cz + Math.sin(a0 + da * k / 30) * r]);
  });
  pts.push(pts[0]);
  const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  SP = cum[cum.length - 1] / N;
  for (let i = 0, k = 0; i < N; i++) {
    const d = i * SP; while (cum[k + 1] < d) k++;
    const f = (d - cum[k]) / (cum[k + 1] - cum[k]); PX[i] = lerp(pts[k][0], pts[k + 1][0], f); PZ[i] = lerp(pts[k][1], pts[k + 1][1], f);
  }
  for (let pass = 0; pass < 12; pass++) { // haluskan masuk-keluar tikungan
    const x = PX.slice(), z = PZ.slice();
    for (let i = 0; i < N; i++) { const a = (i + N - 1) % N, b = (i + 1) % N; PX[i] = (x[a] + 2 * x[i] + x[b]) / 4; PZ[i] = (z[a] + 2 * z[i] + z[b]) / 4; }
  }
}
const wrap = i => ((i % N) + N) % N;
for (let i = 0; i < N; i++) { const a = wrap(i - 1), b = wrap(i + 1), dx = PX[b] - PX[a], dz = PZ[b] - PZ[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
for (let i = 0; i < N; i++) {
  const a = wrap(i - 4), b = wrap(i + 4);
  CURV[i] = Math.atan2(TX[a] * TZ[b] - TZ[a] * TX[b], TX[a] * TX[b] + TZ[a] * TZ[b]) / (8 * SP);
  VLIM[i] = Math.min(90, Math.sqrt(16 / (Math.abs(CURV[i]) + 1e-5)));
}
function nearestIdx(x, z, hint = -1, range = 0) {
  let best = 0, bd = 1e18; const n = hint < 0 ? N : range * 2 + 1, s = hint < 0 ? 0 : hint - range + N;
  for (let k = 0; k < n; k++) { const i = (s + k) % N, dx = x - PX[i], dz = z - PZ[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
  return best;
}
{ // jalan layang
  const a = nearestIdx(225, 316), b = nearestIdx(-45, 253);
  for (let i = a; i <= b; i++) PY[i] = 3.4 * (1 - Math.cos((i - a) / (b - a) * Math.PI * 2));
}
function segProj(x, z, a, b) {
  const ax = PX[a], az = PZ[a], bx = PX[b] - ax, bz = PZ[b] - az, t = ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz), tc = clamp(t, 0, 1);
  const dx = x - (ax + bx * tc), dz = z - (az + bz * tc), d = Math.hypot(dx, dz);
  return { t, d, lat: (bx * dz - bz * dx < 0 ? -1 : 1) * d, y: PY[a] + (PY[b] - PY[a]) * tc };
}
const project = (x, z, i) => { const r = segProj(x, z, i, (i + 1) % N); return r.t < 0 ? segProj(x, z, wrap(i - 1), i) : r; };
// titik di jalan: s = indeks (boleh pecahan), off = jarak ke kanan garis tengah
function at(s, off) {
  s = wrap(s); const i = Math.floor(s), j = (i + 1) % N, f = s - i, tx = lerp(TX[i], TX[j], f), tz = lerp(TZ[i], TZ[j], f);
  return { i, x: lerp(PX[i], PX[j], f) - tz * off, z: lerp(PZ[i], PZ[j], f) + tx * off, y: lerp(PY[i], PY[j], f), h: Math.atan2(tx, tz) };
}

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const KUALITAS = { hemat: .9, hd: isTouch ? 1.3 : 1.5, ultra: 2 }; let mutu = store.get('mutu', 'ultra'); if (!KUALITAS[mutu]) mutu = 'ultra';
let basePR = Math.min(devicePixelRatio || 1, KUALITAS[mutu]);
renderer.setPixelRatio(basePR); renderer.setSize(innerWidth, innerHeight);
$('game').appendChild(renderer.domElement);
const scene = new THREE.Scene(), HAZE = new THREE.Color(.118, .069, .035);
scene.fog = new THREE.Fog(HAZE, 14, isTouch ? 250 : 310);
const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.2, 2600);
const GFX = GaspolFX({ renderer, scene, camera, isTouch }), { std, dress, airy, emit, NOISE } = GFX;
const MODEL = GaspolModel({ std, isTouch }), { TOKOH, pembalap: rakitTokoh, wajahMat } = GaspolTokoh(MODEL.alat, { std, isTouch });
const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, .3); scene.add(hemi);
const bulan = new THREE.DirectionalLight(new THREE.Color(.45, .6, 1), .13); bulan.position.set(.5, .7, .4); scene.add(bulan);
const sky = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 20), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, uniforms: { ...GFX.U, hz: { value: HAZE }, uCl: { value: new THREE.Vector4(.5, 1, 1, 1) }, uCs: { value: new THREE.Color() }, uEnv: { value: 0 } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform vec3 hz,uZen,uSun,uSunC,uCs;uniform vec4 uCl;uniform float uDay,uEnv;varying vec3 d;${NOISE}
  float aw(vec2 p){float s=0.,a=.5;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<6;i++){s+=a*vn(p);p=r*p*2.07+3.1;a*=.5;}return s;}
  vec3 siang(vec3 v){float h=max(v.y,0.),mu=max(dot(v,uSun),0.);vec3 c=mix(hz,uZen,pow(smoothstep(-.02,.75,h),.62));c+=uSunC*(.22*pow(mu,7.)+.5*pow(mu,90.)+24.*smoothstep(.99965,.9999,mu));
    vec2 p=v.xz/(h+.16)*1.05+vec2(3.,8.);float n=aw(p),k=smoothstep(uCl.x,uCl.x+.24,n);if(k>.001){float n2=aw(p+uSun.xz*.22),li=clamp(.62+(n-n2)*3.2,0.,1.);vec3 cl=mix(uCs,uCl.yzw,li);cl+=uSunC*pow(mu,10.)*.45*(1.-k*.6);c=mix(c,cl,k*smoothstep(.0,.16,h)*.96);}
    return mix(hz,c,smoothstep(-.01,.14,h));}
  void main(){vec3 v=normalize(d);
    if(uDay>.5){vec3 c=siang(v);if(uEnv>.5){float a=atan(v.x,v.z)*6.,s=.07+.2*h21(vec2(floor(a),3.))*step(.25,fract(a*.5+.1)),wi=step(.45,h21(vec2(floor(a*7.),floor(v.y*46.))));vec3 gd=mix(vec3(.5,.45,.38),vec3(.32,.36,.4),h21(vec2(floor(a),9.)))*mix(.5,1.,wi)*hz*1.2;c=mix(gd,c,smoothstep(s,s+.012,v.y));c=mix(c,hz*vec3(.2,.195,.19),smoothstep(.01,-.04,v.y));c=min(c,vec3(9.));}gl_FragColor=vec4(c,0.);return;}
    float h=max(v.y,0.);vec2 p=v.xz/(h+.2)*1.3;float n=vn(p)*.5+vn(p*2.3+7.)*.27+vn(p*5.1)*.15+vn(p*11.)*.08;
    vec3 c=mix(vec3(.12,.07,.038),vec3(.024,.022,.03),smoothstep(.02,.62,h));c*=.55+n*1.1;c=mix(hz*1.15,c,smoothstep(.0,.3,h));gl_FragColor=vec4(c,0.);}` }));
sky.frustumCulled = false; sky.renderOrder = 9; scene.add(sky); // digambar terakhir, jadi hanya piksel yang terlihat yang dihitung

// ---------- mesin instancing ----------
// Enam bentuk dasar. Semua isi kota adalah salinannya, dengan matriks, warna, umur dan jenis permukaan sendiri-sendiri.
const prism = new THREE.CylinderGeometry(0.5, 0.5, 1, 3, 1).toNonIndexed();
{ const v = [[-.5, 0, .5], [.5, 0, .5], [.5, 1, 0], [-.5, 1, 0], [.5, 0, -.5], [-.5, 0, -.5]], f = [0, 1, 2, 0, 2, 3, 4, 5, 3, 4, 3, 2, 1, 4, 2, 5, 0, 3];
  prism.deleteAttribute('uv'); prism.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); prism.clearGroups(); prism.computeVertexNormals(); }
const SHAPE = { box: new THREE.BoxGeometry(1, 1, 1), cyl: new THREE.CylinderGeometry(0.42, 0.5, 1, isTouch ? 10 : 16), ball: new THREE.IcosahedronGeometry(0.5, isTouch ? 2 : 4), cone: new THREE.ConeGeometry(0.5, 1, 12), prism };
const kabelGeo = new THREE.CylinderGeometry(0.028, 0.028, 1, 3, 12, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
const papanGeo = new THREE.PlaneGeometry(1, 1);
// jenis permukaan (dibaca shader)
const CAT = 0, KACA = 1, LAMPU = 2, SENG = 3, ROLLING = 4, GENTENG = 5, BETON = 6, BATA = 7, KAYU = 8, KAIN = 9, LOGAM = 10, DAUN = 11, PAVING = 12;
const uPr = { value: new THREE.Vector3(0, 0, 0) }, PROP = []; let PF = 0; // benda yang punya versi detail: salinan kasarnya dilipat di dalam radius uPr
const detail = (t, G, ry, c1, c2, k = 1) => PROP.push({ t, x: G.x, y: G.y, z: G.z, ry: G.ry + ry, c1: new THREE.Color(c1), c2: new THREE.Color(c2), k, key: KEY });
let DK = CAT, KEY = 0; // jenis bawaan, dan urutan "boleh dihilangkan" saat perangkat kewalahan (0 = selalu ada)
const as = (k, fn) => { const o = DK; DK = k; fn(); DK = o; }, grp = (lo, hi, fn) => { const o = KEY; KEY = rr(lo, hi); fn(); KEY = o; };

const LV = { i: 0, res: 1, dens: 1, auto: true };
const SECT = 20, bins = Array.from({ length: SECT + 1 }, () => ({}));
let total = 0;
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E3 = new THREE.Euler(), V1 = new THREE.Vector3(), V2 = new THREE.Vector3(), C1 = new THREE.Color();
function push(sec, shape, m, color, a, b) {
  const s = bins[sec][shape] || (bins[sec][shape] = { m: [], c: [], f: [], k: [] });
  for (let k = 0; k < 16; k++) s.m.push(m.elements[k]);
  C1.set(color); s.c.push(C1.r, C1.g, C1.b); s.f.push(a, b); s.k.push(KEY); total++;
}
// kerangka lokal di pinggir jalan: +z menghadap jalan, +x sejajar jalan
function frame(s, side, dist, y) { const p = at(s, side * dist); return { x: p.x, z: p.z, y: y ?? p.y, ry: p.h + side * Math.PI / 2, sec: Math.floor(p.i / N * SECT) }; }
function local(F, x, y, z, sx, sy, sz, rx, ry, rz) {
  M1.compose(V1.set(F.x, F.y, F.z), Q.setFromEuler(E3.set(0, F.ry, 0)), V2.set(1, 1, 1));
  return M1.multiply(M2.compose(V1.set(x, y, z), Q.setFromEuler(E3.set(rx, ry, rz)), V2.set(sx, sy, sz)));
}
const put = (F, shape, x, y, z, sx, sy, sz, color, kind = CAT, age = 0, rx = 0, ry = 0, rz = 0) => push(F.sec, shape, local(F, x, y, z, sx, sy, sz, rx, ry, rz), color, age, (kind || DK) + PF);
const sub = (F, x, z, ry = 0) => ({ x: F.x + Math.cos(F.ry) * x + Math.sin(F.ry) * z, z: F.z - Math.sin(F.ry) * x + Math.cos(F.ry) * z, y: F.y, ry: F.ry + ry, sec: F.sec });
function kabel(sec, a, b, sag, color = 0x17171a) {
  V1.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const len = V1.length();
  Q.setFromUnitVectors(V2.set(0, 0, 1), V1.normalize());
  // jaga sumbu "atas" kabel tetap vertikal supaya lendutannya ke bawah
  E3.set(-Math.asin(V1.y), Math.atan2(V1.x, V1.z), 0, 'YXZ'); Q.setFromEuler(E3); E3.order = 'XYZ';
  push(sec, 'kabel', M1.compose(V1.set(...a), Q, V2.set(1, 1, len)), color, sag, 0);
}
const tint = (hex, v = .07) => { C1.set(hex); const k = rr(-v, v); return C1.clone().offsetHSL(rr(-.012, .012), rr(-.05, .05), k).getHex(); };

// papan nama: satu atlas tekstur, tiap papan memilih satu sel
const SIGNS = ['WARTEG BAHARI|#0b8f47|#fff', 'NASI PADANG|#de2318|#ffd21f', 'SOTO BETAWI|#ffd21f|#b3140c', 'FOTOKOPI & ATK|#1549a8|#fff', 'APOTEK SEHAT|#fff|#0b8f47', 'BENGKEL MOTOR|#f28c0f|#111', 'TAMBAL BAN 24 JAM|#fff|#de2318', 'PULSA & TOKEN|#c81e6e|#fff', 'LAUNDRY KILOAN|#17a2c4|#fff', 'TOKO BANGUNAN|#234f1e|#ffd21f', 'KLINIK GIGI|#eaf6ff|#1549a8', 'PANGKAS RAMBUT|#fff|#1549a8', 'KOPI SUSU TETANGGA|#3d2517|#f6dfb8', 'MARTABAK BANGKA|#ffd21f|#1549a8', 'SEAFOOD 99|#0c3b7a|#ffd21f', 'TOKO EMAS MURNI|#b3140c|#ffe58a', 'WARNET CEPAT|#1c1c2b|#5df08a', 'KACAMATA OPTIK|#e8e8e8|#111', 'ES TEH JUMBO|#0b8f47|#ffd21f', 'BATIK NUSANTARA|#5a2a12|#f3d9a0', 'SERVIS AC|#d8f0ff|#de2318', 'TOKO KUE BASAH|#f7a8c4|#7a1238', 'MIE AYAM BAKSO|#de2318|#fff', 'TOKO BUKU ILMU|#f6efdc|#234f1e',
  'BAKSO|#fff|#de2318', 'SATE MADURA|#fff|#b3140c', 'PECEL LELE|#fff|#0b8f47', 'NASI GORENG|#ffd21f|#de2318', 'BUBUR AYAM|#fff|#f28c0f', 'KETOPRAK|#dff3d8|#1549a8', 'ES CENDOL|#d6f5c9|#0b7a3b', 'GORENGAN|#fff3c4|#de2318',
  'GASPOL JAKARTA|#de2318|#ffd21f', 'FINIS|#111|#fff', 'HATI-HATI DI JALAN|#0b8f47|#fff', 'PAKAI HELM, YA!|#1549a8|#ffd21f',
  'SALON|#c81e8e|#ffe3f4', 'PADANG|#c4180c|#ffd21f', 'APOTEK|#0a7a40|#eafff2', 'KARAOKE|#3a1470|#5de8ff', 'HOTEL|#0d2f7a|#ffe9a8', 'SATE|#ffb81e|#a3130a', 'GADAI|#0e6f8f|#fff', 'BAKMI|#e0480c|#fff3c4'].map(s => s.split('|'));
const SG_SHOP = 24, SG_CART = 8, SG_MAIN = 32, SG_TEGAK = 36;
const atlasCv = document.createElement('canvas'); atlasCv.width = 2048; atlasCv.height = 1408;
function drawAtlas() {
  const g = atlasCv.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach(([t, bg, fg], i) => {
    const x = i % 4 * 512, y = (i >> 2) * 128; g.fillStyle = bg; g.fillRect(x, y, 512, 128);
    g.strokeStyle = fg; g.lineWidth = 5; if (i % 3) g.strokeRect(x + 9, y + 9, 494, 110);
    g.font = `78px 'Lilita One','Arial Black',Impact,sans-serif`; g.fillStyle = fg;
    if (i >= SG_TEGAK) { g.font = `92px 'Lilita One','Arial Black',Impact,sans-serif`; [...t].forEach((h, j) => { g.save(); g.translate(x + 500 - (j + .5) * 488 / t.length, y + 64); g.rotate(Math.PI / 2); g.fillText(h, 0, 5, 96); g.restore(); }); return; } // huruf bertumpuk, papannya diputar tegak
    g.fillText(t, x + 256, y + 69, 462);
  });
}
drawAtlas();
const atlas = new THREE.CanvasTexture(atlasCv); atlas.anisotropy = 8;
if (document.fonts) document.fonts.load("78px 'Lilita One'").then(() => { drawAtlas(); atlas.needsUpdate = true; }).catch(() => {});
const papan = (F, cell, x, y, z, w, h, ry = 0, color = 0xffffff) => push(F.sec, 'papan', local(F, x, y, z, w, h, 1, 0, ry, 0), color, cell % 4 / 4, 1 - ((cell >> 2) + 1) / 11);
const papan2 = (F, cell, x, y, z, w, h, ry) => { papan(F, cell, x + Math.sin(ry) * .04, y, z + Math.cos(ry) * .04, w, h, ry); papan(F, cell, x - Math.sin(ry) * .04, y, z - Math.cos(ry) * .04, w, h, ry + Math.PI); };

// ---------- isi kota ----------
const CATS = [0xf2e6c9, 0xe9b872, 0xd98a5f, 0xa9cbb7, 0x8fb6cf, 0xf0c9c0, 0xe3dccf, 0xc9d18b, 0xe8a0a0, 0xb8b2a7, 0xf5efe2, 0x7fb0a0, 0xdcc26a, 0xb56b52];
const SHUT = [0x9aa3a8, 0x4d7ea8, 0x3f8a68, 0xb7b0a0, 0xb0533f, 0xd0a83f];
const BAJU = [0xde2318, 0x1549a8, 0xffd21f, 0x0b8f47, 0xf2f2ee, 0x222634, 0xf28c0f, 0xc05a8c, 0x6aa5c9];
const KULIT = [0x8d5a3a, 0xa86f4a, 0xc68f66, 0x74472d];

function jendela(F, x, y, w, h, age, besar) {
  put(F, 'box', x, y, .03, w + .16, h + .16, .1, pick([0xf4f0e6, 0x6b4a34, 0x4b5358, 0xdedad0]), CAT, age);
  put(F, 'box', x, y, .07, w, h, .08, ...(chance(.4) ? [pick([0xffc56a, 0xffd890, 0xffe9c0, 0xdfeeff, 0xffb050]), LAMPU, rr(.35, 1.15)] : [pick([0x31485a, 0x3a5560, 0x26343f]), KACA]));
  if (!besar) { put(F, 'box', x, y, .13, .05, h, .03, 0xe8e2d4, CAT, age); put(F, 'box', x, y - h / 2 - .12, .15, w + .3, .09, .32, 0xcfc7b8, CAT, age); }
  if (!besar && age > .55 && chance(.4)) grp(.5, 1, () => { for (let k = 0; k < 4; k++) put(F, 'box', x - w / 2 + (k + .5) * w / 4, y, .2, .03, h, .03, 0x3a3532, LOGAM); }); // teralis
}
function ruko(F, w) {
  const age = Math.pow(rand(), .8), modern = chance(.2), rumah = !modern && chance(.15);
  const fl = rumah ? ri(1, 2) : modern ? ri(3, 7) : ri(2, 4), fh = rr(3.1, 3.7), H = fl * fh + .3, d = rr(9, 14), col = tint(pick(CATS)), shop = ri(0, SG_SHOP - 1);
  put(F, 'box', 0, H / 2, -d / 2, w, H, d, col, !modern && chance(.14) ? BATA : CAT, age);
  // lantai dasar
  if (chance(.3)) { // toko buka
    put(F, 'box', 0, 1.4, .02, w - .7, 2.7, .1, 0x2c2622); put(F, 'box', 0, 2.55, .1, w - 1.2, .1, .1, 0xfff0c0, LAMPU, 4);
    put(F, 'box', 0, 1.35, .075, w - .9, 2.3, .02, 0xffc070, LAMPU, .28);
    for (let k = 0, n = ri(4, 8); k < n; k++) grp(.4, 1, () => { const h = rr(.4, 1.1); put(F, 'box', rr(-w / 2 + .8, w / 2 - .8), h / 2, rr(.25, .6), rr(.4, .9), h, .4, tint(pick(BAJU)), pick([KAYU, KAIN, LOGAM])); });
  } else { const n = Math.max(1, Math.round(w / 2.8)), sw = (w - .5) / n, c = tint(pick(SHUT)); for (let k = 0; k < n; k++) put(F, 'box', -w / 2 + .25 + (k + .5) * sw, 1.4, .02, sw - .18, 2.75, .1, c, ROLLING, age); }
  for (const s of [-1, 1]) put(F, 'box', s * (w / 2 - .12), H / 2, .06, .24, H, .3, tint(col, .04), CAT, age);
  // lantai atas
  for (let f = 1; f < fl; f++) {
    const y = f * fh; put(F, 'box', 0, y + .05, .1, w, .22, .4, modern ? 0xd8d8d4 : tint(col, .06), CAT, age);
    if (modern) { const n = Math.round(w / 1.6); for (let k = 0; k < n; k++) jendela(F, -w / 2 + .3 + (k + .5) * (w - .6) / n, y + fh / 2 + .1, (w - .6) / n - .12, fh - .8, age * .4, true); continue; }
    const n = Math.max(2, Math.round(w / rr(1.9, 2.6))), ww = Math.min(1.3, w / n - .6);
    for (let k = 0; k < n; k++) jendela(F, -w / 2 + (k + .5) * w / n, y + fh * .54, ww, rr(1.2, 1.7), age);
    if (f > 1 && chance(.6)) grp(.35, 1, () => { const x = rr(-w / 2 + .8, w / 2 - .8); put(F, 'box', x, y + .62, .42, .85, .6, .42, 0xe4e2da, CAT, age); put(F, 'cyl', x - .12, y + .62, .64, .46, .04, .46, 0x55585a, LOGAM, 0, Math.PI / 2); });
    if ((f > 1 || rumah) && chance(.34)) grp(.4, 1, () => { // balkon + jemuran
      put(F, 'box', 0, y + .12, .65, w - .5, .14, 1.1, 0xc9c1b2, CAT, age); put(F, 'box', 0, y + 1.05, 1.15, w - .5, .06, .06, 0x5b4a3c);
      for (let x = -w / 2 + .4; x < w / 2 - .3; x += .45) put(F, 'box', x, y + .6, 1.15, .04, .9, .04, 0x5b4a3c);
      if (chance(.6)) for (let k = 0; k < 5; k++) put(F, 'box', rr(-w / 2 + .6, w / 2 - .6), y + .8, 1.22, rr(.35, .6), rr(.5, .8), .04, tint(pick(BAJU)), KAIN);
    });
  }
  // kanopi, papan nama
  if (chance(.72)) { const c = tint(pick([0x3f7f8c, 0xb0472f, 0x4d8a4f, 0xc9a53a, 0x8b8f90])); put(F, 'box', 0, 2.98, .85, w - .2, .07, 1.8, c, SENG, age, .17); for (const s of [-1, 1]) put(F, 'cyl', s * (w / 2 - .3), 1.4, 1.55, .07, 2.8, .07, 0x8a8a86); }
  if (!rumah) {
    const sh = Math.min(1.25, (w - .4) / 3.6); papan(F, shop, 0, fh + .75, .36, w - .4, sh); put(F, 'box', 0, fh + .75, .28, w - .3, sh + .1, .1, 0x777069);
    if (fl > 1 && chance(.55)) { const x = pick([-1, 1]) * (w / 2 - .3), y = fh + rr(2, 2.7); papan2(F, shop, x, y, 1.2, 1.9, .75, Math.PI / 2); put(F, 'box', x, y, 1.2, .06, .82, 1.98, 0x555555); }
  }
  if (!rumah && fl > 1) { // papan neon tegak menjorok ke jalan
    const u = Math.abs(Math.sin(F.x * 12.9898 + F.z * 78.233) * 43758.5) % 1; if (u < .42) { const x = (u < .21 ? -1 : 1) * (w / 2 - .4), t = SG_TEGAK + Math.floor(u * 997 % 8), h = 2.7 + u * 2.6, y = Math.min(H - h / 2, fh + 1.9 + h / 2), b = h / 4;
      put(F, 'box', x, y, .95, .16, h + .12, b + .12, 0x2a2a2e, LOGAM, .3); for (const s of [-1, 1]) { push(F.sec, 'papan', local(F, x + s * .09, y, .95, h, b, 1, 0, s * Math.PI / 2, Math.PI / 2), 0xffffff, t % 4 / 4, 1 - ((t >> 2) + 1) / 11); put(F, 'box', x, y + s * h * .3, .25, .05, .05, .6, 0x3a3a3e, LOGAM); } }
  }
  // atap
  if (rumah || (!modern && chance(.35))) { put(F, 'prism', 0, H, -d / 2 + .3, w + .5, rr(1.6, 2.6), d + 1.4, tint(0xb1532f), GENTENG, age); return; }
  put(F, 'box', 0, H + .4, -.1, w, .8, .22, tint(col, .05), CAT, age);
  if (chance(.7)) grp(.2, .9, () => { // toren air
    const x = rr(-w / 2 + 1, w / 2 - 1), z = rr(-4, -1.6); for (const a of [-.45, .45]) for (const b of [-.45, .45]) put(F, 'box', x + a, H + .7, z + b, .09, 1.4, .09, 0x6b5a4c);
    put(F, 'cyl', x, H + 2.1, z, 1.35, 1.5, 1.35, tint(pick([0xf07a1a, 0x2a72b8, 0xb9bdbd])), CAT, age * .5); put(F, 'cone', x, H + 3, z, 1.25, .35, 1.25, 0x3c3c3c);
  });
  if (chance(.5)) grp(.4, 1, () => { const x = rr(-w / 2 + .5, w / 2 - .5); put(F, 'cyl', x, H + 2, -2, .06, 4, .06, 0x8b8b88); for (let k = 0; k < 4; k++) put(F, 'box', x, H + 3 + k * .28, -2, 1.1 - k * .2, .03, .03, 0x9b9b98, LOGAM, 0, 0, .6); });
  if (chance(.25)) { put(F, 'box', 0, H + 1.5, -d / 2, w * .7, 2.4, d * .5, tint(pick(CATS)), CAT, age); put(F, 'box', 0, H + 2.8, -d / 2, w * .8, .08, d * .6, 0x9a8a7a, SENG, age, .08); }
}
function orang(F, x, z, sorak) { as(KAIN, () => grp(0.3, 1, () => orang_(F, x, z, sorak))); }
function orang_(F, x, z, sorak) {
  const G = sub(F, x, z, rr(-.7, .7)), k = rr(.86, 1.06), kulit = pick(KULIT), celana = pick([0x27324a, 0x3a3a3a, 0x6b5a44, 0x1f1f28]), baju = tint(pick(BAJU));
  detail(sorak ? 'sorak' : x * 7.3 % 1 > .72 ? 'payung' : 'orang', G, 0, baju, celana, k * 1.02); PF = .25;
  for (const s of [-1, 1]) {
    put(G, 'cyl', s * .1, .4 * k, 0, .17, .8 * k, .17, celana);
    if (sorak) put(G, 'cyl', s * .27, 1.55 * k, .05, .1, .62, .1, kulit, 0, 0, 0, 0, s * -.35); else put(G, 'cyl', s * .24, 1.05 * k, .03, .1, .6, .1, baju, 0, 0, 0, 0, s * .1);
  }
  put(G, 'cyl', 0, 1.1 * k, 0, .4, .65 * k, .26, baju); put(G, 'ball', 0, 1.6 * k, 0, .26, .31, .27, kulit);
  if (chance(.3)) put(G, 'ball', 0, 1.64 * k, -.02, .32, chance(.5) ? .4 : .28, .32, tint(pick(BAJU))); else put(G, 'ball', 0, 1.67 * k, -.035, .28, .24, .28, 0x17120f); PF = 0;
}
function gerobak(F) { as(LOGAM, () => grp(0.12, 0.6, () => gerobak_(F))); }
function gerobak_(F) {
  const age = rand(), col = tint(pick([0x1f7ac0, 0xde3a22, 0x2f9a55, 0xf0b429, 0xf3eee0, 0x35b0a8])), l = rr(1.5, 2.1), cell = SG_SHOP + ri(0, SG_CART - 1);
  put(F, 'box', 0, .78, 0, l, .62, .85, col, CAT, age); put(F, 'box', 0, 1.12, 0, l + .1, .06, .95, 0xd8c7a0, CAT, age);
  put(F, 'box', -.1, 1.45, 0, l * .75, .58, .7, 0x86a8ac, KACA); for (let k = 0; k < 4; k++) put(F, 'ball', -l * .3 + k * l * .19, 1.24, .37, .2, .16, .14, pick([0xc98b4a, 0xe8d8a0, 0x9a5a30, 0x6fa53c]));
  for (const a of [-1, 1]) for (const b of [-1, 1]) put(F, 'box', a * l * .46, 1.55, b * .4, .05, .9, .05, 0x6b4a30);
  put(F, 'box', 0, 2.03, 0, l + .5, .06, 1.35, tint(col, .1), SENG, age, .1);
  put(F, 'ball', l * .2, 1.9, .1, .13, .16, .13, 0xffd9a0, LAMPU, 5); put(F, 'box', -.1, 1.7, -.3, l * .7, .04, .05, 0xfff2d8, LAMPU, 2.5);
  papan(F, cell, 0, .78, .44, l * .94, .46); papan(F, cell, 0, 1.86, .52, l * .8, .28);
  for (const s of [-1, 1]) { put(F, 'cyl', -l * .2, .34, s * .47, .68, .07, .68, 0x222222, CAT, 0, Math.PI / 2); put(F, 'cyl', -l * .2, .34, s * .5, .3, .07, .3, 0xb9b4a8, CAT, 0, Math.PI / 2); }
  put(F, 'box', l * .47, .22, 0, .07, .46, .7, 0x6b4a30); put(F, 'cyl', l * .68, .95, 0, .05, .5, .05, 0x8a8a8a, CAT, 0, 0, 0, 1.4);
  if (chance(.5)) { const x = l / 2 + .9, c = pick(BAJU); put(F, 'cyl', x, 1.15, 0, .06, 2.3, .06, 0x888888); put(F, 'cone', x, 2.35, 0, 2.2, .5, 2.2, c, CAT, age * .4); for (let k = 0; k < 3; k++) { const a = k * 2.1; put(F, 'cyl', x + Math.cos(a) * .6, .24, Math.sin(a) * .6, .36, .48, .36, pick([0xde2318, 0x1549a8, 0x0b8f47])); } }
  put(F, 'cyl', -l * .75, .35, .1, .34, .6, .34, 0x3aa35a); // tabung gas melon
  orang(F, rr(-.3, .3), -.85, false); if (chance(.7)) orang(F, -l / 2 - .7, .2, false);
}
function motorParkir(F, x) { as(LOGAM, () => grp(0.25, 0.9, () => motorParkir_(F, x))); }
function motorParkir_(F, x) {
  const G = sub(F, x, 0, rr(-.25, .25)), c = tint(pick(BAJU)); detail('parkir', G, 0, c, c); PF = .25;
  for (const z of [-.6, .6]) put(G, 'cyl', 0, .29, z, .58, .11, .58, 0x1a1a1c, CAT, 0, 0, 0, Math.PI / 2);
  put(G, 'box', 0, .62, -.38, .26, .36, .85, c); put(G, 'box', 0, .84, -.35, .24, .1, .75, 0x1c1c1e); put(G, 'box', 0, .66, .42, .34, .62, .1, c, CAT, 0, -.3); put(G, 'box', 0, .4, .12, .22, .08, .6, 0x2c2c2e);
  put(G, 'cyl', 0, 1.02, .36, .05, .64, .05, 0x222222, CAT, 0, 0, 0, Math.PI / 2); put(G, 'ball', 0, .92, .46, .22, .2, .16, 0xfff4d0, KACA); PF = 0;
}
function angkot(F, c, bajaj) { as(LOGAM, () => grp(0.08, 0.5, () => angkot_(F, c, bajaj))); }
function angkot_(F, c, bajaj) {
  const L = bajaj ? 2.5 : 3.8, W = bajaj ? 1.25 : 1.6, h = bajaj ? 1.65 : 1.8, age = rr(.1, .7); if (bajaj) c = F.x * 3.1 % 1 > 0 ? 0xd8380e : 0x1f6fc0; detail(bajaj ? 'bajaj' : 'angkot', F, Math.PI / 2, c, c); PF = .25;
  put(F, 'box', 0, .72, 0, L, .75, W, c, CAT, age); put(F, 'box', -.15, 1.35, 0, L * .84, .6, W * .93, 0x2b3a44, KACA); put(F, 'box', -.15, h, 0, L * .87, .14, W * .97, bajaj ? 0x1c1c1e : tint(c, .05), CAT, age);
  for (const x of [-.42, -.1, .24]) for (const s of [-1, 1]) put(F, 'box', x * L - .1, 1.35, s * W * .465, .09, .62, .05, c, CAT, age);
  for (const x of [-.32, .32]) for (const s of [-1, 1]) put(F, 'cyl', x * L, .3, s * W * .46, .6, .2, .6, 0x18181a, CAT, 0, Math.PI / 2);
  for (const s of [-1, 1]) { put(F, 'box', L / 2, .8, s * W * .34, .06, .2, .26, 0xfff1c8, LAMPU, 2); put(F, 'box', -L / 2, .8, s * W * .38, .06, .24, .16, 0xff2a18, LAMPU, 1.6); } PF = 0;
  if (!bajaj) papan(F, SG_MAIN + 2, 0, .72, W / 2 + .03, 1.7, .4);
}
function pohon(F, x = 0, z = 0, big = 1) { as(DAUN, () => grp(0.2, 0.9, () => pohon_(F, x, z, big))); }
function pohon_(F, x, z, big) {
  const h = rr(3.4, 5.5) * big; put(F, 'cyl', x, h / 2, z, .36 * big, h, .36 * big, tint(0x7a6049), KAYU, .5, rr(-.05, .05));
  for (let k = 0, n = ri(4, 6); k < n; k++) { const s = rr(1.8, 3.3) * big; put(F, 'ball', x + rr(-1.2, 1.2) * big, h + rr(-.4, 1.3) * big, z + rr(-1, 1) * big, s, s * .75, s, tint(pick([0x4f8a3a, 0x3f7534, 0x6b9a40, 0x587f35]), .05), DAUN, 0, rand(), rand()); }
}
function palem(F, x, z) { as(DAUN, () => grp(0.1, 0.6, () => palem_(F, x, z))); }
function palem_(F, x, z) {
  const h = rr(6, 9); put(F, 'cyl', x, h / 2, z, .4, h, .4, 0xa09078, KAYU, .5);
  for (let k = 0; k < 9; k++) { const a = k * .7 + rand(); const c = tint(0x5d8038, .05); let ex = 0, ey = h, tl = .45; for (let q = 0; q < 4; q++) { const l = .85, mx = ex + Math.cos(tl) * l / 2, my = ey + Math.sin(tl) * l / 2; for (const s of [-1, 1]) put(F, 'box', x + Math.cos(a) * mx - Math.sin(a) * s * .2, my - .07, z + Math.sin(a) * mx + Math.cos(a) * s * .2, l + .06, .02, .46 - q * .07, c, DAUN, 0, s * .5, -a, tl); ex += Math.cos(tl) * l; ey += Math.sin(tl) * l; tl -= .62; } }
}

const MRT = -230, fly = i => PY[wrap(i)] > .25, startZone = i => { i = wrap(i); return i > N - 45 || i < 34; };
const taman = (i, sd) => sd > 0 && (i < 62 || i > N - 66); // sisi dalam lurusan start: Lapangan Monas
{ // deretan ruko: melangkah sepanjang jalan sesuai lebar muka bangunan
  for (const sd of [1, -1]) for (let s = 0; s < N;) {
    const w = rr(4.5, 8.2), i = Math.floor(s), k = CURV[i] * sd, step = w / SP / Math.max(.45, 1 - k * (FRONT + (k > 0 ? 3 : 0)));
    const c = s + step / 2; s += step + (chance(.07) ? rr(1.2, 2.6) : .02);
    if (c > N || taman(i, sd)) continue;
    const F = frame(c, sd, FRONT + Math.abs(CURV[i]) * w * w / 8, 0);
    if (Math.abs(F.x - MRT) < 14) continue;
    let ok = true; for (const [lx, lz] of [[-w / 2, -12], [w / 2, -12], [0, -12], [-w / 2, 0], [w / 2, 0]]) { const p = sub(F, lx, lz), n = nearestIdx(p.x, p.z), dd = Math.hypot(p.x - PX[n], p.z - PZ[n]); if (dd < 13.2) ok = false; }
    if (!ok) continue;
    if (chance(.035)) { pohon(F, 0, -4, 1.4); continue; }
    ruko(F, w - .04);
  }
  // blok lapis kedua di belakang ruko
  for (const sd of [1, -1]) for (let s = 0; s < N; s += rr(7, 13)) {
    const w = rr(12, 22), h = rr(15, 38), F = frame(s, sd, rr(38, 60), 0), n = nearestIdx(F.x, F.z);
    if (taman(Math.floor(s), sd) || Math.abs(F.x - MRT) < 22 || Math.hypot(F.x - PX[n], F.z - PZ[n]) < 36) continue;
    const c = tint(pick(CATS)), age = rand(); put(F, 'box', 0, h / 2, 0, w, h, 12, c, chance(.2) ? BATA : CAT, age);
    for (let y = 9; y < h - 2; y += 3.4) for (let x = -w / 2 + 1.6; x < w / 2 - 1; x += 2.8) grp(.1, 1, () => put(F, 'box', x, y, 6.02, 1.5, 1.6, .1, ...(chance(.42) ? [pick([0xffc56a, 0xffe0a8, 0xdfeeff]), LAMPU, rr(.3, 1)] : [0x3a5260, KACA])));
  }
}
{ // trotoar: kanstin hitam-putih, paving, ubin pemandu; satu set per ±2,5 m di kedua sisi
  for (let i = 0; i < N; i++) for (const sd of [1, -1]) {
    const F = frame(i, sd, 0), L = d => SP * (1 - CURV[i] * sd * d) + .03, age = rand();
    put(F, 'box', 0, .06, -8.15, L(8.15) - .04, .24, .3, i % 2 ? 0xf1ede2 : 0x2a2a2c, BETON, age * .8);
    const c = tint(pick([0xb9a793, 0xa89a8c, 0xb58a72, 0xc0b5a4]), .04), tilt = age > .85 ? .015 : 0;
    put(F, 'box', 0, .1, -9.6, L(9.6), .12, 2.55, c, PAVING, age, tilt); put(F, 'box', 0, .1, -12.3, L(12.3), .12, 2.7, tint(c, .03), PAVING, age);
    if (age > .08) grp(.2, .9, () => put(F, 'box', 0, .165, -10.1, L(10.1) - .06, .03, .34, 0xe0b52c, BETON, age * .8));
    if (fly(i)) { put(F, 'box', 0, .55, -10.75, L(10.75), .95, .28, 0xcac5ba, BETON, age); put(F, 'box', 0, 1.12, -10.75, L(10.75), .08, .1, 0x8a8f90); }
  }
  for (let i = 0; i < N; i += 9) if (PY[i] > 3) for (const sd of [1, -1]) { const F = frame(i, sd, 9.5, 0); put(F, 'cyl', 0, PY[i] / 2 - .4, 0, 2, PY[i] - .8, 2, 0xb8b2a6, BETON, rand()); }
}
{ // tiang listrik, lampu jalan, kabel
  for (const sd of [1, -1]) {
    let prev = null;
    for (let s = sd > 0 ? 3 : 8.5; s < N - 4; s += rr(10.6, 11.6)) {
      const i = Math.floor(s), F = frame(s, sd, 10.7), h = rr(8.4, 10), lean = rr(-.03, .03), arm = rr(1.7, 2.3), tops = [];
      put(F, 'cyl', 0, h / 2, 0, .34, h, .34, tint(0x9d978c), BETON, rr(.3, 1), 0, 0, lean);
      for (const [y, l] of [[h - .5, arm], [h - 1.5, arm * .7]]) {
        put(F, 'box', 0, y, 0, .1, .12, l, 0x5c4a3a, KAYU, .5);
        for (const z of [-.45, 0, .45]) { put(F, 'cyl', 0, y + .16, z * l, .1, .2, .1, 0xe9e4da); const p = sub(F, 0, z * l); tops.push([p.x, F.y + y + .25, p.z]); }
      }
      for (let k = 0; k < 4; k++) { const p = sub(F, 0, rr(-.18, .18)); tops.push([p.x, F.y + h - 2.6 - k * .22, p.z]); }
      if (chance(.3)) { put(F, 'box', 0, h - 3.6, -.5, 1, 1.1, .7, 0x8b9490, CAT, .7); put(F, 'cyl', 0, h - 2.95, -.5, .12, .3, .12, 0xddd6c8); }
      if (chance(.55)) grp(.3, .9, () => { for (let k = 0; k < 7; k++) put(F, 'cyl', .2, h - 3.2 + rr(-.2, .2), .1, rr(.55, .9), .03, rr(.55, .9), 0x161618, CAT, 0, Math.PI / 2 + rr(-.3, .3), rr(-.2, .2)); }); // gulungan kabel
      { put(F, 'cyl', 0, h - .1, 1.2, .07, 2.6, .07, 0x7c8488, LOGAM, 0, 1.35); put(F, 'box', 0, h + .24, 2.5, .3, .1, .8, 0x4a5054, LOGAM); put(F, 'box', 0, h + .17, 2.5, .22, .06, .66, 0xffb45c, LAMPU, 9); const q = sub(F, 0, 2.5); GFX.lamps.push({ x: q.x, y: F.y + h + .1, z: q.z, g: F.y }); }
      if (chance(.35) && !fly(i)) { const c = SG_MAIN + 2 + ri(0, 1); papan2(F, chance(.5) ? c : ri(0, SG_SHOP - 1), 0, 3.3, .1, 2.2, .55, Math.PI / 2); }
      if (prev) {
        const lost = rand(); tops.forEach((p, k) => { if (k < 6 || lost > .15) grp(.05, 1, () => kabel(F.sec, prev[k], p, k < 6 ? rr(.35, .8) : rr(.7, 1.9))); });
        if (chance(.6)) kabel(F.sec, prev[7], tops[ri(3, 9)], rr(1.6, 2.5));
      }
      if (!fly(i) && !taman(i, sd)) for (let k = 0, n = ri(1, 3); k < n; k++) { const p = sub(F, rr(-6, 6), -3); grp(.3, 1, () => kabel(F.sec, tops[6 + k], [p.x, F.y + rr(3.9, 6.2), p.z], rr(.2, .8))); }
      if (sd > 0 && chance(.3)) { const q = frame(s + rr(-2, 2), -1, 10.7); kabel(F.sec, tops[4], [q.x, q.y + 8.2, q.z], rr(.5, 1.1)); }
      prev = tops;
    }
  }
}
{ // kaki lima dan penghuni trotoar
  for (const sd of [1, -1]) for (let s = 6; s < N - 6; s += rr(2.2, 5)) {
    const i = Math.floor(s); if (fly(i) || startZone(i)) continue;
    const F = frame(s, sd, 11.9), r = rand();
    if (r < .27) { gerobak(F); s += 1.2; }
    else if (r < .42) for (let k = 0, n = ri(2, 5); k < n; k++) motorParkir(F, k * .85 - 1.6);
    else if (r < .5) { const b = chance(.62); angkot(F, b ? 0x1f7fd0 : pick([0x2f9fd8, 0x1f8a4c, 0xde3a22]), b); s += 1; }
    else if (r < .6) pohon(F);
    else if (r < .66) { put(F, 'cyl', 0, .6, 0, 1.1, 1, 1.1, 0xc9743e, CAT, .6); put(F, 'ball', 0, 1.5, 0, 1.4, 1.3, 1.4, tint(0x5a9440)); }
    else for (let k = 0, n = ri(1, 3); k < n; k++) orang(F, rr(-1.5, 1.5), rr(-.7, .4), chance(.25));
  }
  // area start: penonton, umbul-umbul
  for (let i = N - 44; i < N + 33; i++) for (const sd of [1, -1]) {
    const F = frame(i, sd, 11.6);
    for (let k = 0; k < 3; k++) if (chance(.8)) orang(F, rr(-1.2, 1.2), rr(-1.2, .5), chance(.6));
    put(F, 'box', 0, .7, 1.05, SP - .15, .9, .06, i % 2 ? 0xde2318 : 0xf7f4ea, LOGAM, .4);
    if (i % 4 === 0) { const c = pick([0xde2318, 0xffd21f, 0x1549a8, 0x0b8f47]); put(F, 'cyl', 0, 3, .75, .07, 6, .07, 0xd9c48f); put(F, 'box', .36, 4.1, .75, .7, 3.4, .04, c, KAIN); }
  }
  // Lapangan Monas: pagar, palem, pohon
  for (let i = N - 66; i < N + 62; i++) {
    const F = frame(i, 1, 15); grp(.2, .8, () => { for (let x = -1.1; x < 1.2; x += .36) put(F, 'box', x, .9, 0, .05, 1.8, .05, 0x24402f, LOGAM); });
    put(F, 'box', 0, 1.6, 0, SP, .06, .07, 0x24402f); put(F, 'box', 0, .2, 0, SP, .4, .3, 0xd9d2c2, CAT, .4);
    if (i % 6 === 0) palem(F, 0, -3); if (i % 5 === 2) pohon(F, rr(-2, 2), rr(-32, -12), rr(.9, 1.3));
  }
}
function lintang(s, F0) { const p = at(s, 0); return { x: p.x, z: p.z, y: p.y, ry: p.h + Math.PI, sec: Math.floor(p.i / N * SECT) }; } // +z menghadap pembalap
for (const [s, cell] of [[235, SG_MAIN + 3], [470, SG_MAIN + 2], [905, SG_MAIN + 3]]) { // jembatan penyeberangan
  const F = lintang(s); put(F, 'box', 0, 6.1, 0, 26, .3, 2.6, 0xb9bec0, CAT, .5); put(F, 'box', 0, 9, 0, 26, .1, 3, 0xb0372a, SENG, .5);
  for (const z of [-1.25, 1.25]) { put(F, 'box', 0, 7.35, z, 26, .08, .08, 0xe0b52c); for (let x = -12.8; x <= 12.8; x += .8) put(F, 'box', x, 6.8, z, .05, 1.1, .05, 0xe0b52c); for (let x = -12; x <= 12; x += 6) put(F, 'box', x, 7.9, z, .1, 2.4, .1, 0x8a9296); }
  for (const x of [-11.8, 11.8]) { put(F, 'cyl', x, 3, 0, .8, 6, .8, 0xb9b3a8, CAT, .7); put(F, 'box', x, 3.1, 5.2, 1.5, .2, 10.4, 0xa8adae, CAT, .5, .62); }
  papan(F, cell, 0, 7, 1.36, 9, 1.5); for (let x = -7; x <= 7; x += 1.1) put(F, 'box', x, .02, 5, .55, .03, 3.2, 0xf3efe4, CAT, .6);
}
{ // gerbang start
  const F = lintang(0); for (const x of [-10.4, 10.4]) { put(F, 'box', x, 4, 0, .8, 8, .8, 0xde2318); put(F, 'cone', x, 8.6, 0, 1.5, 1.3, 1.5, 0xffd21f); }
  put(F, 'box', 0, 6.9, 0, 20.6, 2, .5, 0xffd21f); papan(F, SG_MAIN, 0, 6.9, .28, 11, 1.8); papan(F, SG_MAIN, 0, 6.9, -.28, 11, 1.8, Math.PI);
  for (let x = -7.75; x < 8; x += .5) for (const z of [0, .5]) put(F, 'box', x, .02, z, .5, .03, .5, (Math.round(x * 2 + .5) + z * 2) % 2 ? 0x161616 : 0xf6f2e8);
  for (let x = -7.8; x < 8; x += .9) kabel(F.sec, [F.x, F.y + 7.9, F.z], [at(6, x).x, 8.5, at(6, x).z], .4, 0xde2318);
}
const kereta = new THREE.Group();
{ // jalur MRT layang melintasi kota
  const F = { x: MRT, y: 0, z: 0, ry: 0, sec: SECT };
  for (let z = -640; z <= 640; z += 16) {
    put(F, 'box', 0, 11.2, z, 8.6, 1.3, 16, 0xc3beb3, CAT, rr(.3, .8)); for (const s of [-1, 1]) put(F, 'box', s * 4.2, 12.4, z, .25, 1.2, 16, 0xcdc9bf, CAT, rr(.3, .8));
    const n = nearestIdx(MRT, z); if (z % 32 === 0 && Math.hypot(MRT - PX[n], z - PZ[n]) > 13) { put(F, 'cyl', 0, 5.2, z, 2.4, 10.4, 2.4, 0xb5afa3, CAT, rand()); put(F, 'box', 0, 10.2, z, 7, 1, 2.4, 0xb5afa3, CAT, .5); }
  }
  const catK = { surf: 'lay(boxUV()/2.,4.);diffuseColor.rgb*=gA.rgb*2.;' }, bm = std(0xe8ecef, {}, catK), sm = std(0x1549a8, {}, catK), wm = std(0xffe9c4, {}, { surf: 'float w=step(.18,fract(vL.z*.55));totalEmissiveRadiance+=diffuseColor.rgb*w*1.3;diffuseColor.rgb*=.05;sG=w;' });
  for (let k = 0; k < 6; k++) for (const [m, y, h, w] of [[bm, 1.9, 3, 2.8], [wm, 2.3, .9, 2.86], [sm, 1, .35, 2.87]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 18.4), m); b.position.set(0, y, k * 19); kereta.add(b); }
  kereta.position.set(MRT - 1.8, 11.9, 0); scene.add(kereta);
}

// Bahan kota: satu shader memilih lapisan tekstur (plester retak, bata, karat, paving, ...) menurut jenis dan umur tiap salinan
const VFX = 'attribute vec2 aFx;varying vec2 vFx,vOf;\n', FFX = 'varying vec2 vFx,vOf;\n', SETFX = 'vFx=aFx;vOf=fract(instanceMatrix[3].xz*vec2(.37,.53)+instanceMatrix[3].y*.31)*7.;';
const cityMat = std(0xffffff, {}, { uniforms: { uPr }, vhead: VFX + 'uniform vec3 uPr;\n', fhead: FFX, vert: SETFX + 'if(fract(aFx.y)>.1&&distance(instanceMatrix[3].xz,uPr.xy)<uPr.z)transformed=vec3(0.);if(floor(aFx.y+.5)==11.)transformed*=.9+.13*sin(position.x*15.+vOf.x)*sin(position.y*17.+vOf.y)+.09*sin(position.z*31.+position.y*23.);', surf: `
    float kd=floor(vFx.y+.5),age=vFx.x;vec2 m=boxUV(),mo=m+vOf;if(kd==2.&&uDay>.5&&age<1.5)kd=1.;
    if(kd==1.){vec3 v=normalize(vW-cameraPosition),r=reflect(v,normalize(vNw));float f=pow(1.-abs(dot(v,normalize(vNw))),3.);diffuseColor.rgb*=.25;sR=.14;
      if(uDay>.5)totalEmissiveRadiance+=mix(mix(vec3(.07,.075,.08),uHz*.8,smoothstep(-.05,.12,r.y)),mix(uHz,uZen,.6),smoothstep(.1,.7,r.y))*(.2+.8*f)*(.75+.5*vn(r.xy*5.+vOf.x));else totalEmissiveRadiance+=mix(vec3(.11,.075,.045),vec3(.02,.03,.055),smoothstep(-.1,.5,r.y))*(.18+.8*f)*(.7+.6*vn(r.xy*9.));}
    else if(kd==2.){totalEmissiveRadiance+=diffuseColor.rgb*age*(age<1.5?(.7+.3*smoothstep(-1.,1.,vL.y))*(.8+.35*vn(mo*vec2(5.,.6))):1.)*mix(1.,.14,uDay);diffuseColor.rgb*=mix(.1,.7,uDay);sG=1.-uDay;}
    else{
      float L=0.,sc=3.2;
      if(kd==3.){L=6.;sc=1.1;}else if(kd==4.){L=2.;sc=1.5;}else if(kd==5.){L=7.;sc=2.;m=vL.xz;mo=m+vOf;}else if(kd==6.){L=5.;sc=2.;}else if(kd==7.){L=1.;sc=1.7;}else if(kd==8.){L=8.;sc=1.;}else if(kd==9.){L=9.;sc=.55;}else if(kd==10.){L=4.;sc=1.3;}else if(kd==11.){L=11.;sc=1.6;}else if(kd==12.){L=10.;sc=1.35;}
      lay(mo/sc,L);vec3 base=diffuseColor.rgb;
      if(kd==7.)diffuseColor.rgb=gA.rgb*2.*mix(vec3(1.),base*1.5,.35);else diffuseColor.rgb*=mix(gA.rgb*2.,vec3(1.),kd==0.?.5*uDay:0.);
      if(uDay>.5&&kd==0.){float gl=dot(diffuseColor.rgb,vec3(.3,.59,.11));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(gl)*vec3(1.06,1.,.9),.5)*(.82+.3*vn(mo*.5));sN.xy*=.45;}
      if(kd==11.){vec3 vd=normalize(cameraPosition-vW);float nd=abs(dot(vd,normalize(vNw))),lf=vn(mo*6.)*.45+vn(mo*15.)*.35+vn(mo*33.)*.2;if(abs(vNo.y)>.99&&vL.y<.05){float pj=abs(fract(m.x*13.+abs(m.y)*4.)-.5);if(pj>.33)discard;}else if(lf>.3+nd*.95)discard;diffuseColor.rgb*=.45+1.1*lf;if(uDay>.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.17,.045)*(.5+1.3*lf),.55);totalEmissiveRadiance+=diffuseColor.rgb*uHz*.12;}}
      if(uPBR>.5){
        if(kd==0.&&age>.35){float th=.78-age*.26+uDay*.13,x=smoothstep(th,th+.012,gB.a),ed=smoothstep(th-.05,th,gB.a);diffuseColor.rgb*=1.-.35*ed;
          if(x>0.){vec4 a=texture(tA,vec3(mo/1.7,1.)),b=texture(tB,vec3(mo/1.7,1.));diffuseColor.rgb=mix(diffuseColor.rgb,a.rgb*1.7,x);sR=mix(sR,a.a,x);sU=mo/1.7;sN.xy=mix(sN.xy,b.xy*2.-1.,x);}}
        if(kd==3.||kd==4.){float x=gB.a*smoothstep(.12,.75,age);vec3 rust=mix(vec3(.17,.045,.014),vec3(.42,.15,.045),gA.g);diffuseColor.rgb=mix(diffuseColor.rgb,rust,x*.92);sR=mix(sR,.95,x);}
        if(kd==10.){float x=smoothstep(.62,.8,vn(mo*3.)*.6+vn(mo*11.)*.4)*smoothstep(.4,1.,age);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.2,.07,.03),x);sR=mix(sR,.9,x);}
      }
      if(age>0.){float seep=vn(vec2((m.x+vOf.x)*1.4,m.y*.22))*vn(vec2(m.x*4.2,m.y*.4+3.));float g=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(g),age*.25)*(1.-age*.45*smoothstep(.2,.75,seep));}
      float up=smoothstep(.4,.9,vNw.y)*uRain;sR=mix(sR,sR*.42,up);diffuseColor.rgb*=1.-.35*up;sR=mix(sR,sR*.8,uRain);
    }
    diffuseColor.rgb*=.7+.3*smoothstep(-.2,2.,vW.y);` });
const kabelMat = dress(new THREE.MeshBasicMaterial({ color: 0xffffff }), { fhead: FFX, vert: 'transformed.y-=4.*position.z*(1.-position.z)*aFx.x;transformed.xy+=normal.xy*distance(vW,cameraPosition)*.00022;transformed.xy-=normal.xy*.015*uDay;', vhead: VFX + 'uniform float uDay;\n' });
const papanMat = std(0xffffff, { map: atlas }, { vhead: VFX, fhead: FFX, vert: SETFX, uv: 'vUv=uv*vec2(.25,1./11.)+aFx;', surf: 'float kl=h21(floor(vOf*9.)),fl=kl>.93?step(.25,vn(vec2(uT*9.,kl*50.))):1.;totalEmissiveRadiance+=diffuseColor.rgb*(.5+.5*kl)*mix(.12,1.,fl)*mix(1.,.1,uDay);sG=fl*(1.-uDay);diffuseColor.rgb*=mix(.25,.85,uDay);sR=.35;' });

const active = [];
function build(sec, group) {
  const list = [];
  for (const [name, b] of Object.entries(bins[sec])) {
    const src = name === 'kabel' ? kabelGeo : name === 'papan' ? papanGeo : SHAPE[name], n = b.k.length, g = new THREE.BufferGeometry();
    // urutkan menurut KEY: rangka kota di depan, hiasan di belakang, jadi mengurangi salinan cukup dengan memotong count
    const o = b.k.map((k, i) => i).sort((x, y) => b.k[x] - b.k[y]), mm = new Float32Array(n * 16), cc = new Float32Array(n * 3), ff = new Float32Array(n * 2);
    o.forEach((i, j) => { for (let k = 0; k < 16; k++) mm[j * 16 + k] = b.m[i * 16 + k]; for (let k = 0; k < 3; k++) cc[j * 3 + k] = b.c[i * 3 + k]; ff[j * 2] = b.f[i * 2]; ff[j * 2 + 1] = b.f[i * 2 + 1]; });
    const tab = []; for (let q = 0, j = 0; q <= 20; q++) { while (j < n && b.k[o[j]] <= q / 20) j++; tab.push(j); }
    if (src.index) g.setIndex(src.index); for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);
    g.setAttribute('aFx', new THREE.InstancedBufferAttribute(ff, 2));
    const m = new THREE.InstancedMesh(g, name === 'kabel' ? kabelMat : name === 'papan' ? papanMat : cityMat, n);
    m.instanceMatrix.array.set(mm); m.instanceColor = new THREE.InstancedBufferAttribute(cc, 3);
    m.frustumCulled = false; m.receiveShadow = m.material === cityMat; m.userData = { tab, solid: m.material === cityMat }; group.add(m); list.push(m);
  }
  bins[sec] = null; return list;
}
const sectors = [];
for (let k = 0; k <= SECT; k++) {
  const g = new THREE.Group(), list = build(k, g); scene.add(g); if (k === SECT) break;
  const a = Math.floor(k * N / SECT), b = Math.floor((k + 1) * N / SECT) - 1, box = new THREE.Box3();
  for (let i = a; i <= b; i++) box.expandByPoint(V1.set(PX[i], 10, PZ[i]));
  const sp = box.getBoundingSphere(new THREE.Sphere()); sp.radius += 45; sectors.push({ g, sp, list, d: 1 });
}
const setDens = (s, d) => { const q = Math.round(clamp(d, 0, 1) * 20); for (const m of s.list) m.count = m.userData.tab[q]; };
const frus = new THREE.Frustum(); let shown = 0;
function cull() { // hanya gambar ruas kota yang terlihat dan belum tertelan kabut; ruas jauh memakai salinan lebih sedikit
  camera.updateMatrixWorld(); frus.setFromProjectionMatrix(M1.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); shown = 0;
  for (const s of sectors) { const d = s.sp.center.distanceTo(camera.position) - s.sp.radius; s.g.visible = d < (isTouch ? 270 : 390) && (d < 0 || frus.intersectsSphere(s.sp)); if (!s.g.visible) continue; s.d = LV.dens * (d > 150 ? .6 : 1); setDens(s, s.d); for (const m of s.list) shown += m.count; }
}
const hooks = {
  mirrorOn() { uPr.value.z = 0; for (const t in NPROP) if (PMESH[t]) PMESH[t].visible = false; for (const m of kasar()) { m._d = m.userData.dekat; lod(m, false); } for (const s of sectors) if (s.g.visible) setDens(s, s.d * .4); }, mirrorOff() { uPr.value.z = uPr.r || 0; for (const t in NPROP) if (PMESH[t]) PMESH[t].visible = true; for (const m of kasar()) lod(m, m._d); for (const s of sectors) if (s.g.visible) setDens(s, s.d); },
  casters(spots, sun) { for (const s of sectors) { const c = sun ? Math.hypot(sun.x - s.sp.center.x, sun.z - s.sp.center.z) < s.sp.radius + (isTouch ? 0 : 14) : spots.some(l => l.intensity > 0 && Math.hypot(l.position.x - s.sp.center.x, l.position.z - s.sp.center.z) < s.sp.radius - 18); for (const m of s.list) m.castShadow = c && m.userData.solid; } }
};

// gedung pencakar langit di kejauhan
{
  const n = 170, g = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), m = std(0xffffff, { fog: false }, { surf: `vec2 q=vec2(vL.x+vL.z,vL.y)/vec2(4.6,4.2),id=floor(q),w=abs(fract(q)-.5);float win=1.-smoothstep(.3,.4,max(w.x,w.y)),hh=h21(id+floor(vNw.xz*3.)),li=win*step(.6,hh);
      lay(vL.xy/9.+vL.z/9.,5.);diffuseColor.rgb*=gA.rgb*mix(1.6,.5,win);totalEmissiveRadiance+=mix(vec3(1.,.62,.26),vec3(.7,.85,1.),step(.86,hh))*li*(.3+.7*h21(id+3.))*.8*(1.-uDay);sG=li*.7*(1.-uDay);diffuseColor.rgb=mix(diffuseColor.rgb,mix(uZen,uHz,.5)*(.35+.3*hh),win*uDay*.8);float hd=clamp(distance(vW,cameraPosition)/mix(700.,980.,uDay),.25,.82)*clamp(1.1-vW.y*.003,.5,1.);`,
    post: `vec3 HZ=uHz;totalEmissiveRadiance=mix(totalEmissiveRadiance,HZ,hd);reflectedLight.directDiffuse*=1.-hd;reflectedLight.indirectDiffuse*=1.-hd;reflectedLight.directSpecular*=0.;` });
  const im = new THREE.InstancedMesh(g, m, n); let c = 0;
  for (let t = 0; t < 4000 && c < n; t++) {
    const a = rand() * 6.283, r = rr(430, 1000), x = Math.cos(a) * r, z = Math.sin(a) * r, i = nearestIdx(x, z); if (Math.hypot(x - PX[i], z - PZ[i]) < 105 || Math.abs(x - MRT) < 45) continue;
    const w = rr(24, 46), h = rr(60, 150) * (chance(.2) ? 1.7 : 1); im.setMatrixAt(c, M1.compose(V1.set(x, 0, z), Q.setFromEuler(E3.set(0, rand() * 1.5, 0)), V2.set(w, h, rr(24, 40))));
    im.setColorAt(c++, C1.set(pick([0x8fa5b2, 0xb9b4a6, 0x7c94a8, 0xc9b89a, 0x94a59c]))); total++;
  }
  im.count = c; im.frustumCulled = false; scene.add(im);
}
{ // Monas
  const G = new THREE.Group(), mat = c => std(c, { fog: false }, { surf: 'lay(boxUV()/14.,5.);diffuseColor.rgb*=gA.rgb*2.;totalEmissiveRadiance+=(1.-uDay)*diffuseColor.rgb*vec3(1.,.8,.55)*(.05+.3*exp(-abs(vW.y-26.)*.035));' });
  const marmer = mat(0xe3d9c6), sq = (a, b, h, y, m = marmer) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(a * .707, b * .707, h, 4).rotateY(Math.PI / 4), m); o.position.y = y; G.add(o); };
  sq(80, 84, 3, 1.5, mat(0xcfc6b4)); sq(17, 13, 12, 9); sq(45, 24, 9, 19); sq(46, 45, 1.6, 24.3); sq(5.6, 10, 88, 69); sq(12, 7, 4, 114); sq(12.5, 12.5, 1, 116.4);
  const api = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [4, .5], [5.4, 4], [4.6, 8], [2.4, 12], [1.4, 15], [0, 18]].map(p => new THREE.Vector2(...p)), 10), std(0xffb020, { fog: false }, { surf: 'totalEmissiveRadiance+=diffuseColor.rgb*1.5;sG=1.;' })); api.position.y = 116.6; G.add(api);
  G.position.set(-120, 0, -20); scene.add(G);
}

// ---------- aspal ----------
// ruas jalan rusak: lebih retak, lebih banyak genangan, dan kamera ikut bergetar (tidak mengubah fisika)
const RUSAK = new Float32Array(N); for (const [a, b] of [[62, 104], [172, 214], [395, 452], [520, 560], [735, 800], [905, 940]]) for (let i = a; i < b; i++) RUSAK[i] = Math.min(1, (i - a) / 8, (b - i) / 8);
{
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 2048; const g = cv.getContext('2d'), w = 512, h = 2048;
  g.fillStyle = '#58565a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = 60 + rand() * 60 | 0; g.fillStyle = `rgba(${v},${v - 2},${v},.4)`; g.fillRect(rand() * w, rand() * h, 2, 3); }
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(${chance(.5) ? '38,37,40' : '112,108,104'},.42)`; g.fillRect(rand() * w, rand() * h * .9, rr(40, 130), rr(60, 220)); } // tambalan
  for (const x of [80, 176, 336, 432]) { const q = g.createLinearGradient(x - 34, 0, x + 34, 0); q.addColorStop(0, 'rgba(30,29,32,0)'); q.addColorStop(.5, 'rgba(30,29,32,.3)'); q.addColorStop(1, 'rgba(30,29,32,0)'); g.fillStyle = q; g.fillRect(x - 34, 0, 68, h); }
  g.strokeStyle = 'rgba(28,27,30,.55)'; g.lineWidth = 2; for (let i = 0; i < 16; i++) { let x = rand() * w, y = rand() * h; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rr(-22, 22), y += rr(6, 26)); g.stroke(); }
  g.fillStyle = '#ece7da'; g.fillRect(12, 0, 6, h); g.fillRect(w - 18, 0, 6, h); for (let y = 0; y < h; y += 512) { g.fillRect(130, y, 6, 230); g.fillRect(376, y, 6, 230); } g.fillStyle = '#e8b62a'; g.fillRect(249, 0, 5, h); g.fillRect(259, 0, 5, h);
  const tex = new THREE.CanvasTexture(cv); tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const strip = (rows, mat) => { const v = [], uv = [], ru = [], ix = [], W = rows(0).length; for (let i = 0; i <= N; i++) { rows(i % N).forEach(([off, y], k) => { v.push(PX[i % N] - TZ[i % N] * off, y, PZ[i % N] + TX[i % N] * off); uv.push(k / (W - 1), i * 50 / N); ru.push(RUSAK[i % N]); }); if (i < N) for (let k = 0; k < W - 1; k++) { const a = i * W + k; ix.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aRu', new THREE.Float32BufferAttribute(ru, 1)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); return m; };
  const jalan = strip(i => [[HW, PY[i]], [HW / 3, PY[i]], [-HW / 3, PY[i]], [-HW, PY[i]]].map(([a, b]) => [-a, b]), std(0xffffff, { map: tex, side: THREE.DoubleSide }, {
    vhead: 'attribute float aRu;varying float vRu;\n', vert: 'vRu=aRu;', fhead: `varying float vRu;uniform sampler2D tR;uniform mat4 uRM;uniform float uRef;uniform vec4 uPN;
    vec2 riak(vec2 p){vec2 o=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.1:3.3)+float(k)*5.3,i=floor(q),f=fract(q)-.5;float h=h21(i+float(k)*9.),t=fract(uT*(1.1+.5*h)+h*7.);vec2 d=f-(vec2(h21(i+3.),h21(i+8.))-.5)*.5;float r=length(d),w=(r-t*.45)*42.;o+=d/max(r,.01)*sin(w)*exp(-w*w*.045)*(1.-t);}return o;}\n`,
    surf: `vec2 rw=vW.xz;lay(rw/2.1,3.);float ra=uRain;
      float gn=vn(rw*.13)*.52+vn(rw*.41+4.)*.3+vn(rw*1.7)*.12+(gB.b-.5)*.12,lat=abs(vUv.x-.5)*2.;gn+=.1*smoothstep(.75,.98,lat)+vRu*.09;
      float gen=smoothstep(.505,.6,gn)*mix(.35,1.,ra),basah=uDay>.5?ra*1.7*smoothstep(.36,.6,gn):mix(.5,1.,ra);
      diffuseColor.rgb*=gA.rgb*1.75;diffuseColor.rgb*=1.-gB.a*(.25+.6*vRu)*uPBR;diffuseColor.rgb*=mix(1.,.36,basah*(.75+.25*gen));
      float kas=mix(gA.a,mix(.3,.52,smoothstep(.3,.8,gA.a))+.1*vn(rw*.8),basah);sR=mix(kas,.035,gen);
      vec2 nk=sN.xy;sN.xy=nk*(1.-gen)*(.55+.7*vRu)+riak(rw)*gen*.35*ra*(1.-uDay);vec3 vv=normalize(cameraPosition-vW);`,
    post: `{float cs=clamp(vv.y,0.,1.),F=.02+.98*pow(1.-cs,5.),ro=mix(smoothstep(.25,.85,kas),.0,gen);vec4 rc=uRM*vec4(vW,1.);vec2 c=rc.xy/rc.w+nk*(1.-gen)*.016+sN.xy*gen*.05;vec3 s=vec3(0.);float ws=0.;
      float ld=mix(.4,4.2,ro);for(int j=-3;j<=3;j++){float y=float(j)/3.,w=1.-.7*abs(y);s+=textureLod(tR,c+vec2(0.,y*mix(.003,.075,ro)),ld).rgb*w;ws+=w;}s/=ws;
      float ok=smoothstep(1.6,.25,abs(dot(uPN.xyz,vW)+uPN.w));vec3 sk=mix(vec3(.05,.045,.05),uHz*.8,uDay);s=mix(sk,min(s,vec3(9.)),ok*uRef);totalEmissiveRadiance+=s*mix(.13+.6*F,.34+.66*F,gen)*mix(mix(.35,.05,uDay),1.,basah);}` }));
  GFX.noMirror.push(jalan);
  const beton = std(0xa59b8d, { side: THREE.DoubleSide }, { surf: 'lay(vW.xz/1.4+vW.y*.7,5.);diffuseColor.rgb*=gA.rgb*1.5;sR*=.7;' });
  for (const s of [-1, 1]) strip(i => fly(i) ? [[s * 10.95, PY[i] - 1.3], [s * 10.95, PY[i] + .05], [s * HW, PY[i] + .02], [s * HW, PY[i] - 1.3]] : [[s * (FRONT + 1.5), -.3], [s * (FRONT + 1.5), PY[i] + .05], [s * HW, PY[i] + .02], [s * HW, PY[i] - .3]], beton);
  const tanah = new THREE.Mesh(new THREE.PlaneGeometry(3200, 3200, 80, 80).rotateX(-Math.PI / 2), std(0x9a8d72, { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 8 }, /* dipecah: segitiga raksasa kehabisan presisi depth dan menutupi jalan */ { surf: 'lay(vW.xz/4.,3.);diffuseColor.rgb*=gA.rgb*1.5;sR*=.75;' })); GFX.noMirror.push(tanah); tanah.position.y = -.12; tanah.receiveShadow = true; scene.add(tanah);
  const rumput = new THREE.Mesh(new THREE.CircleGeometry(165, 40).rotateX(-Math.PI / 2), std(0x84994f, { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }, { surf: 'lay(vW.xz/2.,11.);diffuseColor.rgb*=gA.rgb*1.6;' })); GFX.noMirror.push(rumput); rumput.position.set(-185, -.06, -10); rumput.receiveShadow = true; scene.add(rumput);
}

// ---------- suasana: siang dan sore habis hujan, atau malam hujan ----------
const SUASANA = {
  siang: { day: 1, haze: [.6, .74, .92], zen: [.075, .2, .56], fog: [50, 560], hemi: [.62, .8, 1.1, .46, .41, .36, .5], sun: [1, .91, .76, 1.75], dir: [.62, .62, -.48], cl: [.47, 1.25, 1.24, 1.22], cs: [.42, .48, .58], w: [1.03, 1, .95, 1.02] },
  sore: { day: 1, haze: [1, .74, .47], zen: [.17, .3, .6], fog: [25, 430], hemi: [.62, .72, .95, .5, .38, .28, .42], sun: [1, .7, .38, 2.1], dir: [.72, .3, -.62], cl: [.46, 1.35, 1.02, .74], cs: [.5, .42, .45], w: [1.07, 1, .88, 1] },
  malam: { day: 0, haze: [.118, .069, .035], zen: [.1, .25, .6], fog: [14, isTouch ? 250 : 310], hemi: [.3, .42, .72, .26, .17, .1, .3], sun: [1, .9, .75, 0], dir: [.6, .6, -.5], cl: [.5, 1, 1, 1], cs: [0, 0, 0], w: [1, 1, 1, 1.35] }
};
const envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { ...sky.material.uniforms, uEnv: { value: 1 } }, vertexShader: sky.material.vertexShader, fragmentShader: sky.material.fragmentShader });
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), envMat));
let envCam = null, suasana = '';
function setSuasana(k) {
  if (!SUASANA[k]) k = 'siang'; suasana = k; const s = SUASANA[k], U = GFX.U, su = sky.material.uniforms; store.set('suasana', k);
  HAZE.setRGB(...s.haze); U.uHz.value.copy(HAZE); U.uZen.value.setRGB(...s.zen); scene.fog.color.copy(HAZE); [scene.fog.near, scene.fog.far] = s.fog; U.uDay.value = s.day; U.uSun.value.set(...s.dir).normalize(); U.uSunC.value.setRGB(...s.sun);
  hemi.color.setRGB(...s.hemi); hemi.groundColor.setRGB(...s.hemi.slice(3)); hemi.intensity = s.hemi[6]; GFX.sun.color.setRGB(...s.sun); GFX.sun.intensity = s.sun[3]; GFX.sun.visible = !!s.day; bulan.visible = !s.day; GFX.spots.forEach(l => l.visible = !s.day);
  su.uCl.value.set(...s.cl); su.uCs.value.setRGB(...s.cs); GFX.grade.set(...s.w);
  if (s.day) { if (!envCam) envCam = new THREE.CubeCamera(.1, 50, new THREE.WebGLCubeRenderTarget(256, { type: GFX.HT, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })); envCam.update(renderer, envScene); }
  for (const m of [MODEL.bahan, MATS.paint, MATS.metal]) { m.userData.malam = m.userData.malam || m.envMap; m.envMap = s.day ? envCam.renderTarget.texture : m.userData.malam; m.envMapIntensity = s.day ? 1 : 1.5; }
}

// ---------- motor dan pembalap ----------
const envMap = (() => {
  const face = k => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 64);
    if (k === 'up') { g.fillStyle = '#1a2336'; } else if (k === 'dn') { g.fillStyle = '#0d0d12'; } else { [[0, '#0a1222'], [.3, '#1a1c2a'], [.4, '#c98a48'], [.44, '#3a2a22'], [.5, '#8a5a34'], [.54, '#1c1a1e'], [1, '#0c0c12']].forEach(a => q.addColorStop(...a)); g.fillStyle = q; }
    g.fillRect(0, 0, 64, 64); return c; };
  const t = new THREE.CubeTexture(['s', 's', 'up', 'dn', 's', 's'].map(face)); t.needsUpdate = true; return t;
})();
const kulit = (L, sc, extra = '') => ({ surf: `lay(boxUV()/${sc.toFixed(2)}+.37,${L}.);diffuseColor.rgb*=gA.rgb*2.;${extra}` });
const MATS = {
  paint: std(0xffffff, { vertexColors: true, envMap, envMapIntensity: 1.5 }, kulit(4, .62, 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42),gB.a*.7*uPBR);sM=.25;sR=mix(sR*.75,.5,gB.a);')),
  matte: std(0xffffff, { vertexColors: true }, kulit(9, .22, 'sR*=.85;')),
  metal: std(0xffffff, { vertexColors: true, envMap, envMapIntensity: 1.6 }, kulit(4, .4, 'sM=.85;sR+=.08;')),
  glow: dress(new THREE.MeshBasicMaterial({ vertexColors: true }), { surf: 'diffuseColor.rgb*=4.;sG=1.;' })
};
const kf = a => t => { if (t <= a[0][0]) return a[0][1]; for (let i = 1; i < a.length; i++) if (t <= a[i][0]) { const s = (1 - Math.cos((t - a[i - 1][0]) / (a[i][0] - a[i - 1][0]) * Math.PI)) / 2; return lerp(a[i - 1][1], a[i][1], s); } return a[a.length - 1][1]; };
// bodi mulus: penampang superelips yang ditarik sepanjang z
function loft(z0, z1, top, bot, wid, n = 2.4) {
  const S = 20, M = 18, p = [], ix = [], T = kf(top), B = kf(bot), W = kf(wid), pw = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let s = 0; s <= S; s++) { const t = .5 - .5 * Math.cos(s / S * Math.PI), m = (T(t) + B(t)) / 2, h = (T(t) - B(t)) / 2; for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2; p.push(W(t) * pw(Math.cos(a), 2 / n), m + h * pw(Math.sin(a), 2 / n), lerp(z0, z1, t)); } }
  for (let s = 0; s < S; s++) for (let k = 0; k < M; k++) { const a = s * M + k, b = s * M + (k + 1) % M; ix.push(a, b, a + M, b, b + M, a + M); }
  for (const [s, f] of [[0, 1], [S, 0]]) for (let k = 1; k < M - 1; k++) f ? ix.push(s * M, s * M + k + 1, s * M + k) : ix.push(s * M, s * M + k, s * M + k + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
class Kit { // kumpulkan bagian lalu gabung per bahan, supaya satu motor hanya beberapa draw call
  constructor() { this.b = {}; }
  add(mat, color, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) { return this.mx(mat, color, geo, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz))); }
  mx(mat, color, geo, m) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(m); const b = this.b[mat] || (this.b[mat] = { p: [], n: [], c: [] }), P = g.attributes.position.array, Nn = g.attributes.normal.array; C1.set(color);
    for (let i = 0; i < P.length; i += 3) { b.p.push(P[i], P[i + 1], P[i + 2]); b.n.push(Nn[i], Nn[i + 1], Nn[i + 2]); b.c.push(C1.r, C1.g, C1.b); } return this;
  }
  limb(mat, color, a, b, r1, r2 = r1, cap = true) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    this.mx(mat, color, new THREE.CylinderGeometry(r2, r1, L, 10), new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)));
    if (cap) this.add(mat, color, new THREE.SphereGeometry(r2, 10, 8), ...b); return this;
  }
  mesh() { const G = new THREE.Group(); for (const k in this.b) { const b = this.b[k], g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(b.c, 3)); const m = new THREE.Mesh(g, MATS[k]); m.castShadow = true; G.add(m); } return G; }
}
const BIKES = [
  { id: 'bebek', name: 'Bebek Betawi', tag: 'Irit dan lincah, teman setia ke mana saja.', color: 0xd42a20, vmax: 48, accel: 11.5, grip: 8.6, off: .66, steer: 2.25, stats: [72, 78, 80] },
  { id: 'matic', name: 'Matik Kemang', tag: 'Tarikan awal paling galak, tinggal gas.', color: 0x1f6fd1, vmax: 47, accel: 13.2, grip: 8.2, off: .62, steer: 2.15, stats: [68, 94, 76] },
  { id: 'sport', name: 'Sport Sudirman', tag: 'Raja jalan lurus dengan fairing penuh.', color: 0x0fa36b, vmax: 55, accel: 12.2, grip: 9.4, off: .5, steer: 1.9, stats: [98, 84, 88] },
  { id: 'naked', name: 'Naked Senopati', tag: 'Seimbang dan paling lengket di tikungan.', color: 0xf07d12, vmax: 52, accel: 12.4, grip: 10, off: .56, steer: 2.05, stats: [88, 86, 96] },
  { id: 'trail', name: 'Trail Ciliwung', tag: 'Paling tenang kalau terpaksa naik trotoar.', color: 0xf2c417, vmax: 49, accel: 12, grip: 7.4, off: .88, steer: 2.2, stats: [76, 82, 66] },
  { id: 'vespa', name: 'Skuter Kota Tua', tag: 'Klasik 1970-an, gampang diajak drift.', color: 0x7cc3b0, vmax: 47, accel: 11.2, grip: 6.6, off: .64, steer: 2.3, stats: [68, 74, 56] },
  { id: 'retro', name: 'Retro Menteng', tag: 'Manis dan ringan, belok sempit pun gampang.', color: 0xe6dfcc, light: 0x4a2c20, vmax: 46.5, accel: 12.4, grip: 9, off: .62, steer: 2.35, stats: [66, 86, 86] },
  { id: 'maxi', name: 'Maxi Kuningan', tag: 'Badan besar, stabil di kecepatan tinggi.', color: 0x24408c, vmax: 51, accel: 12.6, grip: 8.8, off: .58, steer: 1.95, stats: [84, 88, 82] },
  { id: 'racer', name: 'Racer Cikini', tag: 'Cafe racer rakitan sendiri, kencang tapi galak.', color: 0x1d3a2c, vmax: 53, accel: 11.8, grip: 8, off: .55, steer: 2.05, stats: [92, 80, 74] },
  { id: 'listrik', name: 'Listrik Thamrin', tag: 'Senyap, torsi langsung penuh dari diam.', color: 0xeef2f4, vmax: 46, accel: 14, grip: 8.7, off: .56, steer: 2.15, stats: [64, 100, 82] }
];
const ALIAS = { retro: 'matic', maxi: 'matic', listrik: 'matic', racer: 'naked' }, JARIRODA = { retro: .25, maxi: .285, listrik: .255 }; // model kasar memakai bentuk terdekat
function wheel(r, trail, classic) {
  const k = new Kit(), w = trail ? .055 : .062; k.add('matte', 0x17171a, new THREE.TorusGeometry(r - w, w, 9, 26), 0, 0, 0, 0, Math.PI / 2);
  if (trail) for (let i = 0; i < 22; i++) { const a = i / 22 * 6.283; k.add('matte', 0x17171a, new THREE.BoxGeometry(.1, .035, .035), 0, Math.cos(a) * r, Math.sin(a) * r, a); }
  k.add('metal', classic ? 0xe2e2dc : trail ? 0xc9ccd0 : 0x3a3a40, new THREE.TorusGeometry(r - w * 1.9, .022, 6, 26), 0, 0, 0, 0, Math.PI / 2);
  k.add('metal', 0x9a9a9e, new THREE.CylinderGeometry(.05, .05, .14, 10), 0, 0, 0, 0, 0, Math.PI / 2);
  k.add('metal', 0xb9bcc0, new THREE.TorusGeometry(r * .42, .02, 4, 20), .07, 0, 0, 0, Math.PI / 2);
  const n = trail ? 14 : 5; for (let i = 0; i < n; i++) k.add('metal', trail ? 0xc9ccd0 : 0x4a4a50, new THREE.BoxGeometry(trail ? .008 : .035, r * .74, trail ? .008 : .05), 0, Math.cos(i / n * 6.283) * r * .4, Math.sin(i / n * 6.283) * r * .4, i / n * 6.283);
  return k.mesh();
}
function numberTex(n, fg, bg) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = bg; g.beginPath(); g.arc(64, 64, 60, 0, 7); g.fill(); g.fillStyle = fg; g.font = "700 78px 'Arial Black',Impact,sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 64, 69, 104); return new THREE.CanvasTexture(c); }
function plateTex(n) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#111'; g.lineWidth = 5; g.strokeRect(3, 3, 122, 58); g.fillStyle = '#111'; g.font = '700 34px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`B 0${n} JK`, 64, 34, 112); return new THREE.CanvasTexture(c); }
const blobMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(12,10,14,.75)'); q.addColorStop(.5, 'rgba(12,10,14,.4)'); q.addColorStop(1, 'rgba(12,10,14,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return airy(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) })); })();
const blobGeo = new THREE.PlaneGeometry(.85, 2.3).rotateX(-Math.PI / 2);
function makeBike(b, who) {
  const t = ALIAS[b.id] || b.id, c = b.color, dark = 0x202024, k = new Kit(), scoot = t === 'matic' || t === 'vespa', small = scoot, r = JARIRODA[b.id] || (t === 'vespa' ? .24 : t === 'matic' ? .26 : t === 'trail' ? .33 : .3);
  const lift = t === 'trail' ? .1 : 0, fz = .68, rz = -.6, box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ball = (a, n = 12) => new THREE.SphereGeometry(a, n, 9);
  const seatY = (t === 'sport' ? .82 : t === 'vespa' ? .8 : .8) + lift, hb = t === 'sport' ? .92 : 1.03 + lift, light = C1.clone().set(c).offsetHSL(0, -.05, .16).getHex();
  // garpu, setang, spion, lampu, pelat, knalpot
  for (const s of [-1, 1]) {
    k.limb('metal', 0xb8bcc0, [s * .095, r, fz], [s * .095, hb - .14, .42], .024, .03); k.limb('matte', dark, [s * .06, hb - .03, .4], [s * .37, hb + .02, .31], .017); k.limb('matte', 0x111113, [s * .27, hb + .01, .335], [s * .39, hb + .02, .305], .026);
    if (t !== 'sport') { k.limb('metal', 0x99999d, [s * .24, hb, .35], [s * .33, hb + .2, .4], .009); k.add('metal', 0x25282c, ball(.062), s * .33, hb + .22, .4, 0, 0, 0, 1.2, .85, .35); }
    k.limb('metal', 0x77797e, [s * .1, r, rz], [s * .1, .42 + lift, -.05], .03, .026);
    k.limb('metal', s > 0 ? 0xd43a2a : 0xd43a2a, [s * .14, r + .1, rz + .03], [s * .14, seatY - .14, rz + .14], .032);
  }
  k.limb('metal', 0x8e8a86, [-.12, .3, .08], [-.15, r + (t === 'trail' ? .3 : .02), -.38], .025, .03).limb('metal', t === 'vespa' ? 0xc9c9c4 : 0x55575c, [-.17, r + (t === 'trail' ? .3 : .02), -.36], [-.19, r + (t === 'sport' ? .28 : t === 'trail' ? .42 : .1), -.86], .05, .062, false);
  if (!scoot) { k.add('metal', 0x6c6f74, box(.24, .24, .34), 0, .4, .06); for (let i = 0; i < 5; i++) k.add('metal', 0x8d9095, box(.27, .014, .24), 0, .53 + i * .034, .16, -.35); k.add('metal', 0x4c4f54, new THREE.CylinderGeometry(.1, .1, .3, 14), 0, .38, -.02, 0, 0, Math.PI / 2); }
  const tz = t === 'sport' ? -.86 : -.84, ty = seatY + (t === 'sport' ? .12 : -.06);
  k.add('glow', 0xff2a1c, box(.2, .06, .03), 0, ty, tz - .02); k.limb('matte', dark, [0, ty - .04, tz + .1], [0, ty - .24, tz - .06], .03, .03, false);
  for (const s of [-1, 1]) k.add('paint', 0xff9a1a, ball(.028, 8), s * .16, ty - .06, tz);
  const fender = (z, y, rad, w, a0, a1, col) => { for (let i = 0; i < 9; i++) { const a = lerp(a0, a1, i / 8); k.add('paint', col, box(w, .03, rad * Math.abs(a1 - a0) / 8 + .03), 0, y + Math.cos(a) * rad, z + Math.sin(a) * rad, a); } };
  if (t !== 'trail') { fender(fz, r, r + .05, .15, -1.1, .75, t === 'naked' ? dark : c); fender(rz, r, r + .055, .15, -1.3, .1, dark); } else { k.add('paint', c, loft(.3, 1.12, [[0, .86], [.4, .87], [1, .76]], [[0, .82], [.4, .835], [1, .75]], [[0, .06], [.4, .11], [1, .04]])); }
  const lamp = (y, z, rad) => { k.add('metal', 0xc9ccd0, ball(rad * 1.15), 0, y, z - .03, 0, 0, 0, 1, 1, .8); k.add('glow', 0xfff3cf, ball(rad), 0, y, z + .02, 0, 0, 0, 1, 1, .7); };
  if (t === 'sport') {
    k.add('paint', c, loft(-.28, .8, [[0, .5], [.3, .82], [.62, .98], [.85, .92], [1, .72]], [[0, .3], [.4, .26], [.7, .42], [1, .66]], [[0, .13], [.35, .23], [.7, .2], [1, .05]], 2.6));
    k.add('paint', light, loft(-.12, .5, [[0, .84], [.4, 1.0], [1, .93]], [[0, .74], [1, .8]], [[0, .1], [.5, .17], [1, .1]]));
    k.add('paint', c, loft(-.92, -.1, [[0, 1.0], [.3, .97], [1, .82]], [[0, .93], [.4, .76], [1, .62]], [[0, .05], [.5, .14], [1, .15]]));
    k.add('metal', 0x23343f, loft(.34, .7, [[0, 1.14], [.5, 1.09], [1, .92]], [[0, .92], [1, .88]], [[0, .13], [1, .06]])); for (const s of [-1, 1]) k.add('glow', 0xfff3cf, box(.1, .035, .05), s * .08, .8, .74, 0, s * .4, s * .25);
    k.add('matte', dark, box(.24, .05, .36), 0, .88, -.36, .1); k.add('paint', 0xf4f1e8, box(.462, .05, .3), 0, .56, .14, -.25);
  } else if (t === 'naked' || t === 'trail') {
    k.add('paint', c, loft(-.14, .42, [[0, .82 + lift], [.45, 1.0 + lift], [1, .9 + lift]], [[0, .72 + lift], [.5, .66 + lift], [1, .74 + lift]], [[0, .09], [.5, t === 'trail' ? .13 : .2], [1, .1]], 2.6));
    k.add('matte', dark, loft(-.8, -.08, [[0, .9 + lift], [.5, .84 + lift], [1, .85 + lift]], [[0, .8 + lift], [1, .74 + lift]], [[0, .08], [.5, .14], [1, .1]]));
    k.add('paint', c, loft(-.9, -.36, [[0, .88 + lift], [1, .8 + lift]], [[0, .8 + lift], [1, .68 + lift]], [[0, .04], [1, .14]])); k.limb('matte', 0x33343a, [0, .86 + lift, .38], [0, .36, .28], .035).limb('matte', 0x33343a, [0, .74 + lift, -.1], [0, .34, -.14], .035);
    for (const s of [-1, 1]) k.add('paint', t === 'trail' ? 0xf4f1e8 : light, box(.03, .2, .3), s * .17, .7 + lift, .26, .35, s * -.25);
    if (t === 'trail') { k.add('paint', c, box(.2, .24, .05), 0, .98, .52, -.3); k.add('glow', 0xfff3cf, box(.13, .1, .03), 0, .96, .555, -.3); } else lamp(.88, .54, .09);
  } else if (t === 'bebek') {
    k.add('paint', c, loft(-.86, .02, [[0, .78], [.5, .76], [1, .62]], [[0, .66], [.5, .46], [1, .42]], [[0, .05], [.4, .16], [1, .09]])); k.limb('paint', c, [0, .5, -.05], [0, .86, .38], .07, .075);
    for (const s of [-1, 1]) k.add('paint', s ? c : c, loft(-.22, .22, [[0, .06], [1, .14]], [[0, -.26], [1, -.18]], [[0, .02], [.5, .035], [1, .02]]), s * .16, .66, .4, -.3, s * -.2, 0);
    k.add('paint', 0xf4f1e8, box(.33, .05, .44), 0, .6, -.42, .05); k.add('matte', dark, loft(-.82, .02, [[0, .87], [.5, .81], [1, .8]], [[0, .76], [1, .7]], [[0, .1], [.5, .15], [1, .1]]));
    k.add('paint', c, loft(.24, .52, [[0, 1.06], [.6, 1.1], [1, .98]], [[0, .96], [1, .92]], [[0, .12], [.6, .16], [1, .09]])); lamp(1.01, .5, .072);
  } else {
    const v = t === 'vespa';
    k.add('paint', c, loft(-.9, -.02, [[0, .62], [.25, .77], [1, .74]], [[0, .46], [.3, v ? .34 : .44], [1, .3]], [[0, .08], [.4, v ? .25 : .19], [1, .12]], v ? 2.2 : 2.8)); k.add('matte', 0x2c2c30, box(.3, .06, .46), 0, .33, .16);
    k.add('paint', c, loft(-.04, .04, [[0, .35], [1, .35]], [[0, -.35], [1, -.35]], [[0, .22], [1, .22]], 3), 0, .64, .43, -.28); k.add('paint', v ? c : light, loft(.36, .6, [[0, .92], [1, .8]], [[0, .5], [1, .56]], [[0, .15], [1, .07]]));
    k.add('matte', v ? 0x6b3d22 : dark, loft(-.8, .02, [[0, .85], [.5, .82], [1, .84]], [[0, .74], [1, .72]], [[0, .1], [.5, .16], [1, .1]])); k.add('paint', c, loft(.22, .5, [[0, 1.08], [.6, 1.12], [1, 1.02]], [[0, .97], [1, .95]], [[0, .13], [.6, .16], [1, .09]])); lamp(1.04, .48, v ? .085 : .07);
    if (v) { k.add('metal', 0xd8d8d2, box(.47, .02, .03), 0, .37, .42); k.add('metal', 0xd8d8d2, new THREE.TorusGeometry(.17, .013, 6, 20, 3.2), 0, .72, -.82, 0, 0, 0); }
  }
  // pembalap
  const R = new Kit(), jk = who.color, cel = who.celana, crouch = t === 'sport' ? .55 : t === 'naked' ? .3 : .12, hip = [0, seatY + .1, -.3], neck = [0, seatY + .1 + .54 * Math.cos(crouch), -.3 + .54 * Math.sin(crouch) + .04];
  const ax = V1.set(0, neck[1] - hip[1], neck[2] - hip[2]).normalize(), pitch = Math.atan2(ax.y, ax.z);
  R.add('matte', jk, loft(-.08, .56, [[0, .11], [.3, .11], [.75, .14], [1, .05]], [[0, -.1], [.5, -.11], [1, -.05]], [[0, .15], [.3, .155], [.78, .215], [1, .07]], 2.3), ...hip, -pitch);
  R.add('matte', 0xf4f1e8, new THREE.TorusGeometry(.165, .02, 6, 18), 0, lerp(hip[1], neck[1], .3), lerp(hip[2], neck[2], .3), Math.PI / 2 - pitch + Math.PI, 0, 0, 1, .72, 1.4);
  for (const s of [-1, 1]) {
    const sh = [s * .2, neck[1] - .06, neck[2] - .02], hand = [s * .33, hb + .035, .31], el = [s * .36, (sh[1] + hand[1]) / 2 - .07, (sh[2] + hand[2]) / 2 - .06];
    R.add('matte', jk, ball(.078), ...sh).limb('matte', jk, sh, el, .068, .056).limb('matte', jk, el, hand, .054, .038).add('matte', 0x1b1b1e, ball(.05), ...hand);
    const kn = scoot ? [s * .16, seatY - .02, .2] : [s * .22, seatY - .06, .14], ft = scoot ? [s * .13, .42, .2] : [s * .19, .36 + lift, -.08];
    R.add('matte', cel, ball(.1), s * .09, hip[1] - .02, hip[2]).limb('matte', cel, [s * .1, hip[1] - .02, hip[2]], kn, .095, .066).limb('matte', cel, kn, ft, .064, .045).add('matte', 0xf0ede4, box(.085, .075, .24), ft[0], ft[1] - .05, ft[2] + .05);
  }
  const hx = [0, neck[1] + .17, neck[2] + .06]; R.limb('matte', 0x9c6844, neck, hx, .05, .05, false).add('paint', who.helm, ball(.155, 18), ...hx, 0, 0, 0, .95, 1.02, 1.12);
  R.add('metal', 0x1c2430, new THREE.SphereGeometry(.16, 16, 8, Math.PI * .12, Math.PI * .76, Math.PI * .33, Math.PI * .24), ...hx, 0, 0, 0, .97, 1.02, 1.13).add('paint', 0xf4f1e8, new THREE.TorusGeometry(.152, .012, 5, 22, Math.PI), ...hx, 0, Math.PI / 2, 0, 1.12, 1.05, 1);
  const root = new THREE.Group(), lean = new THREE.Group(), body = k.mesh(), rider = R.mesh(); root.add(lean); lean.add(body); lean.add(rider);
  const mid = [0, lerp(hip[1], neck[1], .66), lerp(hip[2], neck[2], .66)], no = new THREE.Mesh(new THREE.PlaneGeometry(.23, .23), std(0xffffff, { map: numberTex(who.no, '#111', '#fff'), alphaTest: .5, side: THREE.DoubleSide }, {}));
  no.position.set(0, mid[1] + ax.z * .152, mid[2] - ax.y * .152); no.rotation.order = 'YXZ'; no.rotation.set(-(Math.PI / 2 - pitch), Math.PI, 0); rider.add(no);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.24, .12), std(0xffffff, { map: plateTex(who.no) }, { surf: 'totalEmissiveRadiance+=diffuseColor.rgb*.12;' })); pl.position.set(0, ty - .19, tz - .09); pl.rotation.y = Math.PI; body.add(pl);
  const wf = wheel(r, t === 'trail', t === 'vespa'), wr = wheel(r, t === 'trail', t === 'vespa'); wf.position.set(0, r, fz); wr.position.set(0, r, rz); wf.rotation.order = 'YXZ'; lean.add(wf, wr);
  const sh = new THREE.Mesh(blobGeo, blobMat); sh.position.y = .035; root.add(sh); GFX.noMirror.push(sh); for (const z of [.68, -.6]) { const s2 = new THREE.Mesh(blobGeo, blobMat); s2.scale.set(.34, 1, .24); s2.position.set(0, .04, z); root.add(s2); GFX.noMirror.push(s2); } // bayangan kontak
  root.userData = { id: b.id, cat: c, who, lean, rider, wf, wr, r, l: 0, p: 0 }; return root;
}
// ---------- model detail: dirakit bertahap di sela frame, lalu menggantikan model kasar saat dekat ----------
const PUNGGUNG = { 1: 'GASPOL', 21: 'SANTUY', 8: 'NGEBUT', 45: 'PULANG YUK', 17: 'AWAS, NYALIP', 99: 'LUPA REM' }, hantu = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), HDG = {}, tugas = [];
const kanvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c), go = () => { const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; fn(g); t.needsUpdate = true; }; t.anisotropy = 8; go(); if (document.fonts) document.fonts.load("78px 'Lilita One'").then(go).catch(() => {}); return t; };
const gelap = c => { C1.set(c); return C1.r * .3 + C1.g * .59 + C1.b * .11 < .55; };
function pasang(m) { // tempelkan versi detail ke satu motor
  const u = m.userData, g = HDG[u.id], w = u.who; if (!g || u.hd) return; u.lo = []; u.lean.traverse(o => { if (o.isMesh) u.lo.push([o, o.material]); }); u.hd = [];
  const add = (to, geo, mat = MODEL.bahan) => { const o = new THREE.Mesh(geo, mat); to.add(o); u.hd.push(o); return o; }, S = MODEL.SLOT, ink = gelap(w.color) ? '#fff6e0' : '#15151a';
  add(u.lean, MODEL.warnai(g.body, { [S.warna]: u.cat, [S.terang]: BIKES.find(x => x.id === u.id).light || C1.set(u.cat).offsetHSL(.01, 0, .12).getHex() })); add(u.wf, g.wf); add(u.wr, g.wr); add(u.rider, g.rider);
  const kp = u.kepala = new THREE.Group(); kp.position.set(...g.hd); kp.rotation.order = 'YXZ'; u.rider.add(kp); add(kp, g.kepala); add(kp, g.wajah, g.muka); u.dongak = g.miring;
  if (g.punggung) add(u.rider, g.punggung, std(0xffffff, { map: kanvas(512, 184, c => { c.fillStyle = '#f6f3ea'; c.font = "104px 'Lilita One',Impact,sans-serif"; c.fillText(TOKOH[u.id].punggung, 256, 96, 490); }), alphaTest: .45, side: THREE.DoubleSide }, { surf: 'sR=.45;' }));
  const p = add(u.lean, new THREE.PlaneGeometry(.215, .108), std(0xffffff, { map: kanvas(512, 256, c => { c.fillStyle = '#f4f3ee'; c.fillRect(0, 0, 512, 256); c.strokeStyle = '#111'; c.lineWidth = 10; c.strokeRect(12, 12, 488, 232); c.fillStyle = '#111'; c.font = '700 116px Arial'; c.fillText(`B ${2700 + w.no} JKT`, 256, 108, 440); c.font = '700 44px Arial'; c.fillText('09 · 29', 256, 206); }) }, { surf: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.62)*.16;sR=.3;' })); p.position.set(0, g.ty - .19, g.tz - .0665); p.rotation.set(-.08, Math.PI, 0, 'YXZ'); u.dekat = null;
}
const kasar = () => (isTouch ? [P.mesh] : []).concat(AIs.map(a => a.mesh)); // di pantulan yang buram cukup model kasar
function lod(m, dekat) { const u = m.userData; if (!u.hd || u.dekat === dekat) return; u.dekat = dekat; for (const o of u.hd) o.visible = dekat; for (const [o, mt] of u.lo) o.material = dekat ? hantu : mt; } // model kasar tetap ada sebagai pembuat bayangan
const RPROP0 = isTouch ? 15 : 36, NPROP = { orang: isTouch ? 14 : 46, sorak: isTouch ? 8 : 30, payung: isTouch ? 6 : 16, parkir: isTouch ? 3 : 10, bajaj: isTouch ? 2 : 5, angkot: isTouch ? 2 : 4 }, PMESH = {}; let propT = 0;
function* rakitMotor(id) { const b = BIKES.find(x => x.id === id), g = {}; yield* rakitTokoh(id, g); g.muka = wajahMat(TOKOH[id]); yield; yield* MODEL.motor(id, false, g); HDG[id] = g; for (const m of Object.values(cache)) if (m.userData.id === id) pasang(m); }
function* rakitProp() {
  const mk = (t, g) => { const m = PMESH[t] = MODEL.massal(g, NPROP[t]); scene.add(m); };
  mk('orang', MODEL.orang(0)); yield; mk('sorak', MODEL.orang(1)); yield; mk('payung', MODEL.orang(2)); yield; mk('bajaj', MODEL.bajaj()); yield; mk('angkot', MODEL.angkot()); yield;
  const g = {}; for (const _ of MODEL.motor('bebek', true, g, isTouch ? .034 : .024));  mk('parkir', MODEL.gabung([[g.body, 0, 0], [g.wf, g.r, .68], [g.wr, g.r, -.6]])); PMESH.siap = true;
}
let propAntre = false; // yang dirakit hanya motor yang akan tampil: pilihan pemain dulu, lalu kelima lawannya
function antre() { for (const i of [P.bike.id, ...AIs.map(a => a.bike.id)]) if (!HDG[i] && !tugas.some(g => g.id === i)) tugas.push(Object.assign(rakitMotor(i), { id: i })); if (!propAntre) { propAntre = true; tugas.splice(1, 0, rakitProp()); } }
function kerjakan(ms) {
  const t0 = performance.now(), belum = !HDG[P.bike.id], menu = S.mode === 'menu', k = belum ? tugas.findIndex(g => g.id === P.bike.id) : -1; if (k > 0) tugas.unshift(tugas.splice(k, 1)[0]); if (belum && menu) ms = Math.max(ms, 250); /* motor pilihan didahulukan */ while (tugas.length && performance.now() - t0 < ms) if (tugas[0].next().done) tugas.shift();
  P.mesh.visible = !menu || !!HDG[P.bike.id]; $('rakit').hidden = P.mesh.visible; return tugas.length;
}
function tataProp() { // pilih benda pinggir jalan terdekat untuk digambar detail; jaraknya memendek saat perangkat kewalahan
  const RPROP = RPROP0 * (LV.i >= 4 ? .5 : 1);
  for (const m of [P.mesh, ...AIs.map(a => a.mesh)]) lod(m, m === P.mesh || Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z) < (isTouch ? 16 : 28) * (LV.i >= 4 ? .5 : 1));
  if (!PMESH.siap || propT-- > 0) return; propT = 5; camera.getWorldDirection(V1); const cl = Math.hypot(V1.x, V1.z) || 1, mj = S.mode === 'menu' ? .45 : .62, cx = P.x + V1.x / cl * RPROP * mj, cz = P.z + V1.z / cl * RPROP * mj, by = {}; let R = RPROP;
  for (const p of PROP) { p.d = Math.hypot(p.x - cx, p.z - cz); if (p.d < R && p.key <= LV.dens + .001) (by[p.t] || (by[p.t] = [])).push(p); } for (const t in by) { by[t].sort((a, b) => a.d - b.d); if (by[t].length > NPROP[t]) R = Math.min(R, by[t][NPROP[t]].d); }
  for (const t in NPROP) { const m = PMESH[t], l = by[t] || []; let c = 0; for (const p of l) { if (p.d >= R || c >= NPROP[t]) break; m.setMatrixAt(c, M1.compose(V1.set(p.x, p.y + (p.y > .3 ? 0 : .16), p.z), Q.setFromEuler(E3.set(0, p.ry, 0)), V2.setScalar(p.k))); p.c1.toArray(m.geometry.attributes.aIn.array, c * 3); p.c2.toArray(m.geometry.attributes.aIn2.array, c * 3); c++; } m.count = c; m.instanceMatrix.needsUpdate = m.geometry.attributes.aIn.needsUpdate = m.geometry.attributes.aIn2.needsUpdate = true; }
  uPr.value.set(cx, cz, uPr.r = R);
}
function animBike(m, v, steer, leanT, pitchT, dt) {
  const u = m.userData; u.wf.rotation.x += v / u.r * dt; u.wr.rotation.x += v / u.r * dt; u.wf.rotation.y = steer * .3 / (1 + Math.abs(v) / 8);
  u.l = lerp(u.l, leanT, Math.min(1, dt * 7)); u.p = lerp(u.p, pitchT, Math.min(1, dt * 5)); u.lean.rotation.set(u.p, 0, u.l); u.rider.rotation.z = u.l * .16; u.rider.position.x = -u.l * .1;
  if (u.kepala) { const mn = S.mode === 'menu' && m === P.mesh, lihat = mn ? clamp(Math.atan2(Math.sin(putarM), Math.cos(putarM)), -.55, .55) * .75 : clamp(steer * .28, -.4, .4); u.ky = lerp(u.ky || 0, lihat + Math.sin(S.t * .6 + u.r * 40) * .035, Math.min(1, dt * 4)); u.kepala.rotation.set((u.dongak || 0) * -1 + .02 + Math.sin(S.t * .9 + u.r * 70) * .012, u.ky, -u.l * .45); }
}

// ---------- suara ----------
const audio = {
  ctx: null, muted: store.get('muted', false),
  init() {
    if (this.ctx) return void this.ctx.resume();
    try {
      const C = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), gain = v => { const g = C.createGain(); g.gain.value = v; return g; };
      this.master = gain(this.muted ? 0 : .9); this.master.connect(C.destination);
      this.o1 = C.createOscillator(); this.o1.type = 'sawtooth'; this.o2 = C.createOscillator(); this.o2.type = 'square'; const g2 = gain(.45);
      this.f = C.createBiquadFilter(); this.f.Q.value = 4; this.eg = gain(0); this.o1.connect(this.f); this.o2.connect(g2); g2.connect(this.f); this.f.connect(this.eg); this.eg.connect(this.master); this.o1.start(); this.o2.start();
      const buf = C.createBuffer(1, C.sampleRate, C.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = () => { const n = C.createBufferSource(); n.buffer = buf; n.loop = true; n.start(); return n; };
      const bp = C.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 7; this.sg = gain(0); src().connect(bp); bp.connect(this.sg); this.sg.connect(this.master);
      const lp = C.createBiquadFilter(); lp.frequency.value = 700; this.wg = gain(0); src().connect(lp); lp.connect(this.wg); this.wg.connect(this.master);
    } catch (e) { this.ctx = null; }
  },
  update(rpm, thr, skid, wind, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime, f = 62 + rpm * 235, set = (p, v) => p.setTargetAtTime(v, t, .05);
    set(this.o1.frequency, f); set(this.o2.frequency, f * .5); set(this.f.frequency, 420 + rpm * 1900 + thr * 800); set(this.eg.gain, on ? .035 + thr * .035 : 0); set(this.sg.gain, on ? skid * .08 : 0); set(this.wg.gain, on ? wind * .1 : 0);
  },
  toggle() { this.muted = !this.muted; store.set('muted', this.muted); if (this.master) this.master.gain.value = this.muted ? 0 : .9; }
};

// ---------- keadaan permainan ----------
const RIDERS = [['Bimo', 0x1549a8, 0xffd21f, 21], ['Rara', 0xc0307a, 0xf4f1e8, 8], ['Jali', 0x0b8f47, 0xde2318, 45], ['Dewi', 0x6b4fb0, 0x35b0a8, 17], ['Ujang', 0xf28c0f, 0x222634, 99]];
const ME = { color: 0xde2318, helm: 0xffd21f, no: 1 };
const CATPILIHAN = [['Asli', 0], ['Merah', 0xc4201c], ['Biru', 0x1f55b5], ['Hijau', 0x1c7a4c], ['Kuning', 0xeab51e], ['Oranye', 0xe8691a], ['Putih', 0xe9e9e4], ['Hitam', 0x1a1b20]], warnaMotor = id => { const i = store.get('cat-' + id, 0); return CATPILIHAN[i] ? CATPILIHAN[i][1] : 0; };
const DIFF = [{ k: .84, lat: 11.5 }, { k: .93, lat: 14.5 }, { k: 1, lat: 17.5 }];
const sel = { bike: store.get('bike', 0), laps: 3, diff: 1 }; if (!BIKES[sel.bike]) sel.bike = 0;
const S = { mode: 'menu', t: 0, race: 0, cd: 0, cam: 0 };
const P = { bike: BIKES[0], x: 0, z: 0, y: 0, h: 0, vx: 0, vz: 0, vf: 0, steer: 0, idx: 0, prog: 0, lapStart: 0, laps: [], best: null, skill: 0, chain: 0, chainT: 0, finished: false, time: 0, lat: 0, onRoad: true };
const AIs = RIDERS.map(([name, color, helm, no], i) => ({ name, color, helm, no, s: 0, v: 0, off: 0, ph: i * 1.7, l: 0 }));
const tokohDari = (b, no) => { const T = TOKOH[b.id]; return { color: T.baju[0], helm: T.helmWarna, celana: T.celana[0], no, name: T.nama }; };
const cache = {}, meshFor = (b, who, id) => cache[b.id + id] || (cache[b.id + id] = makeBike(b, who), pasang(cache[b.id + id]), cache[b.id + id]);
function setBike(i) {
  for (const m of Object.values(cache)) scene.remove(m);
  P.bike = BIKES[i]; const ct = warnaMotor(P.bike.id), b0 = ct ? { ...P.bike, color: ct } : P.bike; P.mesh = meshFor(b0, tokohDari(P.bike, 1), 'me' + ct); scene.add(P.mesh); const lama = BIKES.slice(0, 6).filter((_, k) => k !== i), rest = i < 6 ? lama : [...BIKES.slice(6).filter(b => b !== BIKES[i]), ...lama.slice(0, 2)]; // lawan untuk enam motor lama persis seperti dulu
  AIs.forEach((a, k) => { a.bike = rest[k]; a.name = TOKOH[a.bike.id].nama; a.color = a.bike.color; a.mesh = meshFor(a.bike, tokohDari(a.bike, a.no), 'ai'); scene.add(a.mesh); }); placeGrid(); antre();
}
function placeGrid() {
  for (let k = 0, ai = 0; k < 6; k++) {
    const back = 3 + (k >> 1) * 3.2 + k % 2 * 1.4, off = k % 2 ? 2.6 : -2.6;
    if (k === 3) { const p = at(-back, off); Object.assign(P, { x: p.x, z: p.z, y: p.y, h: p.h, vx: 0, vz: 0, vf: 0, steer: 0, lat: off, idx: p.i, lastIdx: p.i, prog: -back, onRoad: true }); P.mesh.position.set(p.x, p.y, p.z); P.mesh.rotation.set(0, p.h, 0); }
    else { const a = AIs[ai++]; Object.assign(a, { s: -back, v: 0, off, finished: false, time: 0 }); posAI(a); }
  }
}
const fmt = t => { const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(3).padStart(6, '0')}`; }, num = n => n.toLocaleString('id-ID');
function resetRace() {
  placeGrid(); const d = DIFF[sel.diff]; AIs.forEach((a, i) => { a.skill = d.k * (.95 + i * .018); a.lat = d.lat * (.96 + i * .015); });
  Object.assign(P, { laps: [], skill: 0, chain: 0, chainT: 0, finished: false, time: 0, lapStart: 0, spdT: 0, best: store.get('best-' + P.bike.id, null) });
  Object.assign(S, { race: 0, cd: 3.6, lastCd: 4, mode: 'countdown' }); lastRank = 4; $('chain').classList.remove('on'); $('best').textContent = P.best ? fmt(P.best) : '–'; $('skill').textContent = '0';
}

// ---------- kendali ----------
const keys = {}, KM = { ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Space: 'drift' };
const clearKeys = () => { for (const k in keys) keys[k] = false; };
addEventListener('keydown', e => {
  const live = S.mode === 'race' || S.mode === 'countdown' || S.mode === 'finished';
  if (KM[e.code] && live && $('results').hidden) { keys[KM[e.code]] = true; e.preventDefault(); } if (e.repeat) return;
  if (e.code === 'KeyC') S.cam = (S.cam + 1) % 4; if (e.code === 'KeyM') audio.toggle(); if (e.code === 'KeyR' && S.mode === 'race') respawn();
  if (e.code === 'KeyP' || e.code === 'Escape') S.mode === 'paused' ? resume() : pause();
});
addEventListener('keyup', e => { if (KM[e.code]) keys[KM[e.code]] = false; });
addEventListener('blur', clearKeys); document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
document.querySelectorAll('#touch button').forEach(b => {
  const k = b.dataset.k, off = () => { keys[k] = false; b.classList.remove('on'); };
  b.addEventListener('pointerdown', e => { e.preventDefault(); keys[k] = true; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (_) {} });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, off); b.addEventListener('contextmenu', e => e.preventDefault());
});
function respawn() { const p = at(P.idx, 0); camH = p.h; Object.assign(P, { x: p.x, z: p.z, y: p.y, h: p.h, vx: 0, vz: 0, chain: 0 }); popup('Balik ke jalan', ''); }
function popup(t, s) { const el = $('popup'); el.children[0].textContent = t; el.children[1].textContent = s; el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); }
function addSkill(l, p) { P.skill += p; $('skill').textContent = num(P.skill); popup(l, '+' + num(p)); }

// ---------- lawan ----------
function posAI(a) { const p = at(a.s, a.off); Object.assign(a, { x: p.x, z: p.z, y: p.y }); a.mesh.position.set(p.x, p.y, p.z); a.mesh.rotation.order = 'YXZ'; a.mesh.rotation.y = p.h; a.mesh.rotation.x = -Math.atan2(PY[wrap(p.i + 1)] - PY[p.i], SP); }
function updateAI(a, dt, racing) {
  let dOff = 0;
  if (racing) {
    const i0 = Math.floor(wrap(a.s)); let vt = a.bike.vmax * .97 * a.skill;
    for (let k = 0; k <= 40; k += 2) vt = Math.min(vt, Math.sqrt(VLIM[(i0 + k) % N] ** 2 * a.lat / 16 + 2 * 11 * k * SP));
    vt *= 1 + clamp((P.prog - a.s) / N * .8, -.07, .1); if (a.finished) vt = Math.min(vt, 18);
    a.v += clamp(vt - a.v, -15 * dt, a.bike.accel * .85 * Math.max(.15, 1 - (a.v / (a.bike.vmax * 1.08)) ** 2) * dt);
    let target = Math.sin(S.t * .16 + a.ph) * 4.2;
    for (const o of [...AIs, { s: P.prog, off: P.lat }]) { if (o === a) continue; const ds = (o.s - a.s) * SP; if (ds > .5 && ds < 13 && Math.abs(o.off - a.off) < 1.6) target = o.off + (a.off >= o.off ? 2.2 : -2.2); }
    dOff = clamp(clamp(target, -HW + 1, HW - 1) - a.off, -3 * dt, 3 * dt); a.off += dOff; a.s += a.v / SP * dt;
    if (!a.finished && a.s >= sel.laps * N) { a.finished = true; a.time = S.race; }
  }
  posAI(a); const c = CURV[Math.floor(wrap(a.s))]; animBike(a.mesh, a.v, -c * 20, clamp(Math.atan(a.v * a.v * c / 9.8) * .85 + dOff / dt * .06, -.85, .85), 0, dt);
}

// ---------- fisika pemain ----------
function updatePlayer(dt, inp) {
  const B = P.bike; P.idx = nearestIdx(P.x, P.z, P.idx, 14);
  P.steer += (inp.steer - P.steer) * Math.min(1, dt * (isTouch ? 6 : 8));
  let fx = Math.sin(P.h), fz = Math.cos(P.h), vf = P.vx * fx + P.vz * fz; const spd = Math.abs(vf);
  let yaw = P.steer * B.steer * Math.min(1, spd / 5) / (1 + spd / 30); if (inp.drift) yaw *= 1.5; P.h += yaw * dt * (vf >= 0 ? 1 : -1);
  fx = Math.sin(P.h); fz = Math.cos(P.h); const sx = fz, sz = -fx; vf = P.vx * fx + P.vz * fz; let vs = P.vx * sx + P.vz * sz;
  let vmax = B.vmax, grip = B.grip; if (!P.onRoad) { vmax *= B.off; grip *= .85; }
  if (S.mode === 'finished') { inp.gas = false; inp.brake = vf > 3; }
  if (inp.gas) vf += vf >= -.5 ? B.accel * Math.max(0, 1 - (vf / vmax) ** 2) * dt : 20 * dt;
  if (inp.brake) vf -= vf > .5 ? 21 * dt : vf > -5 ? 5 * dt : 0;
  if (!inp.gas && !inp.brake) vf -= Math.sign(vf) * Math.min(Math.abs(vf), 1.8 * dt); if (vf > vmax) vf -= (vf - vmax) * 1.6 * dt;
  const slope = (PY[wrap(P.idx + 1)] - PY[wrap(P.idx - 1)]) / (2 * SP) * (fx * TX[P.idx] + fz * TZ[P.idx]); vf -= 6.8 * slope * dt;
  if (inp.drift) { grip = 1.8; vf *= Math.exp(-.45 * dt); } else grip *= 1 - .3 * Math.abs(P.steer) * clamp(vf / vmax, 0, 1) * (B.grip < 7 ? 1 : .4);
  const vs0 = Math.abs(vs); vs *= Math.exp(-grip * dt); vf += (vs0 - Math.abs(vs)) * (inp.drift ? .15 : .45) * Math.sign(vf || 1);
  P.vx = fx * vf + sx * vs; P.vz = fz * vf + sz * vs; P.x += P.vx * dt; P.z += P.vz * dt;
  for (const a of AIs) { const dx = P.x - a.x, dz = P.z - a.z, d = Math.hypot(dx, dz); if (d < 1.35 && d > .01) { const nx = dx / d, nz = dz / d; P.x += nx * (1.35 - d); P.z += nz * (1.35 - d); const vn = P.vx * nx + P.vz * nz; if (vn < 0) { P.vx -= vn * nx * 1.1; P.vz -= vn * nz * 1.1; } a.v *= .99; } }
  P.idx = nearestIdx(P.x, P.z, P.idx, 14); let r = project(P.x, P.z, P.idx);
  if (r.d > EDGE) { // tepi trotoar: tergeser, bukan menembus ruko
    const i = P.idx, sg = Math.sign(r.lat), nx = -TZ[i] * sg, nz = TX[i] * sg, over = r.d - EDGE; P.x -= nx * over; P.z -= nz * over;
    const vn = P.vx * nx + P.vz * nz; if (vn > 0) { P.vx -= vn * nx * 1.25; P.vz -= vn * nz * 1.25; const k = Math.exp(-1.1 * dt) * (1 - Math.min(.35, vn * .018)); P.vx *= k; P.vz *= k; }
    let dh = Math.atan2(TX[i], TZ[i]) - P.h; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); if (Math.abs(dh) < 1.4) P.h += dh * Math.min(1, dt * 3);
    r = project(P.x, P.z, i);
  }
  P.lat = r.lat; P.onRoad = r.d < HW; const gy = r.y + (P.onRoad ? 0 : .16); P.y = lerp(P.y, gy, Math.min(1, dt * 20));
  P.mesh.position.set(P.x, P.y, P.z); P.mesh.rotation.order = 'YXZ'; P.mesh.rotation.set(-Math.atan(slope), P.h, 0);
  animBike(P.mesh, vf, P.steer, clamp(-Math.atan(spd * yaw / 9.8) * .8 + vs * .01, -.88, .88), inp.gas && spd < 14 && spd > 1 ? -.07 : inp.brake && vf > 2 ? .035 : 0, dt);
  const ang = spd > 1 ? Math.atan2(Math.abs(vs), Math.abs(vf)) : 0;
  if (ang > .16 && spd > 8 || !P.onRoad && spd > 12 && Math.random() < .3) emit(P.x - fx * .7, P.y + .15, P.z - fz * .7, P.vx * .1 + Math.random() - .5, .9, P.vz * .1 + Math.random() - .5);
  let di = P.idx - P.lastIdx; if (di > N / 2) di -= N; else if (di < -N / 2) di += N; P.prog += di; P.lastIdx = P.idx; P.vf = vf;
  return { ang, spd, kmh: Math.abs(vf) * 3.6 };
}
function skills(dt, st) {
  if (S.mode !== 'race') return; const el = $('chain');
  if (st.ang > .2 && st.spd > 9 && P.onRoad) { P.chain += st.ang * st.spd * dt * 14; P.chainT = .7; el.textContent = 'Drift ' + num(Math.round(P.chain)); el.classList.add('on'); }
  else if (P.chain > 0 && (P.chainT -= dt) <= 0) { const p = Math.round(P.chain); if (p > 40) addSkill(p > 700 ? 'Drift hebat!' : 'Drift', p); P.chain = 0; el.classList.remove('on'); }
  if (st.kmh > P.bike.vmax * 3.6 * .9) { if ((P.spdT += dt) > 2) { addSkill('Kilat!', 300); P.spdT = -4; } } else P.spdT = Math.min(P.spdT, 0);
}
function standings() {
  const l = [{ me: true, name: 'Kamu', bike: P.bike.name, prog: P.prog, finished: P.finished, time: P.time }, ...AIs.map(a => ({ name: a.name, bike: a.bike.name, prog: a.s, finished: a.finished, time: a.time, v: a.v }))];
  return l.sort((a, b) => a.finished && b.finished ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
}

// ---------- peta ----------
const mctx = $('map').getContext('2d'), mapBg = document.createElement('canvas'), mx = x => 170 - (x + 15) * .4, my = z => 170 - z * .4; mapBg.width = mapBg.height = 340;
{ const g = mapBg.getContext('2d'); g.lineJoin = 'round'; g.beginPath(); for (let i = 0; i < N; i++) g.lineTo(mx(PX[i]), my(PZ[i])); g.closePath(); g.strokeStyle = 'rgba(20,33,58,.85)'; g.lineWidth = 20; g.stroke(); g.strokeStyle = '#fffdf3'; g.lineWidth = 9; g.stroke(); g.fillStyle = '#de2318'; g.fillRect(mx(PX[0]) - 14, my(PZ[0]) - 4, 28, 8); }
function drawMap() {
  mctx.clearRect(0, 0, 340, 340); mctx.drawImage(mapBg, 0, 0); mctx.strokeStyle = '#14213a'; mctx.lineWidth = 3;
  for (const a of AIs) { mctx.fillStyle = '#' + a.color.toString(16).padStart(6, '0'); mctx.beginPath(); mctx.arc(mx(a.x), my(a.z), 9, 0, 7); mctx.fill(); mctx.stroke(); }
  mctx.save(); mctx.translate(mx(P.x), my(P.z)); mctx.rotate(-P.h); mctx.fillStyle = '#ffd21f'; mctx.beginPath(); mctx.moveTo(0, -17); mctx.lineTo(12, 13); mctx.lineTo(0, 6); mctx.lineTo(-12, 13); mctx.closePath(); mctx.fill(); mctx.stroke(); mctx.restore();
}

// ---------- kamera ----------
let putarM = .6, putarT = null, fokus = false; // sudut pandang menu: digeser dengan jari, atau berayun pelan
const cam = new THREE.Vector3(), tmp = new THREE.Vector3(); const camT = new THREE.Vector3(); let roll = 0, camH = 0, fovS = 62;
function updateCamera(dt) {
  const fx = Math.sin(P.h), fz = Math.cos(P.h), v = Math.abs(P.vf), W = innerWidth, H = innerHeight;
  if (S.mode === 'menu') {
    if (putarT === null) putarM = .55 + (calm ? 0 : Math.sin(S.t * .3) * .42); else putarM = lerp(putarM, putarT, Math.min(1, dt * 12));
    const a = P.h + putarM, port = W < 761 && H > W, kp = P.mesh.userData.kepala, R = fokus ? (port ? 1.9 : 1.25) : port ? 7 : 4.3; let ty = port ? .9 : .84, tz = 0; if (fokus) { const h = kp ? kp.position : { y: 1.5, z: -.2 }; ty = h.y - .03; tz = h.z; }
    const cx = P.x + Math.sin(P.h) * tz, cz = P.z + Math.cos(P.h) * tz; tmp.set(cx + Math.sin(a) * R, P.y + ty + (fokus ? .05 : .32), cz + Math.cos(a) * R); cam.lerp(tmp, Math.min(1, dt * 6)); camera.position.copy(cam); camT.lerp(tmp.set(cx, P.y + ty, cz), Math.min(1, dt * 7)); camera.lookAt(camT); camera.fov = port ? 33 : 36;
    port ? camera.setViewOffset(W, H, 0, H * ($('menu').offsetHeight / H * .5 - .015), W, H) : camera.setViewOffset(W, H, -$('menu').offsetWidth / 2, 0, W, H);
  } else {
    if (camera.view) camera.clearViewOffset();
    if (S.cam === 3 || S.mode === 'finished') { // dari depan: wajah pengendara terlihat
      const g = S.mode === 'finished' ? .45 + Math.sin(S.t * .4) * .35 : .16, dF = 2.9 + v * .012, a = P.h + g; tmp.set(P.x + Math.sin(a) * dF, P.y + 1.42, P.z + Math.cos(a) * dF); const pr = segProj(tmp.x, tmp.z, P.idx, wrap(P.idx + 1)); if (Math.abs(pr.lat) > EDGE + 1) { tmp.x = P.x + fx * dF; tmp.z = P.z + fz * dF; } cam.lerp(tmp, 1 - Math.exp(-dt * 22)); camera.position.copy(cam); camera.lookAt(P.x, P.y + 1.12, P.z); camera.fov = 46; camH = P.h; roll = 0; camera.updateProjectionMatrix(); if (camera.aspect < 1) { camera.fov = 58; camera.updateProjectionMatrix(); } sky.position.copy(camera.position); return;
    }
    if (S.cam === 2) { camera.position.set(P.x + fx * .35, P.y + 1.42, P.z + fz * .35); cam.copy(camera.position); camera.lookAt(P.x + fx * 20, P.y + 1.1, P.z + fz * 20); camera.fov = 72 + Math.min(14, v * .24); camH = P.h; }
    else {
      const rasa = GFX.on.kamera, far = S.cam ? 1.7 : 1, dist = (3.45 + (rasa ? -.014 : .02) * v) * far;
      // arah kamera tertinggal sedikit di belakang arah motor, jadi tikungan terasa menyapu
      let dh = P.h - camH; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); camH += dh * (rasa ? 1 - Math.exp(-dt * 4.2) : 1); if (Math.abs(dh) > 1) camH = P.h - Math.sign(dh);
      const lx = Math.sin(camH), lz = Math.cos(camH); let dx = lx, dz = lz; const vl = Math.hypot(P.vx, P.vz); if (vl > 4 && P.vf > 0) { dx = lerp(lx, P.vx / vl, rasa ? .2 : .45); dz = lerp(lz, P.vz / vl, rasa ? .2 : .45); const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
      tmp.set(P.x - dx * dist, P.y + 1.72 * far, P.z - dz * dist);
      cam.lerp(tmp, 1 - Math.exp(-dt * 11)); camera.position.copy(cam); const g = rasa && !calm ? clamp(v / 50, 0, 1) * (.004 + .034 * RUSAK[P.idx]) + (!P.onRoad && v > 8 ? .018 : 0) : 0, q = S.t * 31;
      camera.position.y += g * (Math.sin(q * 1.7) + .6 * Math.sin(q * 2.9 + 1)); camera.position.x += g * .5 * Math.sin(q * 1.3 + 2) * fz; camera.position.z -= g * .5 * Math.sin(q * 1.3 + 2) * fx;
      camera.lookAt(P.x + lerp(fx, lx, .65) * 4, P.y + 1.15 + g * Math.sin(q * 2.3), P.z + lerp(fz, lz, .65) * 4); fovS = lerp(fovS, rasa ? 58 + (calm ? 10 : 25) * Math.pow(clamp(v / 52, 0, 1.1), 1.6) : 62, Math.min(1, dt * 3.5)); camera.fov = fovS;
    }
    roll = lerp(roll, calm ? 0 : P.mesh.userData.l * (S.cam === 2 ? .5 : .16), Math.min(1, dt * 6)); camera.rotateZ(-roll);
  }
  if (camera.aspect < 1) camera.fov = Math.min(98, camera.fov * 1.18);
  camera.updateProjectionMatrix(); sky.position.copy(camera.position);
}

// ---------- HUD dan alur lomba ----------
const GEARS = [0, 32, 62, 95, 130, 165]; let lastRank = 4, hudT = 0;
function updateHUD(dt, st) {
  let g = 1; while (g < GEARS.length && st.kmh >= GEARS[g]) g++; const lo = GEARS[g - 1], hi = g < GEARS.length ? GEARS[g] : P.bike.vmax * 3.6 + 8, wait = S.mode === 'countdown';
  const rpm = wait ? (keys.gas ? .7 : .2) : clamp(.3 + (st.kmh - lo) / (hi - lo) * .7, .2, 1);
  audio.update(rpm, keys.gas ? 1 : 0, clamp((st.ang - .13) * 2.5, 0, 1) * (st.spd > 7 ? 1 : 0), clamp(st.spd / 55, 0, 1) ** 2, true);
  if ((hudT -= dt) > 0) return; hudT = .05;
  $('kmh').textContent = Math.round(st.kmh); $('rev').style.transform = `scaleX(${rpm.toFixed(2)})`; $('gear').textContent = P.vf < -.5 ? 'R' : st.kmh < 1 ? 'N' : g; $('time').textContent = fmt(P.finished ? P.time : S.race);
  $('lap').textContent = `${clamp(Math.floor(P.prog / N) + 1, 1, sel.laps)}/${sel.laps}`; const rank = standings().findIndex(x => x.me) + 1; $('pos').textContent = rank;
  if (S.mode === 'race' && rank < lastRank && S.race > 4) addSkill('Salip!', 250 * (lastRank - rank)); lastRank = rank; drawMap();
}
function checkLaps() {
  if (S.mode !== 'race' || P.prog < N * (P.laps.length + 1)) return;
  const lt = S.race - P.lapStart, pb = !P.best || lt < P.best; P.laps.push(lt); P.lapStart = S.race; if (pb) { P.best = lt; store.set('best-' + P.bike.id, lt); $('best').textContent = fmt(lt); }
  if (P.laps.length >= sel.laps) { P.finished = true; P.time = S.race; S.mode = 'finished'; S.endT = 2.6; const r = standings().findIndex(x => x.me) + 1; popup(r === 1 ? 'Juara satu!' : `Finis posisi ${r}`, fmt(P.time)); }
  else popup(P.laps.length === sel.laps - 1 ? 'Putaran terakhir!' : `Putaran ${P.laps.length + 1}`, (pb ? 'Rekor baru, ' : '') + fmt(lt));
}
function showResults() {
  const l = standings(), r = l.findIndex(x => x.me) + 1;
  $('resTable').innerHTML = l.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td>${i + 1}</td><td>${x.name} <small>${x.bike}</small></td><td>${x.finished ? fmt(x.time) : 'masih di jalan'}</td></tr>`).join('');
  $('resTitle').textContent = r === 1 ? 'Juara satu!' : `Posisi ${r} dari 6`; $('resBest').textContent = fmt(Math.min(...P.laps)); $('resSkill').textContent = num(P.skill); $('results').hidden = false; $('touch').hidden = true; clearKeys(); $('again').focus();
}
function pause() { if (S.mode !== 'race' && S.mode !== 'countdown') return; S.prev = S.mode; S.mode = 'paused'; clearKeys(); audio.update(0, 0, 0, 0, false); $('pause').hidden = false; $('resume').focus(); }
function resume() { S.mode = S.prev; $('pause').hidden = true; }
function startRace() {
  audio.init(); store.set('bike', sel.bike); for (const k of ['menu', 'results', 'pause', 'wajah']) $(k).hidden = true; $('hud').hidden = false; $('touch').hidden = !isTouch; clearKeys(); document.activeElement.blur(); $('count').textContent = '';
  resetRace(); camH = P.h; cam.set(P.x - Math.sin(P.h) * 6, P.y + 3, P.z - Math.cos(P.h) * 6);
}
function toMenu() { S.mode = 'menu'; $('menu').hidden = $('wajah').hidden = false; for (const k of ['hud', 'touch', 'pause', 'results']) $(k).hidden = true; audio.update(0, 0, 0, 0, false); placeGrid(); cam.set(P.x + 3, P.y + 1.5, P.z + 3); }

// ---------- menu ----------
function chooseBike(i) {
  sel.bike = i; [...$('bikes').children].forEach((x, k) => { x.classList.toggle('sel', k === i); x.setAttribute('aria-pressed', k === i); }); const b = BIKES[i];
  $('info').innerHTML = `<p class="siapa"><b>${TOKOH[b.id].nama}</b> <span>${b.name}, ${Math.round(b.vmax * 3.6)} km/jam</span></p><p>${b.tag}</p>` + ['Kecepatan', 'Tarikan', 'Tikungan'].map((l, k) => `<div class="bar">${l}<i><em style="width:${b.stats[k]}%"></em></i></div>`).join(''); drawCat(); setBike(i);
}
function drawCat() { const id = BIKES[sel.bike].id, n = store.get('cat-' + id, 0); $('cat').innerHTML = CATPILIHAN.map(([l, c], k) => `<button aria-label="Cat ${l}" title="${l}" aria-pressed="${k === n}" class="${k === n ? 'sel' : ''}" style="--c:#${(c || BIKES[sel.bike].color).toString(16).padStart(6, '0')}">${k ? '' : 'Asli'}</button>`).join(''); [...$('cat').children].forEach((x, k) => x.onclick = () => { store.set('cat-' + id, k); drawCat(); setBike(sel.bike); $('cat').children[k].focus(); }); }
function drawPilihan() { for (const [id, v] of [['suasana', suasana], ['mutu', mutu]]) $(id).querySelectorAll('button').forEach(x => { x.classList.toggle('sel', x.dataset.v === v); x.setAttribute('aria-pressed', x.dataset.v === v); }); }
$('bikes').innerHTML = BIKES.map(b => `<button id="b-${b.id}" style="--c:#${b.color.toString(16).padStart(6, '0')}">${b.name}</button>`).join('');
[...$('bikes').children].forEach((b, i) => b.onclick = () => chooseBike(i));
for (const id of ['laps', 'diff']) $(id).querySelectorAll('button').forEach(b => b.onclick = () => { sel[id] = +b.dataset.v; $(id).querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); });
$('help').innerHTML = isTouch ? 'Setir dengan jempol kiri, gas dan rem dengan jempol kanan. Tahan Drift sambil belok.' : '<kbd>W</kbd> gas, <kbd>S</kbd> rem, <kbd>A</kbd> <kbd>D</kbd> setir, <kbd>Spasi</kbd> drift. Tombol panah juga bisa.';
for (const x of $('suasana').children) x.onclick = () => { setSuasana(x.dataset.v); drawPilihan(); }; for (const x of $('mutu').children) x.onclick = () => { setMutu(x.dataset.v); drawPilihan(); };
$('wajah').onclick = () => { fokus = !fokus; $('wajah').textContent = fokus ? 'Lihat motor' : 'Lihat wajah'; };
{ let x0 = 0, a0 = 0, id = null; const el = $('game'); el.addEventListener('pointerdown', e => { if (S.mode !== 'menu') return; id = e.pointerId; x0 = e.clientX; a0 = putarM; }); addEventListener('pointermove', e => { if (id === e.pointerId) putarT = a0 - (e.clientX - x0) * .009; }); for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { if (id === e.pointerId) id = null; }); }
$('kamBtn').onclick = e => { S.cam = (S.cam + 1) % 4; e.currentTarget.blur(); };
$('start').onclick = $('restart').onclick = $('again').onclick = startRace; $('resume').onclick = resume; $('toMenu').onclick = $('change').onclick = toMenu; $('pauseBtn').onclick = pause;
chooseBike(sel.bike); $('loading').hidden = true; $('opts').hidden = false; cam.set(P.x + 3, P.y + 1.5, P.z + 3); camT.set(P.x, P.y + .9, P.z);

// ---------- putaran utama ----------
let last = performance.now();
function step(dt) {
  S.t += dt; const racing = S.mode === 'race' || S.mode === 'finished';
  if (S.mode === 'countdown') { S.cd -= dt; const n = Math.ceil(S.cd); if (n !== S.lastCd) { S.lastCd = n; $('count').textContent = n > 0 ? n : 'Gas!'; } if (S.cd <= 0) { S.mode = 'race'; S.goT = .7; } }
  if (S.goT > 0 && (S.goT -= dt) <= 0) $('count').textContent = '';
  if (racing) S.race += dt; if (S.mode === 'finished' && S.endT > 0 && (S.endT -= dt) <= 0) showResults();
  const inp = { gas: !!keys.gas, brake: !!keys.brake, drift: !!keys.drift, steer: (keys.left ? 1 : 0) - (keys.right ? 1 : 0) }; let st = { ang: 0, spd: 0, kmh: 0 };
  if (racing) for (let k = 0; k < 2; k++) st = updatePlayer(dt / 2, inp); else animBike(P.mesh, 0, S.mode === 'menu' ? Math.sin(S.t * .8) * .6 : inp.steer, 0, 0, dt);
  for (const a of AIs) updateAI(a, dt, racing);
  skills(dt, st); checkLaps(); if (racing) { GFX.wheelSpray(P.x, P.y, P.z, P.h, P.vf, RUSAK[P.idx], dt); for (const a of AIs) if (Math.abs(a.x - P.x) + Math.abs(a.z - P.z) < 90) GFX.wheelSpray(a.x, a.y, a.z, a.mesh.rotation.y, a.v, RUSAK[Math.floor(wrap(a.s))], dt * .6); } kereta.position.z = (S.t * 17 + 250) % 1300 - 700; updateCamera(dt); GFX.tick(dt); if (S.mode !== 'menu') updateHUD(dt, st);
}
// ---------- penjaga kelancaran: ukur fps, turunkan atau naikkan resolusi dan jumlah salinan ----------
const LEVELS = [[1, 1], [.88, .85], [.77, .7], [.67, .55], [.58, .42], [.5, .3], [.4, .2]];
function setMutu(k) { mutu = k; store.set('mutu', k); basePR = Math.min(devicePixelRatio || 1, KUALITAS[k]); renderer.setPixelRatio(basePR); renderer.setSize(innerWidth, innerHeight); setLevel(0); hold = 3; }
LV.auto = store.get('auto', true); let fps = 0, wT = 0, wN = 0, good = 0, hold = 0, fpsTop = 0;
function setLevel(i) { LV.i = clamp(i, 0, LEVELS.length - 1); [LV.res, LV.dens] = LEVELS[LV.i]; GFX.maxLamps = LV.i >= 4 ? 4 : 99; GFX.shadowEvery = LV.i >= 4 ? 3 : LV.i >= 2 ? 2 : 1; GFX.resize(innerWidth * basePR * LV.res, innerHeight * basePR * LV.res); }
function guard(raw) {
  if (raw > 1.5 || document.hidden) { wT = wN = 0; return; } wT += raw; wN++; if (wT < .9 || wN < 2) return;
  fps = wN / wT; wT = wN = 0; hold = Math.max(0, hold - 1); $('fps').textContent = `${Math.round(fps)} fps, resolusi ${Math.round(LV.res * 100)}%, ${num(shown)} salinan digambar`; $('fpsHud').textContent = Math.round(fps) + ' fps';
  if (!LV.auto) return;
  if (fps < 46) { good = 0; if (LV.i === 0) fpsTop = fps; if (LV.i < LEVELS.length - 1) { setLevel(LV.i + (fps < 28 ? 2 : 1)); hold = 25; } else if (fpsTop && fps < fpsTop * 1.12 && fps > 25) { setLevel(3); LV.auto = null; } } // tidak membaik: layar memang dibatasi (mode hemat daya)
  else if (fps > 56 && LV.i > 0 && !hold && ++good > 5) { good = 0; setLevel(LV.i - 1); }
  if (S.mode === 'race' && LV.auto) store.set('lv-' + mutu, LV.i); // mulai dari sini saat dibuka lagi
}
// ---------- panel efek ----------
const FX = [['pbr', 'Tekstur PBR'], ['pantul', 'Pantulan aspal'], ['bloom', 'Bloom lampu'], ['sorot', 'Sorot cahaya'], ['film', 'Warna film'], ['hujan', 'Hujan dan basah'], ['kamera', 'Kamera ngebut'], ['bayang', 'Bayangan dan AO']];
Object.assign(GFX.on, store.get('fx', {}));
const drawFx = () => { for (const [k] of FX) $('fx-' + k).setAttribute('aria-pressed', !!GFX.on[k]); $('fx-auto').setAttribute('aria-pressed', LV.auto !== false); $('fx-all').textContent = FX.some(([k]) => GFX.on[k]) ? 'Matikan semua' : 'Nyalakan semua'; };
const setFx = (k, v) => { GFX.on[k] = v; store.set('fx', GFX.on); drawFx(); }, toggleAll = () => { const v = !FX.some(([k]) => GFX.on[k]); FX.forEach(([k]) => setFx(k, v)); };
$('fxList').innerHTML = FX.map(([k, l], i) => `<button id="fx-${k}"><kbd>${i + 1}</kbd>${l}</button>`).join('') + '<button id="fx-auto"><kbd>9</kbd>Jaga tetap lancar</button>';
FX.forEach(([k]) => $('fx-' + k).onclick = e => { setFx(k, !GFX.on[k]); e.currentTarget.blur(); });
const toggleAuto = () => { LV.auto = LV.auto === false; store.set('auto', LV.auto); if (!LV.auto) setLevel(0); drawFx(); }; $('fx-auto').onclick = e => { toggleAuto(); e.currentTarget.blur(); };
$('fx-all').onclick = e => { toggleAll(); e.currentTarget.blur(); };
const panel = v => { $('fx').hidden = !v; for (const b of ['fxBtn', 'fxMenu']) $(b).setAttribute('aria-expanded', v); }; $('fxBtn').onclick = $('fxMenu').onclick = e => { panel($('fx').hidden); e.currentTarget.blur(); }; $('fxClose').onclick = () => panel(false);
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; if (e.code === 'KeyE') panel($('fx').hidden); const n = /^Digit([0-9])$/.exec(e.code); if (n) { const i = +n[1]; i === 0 ? toggleAll() : i === 9 ? toggleAuto() : setFx(FX[i - 1][0], !GFX.on[FX[i - 1][0]]); } });
drawFx(); setLevel(LV.auto === false ? 0 : store.get('lv-' + mutu, isTouch ? 1 : 0));

function draw() {
  cull(); tataProp(); const hs = [{ x: P.x + Math.sin(P.h) * .75, y: P.y + .95, z: P.z + Math.cos(P.h) * .75, h: P.h, w: 1.5 }];
  for (const a of AIs) if (Math.hypot(a.x - P.x, a.z - P.z) < 110) { const h = a.mesh.rotation.y; hs.push({ x: a.x + Math.sin(h) * .75, y: a.y + .95, z: a.z + Math.cos(h) * .75, h, w: 1 }); }
  const i = P.idx, sl = (PY[wrap(i + 1)] - PY[wrap(i - 1)]) / (2 * SP); GFX.render(hs, { x: P.x, y: PY[i] + .004, z: P.z, dx: Math.sin(P.h), dz: Math.cos(P.h), nx: -sl * TX[i], nz: -sl * TZ[i] }, hooks);
}
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (S.mode !== 'paused') step(clamp(raw, .001, .05));
  if (kerjakan(S.mode === 'menu' ? 16 : 5)) wT = wN = 0; else guard(raw); draw();
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; setLevel(LV.i); });
setSuasana(store.get('suasana', 'siang')); drawPilihan();
window.__gaspol = { BIKES, TOKOH, rakit1: id => { for (const _ of rakitMotor(id)); }, kerjakan, HDG, PMESH, MODEL, PROP, uPr, setBike, S_: scene, S, P, AIs, keys, sel, step, draw, startRace, renderer, camera, N, CURV, PX, PZ, total, fx: GFX, LV, setLevel, setFx, guard, setSuasana, setMutu };
requestAnimationFrame(loop);
})();
