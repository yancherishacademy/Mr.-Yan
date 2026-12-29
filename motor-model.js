// Model detail untuk Gaspol Jakarta: motor, pembalap, orang, bajaj, dan angkot.
// Bentuknya medan jarak (SDF) yang disulam jadi mesh rapat di perangkat, bukan balok dan bola yang disambung.
window.GaspolModel = opts => {
'use strict';
const { std, isTouch } = opts;
const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, hyp = Math.hypot, abs = Math.abs, max = Math.max, min = Math.min;
const RES = isTouch ? .024 : .0165; let HALUS = isTouch ? 1.65 : 1.35, SG = isTouch ? .6 : .85, LS = isTouch ? .7 : 1; // HP memakai mesh lebih jarang
// jenis permukaan
const PL = 0, CT = 1, MT = 2, KR = 3, JK = 4, JN = 5, KL = 6, MR = 7, PT = 8, KC = 9, JO = 10, SN = 11, TX = 12;

// ---------- SDF ----------
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const cone = (a, b, r1, r2 = r1) => { const [ax, ay, az] = a, bx = b[0] - ax, by = b[1] - ay, bz = b[2] - az, q = 1 / (bx * bx + by * by + bz * bz); return (x, y, z) => { x -= ax; y -= ay; z -= az; const t = clamp((x * bx + y * by + z * bz) * q, 0, 1); return Math.sqrt((x - bx * t) ** 2 + (y - by * t) ** 2 + (z - bz * t) ** 2) - r1 - (r2 - r1) * t; }; };
const rotd = (f, c, rx = 0, ry = 0, rz = 0) => { const e = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).elements, [cx, cy, cz] = c; return (x, y, z) => { x -= cx; y -= cy; z -= cz; return f(x * e[0] + y * e[1] + z * e[2], x * e[4] + y * e[5] + z * e[6], x * e[8] + y * e[9] + z * e[10]); }; };
const ell0 = (a, b, c) => { const m = min(a, b, c) * .5; return (x, y, z) => { const p = x / a, q = y / b, r = z / c, k0 = Math.sqrt(p * p + q * q + r * r); if (k0 < 1e-4) return -m * 2; return k0 * (k0 - 1) / Math.sqrt((p / a) ** 2 + (q / b) ** 2 + (r / c) ** 2); }; };
const ell = (c, r, rx = 0, ry = 0, rz = 0) => rotd(ell0(...r), c, rx, ry, rz);
const box0 = (a, b, c, r) => (x, y, z) => { const p = abs(x) - a + r, q = abs(y) - b + r, s = abs(z) - c + r; return hyp(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - r; };
const box = (c, h, r = .01, rx = 0, ry = 0, rz = 0) => rotd(box0(h[0], h[1], h[2], r), c, rx, ry, rz);
const cylx = (c, r, h, k = .008) => (x, y, z) => { const p = hyp(y - c[1], z - c[2]) - r + k, q = abs(x - c[0]) - h + k; return hyp(max(p, 0), max(q, 0)) + min(max(p, q), 0) - k; };
const kf = a => { const n = a.length; return t => { if (t <= a[0][0]) return a[0][1]; for (let i = 1; i < n; i++) if (t <= a[i][0]) { let s = (t - a[i - 1][0]) / (a[i][0] - a[i - 1][0]); s = s * s * (3 - 2 * s); return a[i - 1][1] + (a[i][1] - a[i - 1][1]) * s; } return a[n - 1][1]; }; };
// badan memanjang sumbu z dengan atas/bawah/lebar yang berubah halus
const loft = (z0, z1, top, bot, wid, n = 2.5, e = .02) => { const T = kf(top), B = kf(bot), W = kf(wid), zc = (z0 + z1) / 2, hz = (z1 - z0) / 2; return (x, y, z) => { const t = clamp((z - z0) / (z1 - z0), 0, 1), a = T(t), b = B(t), h = (a - b) / 2, w = W(t), q = Math.pow(Math.pow(abs(x) / w, n) + Math.pow(abs(y - (a + b) / 2) / h, n), 1 / n); return smax((q - 1) * min(w, h), abs(z - zc) - hz, e); }; };
const un = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
const cut = (a, k, ...b) => (x, y, z) => { let d = a(x, y, z); for (const f of b) d = smax(d, -f(x, y, z), k); return d; };
const and = (a, b, k = .006) => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
const sym = f => (x, y, z) => f(abs(x), y, z), grow = (f, r) => (x, y, z) => f(x, y, z) - r;
const h3 = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const n3 = (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); x -= i; y -= j; z -= k; x = x * x * (3 - 2 * x); y = y * y * (3 - 2 * y); z = z * z * (3 - 2 * z); const g = c => lerp(lerp(h3(i, j, k + c), h3(i + 1, j, k + c), x), lerp(h3(i, j + 1, k + c), h3(i + 1, j + 1, k + c), x), y); return lerp(g(0), g(1), z); };
// lipatan kain: punggungan berombak di dekat sendi
const lipat = (f, amp, at) => (x, y, z) => { const d = f(x, y, z); if (d > .03 || d < -.05) return d; let m = .22; for (const [cx, cy, cz, r] of at) m = max(m, 1 - ((x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2) / (r * r)); const w = n3(x * 7 + 3, y * 7, z * 7) * 2.6, a = 1 - abs(2 * n3(x * 15 + w, y * 30 + w * 2, z * 15) - 1), b = 1 - abs(2 * n3(x * 34, y * 40 + w, z * 34 + 9) - 1); return d - amp * m * (a * a + .35 * b * b - .4); };

// ---------- penyulam (surface nets) ----------
function net(f, h, x0, y0, z0, x1, y1, z1) {
  const nx = Math.ceil((x1 - x0) / h) + 2, ny = Math.ceil((y1 - y0) / h) + 2, nz = Math.ceil((z1 - z0) / h) + 2, sx = 1, sy = nx, sz = nx * ny, V = new Float32Array(nx * ny * nz), B = 4, dg = h * B * .87 * 1.35;
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const d = f(x0 + (i + 1.5) * h, y0 + (j + 1.5) * h, z0 + (k + 1.5) * h), far = abs(d) > dg, K = min(k + B, nz), J = min(j + B, ny), I = min(i + B, nx);
    for (let c = k; c < K; c++) for (let b = j; b < J; b++) for (let a = i; a < I; a++) V[a + b * sy + c * sz] = far ? d : f(x0 + a * h, y0 + b * h, z0 + c * h);
  }
  const p = [], n = [], ix = [], id = new Int32Array(V.length).fill(-1), e = max(.0035, h * .35);
  const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const q = i + j * sy + k * sz; let m = 0; for (let c = 0; c < 8; c++) { g[c] = V[q + (c & 1) + (c >> 1 & 1) * sy + (c >> 2) * sz]; if (g[c] < 0) m++; } if (!m || m === 8) continue;
    let X = 0, Y = 0, Z = 0, c = 0; for (const [a, b] of E) if (g[a] < 0 !== g[b] < 0) { const t = g[a] / (g[a] - g[b]); X += lerp(a & 1, b & 1, t); Y += lerp(a >> 1 & 1, b >> 1 & 1, t); Z += lerp(a >> 2, b >> 2, t); c++; }
    X = x0 + (i + X / c) * h; Y = y0 + (j + Y / c) * h; Z = z0 + (k + Z / c) * h; let gx, gy, gz;
    for (let r = 0; r < 3; r++) { gx = f(X + e, Y, Z) - f(X - e, Y, Z); gy = f(X, Y + e, Z) - f(X, Y - e, Z); gz = f(X, Y, Z + e) - f(X, Y, Z - e); const l = hyp(gx, gy, gz) || 1, d = clamp(f(X, Y, Z) * 2 * e / l, -h * .5, h * .5); gx /= l; gy /= l; gz /= l; if (r < 2) { X -= gx * d; Y -= gy * d; Z -= gz * d; } }
    id[q] = p.length / 3; p.push(X, Y, Z); n.push(gx, gy, gz);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const q = i + j * sy + k * sz, s = V[q] < 0;
    if (s !== V[q + 1] < 0) quad(id[q - sy - sz], id[q - sz], id[q - sy], id[q], !s); if (s !== V[q + sy] < 0) quad(id[q - sx - sz], id[q - sz], id[q - sx], id[q], s); if (s !== V[q + sz] < 0) quad(id[q - sx - sy], id[q - sy], id[q - sx], id[q], !s);
  }
  return { p, n, ix };
}
function batas(f, side) { // cari kotak pembungkus secara kasar
  const s = .045, b = [9, 9, 9, -9, -9, -9]; for (let z = -1.6; z < 1.6; z += s) for (let y = -.1; y < 2.1; y += s) for (let x = side ? 0 : -.8; x < .81; x += s) if (f(x, y, z) < s * .95) { b[0] = min(b[0], x); b[1] = min(b[1], y); b[2] = min(b[2], z); b[3] = max(b[3], x); b[4] = max(b[4], y); b[5] = max(b[5], z); }
  return b.map((v, i) => v + (i < 3 ? -1 : 1) * s * 1.2);
}

// ---------- perakit: semua bagian jadi satu mesh ----------
const C = new THREE.Color(), M = new THREE.Matrix4(), SLOT = { jaket: -1, helm: -2, warna: -3, aksen: -4 };
class Rakit {
  constructor(res = RES) { this.p = []; this.n = []; this.c = []; this.m = []; this.ix = []; this.slot = []; this.res = res; }
  // bahan = [warna, jenis, roughness, metal]
  raw(P, N, IX, [col, kind = PL, ro = .5, me = 0], flip) {
    const o = this.p.length / 3, sl = typeof col === 'string' ? SLOT[col] : 0; C.set(sl ? 0xffffff : col);
    for (let i = 0; i < P.length; i += 3) { this.p.push(flip ? -P[i] : P[i], P[i + 1], P[i + 2]); this.n.push(flip ? -N[i] : N[i], N[i + 1], N[i + 2]); this.c.push(C.r, C.g, C.b); this.m.push(ro, me, 1, kind + (sl ? .25 : 0)); this.slot.push(sl); }
    for (let i = 0; i < IX.length; i += 3) flip ? this.ix.push(o + IX[i], o + IX[i + 2], o + IX[i + 1]) : this.ix.push(o + IX[i], o + IX[i + 1], o + IX[i + 2]); return this;
  }
  sdf(f, mat, side = false, res = this.res) { const b = batas(f, side); if (b[0] > 5) return this; const g = net(f, res, ...b); this.raw(g.p, g.n, g.ix, mat); if (side) this.raw(g.p, g.n, g.ix, mat, true); return this; }
  pola(f, off, daerah, mat, side) { return this.polos ? this : this.sdf(and(grow(f, off), daerah, .001), mat, side, isTouch ? .0165 : .0115); }
  geo(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { g.applyMatrix4(M.makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z)); const ix = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i); return this.raw(g.attributes.position.array, g.attributes.normal.array, ix, mat); }
  both(g, mat, x, y, z, rx = 0, ry = 0, rz = 0) { this.geo(g, mat, x, y, z, rx, ry, rz); const ix = g.index ? g.index.array : Array.from({ length: g.attributes.position.count }, (_, i) => i); return this.raw(g.attributes.position.array, g.attributes.normal.array, ix, mat, true); }
  tube(pts, r, mat, seg = 28, rad = 9, dua) { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), Math.ceil(seg * SG), r, max(5, Math.round(rad * SG))); return dua ? this.both(g, mat, 0, 0, 0) : this.geo(g, mat); }
  bar(a, b, r, mat, r2 = r, dua, seg = 16) { const A = new V3(...a), D = new V3(...b).sub(A), L = D.length(), g = new THREE.CylinderGeometry(r2, r, L, seg); g.translate(0, L / 2, 0); putar(g, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.normalize())); g.translate(...a); return dua ? this.both(g, mat, 0, 0, 0) : this.geo(g, mat); }
  baut(x, y, z, r, mat = [0xb8bcc0, MT, .3, 1]) { return this.geo(new THREE.CylinderGeometry(r, r * 1.1, .012, 6), mat, x, y, z, 0, 0, Math.PI / 2); }
  // rongga: titik yang dikelilingi benda lain digelapkan (AO dipanggang)
  ao(R = .034) {
    const { p, n, m, ix } = this, X = 64, Y = 80, Zz = 96, g = new Uint8Array(X * Y * Zz), at = (x, y, z) => { const i = x / R + 32 | 0, j = y / R + 6 | 0, k = z / R + 48 | 0; return i < 0 || j < 0 || k < 0 || i >= X || j >= Y || k >= Zz ? -1 : i + j * X + k * X * Y; };
    for (let t = 0; t < ix.length; t += 3) { const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3, q = min(8, Math.ceil(hyp(p[a] - p[b], p[a + 1] - p[b + 1], p[a + 2] - p[b + 2]) / R)), i = at((p[a] + p[b] + p[c]) / 3, (p[a + 1] + p[b + 1] + p[c + 1]) / 3, (p[a + 2] + p[b + 2] + p[c + 2]) / 3); if (i >= 0) g[i] = 1; for (let s = 0; s < q; s++) { const k = at(lerp(p[a], p[b], s / q), lerp(p[a + 1], p[b + 1], s / q), lerp(p[a + 2], p[b + 2], s / q)); if (k >= 0) g[k] = 1; } }
    const D = []; for (let i = 0; i < 14; i++) { const y = 1 - (i + .5) / 7, r = Math.sqrt(1 - y * y), a = i * 2.4; D.push([Math.cos(a) * r, y, Math.sin(a) * r]); }
    for (let i = 0; i < p.length; i += 3) { let o = 0, w = 0; for (const d of D) { const c = d[0] * n[i] + d[1] * n[i + 1] + d[2] * n[i + 2]; if (c < .15) continue; w += c; for (let s = 0; s < 4; s++) { const L = R * (1.9 + s * 1.7), k = at(p[i] + d[0] * L, p[i + 1] + d[1] * L, p[i + 2] + d[2] * L); if (k >= 0 && g[k]) { o += c * (1 - s * .2); break; } } } m[i / 3 * 4 + 2] = clamp(1.08 - .92 * o / w, .16, 1); }
    return this;
  }
  jadi() { const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', F(this.p, 3)); g.setAttribute('normal', F(this.n, 3)); g.setAttribute('color', F(this.c, 3)); g.setAttribute('aM', F(this.m, 4)); g.setIndex(this.ix); g.userData.slot = Int8Array.from(this.slot); return g; }
}
const putar = (g, q) => g.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q));
const rbox = (w, h, d, r = .008) => { const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new V3(), q = new V3(), a = w / 2 - r, b = h / 2 - r, c = d / 2 - r; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); q.set(clamp(v.x * 3, -a, a), clamp(v.y * 3, -b, b), clamp(v.z * 3, -c, c)); v.sub(q).normalize(); if (!isFinite(v.x)) v.set(0, 1, 0); n.setXYZ(i, v.x, v.y, v.z); p.setXYZ(i, q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); } return g; };
const lathe = (pts, seg = 40) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), Math.ceil(seg * LS)); g.computeVertexNormals(); return g; };
const cakram = (R, r, lub, hr, t = .004) => { const s = new THREE.Shape(); s.absarc(0, 0, R, 0, 6.2832); const h = new THREE.Path(); h.absarc(0, 0, r, 0, 6.2832, true); s.holes.push(h); for (let k = 0; k < 3; k++) for (let i = 0; i < lub; i++) { const a = (i + k * .33) / lub * 6.2832, q = lerp(r, R, .24 + k * .26), o = new THREE.Path(); o.absarc(Math.cos(a) * q, Math.sin(a) * q, hr, 0, 6.2832, true); s.holes.push(o); } return new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: isTouch ? 8 : 14 }); };

// ---------- bahan ----------
const HTM = 0x141416, PLS = [0x19191c, PL, .55], KRM = [0xd5d8dc, MT, .1, 1], ALU = [0xa3a7ac, MT, .34, 1], BJ = [0x4d5055, MT, .42, .9], HMT = [HTM, PL, .32], KRT = [0x131315, KR, .75], LMP = [0xfff0cc, PT, .1], LRM = [0xff2010, MR, .12], SEIN = [0xe86a08, SN, .12], KCA = [0x0c1116, KC, .05, .35];

// ---------- roda ----------
function roda(gaya, r, belakang) {
  const k = new Rakit(), w = gaya === 'jari' ? .05 : belakang ? .064 : .054, rr = r - (gaya === 'jari' ? .06 : gaya === 'skuter' ? .07 : .062), tr = [];
  for (let i = 0; i <= 14; i++) { const a = lerp(-2.05, 2.05, i / 14); tr.push([lerp(rr + .012, r, Math.pow(max(0, (Math.cos(a) + .46) / 1.46), .62)), Math.sin(a) * w * (abs(a) > 1.3 ? .97 : 1)]); }
  k.geo(lathe(tr, isTouch ? 44 : 64).rotateZ(-Math.PI / 2), KRT);
  if (gaya === 'jari') for (let i = 0; i < 34; i++) for (const s of [-1, 1]) { const a = (i + (s ? .5 : 0)) / 34 * 6.2832; k.geo(rbox(.03, .022, .026, .004), KRT, s * .033, Math.cos(a) * (r - (s ? .008 : -.001)), Math.sin(a) * (r - (s ? .008 : -.001)), a); }
  const pel = gaya === 'jari' || gaya === 'klasik' ? KRM : gaya === 'skuter' ? [0x2b2c30, MT, .3, .9] : [0x1f2023, MT, .28, .85], lw = w * .74;
  k.geo(lathe([[rr - .02, -lw * .55], [rr - .012, -lw * .8], [rr + .012, -lw], [rr + .02, -lw * .93], [rr - .004, -lw * .7], [rr - .012, -lw * .2], [rr - .012, lw * .2], [rr - .004, lw * .7], [rr + .02, lw * .93], [rr + .012, lw], [rr - .012, lw * .8], [rr - .02, lw * .55], [rr - .02, -lw * .55]], 60).rotateZ(-Math.PI / 2), pel);
  if (gaya !== 'jari' && gaya !== 'klasik') k.geo(new THREE.TorusGeometry(rr + .019, .0035, 6, 72), [0xd8202a, CT, .25], lw * .93, 0, 0, 0, Math.PI / 2).geo(new THREE.TorusGeometry(rr + .019, .0035, 6, 72), [0xd8202a, CT, .25], -lw * .93, 0, 0, 0, Math.PI / 2);
  k.geo(new THREE.CylinderGeometry(.026, .026, .17, 20), ALU, 0, 0, 0, 0, 0, Math.PI / 2).geo(new THREE.CylinderGeometry(.013, .013, .2, 6), KRM, 0, 0, 0, 0, 0, Math.PI / 2);
  if (gaya === 'jari') { k.geo(lathe([[.026, -.05], [.045, -.045], [.045, -.036], [.026, -.03], [.024, .03], [.045, .036], [.045, .045], [.026, .05]], 24).rotateZ(-Math.PI / 2), ALU); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832, s = i % 2 ? 1 : -1, b = a + (i % 4 < 2 ? .42 : -.42); k.bar([s * .04, Math.cos(b) * .043, Math.sin(b) * .043], [s * .006, Math.cos(a) * (rr - .01), Math.sin(a) * (rr - .01)], .0019, KRM, .0019, false, 5); } }
  else { const nS = gaya === 'klasik' ? 9 : gaya === 'skuter' ? 5 : 6, step = 6.2832 / nS, A = cone([0, .03, 0], [0, rr * .55, 0], .017, .012), Bb = cone([0, rr * .5, 0], [0, rr - .012, rr * .24], .012, .011), hub = cylx([0, 0, 0], .05, gaya === 'klasik' ? .03 : .036, .012), disk = cylx([0, 0, 0], rr - .01, .008, .004);
    const f = (x, y, z) => { const a = Math.atan2(z, y), q = a - Math.round(a / step) * step, l = hyp(y, z), Y = l * Math.cos(q), Zz = abs(l * Math.sin(q)); let d = smin(hub(x, y, z), smin(A(x * .62, Y, Zz), Bb(x * .62, Y, Zz), .015), .03); if (gaya === 'klasik') { const lub = hyp(Y - rr * .7, Zz * .8) - .021; d = min(d, smax(disk(x + .012, y, z), -lub, .008)); } return d; }; k.sdf(f, gaya === 'klasik' ? [0xd8d5cb, CT, .25, .2] : pel, false, max(.0115 * HALUS, k.res * .8)); }
  const cd = belakang ? .1 : gaya === 'skuter' || gaya === 'klasik' ? .095 : .125; k.geo(cakram(cd, cd * .56, 12, cd * .042), [0xc2c5c9, MT, .22, 1], .062, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i * 1.2566; k.bar([.064, Math.cos(a) * .028, Math.sin(a) * .028], [.064, Math.cos(a) * cd * .62, Math.sin(a) * cd * .62], .007, BJ).baut(.071, Math.cos(a) * cd * .6, Math.sin(a) * cd * .6, .006); }
  if (belakang && gaya !== 'skuter' && gaya !== 'klasik') { k.geo(new THREE.CylinderGeometry(.088, .088, .006, 48), [0x8d8a80, MT, .4, 1], -.078, 0, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 36; i++) { const a = i / 36 * 6.2832; k.geo(new THREE.BoxGeometry(.006, .012, .007), [0x8d8a80, MT, .4, 1], -.078, Math.cos(a) * .092, Math.sin(a) * .092, a); } }
  for (let i = 0; i < k.m.length; i += 4) { const q = i / 4 * 3, l = hyp(k.p[q + 1], k.p[q + 2]); k.m[i + 2] = clamp(.5 + (l - rr) * 6, .45, 1); } return k.jadi();
}

// ---------- pembalap ----------
function pose(t) { const lift = t === 'trail' ? .1 : 0, scoot = t === 'matic' || t === 'vespa', sy = (t === 'sport' ? .82 : .8) + lift, hb = t === 'sport' ? .92 : 1.03 + lift, cr = t === 'sport' ? .55 : t === 'naked' ? .3 : .12, hip = [0, sy + .1, -.3], neck = [0, sy + .1 + .54 * Math.cos(cr), -.26 + .54 * Math.sin(cr)];
  return { lift, scoot, sy, hb, cr, hip, neck, hd: [0, neck[1] + .17, neck[2] + .06], hand: [.33, hb + .03, .312], sh: [.178, neck[1] - .065, neck[2] - .025], kn: scoot ? [.16, sy - .01, .2] : [.215, sy - .05, .14], ft: scoot ? [.14, .43, .2] : [.185, .385 + lift, -.07] }; }
function* pembalap(t, out) {
  const o = pose(t), { hip, neck, sh, hand, kn, ft, hd } = o, k = new Rakit(), ax = [0, neck[1] - hip[1], neck[2] - hip[2]], L = hyp(...ax), dy = ax[1] / L, dz = ax[2] / L, T = (s, b = 0, x = 0) => [x, hip[1] + dy * s - dz * b, hip[2] + dz * s + dy * b]; // s: naik sepanjang badan, b: ke depan
  const el = [.375, (sh[1] + hand[1]) / 2 - .075, (sh[2] + hand[2]) / 2 - .07], wr = [lerp(el[0], hand[0], .8), lerp(el[1], hand[1], .8), lerp(el[2], hand[2], .8)], tilt = Math.atan2(dz, dy);
  // jaket: pinggang, dada, belikat, bahu, lengan, kerah
  const badan = un(.09, ell(T(.03), [.158, .1, .125], tilt), ell(T(.2), [.142, .16, .112], tilt), ell(T(.37, .005), [.182, .16, .122], tilt), sym(ell(T(.39, -.055, .085), [.075, .1, .06], tilt)));
  const bahu = sym(un(.05, cone([.05, neck[1] - .045, neck[2] - .02], sh, .062, .073), cone(sh, el, .071, .055), cone(el, wr, .056, .042))), kerah = cone(T(.47, 0), T(.545, .012), .078, .066);
  const jaket0 = un(.055, badan, bahu, kerah), S = (p, r) => [p[0], p[1], p[2], r], S2 = (p, r) => [S(p, r), [-p[0], p[1], p[2], r]];
  const jaket = lipat(jaket0, .0085, [...S2(el, .16), ...S2([.12, T(.1)[1], T(.1)[2]], .16), S(T(.12, -.1), .14), ...S2([.13, sh[1] - .09, sh[2]], .1)]);
  k.sdf(jaket, ['jaket', JK, .5]); yield;
  // panel aksen di bahu dan lengan, garis pantul, jahitan, manset, ban pinggang
  k.pola(jaket, .003, (x, y, z) => { const q = (y - sh[1]) * .8 - (abs(x) - sh[0]) * .5 + (z - sh[2]) * .1; return max(abs(q - .012) - .034, .1 - abs(x), abs(x) - .3); }, ['aksen', JK, .45]);
  const lb = (s, w) => (x, y, z) => max(abs((y - hip[1]) * dy + (z - hip[2]) * dz - s) - w, abs(x) - .2); k.pola(jaket, .003, lb(.215, .011), [0xe9ecec, PL, .28, .3]).pola(jaket, .003, lb(-.045, .03), [0x17171a, JK, .8]);
  k.sdf(grow(cone([lerp(el[0], wr[0], .9), lerp(el[1], wr[1], .9), lerp(el[2], wr[2], .9)], wr, .045, .043), .002), [0x17171a, JK, .8], true); yield;
  // sarung tangan: telapak, empat jari, jempol, pelindung buku jari
  const jari = []; for (let i = 0; i < 4; i++) { const x = hand[0] + (i - 1.5) * .0205, y = hand[1], z = hand[2]; jari.push(cone([x, y + .012, z + .012], [x, y + .008, z + .043], .0125, .0115), cone([x, y + .008, z + .043], [x, y - .024, z + .04], .0115, .01)); }
  k.sdf(un(.008, box([hand[0], hand[1] + .008, hand[2] - .006], [.043, .018, .036], .016, .25), cone(wr, [hand[0], hand[1], hand[2] - .025], .034, .031), ...jari, cone([hand[0] - .035, hand[1] - .004, hand[2] - .01], [hand[0] - .045, hand[1] - .026, hand[2] + .024], .014, .011)), [0x1b1b1e, JK, .6], true, .0085 * HALUS).sdf(box([hand[0], hand[1] + .023, hand[2] + .004], [.034, .008, .013], .007, .25), ['aksen', PL, .3], true, .0075 * HALUS); yield;
  // celana jin
  const bt = ell([0, hip[1] - .005, hip[2] - .01], [.158, .1, .135]), an = [ft[0], ft[1] + .055, ft[2] - .02], kaki = sym(un(.04, cone([.085, hip[1] - .02, hip[2] + .02], kn, .098, .069), cone(kn, an, .068, .05)));
  k.sdf(lipat(un(.06, bt, kaki), .0095, [...S2(kn, .15), ...S2(an, .13), ...S2([.1, hip[1], hip[2] + .08], .13)]), [0x28344f, JN, .8]); yield;
  // sepatu: badan, sol, tali
  const sp = un(.03, cone(an, [ft[0], ft[1] + .005, ft[2] - .035], .044, .045), ell([ft[0], ft[1] - .022, ft[2] + .03], [.043, .036, .118]), ell([ft[0], ft[1] - .03, ft[2] + .095], [.042, .028, .05])), so = (x, y, z) => y - (ft[1] - .04);
  k.sdf(and(sp, (x, y, z) => -so(x, y, z)), [0x23201f, JK, .42], true, .0095 * HALUS).sdf(and(grow(sp, .005), (x, y, z) => max(so(x, y, z), ft[1] - .064 - y)), [0xe6e1d6, PL, .7], true, .0095 * HALUS); for (let i = 0; i < 4; i++) k.tube([[ft[0] - .026, ft[1] + .008 - i * .006, ft[2] + .02 + i * .017], [ft[0], ft[1] + .021 - i * .007, ft[2] + .024 + i * .017], [ft[0] + .026, ft[1] + .008 - i * .006, ft[2] + .02 + i * .017]], .0028, [0xe6e1d6, JK, .8], 8, 5, true); yield;
  // helm full face: cangkang, dagu, bukaan, kaca, garis, ventilasi, spoiler
  k.sdf(cone([0, neck[1] - .02, neck[2]], [hd[0], hd[1] - .07, hd[2]], .062, .06), [0x141417, JK, .9]);
  const H = f => rotd(f, hd, o.cr * -.12 + .04), ck = un(.05, ell0(.128, .14, .152), rotd(ell0(.1, .06, .085), [0, -.072, .072])), buka = rotd(box0(.112, .044, .09, .036), [0, .012, .142]), shell = cut(ck, .008, buka, (x, y, z) => y + .125 - z * .12);
  k.sdf(H(shell), ['helm', CT, .14], false, .0095 * HALUS); yield;
  k.sdf(H(and(grow(ck, -.004), rotd(box0(.12, .05, .1, .036), [0, .012, .142]))), KCA, false, .0095 * HALUS);
  k.sdf(H(and(grow(ck, .0016), (x, y, z) => max(abs(abs(x) - .034) - .011, .06 - max(y, -z * .9)))), ['aksen', CT, .16], false, .0085 * HALUS).sdf(H(and(grow(ck, .0014), (x, y, z) => max(abs(y + .062 + z * .1) - .013, z - .06))), ['aksen', CT, .16], false, .0085 * HALUS);
  k.sdf(H(un(.012, sym(rotd(box0(.024, .008, .034, .007), [.05, .124, .04], .28)), rotd(box0(.075, .007, .03, .006), [0, .098, -.112], -.75))), HMT, false, .008 * HALUS).sdf(H(cut(rotd(ell0(.118, .02, .135), [0, -.117, -.012], .12), .008, rotd(ell0(.09, .03, .105), [0, -.13, -.01]))), [0x101012, KR, .8], false, .009 * HALUS).sdf(H(sym(cylx([.128, .012, .045], .021, .009, .004))), HMT, false, .008 * HALUS); yield;
  k.ao(); out.rider = k.jadi();
  // cetakan punggung mengikuti lengkung jaket
  const proj = (f, w, h, c, dir, up, n = 18) => { const g = new THREE.PlaneGeometry(w, h, n, n), p = g.attributes.position, D = new V3(...dir).normalize(), Up = new V3(...up).normalize(), R = new V3().crossVectors(Up, D.clone().negate()), v = new V3(), O = new V3(...c); for (let i = 0; i < p.count; i++) { v.copy(O).addScaledVector(R, p.getX(i)).addScaledVector(Up, p.getY(i)).addScaledVector(D, -.3); for (let s = 0; s < 40; s++) { const d = f(v.x, v.y, v.z); if (d < .0035) break; v.addScaledVector(D, max(d * .8, .001)); } p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
  out.punggung = proj(jaket, .25, .25, T(.335), [0, -dz, dy], [0, dy, dz]); out.helmBelakang = proj(H(ck), .1, .05, [hd[0], hd[1] - .02, hd[2]], [0, .05, 1], [0, 1, -.05], 10); return out;
}

// ---------- motor ----------
function* motor(t, warna, out, res) {
  const { lift, scoot, sy, hb } = pose(t), k = new Rakit(res), parkir = warna === 'warna', v = t === 'vespa', r = v ? .24 : t === 'matic' ? .26 : t === 'trail' ? .33 : .3, fz = .68, rz = -.6, CAT = [warna, CT, .15], light = warna === 'warna' ? warna : C.set(warna).offsetHSL(.01, 0, .12).getHex(), CAT2 = [light, CT, .16], JOK = [v ? 0x5b331d : 0x17171a, JO, .5], fx = .092;
  k.polos = parkir; const simpan = [HALUS, SG, LS]; if (parkir) [HALUS, SG, LS] = [2.4, .36, .42];
  // garpu: as krom, tabung luar, segitiga, kaliper, selang rem
  for (const s of [1]) {
    const bw = [fx, r, fz], at = [fx * .95, hb - .09, .42], mid = [fx, lerp(r, hb, .47), lerp(fz, .42, .47)];
    if (v) k.sdf(un(.02, cone([.05, r, fz], [.05, r + .2, fz - .09], .024, .022), cone([.05, r + .2, fz - .09], [0, r + .34, .5], .022, .03)), CAT, false).tube([[.075, r + .02, fz], [.08, r + .16, fz - .06]], .016, BJ);
    else { k.bar(mid, at, .0165, KRM, .0165, true, 20).bar(bw, mid, .027, t === 'trail' ? BJ : t === 'sport' ? [0xc89b3c, MT, .25, 1] : [0x33353a, MT, .35, .9], .025, true, 20).geo(new THREE.TorusGeometry(.0225, .006, 8, 20), KRT, 0, -9, 0); k.both(rbox(.05, .06, .07, .014), BJ, fx, r, fz);
      if (t === 'trail') for (let i = 0; i < 9; i++) k.both(new THREE.TorusGeometry(.024 + (i % 2) * .006, .006, 6, 18), KRT, ...[0, 1, 2].map(q => lerp(mid[q], at[q], i * .05)), Math.PI / 2 - .45); }
    k.sdf(box([.108, r + .085, fz - .085], [.02, .043, .028], .009, -.6), [t === 'sport' ? 0xd8a21c : 0x8a2418, CT, .3, .4], false, .009 * HALUS).tube([[.11, r + .13, fz - .1], [.125, .62, .55], [.09, hb - .12, .47], [.16, hb + .02, .44]], .0055, KRT, 24, 7);
  }
  k.sdf(un(.02, box([0, hb - .08, .42], [.125, .015, .035], .01, -.4), box([0, hb - .24, .475], [.125, .017, .036], .01, -.4), cone([0, hb - .27, .45], [0, hb - .05, .37], .03, .03)), BJ, false, k.res); yield;
  // setang, handel, saklar, karet, spion, kabel
  const SB = t === 'sport' ? [[.07, hb - .03, .42], [.18, hb + .0, .38], [.29, hb + .012, .33], [.4, hb + .012, .3]] : [[0, hb - .03, .4], [.1, hb - .015, .395], [.2, hb + .02, .36], [.3, hb + .012, .325], [.405, hb + .012, .3]];
  k.tube(SB, .0125, v ? KRM : HMT, 26, 12, true); const g0 = new V3(.285, hb + .012, .331), g1 = new V3(.4, hb + .012, .3), gp = []; for (let i = 0; i <= 26; i++) gp.push([.0175 + (i % 2) * .0018 + (i < 2 || i > 24 ? .005 : 0), i / 26 * .118]); { const g = lathe(gp, 18); putar(g, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), g1.clone().sub(g0).normalize())); k.both(g, KRT, g0.x, g0.y, g0.z); }
  k.both(rbox(.05, .042, .05, .012), PLS, .255, hb + .014, .345).both(new THREE.SphereGeometry(.007, 8, 6), [0xc82018, PL, .3], .245, hb + .034, .325).both(new THREE.CylinderGeometry(.013, .017, .014, 14), ALU, .408, hb + .012, .298, 0, 0, Math.PI / 2);
  k.tube([[.25, hb + .014, .375], [.3, hb + .012, .385], [.36, hb + .006, .372], [.415, hb + .002, .345]], .0068, ALU, 16, 8, true); k.both(rbox(.04, .03, .04, .008), [0x26282c, PL, .3], .215, hb + .045, .385);
  for (const [a, b, c] of [[.24, .16, .02], [.23, .1, -.015], [.22, .2, .035]]) k.tube([[a, hb + .01, .38], [a * .82, hb + .012 + c * .6, .44], [b * .6, hb - .05, .475], [b * .45, hb - .28, .44], [.03, .62, .3]], .0048, KRT, 26, 6, true);
  if (t === 'sport') k.sdf(sym(un(.01, cone([.17, 1.03, .6], [.29, 1.12, .52], .011, .012), ell([.325, 1.13, .505], [.062, .034, .03], 0, .3))), HMT).both(new THREE.SphereGeometry(1, 20, 12).scale(.052, .027, .006), KCA, .325, 1.13, .478, 0, .3);
  else { k.tube([[.235, hb + .03, .36], [.25, hb + .11, .37], [.3, hb + .185, .375], [.325, hb + .2, .375]], .0062, v ? KRM : HMT, 18, 8, true); v ? k.both(new THREE.SphereGeometry(1, 24, 14).scale(.062, .062, .026), KRM, .335, hb + .235, .37) : k.sdf(box([.335, hb + .222, .372], [.073, .043, .019], .018, 0, .12, .1), HMT, true, .0095 * HALUS); k.both(new THREE.SphereGeometry(1, 24, 12).scale(v ? .054 : .063, v ? .054 : .033, .004), KCA, .335, hb + (v ? .235 : .222), v ? .347 : .352, 0, .12, v ? 0 : .1); }
  yield;
  // rangka, lengan ayun, per, standar, pijakan
  k.sdf(sym(un(.02, cone([.1, r, rz], [.085, .4 + lift, -.08], .024, .028), box([.1, r, rz], [.014, .035, .06], .01))), scoot ? BJ : ALU);
  for (const s of scoot ? [-1] : [-1, 1]) { const a = new V3(s * .128, r + .07, rz + .02), b = new V3(s * .128, sy - .13, rz + .12), pts = [], D = b.clone().sub(a), N = 7; for (let i = 0; i <= N * 12; i++) { const q = i / 12 * 6.2832; pts.push(new V3(Math.cos(q) * .029, i / (N * 12) * D.length() * .72 + .05, Math.sin(q) * .029)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), isTouch ? 70 : 110, .0058, isTouch ? 4 : 6); putar(g, new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize())); k.geo(g, t === 'sport' || t === 'naked' ? [0xe0b020, CT, .25, .2] : [0xc92018, CT, .25, .2], ...a.toArray()); k.bar(a.toArray(), b.toArray(), .012, KRM).bar(a.toArray(), a.clone().lerp(b, .28).toArray(), .024, BJ).geo(new THREE.CylinderGeometry(.034, .034, .012, 18), BJ, ...a.clone().lerp(b, .2).toArray()).geo(new THREE.CylinderGeometry(.034, .034, .014, 18), BJ, ...a.clone().lerp(b, .95).toArray()); }
  if (!scoot) { k.both(rbox(.09, .02, .034, .007), KRT, .185, .335 + lift, -.075); for (let i = 0; i < 5; i++) k.both(rbox(.007, .008, .036, .002), KRT, .155 + i * .015, .347 + lift, -.075); k.bar([-.15, .33 + lift, -.075], [.15, .33 + lift, -.075], .012, BJ).both(rbox(.07, .016, .028, .006), KRT, .18, .4 + lift, -.36).bar([.1, .4 + lift, -.3], [.16, .4 + lift, -.36], .009, BJ, .009, true); k.tube([[.15, .33 + lift, -.05], [.17, .3 + lift, .04], [.175, .31 + lift, .1]], .007, ALU, 12, 8, true); }
  k.tube([[-.11, .3, -.08], [-.16, .17, -.16], [-.2, .1, -.24]], .0095, HMT, 12, 8); yield;
  // mesin
  if (!scoot) {
    const e = lift * .6; k.sdf(un(.025, box([0, .37 + e, .02], [.098, .075, .15], .035), cylx([.085, .38 + e, .065], .088, .038, .014), cylx([-.085, .37 + e, -.01], .08, .042, .014), cylx([-.08, .36 + e, .1], .056, .036, .012)), [0x86898e, MT, .4, .95]);
    k.geo(new THREE.CylinderGeometry(.052, .06, .012, 32), KRM, .127, .38 + e, .065, 0, 0, Math.PI / 2).geo(new THREE.CylinderGeometry(.045, .05, .01, 32), HMT, -.131, .37 + e, -.01, 0, 0, Math.PI / 2); for (let i = 0; i < 7; i++) { const a = i * .8976; k.baut(.126, .38 + e + Math.cos(a) * .075, .065 + Math.sin(a) * .075, .0065).baut(-.13, .37 + e + Math.cos(a) * .067, -.01 + Math.sin(a) * .067, .006); }
    const lay = t === 'bebek' ? 1.35 : .32, cy = Math.cos(lay), cz = Math.sin(lay), o = [0, .42 + e, t === 'bebek' ? .13 : .07]; for (let i = 0; i < 9; i++) { const q = .015 + i * .0165; k.geo(rbox(.17 - (i > 6 ? .02 : 0), .006, .165, .0028), ALU, 0, o[1] + cy * q, o[2] + cz * q, lay); } k.geo(rbox(.115, .16, .115, .02), BJ, 0, o[1] + cy * .07, o[2] + cz * .07, lay).geo(rbox(.13, .055, .13, .018), ALU, 0, o[1] + cy * .18, o[2] + cz * .18, lay).bar([.066, o[1] + cy * .17, o[2] + cz * .17], [.09, o[1] + cy * .175, o[2] + cz * .175], .009, [0xe9e6dc, PL, .3]);
    k.tube([[.09, o[1] + cy * .175, o[2] + cz * .175], [.13, o[1] + cy * .16 + .05, o[2] + .05], [.09, .66, .1]], .0045, KRT, 14, 6);
    const ch = []; for (let i = 0; i < 56; i++) { const q = i / 56, up = q < .5, u = up ? q * 2 : 2 - q * 2; ch.push([lerp(-.02, rz, u), up ? lerp(.41 + e, r + .092, u) : lerp(.33 + e, r - .092, u) - Math.sin(u * 3.14) * .012]); } ch.forEach(([z, y], i) => { const n = ch[(i + 1) % 56], a = Math.atan2(n[0] - z, n[1] - y); k.geo(rbox(i % 2 ? .012 : .017, .021, .012, .004), [0x94907f, MT, .4, 1], -.078, y, z, a); });
    k.sdf(box([-.1, r + .125, -.36], [.008, .012, .2], .006, .1), HMT);
    // knalpot: leher biru-emas, tabung, pelindung panas, ujung
    const hi = t === 'trail' ? .3 : 0, ex = o[1] + cy * .15, ez = o[2] + cz * .15 + .07, E1 = t === 'sport' ? [.185, r + .12, -.42] : [.17, r + hi * 1.1 + .0, -.3], E2 = t === 'sport' ? [.21, r + .27, -.86] : t === 'trail' ? [.185, r + .43, -.82] : [.195, r + .085, -.84];
    k.tube([[.03, ex, ez], [.06, ex - .04, ez + .07], [.1, t === 'trail' ? .52 : .3, ez + .04], [.135, (t === 'trail' ? .56 : .235), .04], [.15, lerp(.24, E1[1], .6), -.16], E1], .0205, [0xb08d5e, MT, .24, 1], 40, 14).geo(new THREE.TorusGeometry(.024, .006, 8, 20), KRM, .03, ex, ez);
    { const A = new V3(...E1), D = new V3(...E2).sub(A), l = D.length(), rs = t === 'bebek' ? .04 : .05, q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.clone().normalize()), pr = [[.021, -.02], [.026, 0], [rs * .86, .05], [rs, .09], [rs, l - .07], [rs * .97, l - .066], [rs * .97, l - .058], [rs, l - .054], [rs * .93, l - .01], [rs * .6, l], [rs * .52, l], [rs * .5, l - .05], [.002, l - .05]], g = lathe(pr, 32); putar(g, q); k.geo(g, t === 'bebek' ? KRM : t === 'sport' ? [0x2a2b2f, MT, .28, .9] : ALU, ...E1);
      for (let i = 0; i < 4; i++) { const g = rbox(.012, l * .13, .042, .005); g.translate(rs + .005, l * (.27 + i * .15), 0); putar(g, q); k.geo(g, t === 'bebek' ? HMT : KRM, ...E1); } }
  } else {
    k.sdf(un(.03, cylx([-.13, .3, -.18], .075, .035, .014), cylx([-.13, r + .02, rz + .03], .083, .035, .014), box([-.13, .3, -.38], [.034, .066, .2], .02, .07)), [0x707378, MT, .42, .9]); for (let i = 0; i < 6; i++) k.geo(rbox(.008, .09, .01, .003), HMT, -.166, .305, -.26 - i * .035, .3); for (let i = 0; i < 8; i++) { const a = i * .785; k.baut(-.166, (i < 4 ? .3 : r + .02) + Math.cos(a) * .066, (i < 4 ? -.18 : rz + .03) + Math.sin(a) * .066, .006); }
    k.sdf(box([-.14, r + .15, -.44], [.035, .05, .14], .02), PLS); for (let i = 0; i < 6; i++) k.geo(rbox(.13, .13, .006, .003), ALU, .02, .34, -.05 - i * .016);
    k.tube([[.04, .3, -.1], [.1, .2, -.16], [.15, .22, -.3], [.165, r + .0, -.42]], .018, [0xa08560, MT, .3, 1], 24, 12); k.sdf(un(.02, cone([.17, r + .01, -.42], [.185, r + .055, -.78], .05, .046), cone([.185, r + .055, -.78], [.186, r + .06, -.83], .03, .022)), HMT); for (let i = 0; i < 5; i++) k.geo(rbox(.01, .034, .03, .004), KRM, .232, r + .02 + i * .0075, -.47 - i * .06, .12);
  }
  yield;
  // spatbor, lampu belakang, sein, dudukan pelat, behel
  const spat = (zc, R, w, a0, a1, th = .007) => { const c0 = Math.cos((a0 + a1) / 2), s0 = Math.sin((a0 + a1) / 2), ha = (a1 - a0) / 2, ca = Math.cos(ha), sa = Math.sin(ha); return (x, y, z) => { const Y = y - r, Zz = z - zc, l = hyp(Y, Zz), R1 = R - x * x * 2.6; let d = max(abs(l - R1) - th, abs(x) - w); const u = Y * c0 + Zz * s0, q = abs(Zz * c0 - Y * s0); return max(d, (q * ca - u * sa)) - .003; }; };
  const kecil = max(.0095 * HALUS, k.res * .8);
  if (t !== 'trail') k.sdf(un(.012, spat(fz, r + .05, .072, -1.25, .85), sym(cone([.07, r + .06, fz + .0], [.074, r + .28, fz - .1], .012, .014))), t === 'naked' ? HMT : CAT, false, kecil).sdf(spat(rz, r + .06, .07, -1.75, .3), PLS, false, kecil);
  else k.sdf(loft(.26, 1.12, [[0, .87], [.35, .905], [.7, .89], [1, .82]], [[0, .8], [.35, .862], [.7, .85], [1, .785]], [[0, .05], [.35, .1], [1, .05]], 3), CAT).sdf(spat(rz, r + .1, .06, -1.3, .1), PLS, false, kecil);
  const tz = t === 'sport' ? -.86 : -.84, ty = sy + (t === 'sport' ? .12 : -.06), lw = v ? .055 : t === 'naked' || t === 'sport' ? .085 : .1;
  k.sdf(box([0, ty, tz + .01], [lw + .012, v ? .045 : .036, .034], .018), PLS, false, kecil).sdf(box([0, ty, tz - .006], [lw, v ? .036 : .026, .034], .016), LRM, false, kecil);
  k.sdf(sym(un(.008, cone([.06, ty - .062, tz + .04], [.13, ty - .066, tz + .012], .0085, .008), ell([.16, ty - .066, tz + .004], [.035, .019, .024]))), HMT, false, kecil).both(new THREE.SphereGeometry(1, 18, 12).scale(.031, .0155, .012), SEIN, .16, ty - .066, tz - .013);
  k.sdf(sym(un(.008, cone([.07, hb - .15, .46], [.15, hb - .15, .5], .0085, .008), ell([.178, hb - .15, .505], [.034, .019, .024]))), HMT, false, kecil).both(new THREE.SphereGeometry(1, 18, 12).scale(.03, .0155, .012), SEIN, .178, hb - .15, .521);
  k.sdf(un(.02, box([0, ty - .13, tz - .02], [.045, .12, .009], .007, .22), box([0, ty - .19, tz - .06], [.115, .062, .005], .005, .08), box([0, ty - .33, tz - .045], [.075, .09, .005], .005, .06)), PLS, false, kecil).geo(rbox(.05, .014, .02, .005), HMT, 0, ty - .112, tz - .064).geo(rbox(.032, .007, .008, .002), LMP, 0, ty - .121, tz - .068).geo(rbox(.052, .024, .006, .003), [0xc01810, MR, .3], 0, ty - .282, tz - .062);
  if (t !== 'sport') k.tube([[.1, sy - .02, -.55], [.115, sy + .035, -.72], [.09, sy + .045, -.88], [0, sy + .045, -.925], [-.09, sy + .045, -.88], [-.115, sy + .035, -.72], [-.1, sy - .02, -.55]], .0125, t === 'bebek' || v ? KRM : HMT, 40, 12);
  yield;
  // bodi per jenis; tiap panel terpisah supaya celah antarpanelnya nyata
  const jok = f => { k.sdf(f, JOK); k.sdf(and(grow(f, .0035), (x, y, z) => abs(y - (sy - .045) - .18 * max(0, -.35 - z) * .4) - .0045), [v ? 0xd9c9a4 : 0x8a1f18, PL, .5], false, kecil); };
  const lampu = (y, z, R) => { k.geo(lathe([[R * .3, -R * .9], [R * .85, -R * .55], [R * 1.08, -.012], [R * 1.12, 0], [R * 1.08, .01], [R * .98, .012], [R * .98, 0]], 36).rotateX(Math.PI / 2), KRM, 0, y, z).geo(new THREE.SphereGeometry(1, 28, 14).scale(R, R, R * .32), parkir ? KCA : LMP, 0, y, z); };
  const spido = (y, z, R) => { k.geo(lathe([[0, 0], [R * .9, 0], [R, .02], [R * 1.05, .026], [R * .94, .028]], 28).rotateX(-.95), HMT, 0, y, z).geo(new THREE.CircleGeometry(R * .9, 28), [0x35b8d8, SN, .1], 0, y + .012, z - .018, -.95 - Math.PI / 2 + Math.PI); };
  const lub = (n, x, y, z, dz, rx, ry = 0, w = .02, h = .05) => { for (let i = 0; i < n; i++) k.both(rbox(.008, h, w * .5, .0035), HMT, x, y, z + i * dz, rx, ry); };
  if (t === 'bebek') {
    const bdn = cut(loft(-.83, .0, [[0, .765], [.3, .775], [.7, .75], [1, .62]], [[0, .69], [.35, .57], [.7, .46], [1, .44]], [[0, .06], [.35, .125], [.75, .142], [1, .1]], 2.7), .02, sym(ell([.165, .55, -.4], [.03, .04, .2], .12))); k.sdf(bdn, CAT); yield;
    const pita = (q, w) => (x, y, z) => { const c = .688 - (z + .5) * .16 + q; return max(abs(y - c) - w * clamp((z + .85) * 3, .15, 1), z + .08); }; k.pola(bdn, .002, pita(0, .017), [0xf4f1e8, CT, .16]).pola(bdn, .002, pita(-.034, .0055), [0xffc71f, CT, .16]);
    k.sdf(un(.05, cone([0, .47, -.06], [0, .63, .2], .072, .068), cone([0, .63, .2], [0, .86, .37], .068, .078)), CAT); yield;
    const sayap = (x, y, z) => { const v = clamp((y - .33) / .56, 0, 1), xs = .1 + .075 * Math.sin(v * 2.5) - (z - .3) * .1 + (z - .36) ** 2 * 1.9, zc = .345 + .1 * v, hw = .075 + .06 * Math.sin(v * 3.14) - .03 * v; return smax(abs(x - xs) * .8 - max(.007, k.res * .55), smax(abs(z - zc) - hw, abs(y - .61) - .27, .05), .008); }; k.sdf(sayap, CAT, true, kecil).pola(sayap, .002, (x, y, z) => abs((y - .6) * .75 + (z - .38) * .65) - .013, [0xf4f1e8, CT, .16], true).pola(sayap, .002, (x, y, z) => abs((y - .558) * .75 + (z - .38) * .65) - .005, [0xffc71f, CT, .16], true); yield;
    k.sdf(loft(.36, .565, [[0, .92], [.5, .93], [1, .86]], [[0, .52], [.5, .56], [1, .68]], [[0, .12], [.55, .1], [1, .045]], 2.6), CAT2); lub(3, .105, .77, .43, .028, -.5, -.25);
    const btk = un(.03, loft(.3, .53, [[0, 1.07], [.55, 1.1], [1, 1.0]], [[0, .985], [1, .945]], [[0, .13], [.55, .135], [1, .085]], 2.6), sym(cone([.08, 1.03, .39], [.2, 1.045, .355], .036, .024))); k.sdf(btk, CAT); lampu(1.012, .528, .068); spido(1.085, .33, .045);
    jok(loft(-.86, .0, [[0, .86], [.35, .845], [.62, .805], [1, .8]], [[0, .765], [.5, .745], [1, .7]], [[0, .09], [.35, .138], [.7, .128], [1, .075]], 3)); k.sdf(box([0, .62, .33], [.045, .05, .012], .01, .5), PLS);
  } else if (t === 'sport') {
    const fr = cut(loft(-.26, .8, [[0, .52], [.3, .8], [.62, .985], [.86, .93], [1, .75]], [[0, .3], [.4, .245], [.72, .4], [1, .66]], [[0, .15], [.35, .218], [.68, .212], [.9, .12], [1, .05]], 2.5), .018, sym(ell([.235, .52, .1], [.07, .11, .15], .5)), sym(ell([.24, .68, .42], [.05, .035, .13], -.35)), loft(-.4, .42, [[0, .8], [1, .8]], [[0, .2], [1, .3]], [[0, .13], [1, .14]], 3), (x, y, z) => hyp(y - r, z - fz) - r - .035); k.sdf(fr, CAT); yield;
    k.pola(fr, .002, (x, y, z) => abs((y - .6) * .8 - (z - .2) * .45) - .022, [0xf3f0e8, CT, .16]).pola(fr, .002, (x, y, z) => abs((y - .53) * .8 - (z - .2) * .45) - .008, [0xffd21f, CT, .16]); yield;
    const tk = cut(un(.05, loft(-.14, .5, [[0, .84], [.42, 1.0], [.75, .985], [1, .9]], [[0, .72], [1, .78]], [[0, .085], [.45, .172], [.8, .16], [1, .1]], 2.6)), .03, sym(ell([.215, .83, -.02], [.075, .075, .17], 0, .25))); k.sdf(tk, CAT).geo(lathe([[0, .012], [.026, .012], [.034, .006], [.037, 0], [.037, -.01]], 28), ALU, 0, .998, .16, .1);
    k.sdf(cut(loft(-.95, -.12, [[0, 1.005], [.3, .985], [.72, .87], [1, .83]], [[0, .945], [.4, .82], [1, .66]], [[0, .05], [.3, .11], [.75, .135], [1, .13]], 2.5), .014, sym(ell([.12, .93, -.72], [.035, .017, .12], .12))), CAT); yield;
    k.sdf(loft(.34, .73, [[0, 1.17], [.45, 1.125], [1, .945]], [[0, .93], [1, .9]], [[0, .125], [.6, .11], [1, .065]], 2.4), KCA).sdf(sym(box([.082, .8, .728], [.055, .013, .03], .009, -.25, .45, .28)), LMP, false, kecil).sdf(sym(box([.082, .795, .72], [.066, .024, .03], .012, -.25, .45, .28)), HMT, false, kecil); spido(1.02, .42, .05);
    k.sdf(loft(-.5, -.13, [[0, .925], [.5, .895], [1, .875]], [[0, .85], [1, .82]], [[0, .09], [.5, .15], [1, .08]], 3), JOK).sdf(loft(-.8, -.52, [[0, 1.045], [.5, 1.02], [1, .965]], [[0, .98], [1, .93]], [[0, .06], [.6, .09], [1, .1]], 3), JOK).sdf(sym(un(.03, cone([.13, .74, .36], [.14, .62, -.02], .028, .034), cone([.14, .62, -.02], [.12, .42, -.12], .034, .028))), ALU);
  } else if (t === 'naked' || t === 'trail') {
    const L = lift, tr = t === 'trail', w = tr ? .12 : .178; k.sdf(cut(loft(-.15, .43, [[0, .82 + L], [.45, 1.005 + L], [.8, .985 + L], [1, .9 + L]], [[0, .74 + L], [.5, .7 + L], [1, .76 + L]], [[0, .075], [.5, w], [.8, w * .94], [1, .09]], 2.6), .03, sym(ell([w + .035, .83 + L, -.05], [.06, .07, .16], 0, .2))), CAT).geo(lathe([[0, .012], [.026, .012], [.034, .006], [.037, 0], [.037, -.01]], 28), ALU, 0, 1.0 + L, .14, .05); yield;
    k.sdf(sym(rotd(cut(box0(.012, .105, .17, .011), .01, rotd(box0(.03, .022, .09, .01), [.012, -.03, .02])), [tr ? .15 : .2, .77 + L, .3], .5, tr ? -.16 : -.22, .12)), tr ? [0xf3f0e8, CT, .18] : CAT2, false, kecil); lub(4, tr ? .163 : .212, .745 + L, .26, .03, .5, -.2);
    k.sdf(sym(loft(-.93, -.28, [[0, .9 + L], [.5, .845 + L], [1, .78 + L]], [[0, .85 + L], [.5, .73 + L], [1, .6 + L]], [[0, .035], [.5, .12], [1, .145]], 2.6)), CAT); yield;
    jok(tr ? loft(-.84, .06, [[0, .945 + L], [.5, .905 + L], [1, .92 + L]], [[0, .84 + L], [1, .8 + L]], [[0, .075], [.5, .115], [1, .07]], 3) : un(.03, loft(-.42, -.06, [[0, .9], [.5, .855], [1, .87]], [[0, .8], [1, .76]], [[0, .13], [.5, .15], [1, .09]], 3), loft(-.85, -.42, [[0, .955], [1, .915]], [[0, .87], [1, .82]], [[0, .07], [1, .12]], 3)));
    for (const s of [1]) k.tube([[.03, hb - .15, .4], [.11, .8 + L, .27], [.135, .72 + L, -.02], [.125, .52 + L, -.12], [.11, .4 + L, -.12]], .017, t === 'naked' ? [0xb01c14, CT, .25] : BJ, 26, 12, true).tube([[.03, hb - .24, .43], [.09, .6 + L * .5, .33], [.1, .4 + L * .5, .22], [.1, .28 + L * .6, .1]], .015, t === 'naked' ? [0xb01c14, CT, .25] : BJ, 26, 12, true).bar([.115, .79 + L, .24], [.09, .56 + L * .5, .32], .011, t === 'naked' ? [0xb01c14, CT, .25] : BJ, .011, true).bar([.13, .72 + L, -.02], [.09, .56 + L * .5, .32], .011, t === 'naked' ? [0xb01c14, CT, .25] : BJ, .011, true);
    if (!tr) { k.geo(rbox(.25, .2, .03, .01), HMT, 0, .56, .36, -.25); for (let i = 0; i < 16; i++) k.geo(rbox(.225, .003, .006, .001), ALU, 0, .478 + i * .0106, .381 - i * .0027, -.25); lampu(.885, .545, .092); k.sdf(and(ell([0, .9, .5], [.13, .14, .1]), box([0, 1.02, .5], [.13, .055, .1], .02)), HMT); spido(1.055, .4, .055); k.sdf(loft(-.1, .3, [[0, .3], [1, .36]], [[0, .22], [1, .26]], [[0, .11], [.5, .13], [1, .09]], 3), CAT); }
    else { k.sdf(rotd(box0(.115, .15, .018, .016), [0, 1.0, .525], -.32), CAT).sdf(rotd(box0(.075, .055, .02, .018), [0, .98, .548], -.32), HMT).sdf(rotd(box0(.066, .046, .02, .016), [0, .98, .553], -.32), LMP); spido(1.16, .4, .04); k.sdf(sym(rotd(box0(.052, .04, .03, .018), [.33, hb + .012, .4], 0, .25)), CAT); }
  } else if (v) {
    const bdn = loft(-.85, -.02, [[0, .66], [.2, .76], [.6, .775], [1, .7]], [[0, .56], [.25, .44], [.6, .33], [1, .3]], [[0, .07], [.3, .15], [.7, .155], [1, .105]], 2.4); k.sdf(cut(bdn, .02, (x, y, z) => hyp(y - r, z - rz) - r - .045), CAT); yield;
    k.sdf(sym(ell([.14, .5, -.55], [.105, .15, .27], .06)), CAT).geo(new THREE.TorusGeometry(1, .02, 6, 44).scale(.27, .15, .3), KRM, .212, .5, -.55, .06, Math.PI / 2).geo(new THREE.TorusGeometry(1, .02, 6, 44).scale(.27, .15, .3), KRM, -.212, .5, -.55, .06, Math.PI / 2); yield; lub(6, .236, .5, -.7, .03, 0, 0, .02, .07);
  } else {
    k.sdf(cut(loft(-.95, -.01, [[0, .82], [.3, .78], [.7, .74], [1, .7]], [[0, .76], [.35, .56], [.7, .43], [1, .32]], [[0, .04], [.3, .125], [.7, .155], [1, .115]], 3), .012, sym(rotd(box0(.03, .014, .25, .01), [.165, .6, -.4], .28)), (x, y, z) => hyp(y - r, z - rz) - r - .045), CAT); yield;
    k.sdf(sym(loft(-.9, -.35, [[0, .735], [1, .6]], [[0, .72], [1, .52]], [[0, .075], [.6, .146], [1, .15]], 3.4)), CAT2); lub(4, .152, .5, -.3, .03, .5);
  }
  if (scoot) {
    k.sdf(box([0, .345, .15], [.155, .03, .27], .025), v ? CAT : PLS); for (let i = 0; i < 7; i++) k.geo(rbox(.24 - (i > 5 ? .05 : 0), .007, .012, .003), v ? ALU : KRT, 0, .379, -.05 + i * .055);
    const tb = v ? .012 : .02, tameng = (x, y, z) => { const u = clamp((y - .34) / .62, 0, 1), w = v ? .235 - .06 * u * u : .2 - .075 * u * u + .02 * Math.sin(u * 6), zs = .475 - u * .115 - x * x * (v ? 1.6 : 2.3); return smax(max(abs(z - zs) * .85 - tb, y - (.985 - x * x * 1.5), .34 - y), abs(x) - w, .03); }; k.sdf(tameng, CAT, false, kecil); yield;
    if (v) { k.sdf(and(grow(tameng, .006), (x, y, z) => { const u = clamp((y - .34) / .62, 0, 1); return -(abs(x) - (.235 - .06 * u * u) + .012); }), KRM, false, kecil).sdf(loft(.42, .56, [[0, .93], [1, .8]], [[0, .42], [1, .5]], [[0, .055], [1, .035]], 2.2), CAT); lub(5, .02, .6, .555, 0, 0); k.both(rbox(.05, .012, .01, .004), KRM, .1, .8, .47, 0, -.3); }
    else { k.sdf(loft(.36, .62, [[0, .93], [.6, .9], [1, .74]], [[0, .46], [.5, .5], [1, .62]], [[0, .15], [.5, .13], [1, .05]], 3), CAT2).sdf(sym(box([.09, .76, .55], [.055, .014, .03], .01, -.5, .55, .35)), LMP, false, kecil).sdf(sym(box([.09, .755, .543], [.066, .026, .03], .013, -.5, .55, .35)), HMT, false, kecil).sdf(box([0, .7, .3], [.1, .12, .05], .03, -.25), PLS); }
    k.sdf(un(.03, loft(.27, .52, [[0, 1.085], [.55, 1.115], [1, 1.02]], [[0, .985], [1, .955]], [[0, .135], [.55, .145], [1, .085]], 2.6), sym(cone([.09, 1.035, .385], [.215, 1.05, .35], .04, .026))), CAT); lampu(1.035, .515, v ? .076 : .056); spido(1.1, .31, .046); yield;
    jok(loft(-.86, .02, [[0, .87], [.35, .85], [.62, .815], [1, .815]], [[0, .775], [.5, .745], [1, .72]], [[0, .09], [.35, .148], [.7, .138], [1, .08]], 3));
  }
  yield; k.ao(); out.body = k.jadi(); out.tz = tz; out.ty = ty; out.r = r; const gy = t === 'trail' ? 'jari' : v ? 'klasik' : t === 'matic' ? 'skuter' : 'racing'; out.wf = roda(gy, r, false); out.wr = roda(gy, r, true); [HALUS, SG, LS] = simpan; return out;
}

// ---------- orang, bajaj, angkot (dipakai berulang di pinggir jalan) ----------
function orang(gaya) {
  const k = new Rakit(isTouch ? .046 : .034), B = isTouch ? .036 : .025, a = gaya === 1; // 0 santai, 1 sorak, 2 bersedekap pakai payung
  const kaki = sym(un(.03, cone([.082, .87, 0], [.1, .47, .02], .085, .058), cone([.1, .47, .02], [.105, .1, -.01], .058, .046))); k.sdf(lipat(un(.05, kaki, ell([0, .9, 0], [.155, .1, .11])), .009, [[.1, .47, .02, .14], [-.1, .47, .02, .14], [.1, .12, 0, .12], [-.1, .12, 0, .12]]), ['aksen', JN, .8]);
  const el = a ? [.3, 1.5, .06] : gaya === 2 ? [.24, 1.1, .08] : [.245, 1.12, -.03], wr = a ? [.27, 1.78, .1] : gaya === 2 ? [.09, 1.2, .24] : [.235, .88, .06];
  k.sdf(lipat(un(.05, ell([0, 1.0, 0], [.158, .14, .115]), ell([0, 1.24, .005], [.178, .19, .118]), sym(cone([.06, 1.37, 0], [.165, 1.34, 0], .062, .066)), sym(cone([.165, 1.34, 0], [lerp(.165, el[0], .62), lerp(1.34, el[1], .62), el[2] * .62], .066, .058))), .009, [[.12, 1.05, 0, .16], [-.12, 1.05, 0, .16]]), ['warna', JK, .8]);
  k.sdf(un(.025, sym(un(.012, cone([.165, 1.34, 0], el, .04, .038), cone(el, wr, .037, .026), ell([wr[0], wr[1] + (a ? .06 : gaya === 2 ? 0 : -.055), wr[2] + .01], [.034, .056, .028]))), cone([0, 1.36, 0], [0, 1.5, .012], .054, .05), ell([0, 1.585, .018], [.076, .108, .093]), ell([0, 1.54, .048], [.052, .05, .05]), ell([0, 1.578, .112], [.012, .022, .016]), sym(ell([.077, 1.58, .012], [.012, .027, .018]))), [0x96613f, KL, .55], false, B);
  k.sdf(cut(ell([0, 1.612, .002], [.088, .1, .104]), .01, box([0, 1.55, .11], [.12, .085, .075], .03)), [0x100d0c, PL, .5], false, B).both(new THREE.SphereGeometry(.0075, 8, 6), [0x0c0a0a, KC, .1], .03, 1.592, .1); k.sdf(sym(un(.02, ell([.105, .05, .04], [.045, .036, .115]), ell([.105, .07, -.01], [.042, .05, .05]))), [0x211c1a, PL, .6], false, B);
  if (gaya === 2) { k.bar([.05, 1.2, .26], [.02, 2.12, .1], .011, KRM); const g = lathe([[0, .34], [.2, .31], [.42, .21], [.6, .02], [.61, .0], [.41, .18], [.2, .28], [0, .31]], 16); k.geo(g, ['warna', JK, .35], .02, 1.92, .1, -.1); for (let i = 0; i < 8; i++) { const q = i * .7854; k.bar([.02, 2.2, .1], [.02 + Math.cos(q) * .6, 1.93 + .06 * Math.sin(q), .1 + Math.sin(q) * .6], .004, KRM, .003, false, 5); } }
  return k.ao(.045).jadi();
}
const teks = (() => { const c = document.createElement('canvas'); c.width = 512; c.height = 512; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.anisotropy = 8; const draw = () => { g.fillStyle = '#0c0b0c'; g.fillRect(0, 0, 512, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "92px 'Lilita One',Impact,sans-serif"; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = '#c4200c'; g.fillStyle = '#ffb81e'; g.strokeText('SANTAI BOS', 256, 72, 440); g.fillText('SANTAI BOS', 256, 72, 440); g.fillStyle = '#ffb81e'; for (const x of [22, 490]) g.fillRect(x - 12, 68, 24, 6);
    g.fillStyle = '#f2b51c'; g.fillRect(0, 128, 256, 128); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(8, 136, 240, 112); g.fillStyle = '#111'; g.font = '700 62px Arial'; g.fillText('B 2706 JKT', 128, 186, 214); g.font = '700 22px Arial'; g.fillText('09 · 29', 128, 230); g.fillStyle = '#0c0b0c'; g.fillRect(256, 128, 256, 128); g.fillStyle = '#ffe9b0'; g.font = "56px 'Lilita One',Impact,sans-serif"; g.fillText('JAKARTA', 384, 192, 236); g.fillStyle = '#f4f1e6'; g.fillRect(0, 256, 512, 128); g.fillStyle = '#b3140c'; g.font = "74px 'Lilita One',Impact,sans-serif"; g.fillText('BLOK M · KOTA', 256, 324, 470); t.needsUpdate = true; }; draw(); if (document.fonts) document.fonts.load("92px 'Lilita One'").then(draw).catch(() => {}); return t; })();
const label = (k, w, h, uv, x, y, z, rx, ry) => { const g = new THREE.PlaneGeometry(w, h), o = k.c.length, u = g.attributes.uv; k.geo(g, [0xffffff, TX, .4], x, y, z, rx, ry); for (let i = 0; i < 4; i++) { k.c[o + i * 3] = lerp(uv[0], uv[2], u.getX(i)); k.c[o + i * 3 + 1] = lerp(uv[1], uv[3], u.getY(i)); k.c[o + i * 3 + 2] = 0; } };
const ban = (k, x, z, r, w) => { const p = []; k.geo(new THREE.CylinderGeometry(r * .64, r * .64, w * .5, 24).rotateZ(Math.PI / 2), BJ, x, r, z); for (let i = 0; i <= 12; i++) { const a = lerp(-1.9, 1.9, i / 12); p.push([lerp(r * .62, r, Math.pow(max(0, (Math.cos(a) + .33) / 1.33), .5)), Math.sin(a) * w]); } k.geo(lathe(p, 36).rotateZ(-Math.PI / 2), KRT, x, r, z).geo(lathe([[.02, w * .7], [r * .25, w * .75], [r * .4, w * .35], [r * .6, w * .5], [r * .66, w * .95], [r * .62, w * .6]], 28).rotateZ(-Math.PI / 2), ALU, x, r, z).geo(lathe([[.02, w * .7], [r * .25, w * .75], [r * .4, w * .35], [r * .6, w * .5], [r * .66, w * .95], [r * .62, w * .6]], 28).rotateZ(Math.PI / 2), ALU, x, r, z); };
function bajaj() {
  const k = new Rakit(isTouch ? .052 : .036), W = .62, bw = loft(-1.24, 1.16, [[0, .86], [.55, .84], [.8, .88], [1, .78]], [[0, .34], [.6, .3], [1, .42]], [[0, W * .95], [.12, W], [.62, W * .98], [.85, .4], [1, .22]], 5, .08), roda = (x, y, z) => min(max(hyp(y - .24, z + .82) - .31, .4 - abs(x)), max(hyp(y - .24, z - .86) - .33, abs(x) - .16)), pintu = box([0, .74, .12], [.9, .3, .3], .08);
  k.sdf(cut(bw, .02, roda, pintu, box([0, .8, .05], [.53, .34, .95], .06)), ['warna', CT, .2]);
  const hood = loft(-1.2, .78, [[0, 1.6], [.25, 1.72], [.7, 1.74], [1, 1.62]], [[0, .84], [1, .84]], [[0, W * .9], [.2, W * .97], [.75, W * .95], [1, W * .8]], 4.5, .1), kosong = loft(-1.16, .9, [[0, 1.56], [.3, 1.68], [1, 1.6]], [[0, .8], [1, .8]], [[0, W * .84], [.3, W * .91], [1, W * .84]], 4.5, .08);
  k.sdf(lipat(cut(hood, .015, kosong, box([0, 1.22, .3], [.9, .3, .36], .09), box([0, 1.3, -.62], [.9, .13, .24], .07), box([0, 1.36, -1.2], [.3, .11, .2], .05), box([0, 1.24, .9], [.46, .27, .4], .07)), .005, []), [0x121113, JK, .34]);
  k.sdf(box([0, 1.36, -1.17], [.3, .11, .006], .005, -.06), KCA).geo(rbox(.98, .6, .012, .005), KCA, 0, 1.24, .84, -.2); k.tube([[-.5, .93, .9], [-.5, 1.55, .775], [.5, 1.55, .775], [.5, .93, .9], [-.5, .93, .9]], .022, HMT, 90, 8).bar([.58, .82, .5], [.575, 1.5, .62], .022, HMT, .022, true).bar([.6, .8, -.2], [.59, 1.1, -.2], .024, HMT, .024, true).bar([0, .95, .895], [.2, 1.12, .87], .006, HMT); k.sdf(loft(.55, .98, [[0, .95], [1, .93]], [[0, .7], [1, .7]], [[0, .56], [1, .5]], 5, .05), ['warna', CT, .2]); k.sdf(un(.04, box([0, .55, -.62], [.5, .09, .22], .06), box([0, .84, -.86], [.5, .22, .06], .05, -.15), box([0, .58, .32], [.32, .07, .14], .05)), [0x3a1412, JO, .5]);
  k.both(new THREE.CylinderGeometry(.062, .066, .03, 28), HMT, .44, .69, -1.225, Math.PI / 2).both(new THREE.SphereGeometry(1, 24, 14).scale(.054, .054, .022), LRM, .44, .69, -1.238).both(new THREE.SphereGeometry(1, 20, 12).scale(.036, .036, .02), SEIN, .44, .56, -1.236).both(rbox(.09, .035, .01, .004), [0xf2efe8, PL, .2], .43, .42, -1.24);
  k.sdf(box([0, .61, -1.235], [.29, .15, .01], .01), ['warna', CT, .25], false, .016 * HALUS); for (const s of [-1, 1]) for (let i = 0; i < 7; i++) k.geo(rbox(.23, .014, .02, .005), ['warna', CT, .3], s * .135, .51 + i * .033, -1.25, .5).geo(rbox(.22, .01, .006, .002), [0x080808, PL, .9], s * .135, .527 + i * .033, -1.246);
  k.tube([[-.52, .36, -1.2], [-.5, .33, -1.3], [0, .33, -1.31], [.5, .33, -1.3], [.52, .36, -1.2]], .022, HMT, 40, 10).tube([[-.25, .4, 1.1], [-.2, .38, 1.24], [0, .38, 1.26], [.2, .38, 1.24], [.25, .4, 1.1]], .02, KRM, 30, 10);
  label(k, .8, .2, [0, .75, 1, 1], 0, 1.06, -1.232, .05, Math.PI); label(k, .34, .17, [0, .5, .5, .75], 0, .4, -1.338, 0, Math.PI); label(k, .5, .13, [.5, .5, 1, .75], .628, .62, -.5, 0, Math.PI / 2); label(k, .5, .13, [.5, .5, 1, .75], -.628, .62, -.5, 0, -Math.PI / 2);
  k.geo(lathe([[.03, -.06], [.075, -.03], [.092, 0], [.086, .012]], 28).rotateX(Math.PI / 2), KRM, 0, .72, 1.15).geo(new THREE.SphereGeometry(1, 24, 12).scale(.084, .084, .03), LMP, 0, .72, 1.152).tube([[-.3, 1.0, .62], [-.12, .98, .7], [.12, .98, .7], [.3, 1.0, .62]], .013, HMT); k.tube([[.5, 1.12, .74], [.6, 1.14, .8], [.66, 1.14, .8]], .008, HMT, 10, 7, true).both(new THREE.SphereGeometry(1, 18, 12).scale(.05, .065, .02), HMT, .69, 1.15, .8); k.both(rbox(.05, .5, .012, .005), HMT, .575, .3, -1.13);
  ban(k, .5, -.82, .24, .06); ban(k, -.5, -.82, .24, .06); ban(k, 0, .86, .24, .055); k.sdf((x, y, z) => max(abs(hyp(y - .24, z - .86) - .29) - .008, abs(x) - .085, .3 - y), ['warna', CT, .2]); return k.ao(.05).jadi();
}
function angkot() {
  const k = new Rakit(isTouch ? .062 : .045), W = .79, bd = loft(-1.55, 1.55, [[0, 1.74], [.1, 1.84], [.62, 1.86], [.78, 1.7], [.9, 1.08], [1, .92]], [[0, .4], [1, .4]], [[0, W * .96], [.1, W], [.85, W], [1, W * .86]], 6, .09), rd = (x, y, z) => max(min(hyp(y - .3, z + .98), hyp(y - .3, z - .98)) - .36, .5 - abs(x)), jd = (x, y, z) => { const s = max(abs(y - 1.4) - .24, abs(z + .35) - 1.02) - .02, t = abs(((z + 1.37) % .68 + .68) % .68 - .34) - .3; return max(s, t); }, bk = box([0, 1.4, -1.55], [.6, .24, .3], .06), dp = (x, y, z) => max(abs(y - 1.36) - .27, 1.0 - z, abs(x) - .68, z - 1.7) - .0;
  const kc = (x, y, z) => min(max(jd(x, y, z), .6 - abs(x)), bk(x, y, z), max(dp(x, y, z), 1.1 - y)); k.sdf(cut(bd, .012, rd, kc), ['warna', CT, .2]).sdf(and(grow(bd, -.02), (x, y, z) => min(kc(x, y, z), 9) - .02), KCA); k.sdf(and(grow(bd, .003), (x, y, z) => max(abs(y - .92) - .035, z - 1.2)), [0xf3f0e6, CT, .2]);
  k.both(rbox(.13, .24, .03, .012), LRM, .67, .86, -1.555).both(rbox(.13, .08, .032, .01), SEIN, .67, .69, -1.555).both(rbox(.24, .15, .04, .02), LMP, .52, .74, 1.545).geo(rbox(1.5, .16, .1, .03), HMT, 0, .46, -1.6).geo(rbox(1.42, .16, .1, .03), HMT, 0, .46, 1.58).geo(rbox(.5, .12, .02, .008), HMT, 0, .72, 1.56); k.both(rbox(.05, .16, .11, .02), HMT, .86, 1.2, .95); label(k, .34, .17, [0, .5, .5, .75], 0, .68, -1.575, 0, Math.PI); label(k, 1.25, .2, [0, .25, 1, .5], .797, 1.76 - .92 + .0, -.1, 0, Math.PI / 2); label(k, .9, .15, [0, .25, 1, .5], 0, 1.03, -1.572, 0, Math.PI);
  for (const x of [-.68, .68]) for (const z of [-.98, .98]) ban(k, x, z, .3, .085); return k.ao(.06).jadi();
}

// ---------- satu bahan untuk semuanya ----------
const envMap = (() => { // jalan malam: kabut hangat di cakrawala, jendela, neon, lampu
  let q = 7; const R = () => (q = q * 16807 % 2147483647) / 2147483647, neon = ['#ff3a78', '#36d6ff', '#ffb62e', '#ff4a1e', '#58ff8c', '#fff0c8'];
  const face = i => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); if (i === 2) { g.fillStyle = '#15161f'; g.fillRect(0, 0, 256, 256); g.filter = 'blur(6px)'; for (let k = 0; k < 4; k++) { g.fillStyle = '#ffce8a'; g.fillRect(30 + (k % 2) * 170, 40 + (k >> 1) * 150, 26, 14); } return c; } if (i === 3) { g.fillStyle = '#17110c'; g.fillRect(0, 0, 256, 256); return c; }
    const l = g.createLinearGradient(0, 0, 0, 256); [[0, '#15161f'], [.28, '#2a211c'], [.44, '#8a5a30'], [.5, i > 3 ? '#ffc983' : '#c98544'], [.54, '#5a3820'], [.7, '#20160f'], [1, '#17110c']].forEach(a => l.addColorStop(...a)); g.fillStyle = l; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 9; k++) { const w = 18 + R() * 34, h = 50 + R() * 70, x = R() * 256; if (i > 3 && abs(x - 128) < 50) continue; g.fillStyle = `rgb(${14 + R() * 16},${11 + R() * 10},${12 + R() * 10})`; g.fillRect(x - w / 2, 132 - h, w, h); for (let m = 0; m < 6; m++) { g.fillStyle = R() < .5 ? '#ffc56a' : '#120f10'; g.fillRect(x - w / 2 + 3 + R() * (w - 10), 132 - h + R() * h * .8, 6, 8); } g.fillStyle = neon[R() * 6 | 0]; R() < .5 ? g.fillRect(x - w * .4, 112, w * .8, 9) : g.fillRect(x, 74, 8, 40); }
    for (let k = 0; k < 3; k++) { g.fillStyle = '#ffe2ae'; g.beginPath(); g.arc(30 + k * 98, 52 + R() * 26, 6, 0, 7); g.fill(); } return c; };
  const t = new THREE.CubeTexture([0, 1, 2, 3, 4, 5].map(face)); t.needsUpdate = true; return t;
})();
const bahan = std(0xffffff, { vertexColors: true, envMap, envMapIntensity: 1.5 }, {
  uniforms: { tTx: { value: teks } }, vhead: 'attribute vec4 aM;attribute vec3 aIn,aIn2;varying vec4 vM;\n', vert: 'vM=aM;if(fract(aM.w)>.1){vColor=fract(aM.w)>.3?aIn2:aIn;vM.w=floor(aM.w);}', fhead: `varying vec4 vM;uniform sampler2D tTx;
  vec4 tetes(vec2 p,float s,float t){vec2 q=p*s,i=floor(q),f=fract(q)-.5;float h=h21(i),r=.12+.24*h*h;vec2 o=(vec2(h21(i+3.),h21(i+7.))-.5)*.5;vec2 d=(f-o)*vec2(1.,.8);float l=length(d)/r;return step(t,h21(i+11.))*vec4(d/r*step(l,1.)*l,step(l,1.),l);}\n`,
  surf: `float kd=floor(vM.w+.5),jr=distance(vW,cameraPosition),dkt=1.-smoothstep(4.,13.,jr);vec2 m=boxUV();sR=vM.x;sM=vM.y;float bsh=0.;
   if(kd==12.){diffuseColor.rgb=pow(texture2D(tTx,vColor.xy).rgb,vec3(2.2));}
   else if(kd==1.){vec2 mo=m/.7;lay(mo,4.);sR=vM.x+.3*gB.a*dkt*.6;sN.xy*=.16*dkt;diffuseColor.rgb*=(.5+.12*h21(floor(m*700.))*dkt)*(1.+.3*gB.a*dkt);sM=max(vM.y,.12);bsh=1.;}
   else if(kd==2.){lay(m/.3,4.);sR=vM.x+.18*gB.a+.1*vn(m*40.);sN.xy*=.35*dkt;diffuseColor.rgb*=.82+.3*vn(m*vec2(16.,55.));float kt=smoothstep(.55,.85,vn(m*23.)*.6+vn(m*71.)*.4)*smoothstep(.2,.4,vM.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.03,.015),kt*.55);sR+=kt*.3;bsh=.5;}
   else if(kd==3.){float a=atan(vL.y,vL.z);if(abs(vNo.x)<.75&&length(vL.yz)>.18&&abs(vL.x)<.09){float g=min(smoothstep(.05,.11,abs(fract(a*7.+abs(vL.x)*13.)-.5)),smoothstep(.003,.006,abs(abs(vL.x)-.012)));diffuseColor.rgb*=mix(.15,1.,mix(1.,g,dkt));sN.x=(1.-g)*.6*dkt;sU=m;}lay(m/.4,5.);sN.xy*=.4*dkt;diffuseColor.rgb*=.8+.5*gA.r;sR=mix(.75,.32,uRain);}
   else if(kd==4.){lay(m/.1,9.);sN.xy*=.95*dkt;diffuseColor.rgb*=mix(1.,gA.r*2.,.55*dkt)*(.8+.32*vn(m*9.));sR=mix(vM.x+.2,vM.x*.72,uRain);diffuseColor.rgb*=1.-.22*uRain*vn(m*5.+3.);diffuseColor.rgb*=.62;sR=max(sR,.46);bsh=dkt*.0+.0001;float kr=vn(m*vec2(26.,9.)+vn(m*6.)*3.);diffuseColor.rgb*=.82+.3*kr;}
   else if(kd==5.){lay(m.yx/.085,9.);sN.xy*=.8*dkt;float w=vn(m*7.);diffuseColor.rgb*=mix(1.,gA.r*2.,.8*dkt)*(.6+.75*w);diffuseColor.rgb+=vec3(.05,.065,.09)*smoothstep(.55,.9,w)*.6;sR=mix(.9,.6,uRain);}
   else if(kd==6.){diffuseColor.rgb*=.9+.2*vn(m*60.);sR=.42;}
   else if(kd==7.){vec2 q=fract(m*62.)-.5;float g=.55+.9*smoothstep(.45,.05,length(q));totalEmissiveRadiance+=diffuseColor.rgb*mix(1.,g,dkt)*2.3*(vM.x>.2?.12:1.);sG=vM.x>.2?.1:1.;diffuseColor.rgb*=.2;sR=.08;}
   else if(kd==8.){float g=.7+.5*sin(m.x*420.)*dkt;totalEmissiveRadiance+=diffuseColor.rgb*3.4*g;sG=1.;diffuseColor.rgb*=.1;}
   else if(kd==9.){sR=.045;bsh=.8;}
   else if(kd==10.){lay(m/.2,0.);sN.xy*=.25*dkt;float j=smoothstep(.0035,.0,abs(fract(vL.z*9.)-.5)/9.);diffuseColor.rgb*=(.85+.3*gA.r)*(1.-.5*j*dkt);sR=mix(.5,.3,uRain);bsh=.6;}
   else if(kd==11.){totalEmissiveRadiance+=diffuseColor.rgb*(.4+.35*step(.5,fract(m.x*90.))*dkt);sG=.35;diffuseColor.rgb*=.4;}
   else{lay(m/.16,9.);sN.xy*=.12*dkt;sR=vM.x*(1.-.25*uRain);bsh=.6;}
   if(bsh>0.&&uRain*uPBR*dkt>0.&&uMir<.5){vec4 a=tetes(m,58.,.78),b=tetes(m+.37,120.,.7);vec4 w=a.z>0.?a:b;float k=w.z*bsh*dkt;sU=m;sN.xy=mix(sN.xy,w.xy*1.25,min(k*1.6,1.));sR=mix(sR,.04,k);diffuseColor.rgb*=1.-.22*k*smoothstep(1.,.5,w.w);}
   sR=max(sR,.04);diffuseColor.rgb*=mix(.35,1.,vM.z);`,
  post: 'if(kd==1.||kd==9.){float cf=pow(1.-clamp(dot(geometry.normal,geometry.viewDir),0.,1.),3.);reflectedLight.indirectSpecular*=2.4+4.*cf;}reflectedLight.indirectDiffuse*=vM.z;reflectedLight.indirectSpecular*=vM.z*vM.z*mix(1.,.55,step(.4,vM.x));reflectedLight.directSpecular*=smoothstep(.15,.7,vM.z);' });
// warna per pembalap: posisi dan normal dipakai bersama, hanya warnanya yang disalin
function warnai(g, map) { const o = new THREE.BufferGeometry(); for (const k of ['position', 'normal']) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); const c = g.attributes.color.array.slice(), m = g.attributes.aM.array.slice(), s = g.userData.slot; for (let i = 0; i < s.length; i++) if (s[i]) { C.set(map[s[i]]); c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; m[i * 4 + 3] = Math.floor(m[i * 4 + 3]); } o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setAttribute('aM', new THREE.BufferAttribute(m, 4)); return o; }
// untuk salinan massal: warna baju dan celana dari atribut per salinan
function massal(g, n) { const o = new THREE.InstancedBufferGeometry(); for (const k of ['position', 'normal', 'color']) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); const m = g.attributes.aM.array.slice(), s = g.userData.slot; for (let i = 0; i < s.length; i++) if (s[i]) m[i * 4 + 3] = Math.floor(m[i * 4 + 3]) + (s[i] === SLOT.aksen ? .4 : .2); o.setAttribute('aM', new THREE.BufferAttribute(m, 4)); o.setAttribute('aIn', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); o.setAttribute('aIn2', new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3)); const im = new THREE.InstancedMesh(o, bahan, n); im.frustumCulled = false; im.count = 0; im.receiveShadow = true; return im; }
function gabung(list) { const o = new THREE.BufferGeometry(), A = { position: [], normal: [], color: [], aM: [] }, ix = [], sl = []; let b = 0; for (const [g, y, z] of list) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) A.position.push(P.getX(i), P.getY(i) + y, P.getZ(i) + z); for (const k of ['normal', 'color', 'aM']) for (const v of g.attributes[k].array) A[k].push(v); for (const i of g.index.array) ix.push(i + b); for (const v of g.userData.slot) sl.push(v); b += P.count; } for (const k in A) o.setAttribute(k, new THREE.BufferAttribute(new Float32Array(A[k]), k === 'aM' ? 4 : 3)); o.setIndex(ix); o.userData.slot = Int8Array.from(sl); return o; }
return { gabung, bahan, motor, pembalap, warnai, massal, orang, bajaj, angkot, SLOT, Rakit };
};
