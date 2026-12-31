// Mười hai kiểu khung bay chủ đề Tết. Lỗ của mỗi khung là một đa giác; viền sáng và vùng va chạm dùng chung đa giác đó.
// Lớp vật liệu: 0 sơn/gỗ có vết xước, 1 vàng kim, 2 phát sáng, 3 mịn.
const Tet = (() => {
  const T = THREE, { sin, cos, PI, abs, min, max, floor, hypot, sqrt } = Math, V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const RED = '#c9201a', DEEP = '#8f1410', GOLD = '#ffc52e', GLOW = '#ff4b2b', WOOD = '#6b4228', LAT = '#f0e2a4', LEAF = '#3f8a2c', JADE = '#1d9a62';
  const R = n => [...Array(n).keys()], hs = (i, k = 0) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - floor(s); }, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, v) => { v = min(1, max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  const cyl = (a, b, h, n = 14, k = 1) => new T.CylinderGeometry(a, b, h, n, k), box = (x, y, z, a = 1, b = 1, c = 1) => new T.BoxGeometry(x, y, z, a, b, c), ball = (r, d = 2) => new T.IcosahedronGeometry(r, d), cone = (r, h, n = 10) => new T.ConeGeometry(r, h, n), tor = (r, t, a = 8, b = 40) => new T.TorusGeometry(r, t, a, b);
  const tint = (a, b, f) => { const A = new T.Color(a), B = new T.Color(b), c = new T.Color(); return (...p) => c.copy(A).lerp(B, min(1, max(0, f(...p)))); };

  /* ---------- đa giác lỗ bay ---------- */
  const polar = (n, f) => R(n).map(i => { const a = i / n * PI * 2, r = f(a); return [cos(a) * r, sin(a) * r]; });
  const circle = polar(64, () => 1);
  function rounded(w, h, r, n = 6) { const o = []; for (const [sx, sy, a0] of [[1, 1, 0], [-1, 1, PI / 2], [-1, -1, PI], [1, -1, PI * 1.5]]) for (let i = 0; i <= n; i++) { const a = a0 + i / n * PI / 2; o.push([sx * (w - r) + cos(a) * r, sy * (h - r) + sin(a) * r]); } return o; }
  const hexagon = R(6).map(i => [cos(i * PI / 3) * 1.13, sin(i * PI / 3) * 1.13]);
  const lobes = (k = 1, d = .25) => polar(110, a => (.87 + d * abs(cos(2.5 * (a - PI / 2))) ** .8) * k);
  const oval = (a, b) => polar(72, t => (abs(cos(t) / a) ** 2.4 + abs(sin(t) / b) ** 2.4) ** (-1 / 2.4));
  const fanHole = [...R(33).map(i => [cos(i / 32 * PI) * 1.05, sin(i / 32 * PI) * 1.05]), [-1.05, -.9], [1.05, -.9]];
  const diamond = [[1.42, 0], [0, 1.42], [-1.42, 0], [0, -1.42]];
  function inside(poly, x, y) {                             // khoảng cách tới mép, dương khi ở trong lỗ
    let d = 1e9, c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, t = min(1, max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey))); d = min(d, hypot(x - ax - ex * t, y - ay - ey * t)); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) c = !c; } return c ? d : -d;
  }

  /* ---------- khối dựng chung ---------- */
  function crease(g, deg = 38) {                            // làm mượt pháp tuyến, giữ lại cạnh sắc
    if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), K = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, lim = cos(deg * PI / 180), src = Float32Array.from(n.array);
    for (let i = 0; i < p.count; i++) { const k = K(i); m.has(k) ? m.get(k).push(i) : m.set(k, [i]); }
    for (let i = 0; i < p.count; i++) { let x = 0, y = 0, z = 0; const a = src[i * 3], b = src[i * 3 + 1], c = src[i * 3 + 2]; for (const j of m.get(K(i))) { const u = src[j * 3], v = src[j * 3 + 1], w = src[j * 3 + 2]; if (a * u + b * v + c * w > lim) { x += u; y += v; z += w; } } const l = hypot(x, y, z) || 1; n.setXYZ(i, x / l, y / l, z / l); } return g;
  }
  const shape = p => new T.Shape(p.map(q => new T.Vector2(...q)));
  function plate(outer, hole, depth, bevel = .04) { const s = shape(outer); if (hole) s.holes.push(new T.Path(hole.map(q => new T.Vector2(...q)))); return crease(new T.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 8 }).translate(0, 0, -depth / 2 + bevel)); }
  const tube = (pts, r, n = 40, k = 8, closed = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V(...p)), closed), n, r, k, closed);
  const m1 = new T.Matrix4(), m2 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  const comp = (m, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => m.compose(V(...p), q.setFromEuler(e.set(...r)), V(...(s.length ? s : [s, s, s])));
  const grp = (parts, p, r, s) => parts.map(([g, c, a, b, d, , l]) => [g.clone().applyMatrix4(comp(m1, p, r, s).multiply(comp(m2, a, b, d))), c, , , , , l]);
  const at = (a, r) => [cos(a) * r, sin(a) * r];

  function petalGeo(l, w, cup = .3, a = 4, b = 5) { const g = new T.PlaneGeometry(1, 1, a, b), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, t = p.getY(i) + .5, ww = w * sin(PI * min(1, t * .82 + .06)) ** .7; p.setXYZ(i, u * ww, l * t * (1 - .1 * (1 - u * u) * t * t), cup * l * (t * t * .55 + u * u * .22 * t)); } g.computeVertexNormals(); return g; }
  const P1 = petalGeo(1, .5), P0 = petalGeo(1, .5, .3, 2, 3);
  function blossom(c1, c2, core = '#d8432a') {              // hoa năm cánh nhìn về +z, bán kính 1
    const o = R(5).map(i => [P1, c1, [0, 0, 0], [0, 0, i * PI * .4], , tint(c2, c1, (x, y) => hypot(x, y) * 1.5 - .15), 3]);
    o.push([ball(.13, 1), core, [0, 0, .1], , , , 3]); for (const i of R(8)) { const a = i * PI / 4; o.push([cyl(.012, .012, .34, 4), '#ffe9a0', [cos(a) * .14, sin(a) * .14, .2], [cos(a) * .1 + PI / 2 - sin(a) * .7, 0, -cos(a) * .6], , , 3], [ball(.045, 0), '#ffb21c', [cos(a) * .27, sin(a) * .27, .34], , , , 3]); } return o;
  }
  const tinted = (parts, p, r, s) => parts.map(([g, c, a, b, d, f, l]) => { const k = g.clone().applyMatrix4(comp(m2, a, b, d)), P = k.attributes.position; let paint; if (f) { const inv = new T.Matrix4().copy(comp(m1, p, r, s)).invert(), v = V(0, 0); paint = (x, y, z) => { v.set(x, y, z).applyMatrix4(inv); return f(v.x, v.y, v.z); }; } return [k.applyMatrix4(comp(m1, p, r, s)), c, , , , paint, l]; });
  const bud = (c1, c2) => [...R(5).map(i => [P0, c1, , [0, 0, i * PI * .4], , tint(c2, c1, (x, y) => hypot(x, y) * 1.5 - .15), 3]), [ball(.15, 0), '#a81848', [0, 0, .1], , , , 3], ...R(5).map(i => [ball(.05, 0), '#ffb21c', [cos(i * 1.26) * .27, sin(i * 1.26) * .27, .3], , , , 3])];   // bản ít tam giác cho hoa nhỏ
  const SP = bud('#ff8fb4', '#e0356f'), SL = bud('#ffc4d8', '#f0608f');
  const PINK = blossom('#ff8fb4', '#e0356f', '#a81848'), PALE = blossom('#ffc4d8', '#f0608f', '#a81848'), MAI = blossom('#ffd21f', '#f59a0a', '#c4381c');
  const tassel = (x, y, s = 1, c = RED) => [[ball(.07 * s, 2), GOLD, [x, y, 0], , , , 1], [cyl(.05 * s, .085 * s, .34 * s, 12), c, [x, y - .22 * s, 0], , , (X, Y, Z) => (floor(Math.atan2(Z, X - x) * 5) % 2 ? c : DEEP), 3]];
  const lamp = (x, y, s = 1) => [[ball(.14 * s, 3), GLOW, [x, y, 0], , [1.1, .95, 1.1], , 2], ...R(8).map(i => [tor(.142 * s, .006 * s, 4, 20), GOLD, [x, y, 0], [0, i * PI / 8, 0], [1.1, .96, 1.1], , 1]), [cyl(.07 * s, .07 * s, .04 * s), GOLD, [x, y + .135 * s, 0], , , , 1], [cyl(.07 * s, .07 * s, .04 * s), GOLD, [x, y - .135 * s, 0], , , , 1], ...tassel(x, y - .2 * s, .55 * s)];
  const leafy = k => tint('#2c6a1e', '#6fae3a', (x, y, z) => .42 + .3 * sin((k ? y : x) * 46 + z * 9) + .28 * sin((k ? y : x) * 13 + z * 5));

  /* ---------- 12 khung ---------- */
  const KINDS = [];
  const add = (name, poly, parts, o = {}) => KINDS.push({ name, poly, parts, post: [1.13, -.1], z: .2, ...o });

  { // Bánh chưng: bốn cạnh gói lá dong, buộc lạt
    const p = [], b = 1.115, w = .39;
    for (const s of [-1, 1]) { p.push([crease(box(2.62, w, .5, 60, 4, 4)), LEAF, [0, s * b, 0], , , leafy(0), 3], [crease(box(w, 1.86, .5, 4, 46, 4)), LEAF, [s * b, 0, 0], , , leafy(1), 3]);
      for (const x of [-.78, -.26, .26, .78]) p.push([box(.055, w + .035, .535), LAT, [x, s * b, 0], , , , 3], [box(w + .035, .055, .535), LAT, [s * b, x, 0], , , , 3]);
      for (const t of [-1, 1]) p.push([box(.44, .44, .53, 6, 6, 1), LEAF, [s * b, t * b, 0], [0, 0, 0], , tint('#3f8428', '#8cc04a', (x, y) => .5 + .5 * sin((x * s + y * t) * 40)), 3], [box(.05, .62, .56), LAT, [s * b, t * b, 0], [0, 0, s * t * PI / 4], , , 3]); }
    p.push(...tinted(MAI, [-1.12, 1.12, .3], [0, 0, .2], .24), ...tinted(PINK, [-.82, 1.24, .3], [0, 0, .7], .17), ...tinted(PINK, [-1.26, .8, .3], [0, 0, 1], .17), ...lamp(1.48, .75)); add('Bánh chưng', rounded(.92, .92, .05, 2), p, { post: [1.1, -1.1], z: .3 });
  }
  { // Bánh tét: sáu đòn bánh ghép thành lục giác
    const p = [], r = .175, a = 1.13 * cos(PI / 6) + r; for (const i of R(6)) { const t = PI / 6 + i * PI / 3, [x, y] = at(t, a), L = 1.3; p.push([crease(cyl(r, r, L, 16, 30)), LEAF, [x, y, 0], [0, 0, t], , (X, Y, Z) => leafy(1)(0, -(X - x) * sin(t) + (Y - y) * cos(t), Z), 3], ...[-1, 1].map(s => [ball(r, 3), '#4b8a30', [x - sin(t) * s * L / 2, y + cos(t) * s * L / 2, 0], , [1, 1, 1], , 3]));
      for (const k of R(7)) { const d = (k - 3) * .185; p.push([tor(r + .006, .016, 5, 24), LAT, [x - sin(t) * d, y + cos(t) * d, 0], [PI / 2, t, 0].map((v, j) => j === 0 ? PI / 2 : 0), , , 3]); const g = p.pop(); g[0] = tor(r + .006, .016, 4, 18).rotateX(PI / 2).rotateZ(t); g[3] = undefined; p.push(g); }
      const c = at(i * PI / 3, 1.36); p.push(...tinted(i % 2 ? MAI : PALE, [c[0], c[1], .16], [0, 0, i], .2)); }
    add('Bánh tét', hexagon, p, { post: [1.3, -.1], z: .22 });
  }
  { // Hoa mai: năm cánh vàng, nhị ở chân cánh
const p = [[plate(lobes(1.6, .3), lobes(), .2, .05), '#f5a80e', [0, 0, -.04], , , , 3]], NU = 18, NT = 9;
    const rad = (a, k, d) => (.87 + d * abs(cos(2.5 * (a - PI / 2))) ** .8) * k;
    for (const i of R(5)) { const pos = [], idx = []; for (let u = 0; u <= NU; u++) for (let t = 0; t <= NT; t++) { const U = u / NU * 2 - 1, T_ = t / NT, a = PI / 2 + i * PI * .4 + U * PI / 5, q = mix(rad(a, 1.005, .25), rad(a, 1.63, .3), T_); pos.push(cos(a) * q, sin(a) * q, .06 + .2 * (1 - U ** 4) * sin(PI * (.12 + T_ * .8)) + .012 * cos(U * 26) * T_); if (u && t) { const k = u * (NT + 1) + t; idx.push(k - NT - 2, k, k - NT - 1, k - NT - 2, k - 1, k); } }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx.reverse()); g.computeVertexNormals(); const n = g.attributes.normal; if (n.getZ(n.count >> 1) < 0) for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
      p.push([g, '#ffd21f', , , , (x, y) => { const h = hypot(x, y), a = Math.atan2(y, x) - PI / 2 - i * PI * .4, U = Math.atan2(sin(a), cos(a)) / (PI / 5); return tint('#e2660a', '#ffc00c', () => ss(.85, 1.35, h) * (1 - .55 * ss(.72, 1, abs(U))) - .16 * (.5 + .5 * cos(U * 26)) * ss(1.75, 1.2, h))(); }, 3]); }
    for (const i of R(5)) { const a = PI / 2 + PI / 5 + i * PI * .4; p.push([P1, '#6fae3a', [...at(a, .98), -.16], [0, 0, a - PI / 2], [.62, .72, .5], , 3]); for (const k of R(5)) { const b = a + (k - 2) * .1, c = at(b, 1.02 + (k % 2) * .05), d = at(b, 1.2 + (k % 2) * .06); p.push([tube([[...c, .12], [...at(b, 1.12), .28], [...d, .33]], .012, 5, 5), '#c4381c', , , , , 3], [ball(.04, 1), '#ff7a14', [...d, .34], , , , 3]); } }
    p.push(...tassel(0, -1.42, 1.1)); add('Hoa mai', lobes(), p, { post: [1.18, -.55], z: .2 });
  }
  { // Hoa đào: cành đào uốn tròn nở hoa
    const p = []; for (const k of R(3)) p.push([tube(R(40).map(i => { const a = i / 40 * PI * 2, w = a * 5 + k * 2.1; return [...at(a, 1.12 + cos(w) * .055), sin(w) * .07]; }), .05 - k * .008, 90, 6, true), k ? '#6a4632' : '#543524', , , , , 0]);
    for (const i of R(44)) { const a = i / 44 * PI * 2 + hs(i) * .12, r = 1.17 + (hs(i, 2) - .3) * .28, s = .13 + hs(i, 3) * .1, f = hs(i, 6) > .3 ? 1 : -1; p.push(...tinted(i % 3 ? SP : SL, [...at(a, max(r, 1.02 + s * .8)), f * (.09 + hs(i, 4) * .08)], [(f < 0 ? PI : 0) + (hs(i, 7) - .5) * .7, (hs(i, 8) - .5) * .7, hs(i, 5) * 6], s)); if (i % 3 === 0) p.push([ball(.045, 1), '#e84b80', [...at(a + .06, 1.36), .05], , [1, 1.3, 1], , 3], [P1, '#7dbb45', [...at(a, 1.24), 0], [.3, 0, a - PI / 2 + hs(i) - .5], [.09, .26, .2], , 3]); }
    for (const [a, l] of [[.9, .7], [2.1, .8], [2.6, .5]]) { const c = at(a, 1.12), d = at(a + .18, 1.12 + l * .55), f = at(a + .1, 1.12 + l); p.push([tube([[...c, 0], [...d, .05], [...f, .02]], .026, 10, 6), '#543524', , , , , 0]); for (const k of R(4)) { const t = .45 + k * .18; p.push(...tinted(k % 2 ? SL : SP, [mix(c[0], f[0], t) + (hs(k, a) - .5) * .12, mix(c[1], f[1], t) + (hs(k, a + 1) - .5) * .12, .1], [0, 0, k], .13)); } }
    add('Hoa đào', circle, p, { z: .3 });
  }
  { // Đèn lồng: thân bầu dục, sọng vàng, tua đỏ
    const O = oval(1.17, .94), p = []; const ring = (k, z = 0) => O.map(([x, y]) => { const l = hypot(x, y); return V(x * (1 + k / l), y * (1 + k / l), z); });
    p.push([new T.TubeGeometry(new T.CatmullRomCurve3(ring(.2), true), 120, .2, 16, true), RED, , , , (x, y, z) => { const a = Math.atan2(y, x) * 14; return tint('#b3140f', '#ff4a26', () => .5 + .5 * cos(a * 2))(); }, 3]);
    for (const i of R(28)) { const a = i / 28 * PI * 2, k = floor(i / 28 * O.length), c = ring(.2)[k]; p.push([tor(.206, .013, 5, 20).rotateX(PI / 2).rotateZ(Math.atan2(c.y, c.x * .75)), GOLD, [c.x, c.y, 0], , , , 1]); if (i % 2) p.push([ball(.05, 1), GLOW, [c.x, c.y, .2], , , , 2]); }
    for (const s of [-1, 1]) p.push([cyl(.44, .52, .16, 28), GOLD, [0, s * 1.38, 0], s < 0 ? [PI, 0, 0] : undefined, , , 1], [cyl(.34, .4, .1, 28), DEEP, [0, s * 1.5, 0], s < 0 ? [PI, 0, 0] : undefined, , , 0]);
    p.push([tor(.13, .025), GOLD, [0, 1.66, 0], , , , 1], ...[-.24, 0, .24].flatMap(x => tassel(x, -1.6, .95))); add('Đèn lồng', O, p, { post: [1.38, -.1], z: .26 });
  }
  { // Đồng tiền cổ: đĩa vàng tròn, lỗ vuông
    const sq = rounded(.9, .9, .04, 2), p = [[plate(polar(80, () => 1.72), sq, .26, .05), GOLD, , , , , 1], [tor(1.63, .085, 10, 80), GOLD, [0, 0, .11], , [1, 1, .7], , 1], [plate(rounded(1.03, 1.03, .06, 2), sq, .38, .03), GOLD, , , , , 1]];
    for (const i of R(4)) { const a = i * PI / 2, c = at(a, 1.31); p.push(...grp(R(5).map(k => [ball(.5, 2), GOLD, [...at(k * PI * .4 + PI / 2, .62), 0], , [1, 1, .55], , 1]).concat([[ball(.34, 2), GOLD, [0, 0, .12], , , , 1]]), [...c, .12], [0, 0, 0], .145)); for (const s of [-1, 1]) p.push([tor(.12, .024, 6, 18), GOLD, [...at(a + s * .3, 1.38), .14], , , , 1]); }
    p.push([tor(.1, .035), RED, [0, -1.82, 0], , , , 3], [box(.2, .2, .1), RED, [0, -2, 0], [0, 0, PI / 4], , , 3], ...tassel(0, -2.18, 1.1), [tor(.12, .035), RED, [0, 1.83, 0], , , , 3], ...tinted(MAI, [0, 1.98, .06], undefined, .2)); add('Đồng tiền cổ', sq, p, { post: [1.45, -.75], z: .24 });
  }
  { // Bao lì xì: phong bao đỏ dựng đứng, nắp gấp, hoa mai vàng
    const h = rounded(.88, 1.06, .05, 2), p = [[plate(rounded(1.24, 1.46, .1), h, .2, .04), RED, , , , , 3], [plate(rounded(1.19, 1.41, .08), rounded(1.14, 1.36, .07), .235, .01), GOLD, , , , , 1], [plate(rounded(.96, 1.14, .06, 3), h, .235, .01), GOLD, , , , , 1]];
    p.push([plate([[-1.24, 0], [1.24, 0], [.16, .62], [-.16, .62]], null, .12, .03), '#dd2a20', [0, 1.4, -.03], , , , 3], [plate([[-1.08, .05], [1.08, .05], [.12, .54], [-.12, .54]], [[-.94, .09], [.94, .09], [.1, .49], [-.1, .49]].reverse(), .15, .008), GOLD, [0, 1.4, -.03], , , , 1]);
    p.push([cyl(.27, .27, .1, 32), GOLD, [0, 1.5, .08], [PI / 2, 0, 0], , , 1], ...tinted(MAI, [0, 1.5, .15], undefined, .24)); for (const s of [-1, 1]) { for (const y of [-.9, -.3, .3, .9]) p.push(...tinted(MAI, [s * 1.05, y, .12], [0, 0, y * 3], .1)); p.push(...lamp(s * 1.5, .62, 1.05), [box(.32, .03, .03), GOLD, [s * 1.38, .8, 0], , , , 1]); }
    for (const x of [-.6, -.2, .2, .6]) p.push([tor(.09, .016, 6, 20), GOLD, [x, -1.26, .11], , , , 1]); add('Bao lì xì', h, p, { post: [1.02, -1.2], z: .2 });
  }
  { // Quạt giấy: nan xòe nửa vòng, đế gỗ sơn
    const n = 40, pos = [], idx = [], r0 = 1.1, r1 = 1.98; for (let i = 0; i <= n; i++) for (let j = 0; j <= 12; j++) { const a = -.06 + i / n * (PI + .12), r = mix(r0, r1, j / 12); pos.push(cos(a) * r, sin(a) * r, (i % 2 ? .075 : -.075) * r * .8); if (i && j) { const k = i * 13 + j; idx.push(k - 14, k - 1, k, k - 14, k, k - 13); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = crease(g, 12);
    const p = [[f, RED, , , , (x, y) => { const r = hypot(x, y); return new T.Color(r > 1.9 || r < 1.17 ? '#ffce45' : r > 1.79 && r < 1.84 ? '#ffce45' : floor(Math.atan2(y, x) / PI * n) % 2 ? '#d2241b' : '#b5180f'); }, 3]];
    for (const i of R(9)) { const a = .18 + i / 8 * (PI - .36); p.push(...tinted(i % 2 ? PALE : MAI, [...at(a, 1.5), .16], [0, 0, a], i % 2 ? .15 : .19)); } for (const i of R(21)) { const a = i / 20 * PI; p.push([box(.92, .035, .03), WOOD, [...at(a, 1.54), -.12], [0, 0, a], , , 0]); }
    p.push([tor(1.09, .035, 8, 60).rotateZ(0), GOLD, , , , , 1]); p.pop(); p.push([tube(R(25).map(i => [...at(i / 24 * PI, 1.09), 0]), .035, 60, 8), GOLD, , , , , 1]);
    for (const s of [-1, 1]) p.push([box(.13, 1.02, .26), DEEP, [s * 1.12, -.45, 0], , , , 0], [ball(.11, 2), GOLD, [s * 1.98, -.08, 0], , , , 1], ...lamp(s * 1.55, -.42, .95)); p.push([box(2.7, .2, .32), DEEP, [0, -1, 0], , , , 0], [box(2.74, .04, .35), GOLD, [0, -.93, 0], , , , 1]); add('Quạt giấy', fanHole, p, { post: [1.12, -1], z: .24 });
  }
  { // Dây pháo: bốn tràng pháo đỏ thành hình thoi
    const p = []; for (const i of R(4)) { const a = i * PI / 2, A = at(a, 1.42 + .2), B = at(a + PI / 2, 1.42 + .2), t = a + PI / 4; p.push([tube([[...A, 0], [...B, 0]], .03, 4, 6), '#e8c56a', , , , , 3]);
      for (const k of R(13)) { const s = (k + .5) / 13, x = mix(A[0], B[0], s), y = mix(A[1], B[1], s); for (const z of [-1, 1]) { const o = .07 + (z > 0 ? .03 : 0), rz = t - PI / 2 + z * .5, X = x + cos(t) * o, Y = y + sin(t) * o; p.push([cyl(.062, .062, .3, 10), k % 4 === 2 ? '#e8541c' : RED, [X, Y, z * .075], [z * .25, 0, rz], , , 3], ...[-1, 1].map(q => [cyl(.065, .065, .035, 10), GOLD, [X - sin(rz) * q * .125, Y + cos(rz) * q * .125, z * (.075 + q * .03 * z * 0)], [z * .25, 0, rz], , , 1])); } } }
    for (const i of [0, 1, 2]) p.push(...tinted(MAI, [...at(i * PI / 2, 1.7), .16], [0, 0, i], .24)); p.push([ball(.13, 2), GLOW, [0, -1.8, 0], , , , 2]); for (const i of R(12)) { const a = i / 12 * PI * 2, l = i % 2 ? .24 : .4; p.push([cone(.025, l, 5), GLOW, [...at(a, .12 + l / 2).map((v, k) => v - (k ? 1.8 : 0)), 0], [0, 0, a - PI / 2], , , 2]); } add('Dây pháo', diamond, p, { post: [1.68, -.1], z: .24 });
  }
  { // Mâm ngũ quả: chuối, bưởi, thanh long, dưa hấu, quất kết thành vòng
    const p = [[tor(1.17, .09, 10, 70), WOOD, , , , , 0]], put = (a, r, g, c, s, f, z = .04) => p.push([g, c, [...at(a, r), z], [0, 0, a], s, f, 3]);
    for (const k of R(11)) { const a = PI * 1.5 + (k - 5) * .15, c = R(7).map(i => { const t = i / 6; return V(cos(a + (t - .5) * .26) * (1.15 + t * .3 + sin(t * PI) * .05), sin(a + (t - .5) * .26) * (1.15 + t * .3 + sin(t * PI) * .05), .06 + (k % 2) * .13); }); p.push([tube(c, .085, 12, 8), '#9cc23c', , , , (x, y) => tint('#7fae2c', '#e3cf45', (r => ss(1.18, 1.36, r)))(hypot(x, y)), 3], [ball(.05, 1), '#5a4a22', [c[6].x, c[6].y, c[6].z], , , , 3]); }
    const [bx, by] = at(2.2, 1.36); p.push([ball(.33, 4), '#c9cf3e', [bx, by, .05], , [1, 1.08, 1], tint('#a9b62c', '#e2dc58', (x, y, z) => .5 + .5 * sin(x * 60) * sin(y * 60 + z * 50)), 3], [P1, LEAF, [bx, by + .33, .05], [.3, 0, .6], [.2, .32, .3], , 3], [P1, LEAF, [bx, by + .33, .05], [.3, 0, -.6], [.2, .32, .3], , 3]);
    const [wx, wy] = at(.95, 1.36); p.push([ball(.34, 5), '#2f7a34', [wx, wy, .05], , [1, 1, 1], (x, y, z) => { const a = Math.atan2(z - .05, x - wx) * 6 + sin((y - wy) * 18) * .7; return new T.Color(sin(a) > .15 ? '#1d5226' : '#69a848'); }, 3], [cyl(.02, .03, .14, 6), '#7a5a2c', [wx + .03, wy + .38, .05], [0, 0, -.3], , , 3]);
    for (const a of [PI * .98, .12]) { const [x, y] = at(a, 1.35), o = [[ball(1, 3), '#e2336f', , , [.2, .28, .2], , 3]]; for (const i of R(16)) { const u = i * 2.4, v = -.8 + i * .11, c = sqrt(max(0, 1 - v * v)); o.push([P1, '#e2336f', [cos(u) * c * .19, v * .27, sin(u) * c * .19], [0, PI / 2 - u, 0], [.1, .2, .5], (X, Y) => tint('#e2336f', '#8fc23c', () => (Y - v * .27) * 6)(), 3]); } p.push(...tinted(o, [x, y, .06], [0, 0, a > 1 ? .5 : -.5])); }
    for (const i of R(26)) { const a = -.62 + i / 25 * (PI + 1.24), near = min(abs(a - 2.2), abs(a - .95), abs(a - PI * .98), abs(a - .12)); if (near < .17) continue; put(a, 1.2 + hs(i) * .2, ball(.115 + hs(i, 1) * .03, 3), hs(i, 2) > .4 ? '#ff8a14' : '#e83a24', 1, undefined, .1 + hs(i, 3) * .1); }
    for (const i of R(30)) { const a = -.7 + i / 29 * (PI + 1.4); p.push([P1, i % 2 ? '#3c8a2e' : '#62aa3a', [...at(a, 1.12), i % 3 * .07 - .1], [.2, 0, a - PI / 2 + (hs(i, 5) - .5) * 1.2], [.16, .42, .3], , 3]); } p.push(...tinted(PINK, [0, 1.3, .22], undefined, .25), ...tinted(MAI, [.26, 1.42, .18], undefined, .19), ...tinted(MAI, [-.26, 1.42, .18], undefined, .19)); add('Mâm ngũ quả', circle, p, { z: .34 });
  }
  { // Trống hội: tang trống đỏ, đinh đồng, da trống
    const pr = [[1.02, -.36], [1.08, -.36], [1.24, -.36], [1.36, -.18], [1.4, 0], [1.36, .18], [1.24, .36], [1.08, .36], [1.02, .36], [1.02, -.36]].map(([r, y]) => new T.Vector2(r, y)), p = [[crease(new T.LatheGeometry(pr, 80).rotateX(PI / 2)), RED, , , , (x, y, z) => { const r = hypot(x, y); return abs(z) > .35 && r < 1.03 ? new T.Color('#f0d9a8') : r < 1.03 ? new T.Color('#7a3a1e') : tint('#a3150f', '#d8281d', () => .5 + .5 * cos(Math.atan2(y, x) * 26))(); }, 0]];
    for (const s of [-1, 1]) { p.push([tor(1.215, .03, 8, 80), GOLD, [0, 0, s * .36], , , , 1]); for (const i of R(40)) p.push([ball(.032, 1), GOLD, [...at(i / 40 * PI * 2, 1.155), s * .37], , , , 1]); } p.push([tor(1.395, .03, 8, 80), GOLD, , , , , 1]);
    for (const i of R(8)) { const a = i * PI / 4 + PI / 8; p.push([tor(.1, .022, 6, 20), GOLD, [...at(a, 1.5), 0], [PI / 2, 0, 0], , , 1], ...tinted(MAI, [...at(a, 1.31), .3], [0, 0, i], .13)); } for (const s of [-1, 1]) p.push([cyl(.035, .05, 1.5, 10), '#c98b48', [s * .32, 1.62, .1], [0, 0, s * 1.05], , , 0], [ball(.11, 2), RED, [-s * .33, 1.993, .1], , , , 3]); add('Trống hội', circle, p, { post: [1.36, -.1], z: .4 });
  }
  { // Rồng: thân uốn tròn, vảy ngọc, vây và bờm vàng
    const p = [], n = 130, k = 14, pos = [], c = [], idx = [], A = new T.Color(JADE), B = new T.Color('#0b5a3c'), Y = new T.Color('#ffd772'), body = t => ({ a: PI * .62 - t * PI * 1.9, r: mix(.17, .035, ss(.55, 1, t)) * mix(.8, 1, ss(0, .08, t)) });
    for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { const { a, r } = body(i / n), u = j / k * PI * 2, R0 = 1.03 + r + .05 * (1 + sin(i / n * 44)) * (1 - i / n * .4), rr = R0 + cos(u) * r; pos.push(cos(a) * rr, sin(a) * rr, sin(u) * r + sin(i / n * 22) * .05); const q = cos(u) < -.55 ? Y : (i + (j % 2)) % 3 ? A : B; c.push(q.r, q.g, q.b); if (i && j) { const m = i * (k + 1) + j; idx.push(m - k - 2, m - k - 1, m, m - k - 2, m, m - 1); } }
    let g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const cc = c; g = g.toNonIndexed(); let vi = 0; p.push([g, JADE, , , , () => { const m = idx[vi++] * 3; return new T.Color().setRGB(cc[m], cc[m + 1], cc[m + 2], T.LinearSRGBColorSpace); }, 3]);
    for (const i of R(46)) { const t = .05 + i / 46 * .9, { a, r } = body(t), R0 = 1.03 + r * 2 + .05 * (1 + sin(t * 44)) * (1 - t * .4); p.push([cone(.05, .2 - t * .08, 5), GOLD, [...at(a, R0 + .06), sin(t * 22) * .05], [0, 0, a - PI / 2 + .5], [1, 1, .45], , 1]); }
    for (const i of R(5)) { const { a } = body(.985); p.push([P1, '#ffb52a', [...at(a, 1.12), 0], [0, 0, a - PI / 2 + PI / 2 * 0 - 1.5 + (i - 2) * .32 + PI * 0], [.13, .5, .3], , 3]); }
    for (const t of [.2, .42, .62]) { const { a } = body(t); for (const s of [-1, 1]) { const q0 = at(a, 1.24), q1 = at(a - .1, 1.45), q2 = at(a - .2, 1.42); p.push([tube([[...q0, s * .12], [...q1, s * .26], [...q2, s * .34]], .045, 8, 7), JADE, , , , , 3]); for (const f of [-.3, 0, .3]) p.push([cone(.022, .15, 5), GOLD, [...at(a - .24 + f * .1, 1.42 + f * .2), s * .36], [0, 0, a + f - PI], , , 1]); } }
    const H = []; H.push([ball(1, 4), JADE, [0, 0, 0], , [.27, .21, .22], , 3], [ball(1, 3), JADE, [.3, -.03, 0], , [.25, .12, .17], , 3], [ball(1, 3), '#ffd772', [.26, -.15, 0], [0, 0, -.18], [.24, .055, .14], , 3], [ball(.075, 2), '#ffb52a', [.5, .05, .07], , , , 3], [ball(.075, 2), '#ffb52a', [.5, .05, -.07], , , , 3], [ball(1, 2), '#c41a1a', [.32, -.105, 0], , [.2, .03, .08], , 3]);
    for (const s of [-1, 1]) { H.push([ball(.085, 3), '#ffffff', [.12, .13, s * .15], , , , 3], [ball(.05, 2), '#120a06', [.17, .14, s * .2], , , , 3], [ball(1, 2), GOLD, [.1, .22, s * .15], [0, 0, .2], [.13, .035, .07], , 1], [tube([[-.04, .16, s * .1], [-.22, .4, s * .17], [-.46, .5, s * .2]], .034, 10, 7), GOLD, , , , , 1], [tube([[-.24, .38, s * .17], [-.24, .54, s * .22], [-.32, .62, s * .23]], .022, 8, 6), GOLD, , , , , 1], [tube([[.48, 0, s * .13], [.62, .14, s * .3], [.5, .3, s * .42], [.66, .42, s * .46]], .014, 18, 6), GOLD, , , , , 1]); for (const i of R(4)) H.push([cone(.018, .07, 5), '#ffffff', [.2 + i * .08, -.1, s * .11], [PI, 0, 0], , , 3]); for (const i of R(7)) H.push([P1, i % 2 ? '#ff8a1c' : '#ffc02c', [-.12, .12 - i * .05, s * .13], [s * .5, 0, 1.2 + i * .16], [.1, .42 - i * .025, .4], , 3]); }
    for (const i of R(5)) H.push([P1, '#ff8a1c', [.12 - i * .03, -.18, (i - 2) * .05], [0, 0, PI + .4], [.05, .24, .3], , 3]);
    p.push(...grp(H, [...at(PI * .6, 1.42), .08], [0, 0, .12], 1.15), [ball(.13, 3), GLOW, [.42, 1.5, .1], , , , 2], ...R(6).map(i => [cone(.03, .22, 5), GLOW, [.42 + cos(i * 1.05) * .17, 1.5 + sin(i * 1.05) * .17, .1], [0, 0, i * 1.05 - PI / 2], , , 2])); add('Rồng', circle, p, { z: .3 });
  }
  KINDS.forEach(k => { const s = shape(k.poly); s.holes.push(new T.Path(k.poly.map(([x, y]) => new T.Vector2(x * .945, y * .945)))); k.rim = new T.ShapeGeometry(s).translate(0, 0, k.z); });
  const HARD = ['Trống hội', 'Hoa đào', 'Đèn lồng', 'Rồng', 'Bánh chưng'].map(n => KINDS.findIndex(k => k.name === n));     // kiểu dùng cho dãy khung nối nhau
  return { KINDS, inside: (kind, x, y) => inside(KINDS[kind].poly, x, y), RUNS: HARD };
})();
