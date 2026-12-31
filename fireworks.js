// Pháo hoa: mỗi tia là một hạt, quỹ đạo tính thẳng trong shader nên rất nhẹ.
const Fireworks = (() => {
  const T = THREE, { sin, cos, PI, abs, sqrt, random, floor, max } = Math, N = 15000, rnd = (a, b) => a + random() * (b - a), pick = a => a[floor(random() * a.length)];
  const P = new Float32Array(N * 3), V = new Float32Array(N * 3), C = new Float32Array(N * 3), D = new Float32Array(N * 4).fill(-99), F = new Float32Array(N * 2);
  const g = new T.BufferGeometry(), A = [['position', P, 3], ['vel', V, 3], ['col', C, 3], ['tim', D, 4], ['fx', F, 2]].map(([k, a, s]) => { const b = new T.BufferAttribute(a, s); b.setUsage(T.DynamicDrawUsage); g.setAttribute(k, b); return b; });
  const U = { now: { value: 0 }, px: { value: 500 } }; let head = 0, now = 0, wait = 0; const queue = [], booms = [], flash = { k: 0, c: new T.Color() };
  const HUES = ['#ff3b30', '#ffb21a', '#ff5fa2', '#37d67a', '#4aa8ff', '#c77dff', '#fff1c4', '#ff7a1a'].map(c => new T.Color(c)), GOLD = new T.Color('#ffb640'), MAI = new T.Color('#ffc814'), DAO = new T.Color('#ff5c9a');
  const points = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: U,
    vertexShader: `attribute vec3 vel,col;attribute vec4 tim;attribute vec2 fx;uniform float now,px;varying vec3 c;varying float a;
      void main(){float t=now-tim.x,k=t/tim.y;a=0.;c=col;vec3 p=position;gl_PointSize=0.;gl_Position=vec4(2.,2.,2.,1.);if(t<0.||k>1.)return;
      float d=tim.w,e=(1.-exp(-d*t))/d;p+=vel*e;p.y-=fx.x*(t-e)/d;a=pow(1.-k,1.4)*(1.-fx.y*step(.35,k)*step(.5,fract(sin(t*31.+position.x*7.+vel.x*13.)*43.7)));
      c=mix(col*1.6+.9*exp(-t*7.),col*vec3(1.,.55,.4),k*k);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=max(1.5,tim.z*px/-m.z*(1.-.5*k));gl_Position=projectionMatrix*m;}`,
    fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.||a<=0.)discard;gl_FragColor=vec4(c*4.6*a*(exp(-d*d*5.)+.25*(1.-d)),1.);}' }));
  points.frustumCulled = false; points.renderOrder = -5;
  function spark(x, y, z, vx, vy, vz, c, delay, life, size, drag, grav, tw = 0) {
    const i = head; head = (head + 1) % N; P.set([x, y, z], i * 3); V.set([vx, vy, vz], i * 3); C.set([c.r, c.g, c.b], i * 3); D.set([now + delay, life, size, drag], i * 4); F.set([grav, tw], i * 2);
  }
  const flower = a => .5 + .5 * abs(cos(2.5 * (a - PI / 2))) ** .7;
  function burst(x, y, z, yaw, type, c) {
    const R = rnd(20, 27), S = (n, f) => { for (let i = 0; i < n; i++) f(i, i / n); }, rx = cos(yaw), rz = sin(yaw);
    const trail = (vx, vy, vz, col, life, drag, grav, size, n = 4, tw = 0) => { n = Math.round(n * 2.6); for (let j = 0; j < n; j++) { const k = j / n; spark(x, y, z, vx, vy, vz, col, j * .024, life * (1 - k * .35), size * (1 - k * .72), drag, grav, tw); } };   // đuôi sáng: các hạt nối nhau theo cùng quỹ đạo
    if (type === 'mai' || type === 'dao') {                 // xòe thành bông hoa năm cánh quay về phía người chơi
      const col = type === 'mai' ? MAI : DAO, core = type === 'mai' ? HUES[0] : HUES[6];
      S(100, (i, t) => { const a = t * PI * 2, r = R * 2.1 * flower(a); trail(rx * cos(a) * r, sin(a) * r, rz * cos(a) * r, col, 2.3, 1.7, 5, .95, 3); }); S(45, i => { const a = rnd(0, 6.28), r = R * 2 * flower(a) * sqrt(random()) * .85; trail(rx * cos(a) * r, sin(a) * r, rz * cos(a) * r, col, 1.8, 1.7, 5, .6, 2); }); S(26, (i, t) => { const a = t * PI * 2, r = R * .5; trail(rx * cos(a) * r, sin(a) * r, rz * cos(a) * r, core, 2, 1.7, 5, .9, 2); });
    } else if (type === 'willow') S(85, i => { const u = rnd(-1, 1), a = rnd(0, 6.28), q = sqrt(1 - u * u), r = R * 1.5 * rnd(.75, 1); trail(cos(a) * q * r, u * r + 6, sin(a) * q * r, GOLD, 3.6, 1.15, 9, .8, 6, .7); });
    else if (type === 'ring') { const c2 = pick(HUES), tl = rnd(-.5, .5); S(60, (i, t) => { const a = t * PI * 2, r = R * 2.2; trail(rx * cos(a) * r, sin(a) * r * .5 + cos(a) * r * tl, rz * cos(a) * r + sin(a) * r * .6, c, 2.1, 1.7, 5, 1, 4); }); S(60, i => { const u = rnd(-1, 1), a = rnd(0, 6.28), q = sqrt(1 - u * u), r = R * 1.05; trail(cos(a) * q * r, u * r, sin(a) * q * r, c2, 1.9, 1.7, 5, .9, 2); }); }
    else { const c2 = pick(HUES); S(120, (i, t) => { const u = 1 - 2 * (i + .5) / 120, a = i * 2.4, q = sqrt(1 - u * u), r = R * 2 * rnd(.93, 1.04), k = i % 3 === 0; trail(cos(a) * q * r * (k ? .55 : 1), u * r * (k ? .55 : 1), sin(a) * q * r * (k ? .55 : 1), k ? c2 : c, k ? 1.7 : 2.3, 1.7, 5, 1, 4, type === 'crackle' ? 1 : 0); }); }
    flash.k = 1; flash.c.copy(type === 'mai' ? MAI : type === 'dao' ? DAO : type === 'willow' ? GOLD : c); booms.push({ t: now + .28, crackle: type === 'willow' || type === 'crackle' });
  }
  function rocket(cam, spread = .42) {                       // bắn lên phía trước mặt rồi nổ sau khoảng 1 giây
    const e = cam.matrixWorld.elements, yaw = Math.atan2(-e[8], e[10]) + rnd(-spread, spread) * Math.min(1.15, max(.5, cam.aspect * .62)), d = rnd(105, 160), x = cam.position.x + sin(yaw) * d, z = cam.position.z - cos(yaw) * d, y = max(24, cam.position.y + d * rnd(.13, .27)), up = 1.05;
    for (let i = 0; i < 26; i++) { const t = i / 26 * up, h = y * (1 - (1 - t / up) ** 2); spark(x + rnd(-.25, .25), h, z, rnd(-.6, .6), -2, rnd(-.6, .6), GOLD, t, .55, .75, 1, 6, 1); }
    queue.push({ t: now + up, x, y, z, yaw, type: pick(['peony', 'peony', 'crackle', 'willow', 'willow', 'ring', 'mai', 'mai', 'dao', 'dao']), c: pick(HUES) });
  }
  let salvo = 0;
  return {
    points, flash, salvo(n) { salvo = max(salvo, n); wait = 0; }, get live() { return queue.length; },
    update(dt, cam, on, px, boom) {
      now += dt; U.now.value = now; U.px.value = px; flash.k = max(0, flash.k - dt * 2.6); let dirty = false; const h0 = head;
      if (on || salvo > 0) { wait -= dt; if (wait <= 0) { rocket(cam); dirty = true; if (salvo > 0) { salvo--; wait = rnd(.16, .38); } else wait = random() < .3 ? .22 : rnd(.6, 1.4); } }
      for (let i = queue.length - 1; i >= 0; i--) if (queue[i].t <= now) { const q = queue.splice(i, 1)[0]; burst(q.x, q.y, q.z, q.yaw, q.type, q.c); dirty = true; }
      for (let i = booms.length - 1; i >= 0; i--) if (booms[i].t <= now) boom(booms.splice(i, 1)[0].crackle);
      if (dirty) A.forEach(a => { const s = a.itemSize; if (head > h0) a.addUpdateRange(h0 * s, (head - h0) * s); else { a.addUpdateRange(h0 * s, (N - h0) * s); a.addUpdateRange(0, head * s); } a.needsUpdate = true; });   // chỉ gửi phần mới lên card đồ họa
    },
    clear() { queue.length = booms.length = 0; salvo = 0; wait = .3; },
  };
})();
