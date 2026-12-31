// Đường bay, hẻm núi, cây cối và khung bay. Mọi hình khối đều dựng bằng mã.
const World = (() => {
  const T = THREE, { sin, cos, PI, abs, min, max, floor, hypot, random, sqrt } = Math;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => min(b, max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const rnd = (a = 1, b) => b === undefined ? random() * a : a + random() * (b - a);
  const pick = a => a[floor(random() * a.length)];

  /* ---------- nhiễu ---------- */
  const hash = (x, y) => { const s = sin(x * 127.1 + y * 311.7) * 43758.5453; return s - floor(s); };
  const noise = (x, y) => {
    const i = floor(x), j = floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
    return lerp(lerp(hash(i, j), hash(i + 1, j), f), lerp(hash(i, j + 1), hash(i + 1, j + 1), f), g);
  };

  /* ---------- đường bay: mỗi mẫu cách nhau 1 đơn vị, luôn tiến về -z nên không tự cắt ---------- */
  const path = { x: [], z: [], h: [], twist: 1 };
  let ph1, ph2;
  const BACK = 160;                                         // số mẫu phía sau vạch xuất phát
  function extend(n) {
    while (path.x.length < n) {
      const i = path.x.length, s = i - BACK, k = smooth(0, 1500, s);
      const amp = lerp(.78, 1.15, k) * path.twist * smooth(-20, 130, s);
      ph1 += 1 / lerp(35, 26, k); ph2 += 1 / lerp(21, 16, k);
      const h = clamp(amp * (.62 * sin(ph1) + .42 * sin(ph2)), -1.2, 1.2);
      path.h.push(h);
      path.x.push(i ? path.x[i - 1] + sin(h) : 0);
      path.z.push(i ? path.z[i - 1] - cos(h) : BACK);
    }
  }
  function resetPath(twist) { path.x = []; path.z = []; path.h = []; path.twist = twist; ph1 = rnd(6.28); ph2 = rnd(6.28); extend(600); }
  function at(s, side = 0, out = {}) {
    s = max(0, s + BACK); extend(floor(s) + 4);
    const i = floor(s), f = s - i, h = lerp(path.h[i], path.h[i + 1], f);
    out.h = h; out.k = path.h[i + 1] - path.h[i];
    out.x = lerp(path.x[i], path.x[i + 1], f) + cos(h) * side;
    out.z = lerp(path.z[i], path.z[i + 1], f) + sin(h) * side;
    return out;
  }
  function indexAtZ(z) {
    while (path.z[path.z.length - 1] > z) extend(path.z.length + 100);
    let a = 0, b = path.z.length - 1; while (a < b) { const m = (a + b) >> 1; path.z[m] > z ? a = m + 1 : b = m; } return a;
  }
  /* ---------- hẻm núi: khoảng cách tới dòng sông quyết định đáy, vách và cao nguyên ---------- */
  const FAR = 46, near = {};
  function river(x, z) {                                    // -> khoảng cách, vị trí dọc sông, bên trái/phải
    const a = indexAtZ(z + FAR), b = indexAtZ(z - FAR); let d = FAR * FAR, k = a;
    for (let i = a; i <= b; i += 2) { const u = path.x[i] - x, v = path.z[i] - z, q = u * u + v * v; if (q < d) { d = q; k = i; } }
    const h = path.h[k], u = x - path.x[k], v = z - path.z[k], lat = u * cos(h) + v * sin(h);
    near.d = d < FAR * FAR ? max(abs(lat), sqrt(max(0, d - 1))) : FAR; near.s = k + u * sin(h) - v * cos(h); near.lat = lat; near.h = h; near.side = lat < 0 ? -1 : 1; return near;
  }
  function height(x, z, r) {
    const d = r.d, n = noise(x * .045 + 9, z * .045), n2 = noise(x * .15, z * .15), open = smooth(.42, .72, noise(r.s * .017 + r.side * 41, 3.7));
    const top = lerp(33, 6.5, open) * (.72 + n * .56), w = lerp(8.5, 24, open);
    let t = clamp((d - 14.1 + n2 * 1.6) / w, 0, 1); const u = t * 3.4; t = lerp(t, (floor(u) + smooth(.35, 1, u - floor(u))) / 3.4, .72);
    return -3.6 + smooth(11.3, 14.5, d) * (3.9 + n2 * .8) + min(1, t) * top + smooth(24, FAR, d) * (n * 9 + n2 * 2);
  }
  function bump(p, d) {                                     // đẩy đá lồi lõm theo ba chiều
    const k = smooth(12.8, 17, d), { x, y, z } = p, f = .19;
    p.x += k * ((noise(z * f + y * .23, y * f * 1.5 - z * .05) - .5) * 3.6 + (noise(z * .6, y * .75) - .5) * 1.1);
    p.z += k * ((noise(x * f - y * .21 + 50, y * f * 1.5) - .5) * 3.6 + (noise(x * .6 + 20, y * .75) - .5) * 1.1);
    p.y += k * (noise(x * .5, z * .5) - .5) * .8; return p;
  }
  function surf(x, z, o) { const r = river(x, z); o.d = r.d; o.h = r.h; o.side = r.side; o.x = x; o.z = z; o.y = height(x, z, r); return bump(o, o.d); }

  /* ---------- ghép hình khối có màu đỉnh ---------- */
  const M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), col = new T.Color();
  function build(parts) {
    const pos = [], nor = [], c = [];
    for (const [geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], paint] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      M.compose(new T.Vector3(...p), Q.setFromEuler(E.set(...r)), new T.Vector3(...(s.length ? s : [s, s, s]))); g.applyMatrix4(M);
      const P = g.attributes.position, N = g.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i));
        col.set(paint ? paint(P.getX(i), P.getY(i), P.getZ(i), N.getY(i)) : color); c.push(col.r, col.g, col.b);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    return g;
  }
  const cyl = (a, b, h, n = 14) => new T.CylinderGeometry(a, b, h, n), box = (x, y, z) => new T.BoxGeometry(x, y, z);
  const ball = (r, d = 3) => new T.IcosahedronGeometry(r, d), cone = (r, h, n = 14) => new T.ConeGeometry(r, h, n);

  /* ---------- cụm lá từ ảnh: mỗi phần tử là một tấm có pháp tuyến hướng ra ngoài ---------- */
  const CELL = { bush: [0, 0], fern: [1, 0], vine: [2, 0], broad: [0, 1], grass: [1, 1], flower: [2, 1] };
  function cards(list) {
    const pos = [], nor = [], uv = [], c = [], v = new T.Vector3(), n = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    for (const { cell, p, r = [0, 0, 0], w, h = w, o = [0, 0, 0], base = 0, dark = .35, R = 1, flat = 0 } of list) {
      q.setFromEuler(e.set(r[0], r[1], r[2], 'YXZ')); const [cx, cy] = CELL[cell], in_ = .006;
      const P = [[-.5, 0], [.5, 0], [.5, 1], [-.5, 0], [.5, 1], [-.5, 1]];
      for (const [a, b] of P) {
        v.set(a * w, (b - (base ? 0 : .5)) * h, 0).applyQuaternion(q); v.x += p[0]; v.y += p[1]; v.z += p[2]; pos.push(v.x, v.y, v.z);
        n.set(v.x - o[0], (v.y - o[1]) * .9 + .25, v.z - o[2]); const l = n.length(); n.normalize(); if (flat) n.lerp(new T.Vector3(0, .5, 1).applyQuaternion(q), flat).normalize(); nor.push(n.x, n.y, n.z);
        uv.push((cx + lerp(in_, 1 - in_, a + .5)) / 3, 1 - (cy + 1 - lerp(in_, 1 - in_, b)) / 2);
        const s = clamp(dark + (1 - dark) * (l / R * .55 + clamp(n.y, 0, 1) * .5), 0, 1.08); c.push(s, s, s);
      }
    }
    const g = new T.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', c, 3]]) g.setAttribute(k, new T.Float32BufferAttribute(a, s)); return g;
  }
  const S = (i, k = 0) => hash(i * 1.37 + k * 9.1, k * 3.3 + 1);
  function blob(cell, n, r, o, size, seed, squash = .75, R = r) {
    return Array.from({ length: n }, (_, i) => { const y = 1 - (i + .5) / n * 1.55, a = i * 2.4 + seed, q = sqrt(max(0, 1 - y * y)); return { cell, p: [o[0] + cos(a) * q * r * .72, o[1] + y * r * squash * .75, o[2] + sin(a) * q * r * .72], r: [-(y * 1.1) + (S(i, seed) - .5) * .8, PI / 2 - a + (S(i, seed + 1) - .5) * .9, S(i, seed + 2) * 6.3], w: size * (.8 + S(i, seed + 3) * .5), o, R }; });
  }
  const crossed = (cell, n, w, h, tilt, seed, R) => Array.from({ length: n }, (_, i) => ({ cell, base: 1, p: [(S(i, seed) - .5) * .3, -.12, (S(i, seed + 1) - .5) * .3], r: [tilt * (S(i, seed + 2) - .35), i / n * PI * 2 + S(i, seed), 0], w: w * (.85 + S(i, seed + 3) * .3), h: h * (.8 + S(i, seed + 4) * .4), R: R || h, o: [0, -.2, 0], dark: .3 }));
  function trees() {                                        // thân cong nhiều nhánh và các tán lá
    const out = [];
    for (let v = 0; v < 2; v++) {
      const tr = [], lf = [], H = v ? 5.4 : 6.8, tips = [[0, H, 0, 1.9]]; for (let i = 0; i < 6; i++) { const a = i * 1.05 + v, r = 1.7 + S(i, v + 5) * 1.1; tips.push([cos(a) * r, H - .7 - S(i, v) * 1.5, sin(a) * r, 1.25 + S(i, v + 2) * .5]); }
      for (const [x, y, z, r] of tips) {
        lf.push(...blob('bush', 11, r, [x, y, z], r * 1.75, x + v, .7, r).map((c, i) => ({ ...c, o: [x * .5, y - r * .7, z * .5], R: r * 1.5, cell: v && i % 5 === 1 ? 'flower' : 'bush' })));
        const A = new T.Vector3(sin(v + 1) * .35, H * .42, 0), B = new T.Vector3(x, y, z), d = B.clone().sub(A), g = new T.CylinderGeometry(.045, .13, d.length(), 6); g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); g.translate(A.x + d.x / 2, A.y + d.y / 2, A.z + d.z / 2); tr.push([g, '#5a4836']);
      }
      const c = new T.CatmullRomCurve3([[0, -1.2, 0], [.12, H * .2, .1], [sin(v + 1) * .35, H * .43, 0]].map(p => new T.Vector3(...p))); tr.push([new T.TubeGeometry(c, 8, .2, 8), '#54432f']);
      out.push([build(tr), cards(lf)]);
    } return out;
  }
  // Tảng đá: khối cầu chia nhỏ, chém phẳng rồi thêm nhiễu
  function boulder(seed, det = 4) {
    const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position, v = new T.Vector3(), pl = Array.from({ length: 11 }, (_, i) => new T.Vector3(S(i, seed) - .5, S(i, seed + 1) - .5, S(i, seed + 2) - .5).normalize());
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let r = 1.1; pl.forEach((q, j) => { const d = v.dot(q); if (d > .1) r = min(r, (.68 + S(j, seed + 4) * .25) / d); }); r *= .93 + .16 * noise(v.x * 2.5 + seed * 3 + 9, v.y * 2.5 + v.z * 1.7 + 9) + .06 * noise(v.x * 7 + 20, v.y * 7 - v.z * 6 + 40); p.setXYZ(i, v.x * r, v.y * r, v.z * r); }
    return smoothN(g);
  }
  function smoothN(g) {                                     // pháp tuyến mượt cho lưới không chỉ mục
    g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = new Map(), K = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    for (let i = 0; i < p.count; i++) { const k = K(i), a = m.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); m.set(k, a); }
    for (let i = 0; i < p.count; i++) { const a = m.get(K(i)), l = hypot(...a) || 1; n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g;
  }
  function karst(seed) {
    const g = new T.CylinderGeometry(.5, .5, 1, 28, 24, false), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i) + .5, z = p.getZ(i); const a = Math.atan2(z, x), rr = hypot(x, z) * 2, pr = (.62 + .5 * (1 - y) ** 2) * sqrt(max(0, 1 - y ** 5)) + .02, w = .8 + .5 * noise(cos(a) * 1.6 + seed * 5 + 9, sin(a) * 1.6 + y * 2.4 + 9) + .22 * noise(cos(a) * 5 + 30, sin(a) * 5 + y * 9 + 30); p.setXYZ(i, cos(a) * .5 * rr * pr * w, y, sin(a) * .5 * rr * pr * w); }
    g.computeVertexNormals(); return g;
  }
  function arch() {                                         // cầu đá tự nhiên bắc qua sông
    const pts = []; for (let i = 0; i <= 24; i++) { const a = i / 24 * PI; pts.push(new T.Vector3(-26 * cos(a), -4 + 29.5 * sin(a) ** .72, sin(a * 2) * 2.5)); }
    const g = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 110, 3.4, 26), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = (noise(x * .28 + 60, z * .3 + y * .22 + 40) - .42) * 3 + (noise(x * .8 + 60, z * .9 + y * .7 + 40) - .5) * 1; p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k * (n.getY(i) < 0 ? .5 : 1.2), z + n.getZ(i) * k * 1.4); }
    g.computeVertexNormals(); return g;
  }

  /* ---------- dựng từng đoạn cảnh dài 40 đơn vị, chia nhỏ qua nhiều khung hình ---------- */
  let M_, geo, scene, chunks = new Map(), job = null;
  const CH = 40, xs = []; for (let i = -44; i <= 44; i++) xs.push(Math.sign(i) * (abs(i) * 1.7 + max(0, abs(i) - 30) ** 2 * .62));
  const W = xs.length, ROWS = 24;
  function* makeChunk(id) {
    const z0 = -id * CH, group = new T.Group(), pos = [], riv = [], wpos = [], v = {}; group.userData.own = []; group.visible = false; scene.add(group); chunks.set(id, group);
    const own = g => (group.userData.own.push(g), g), add = (m, layer) => { if (layer) m.layers.set(1); group.add(m); return m; };
    for (let j = -1; j <= ROWS + 1; j++) {
      const z = z0 - j * CH / ROWS, px = path.x[indexAtZ(z)];
      for (let i = 0; i < W; i++) { const x = px + xs[i], r = river(x, z); v.x = x; v.z = z; v.y = height(x, z, r); riv.push(r.s, r.lat, r.d, r.h); wpos.push(x, 0, z); bump(v, r.d); pos.push(v.x, v.y, v.z); }
      if (j % 7 === 6) yield;
    }
    const full = [], idx = [], wi = [];
    for (let j = 0; j < ROWS + 2; j++) for (let i = 0; i < W - 1; i++) { const a = j * W + i, b = a + W, f = [a, a + 1, b, b, a + 1, b + 1]; full.push(...f); if (j > 0 && j <= ROWS) { idx.push(...f); if (min(riv[a * 4 + 2], riv[a * 4 + 6], riv[b * 4 + 2], riv[b * 4 + 6]) < 17) wi.push(...f); } }
    const g = own(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(full); g.computeVertexNormals(); g.setIndex(idx);
    const land = add(new T.Mesh(g, M_.rock)); land.receiveShadow = true; land.castShadow = true;
    const wg = own(new T.BufferGeometry()); wg.setAttribute('position', new T.Float32BufferAttribute(wpos, 3)); wg.setAttribute('river', new T.Float32BufferAttribute(riv, 4)); wg.setIndex(wi); const wm = add(new T.Mesh(wg, M_.water), 1); wm.renderOrder = 1;
    yield;

    const Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), Z = new T.Vector3(), o = {}, o2 = {}, cc = new T.Color();
    const inst = (g, mat, list, { cast = true, recv = true, layer = 0, tint } = {}) => {
      if (!list.length) return; const m = new T.InstancedMesh(g, mat, list.length);
      list.forEach((q, i) => { m.setMatrixAt(i, q); if (tint) m.setColorAt(i, cc.setHSL(.27 + rnd(-.045, .035), rnd(.12, .5), rnd(.62, .86)).multiplyScalar(1.25)); });
      m.castShadow = cast; m.receiveShadow = recv; m.computeBoundingSphere(); return add(m, layer);
    };
    const scatter = (n, d0, d1, ok, make) => {
      const list = []; for (let t = 0; t < n * 4 && list.length < n; t++) {
        const z = z0 - rnd(CH), i = indexAtZ(z), x = path.x[i] + pick([-1, 1]) * rnd(d0, d1) / cos(path.h[i]) ** .8; surf(x, z, o); if (o.d < d0 - .4 || (d1 < FAR && o.d > d1 + 1)) continue;
        const e = .9, r1 = river(x + e, z), a = height(x + e, z, r1), r2 = river(x, z + e), b = height(x, z + e, r2), h0 = height(x, z, river(x, z)), gx = (a - h0) / e, gz = (b - h0) / e; o.slope = hypot(gx, gz); o.face = Math.atan2(-gx, -gz);
        if (!ok(o)) continue; const [p, r, s] = make(o); list.push(new T.Matrix4().compose(P.set(...p), Q.setFromEuler(E.set(r[0], r[1], r[2], 'YXZ')), Z.set(...(s.length ? s : [s, s, s]))));
      } return list;
    };
    const spin = () => rnd(6.28), lean = o => clamp(o.slope * .22, 0, .7);
    inst(geo.bush, M_.leaf, scatter(96, 14.6, 40, o => o.y > .7 && o.slope < 5, o => [[o.x, o.y + .25, o.z], [lean(o), o.face, 0], [rnd(1, 2.3), rnd(.9, 1.9), rnd(1, 2.3)]]), { tint: 1 }); yield;
    inst(geo.fern, M_.leaf, scatter(80, 13.9, 27, o => o.y > .45 && o.slope < 6, o => [[o.x, o.y, o.z], [lean(o), o.face + rnd(-.5, .5), 0], rnd(1.1, 2.3)]), { tint: 1, layer: 1 });
    inst(geo.broad, M_.leaf, scatter(34, 14, 26, o => o.y > .5 && o.slope < 3, o => [[o.x, o.y, o.z], [lean(o), spin(), 0], rnd(1, 2.1)]), { tint: 1, layer: 1 }); yield;
    inst(geo.grass, M_.leaf, scatter(52, 13.4, 22, o => o.y > .15 && o.slope < 2.2, o => [[o.x, o.y, o.z], [0, spin(), 0], rnd(.7, 1.6)]), { tint: 1, cast: false, layer: 1 });
    inst(geo.flower, M_.leaf, scatter(12, 14.5, 26, o => o.y > .9 && o.slope < 3, o => [[o.x, o.y + .3, o.z], [lean(o), o.face, 0], rnd(.8, 1.5)])); yield;
    const vines = scatter(44, 15, 27, o => o.y > 5 && o.slope > 1.1, o => { const s = rnd(1, 1.9), k = .7; return [[o.x + sin(o.face) * k, o.y + .5, o.z + cos(o.face) * k], [-.08, o.face + rnd(-.35, .35), 0], [s, s * rnd(.9, 1.9), s]]; }); yield;
    for (let k = 0; k < 2; k++) { const l = scatter(13, k ? 16.5 : 18, k ? 38 : 95, o => o.y > 2 && o.slope < 2.2, o => { const s = rnd(.8, 1.5) * (o.d >= FAR ? 1.35 : 1); return [[o.x, o.y - .3, o.z], [rnd(.12), spin(), 0], [s, s * rnd(.85, 1.2), s]]; }); inst(geo.tree[k][0], M_.wood, l); inst(geo.tree[k][1], M_.leaf, l, { tint: 1 }); yield; }
    for (let k = 0; k < 3; k++) inst(geo.boulder[k], M_.rock, scatter(5, 12.6, 16.5, o => o.y < 2.5, o => { const s = rnd(.7, 2.1); return [[o.x, max(-.5, o.y * .5) + s * .1, o.z], [spin(), spin(), 0], [s * rnd(.9, 1.4), s * rnd(.7, 1), s]]; }));
    { const l = []; for (let t = 0; t < 3; t++) { const z = z0 - rnd(CH), x = path.x[indexAtZ(z)] + pick([-1, 1]) * rnd(85, 190), s = rnd(34, 62); if (river(x, z).d < FAR) continue; l.push(new T.Matrix4().compose(P.set(x, 0, z), Q.setFromEuler(E.set(0, spin(), 0)), Z.set(s, rnd(62, 118), s))); } inst(geo.karst[abs(id) % 2], M_.karst, l, { cast: false, recv: false }); }
    yield;
    const mist = [], sh = [], I = new T.Matrix4(), bill = (list, x, y, z, w, h) => { I.makeScale(w, h, rnd(6.28)); I.setPosition(x, y, z); list.push(I.clone()); };
    for (let i = 0; i < 9; i++) { const z = z0 - rnd(CH), x = path.x[indexAtZ(z)] + rnd(-17, 17); bill(mist, x, rnd(.8, 3.4), z, rnd(14, 26), rnd(5, 9)); }
    for (let i = 0; i < 3; i++) { const z = z0 - rnd(CH), x = path.x[indexAtZ(z)] + rnd(-16, 12); bill(sh, x, 0, z, rnd(2, 6), rnd(34, 52)); }

    // thác nước: tìm mép vách cao rồi cho nước rơi ra trước vách
    if (id > 0 && id % 2 === 1 || id === 1) for (const side of random() < .35 ? [-1, 1] : [pick([-1, 1])]) {
      const s0 = indexAtZ(z0 - rnd(8, 32)), h = path.h[s0], cx = cos(h) * side, cz = sin(h) * side, prof = []; let H = 0;
      for (let d = 13; d < 26; d += .5) { const x = path.x[s0] + cx * d, z = path.z[s0] + cz * d; surf(x, z, o2); H = max(H, o2.y); prof.push([d, H]); }
      const lip = min(H - .3, 27); if (lip < 9) continue;
      const wd = rnd(3.2, 6.4), N = 16, fp = [], fu = [], fi = []; let dm = 0;
      for (let i = 0; i <= N; i++) { const y = lerp(lip, -.3, i / N), f = prof.find(q => q[1] > y) || prof.at(-1); let d = f[0] - 1.7 - sqrt(i / N) * 1.4; if (i === 0) d = f[0] + .3; dm = i ? min(dm, d) : d; for (let j = 0; j <= 4; j++) { const q = (j / 4 - .5) * wd * (1 + i / N * .35), b = dm - (1 - (j / 2 - 1) ** 2) * .5; fp.push(path.x[s0] + cx * b + sin(h) * q, y, path.z[s0] + cz * b - cos(h) * q); fu.push(j / 4, lip - y); if (i && j < 4) { const a = i * 5 + j; fi.push(a - 5, a, a - 4, a - 4, a, a + 1); } } }
      const fg = own(new T.BufferGeometry()); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fu, 2)); fg.setIndex(fi); fg.computeBoundingSphere(); add(new T.Mesh(fg, M_.fall)).renderOrder = 2;
      const bx = path.x[s0] + cx * (dm - .8), bz = path.z[s0] + cz * (dm - .8); for (let i = 0; i < 9; i++) bill(mist, bx + rnd(-2.5, 2.5), rnd(.3, 3.5) + (i > 6 ? 4 : 0), bz + rnd(-2.5, 2.5), rnd(5, 11), rnd(4, 9));
      group.userData.fall = { x: bx, z: bz };
    }
    if (((id % 6) + 6) % 6 === 3 && id > 1) {
      const s0 = indexAtZ(z0 - 20), h = path.h[s0], m = add(new T.Mesh(geo.arch, M_.rock)); m.position.set(path.x[s0], 0, path.z[s0]); m.rotation.y = -h; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld();
      for (let i = 0; i < 18; i++) { const x = rnd(-15, 15), y = 21.3 - (x / 15) ** 2 * 2.6, s = rnd(.8, 1.3); vines.push(new T.Matrix4().compose(P.set(x, y + .6, rnd(-2.6, 2.6)).applyMatrix4(m.matrixWorld), Q.setFromEuler(E.set(0, rnd(-.6, .6) - h, 0)), Z.set(s, s * rnd(.55, .9), s))); }
      const tops = []; for (let i = 0; i < 22; i++) { const x = rnd(-17, 17); tops.push(new T.Matrix4().compose(P.set(x, 28.3 - (x / 17) ** 2 * 4.4, rnd(-3, 3)).applyMatrix4(m.matrixWorld), Q.setFromEuler(E.set(0, spin(), 0)), Z.setScalar(rnd(1.1, 2.1)))); } inst(geo.bush, M_.leaf, tops, { tint: 1 });
    }
    inst(geo.vine, M_.leaf, vines, { tint: 1 });
    inst(geo.quad, M_.mist, mist, { cast: false, recv: false, layer: 1 }).renderOrder = 4; inst(geo.quad, M_.shaft, sh, { cast: false, recv: false, layer: 1 }).renderOrder = 5;
    group.children.forEach(m => { m.updateMatrixWorld(); m.matrixAutoUpdate = false; if (m.material === M_.shaft || m.material === M_.mist) m.frustumCulled = false; }); group.visible = true;
  }
  function drop(id) { const g = chunks.get(id); if (!g) return; scene.remove(g); g.userData.own.forEach(q => q.dispose()); g.children.forEach(m => m.isInstancedMesh && m.dispose()); chunks.delete(id); if (job && job.id === id) job = null; }
  function update(z, all) {
    const c = floor(-z / CH), a = c - 2, b = c + 5;
    for (const id of [...chunks.keys()]) if (id < a || id > b) drop(id);
    do { if (!job) { let id = c; while (id <= b && chunks.has(id)) id++; if (id > b) { id = c - 1; while (id >= a && chunks.has(id)) id--; if (id < a) return; } job = { id, it: makeChunk(id) }; } if (job.it.next().done) job = null; } while (all);
  }
  function clear() { job = null; [...chunks.keys()].forEach(drop); }
  function nearFall(x, z) { let d = 1e9; for (const g of chunks.values()) if (g.userData.fall) d = min(d, hypot(g.userData.fall.x - x, g.userData.fall.z - z)); return d; }

  /* ---------- khung bay: hình dáng nằm trong tet.js, ở đây ghép lưới theo lớp vật liệu ---------- */
  const WOOD = '#a5602c';
  function layers(parts) {
    const g = [0, 1, 2, 3].map(i => build(parts.filter(p => p[6] === i))), out = new T.BufferGeometry(); let at = 0;
    for (const n of ['position', 'normal', 'color']) { const a = new Float32Array(g.reduce((s, q) => s + q.attributes[n].array.length, 0)); let o = 0; g.forEach(q => { a.set(q.attributes[n].array, o); o += q.attributes[n].array.length; }); out.setAttribute(n, new T.BufferAttribute(a, 3)); }
    g.forEach((q, i) => { const c = q.attributes.position.count; if (c) out.addGroup(at, c, i); at += c; }); return out;
  }

  function init(s) {
    scene = s;
    M_ = { rock: FX.rock(), karst: FX.rock({ bare: 1 }), leaf: FX.leaf(), wood: FX.paint({ roughness: .8 }), water: FX.water, fall: FX.fall, mist: FX.mist, shaft: FX.shaft };
    geo = { bush: cards([...blob('bush', 15, 1, [0, .35, 0], 1.55, 1).map(c => ({ ...c, o: [0, -.5, 0], R: 1.5 }))]), flower: cards(blob('flower', 11, .9, [0, .35, 0], 1.4, 4).map(c => ({ ...c, o: [0, -.5, 0], R: 1.4 }))),
      fern: cards(crossed('fern', 6, 1.9, 1.35, 1.3, 2, 1.4)), broad: cards(crossed('broad', 5, 1.8, 1.8, 1, 3, 1.6)), grass: cards(crossed('grass', 4, 1.5, 1.3, .5, 4, 1.3)),
      vine: cards([-1, 0, 1].map(i => ({ cell: 'vine', p: [i * .55, -1.45 - abs(i) * .25, -abs(i) * .22], r: [0, i * .5, 0], w: 1.7, h: 3.1, o: [0, -1.4, -1.4], R: 1.7, dark: .3, flat: .6 }))),
      tree: trees(), boulder: [1, 2, 3].map(q => boulder(q * 7.3)), karst: [karst(1), karst(2)], arch: arch(), quad: new T.PlaneGeometry(1, 1) };
    World.gateMat = [FX.paint({ roughness: .42, envMapIntensity: 1.1 }), new T.MeshStandardMaterial({ color: '#ffb63a', metalness: .85, roughness: .3, envMapIntensity: 1.6, emissive: '#6a3600', emissiveIntensity: .3 }), new T.MeshStandardMaterial({ color: '#ff3a1c', emissive: '#ff3d10', emissiveIntensity: .6, roughness: .5 })];
World.gateMat.push(new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide, envMapIntensity: 1 })); World.gateGeo = Tet.KINDS.map(k => layers(k.parts)); World.rimGeo = Tet.KINDS.map(k => k.rim); World.woodMat = M_.wood;
    World.postGeo = build([[new T.CylinderGeometry(.15, .19, 1, 14, 6), WOOD, [0, -.5, 0]]]);
  }
  return { init, update, clear, resetPath, at, build, nearFall, lerp, clamp, smooth, rnd, hash };
})();
