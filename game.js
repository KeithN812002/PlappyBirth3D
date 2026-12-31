// Vòng lặp, điều khiển, luật chơi, bầu trời, mặt nước và giao diện.
FX.load().then(() => {
const T = THREE, { sin, cos, abs, min, max, floor, PI, hypot, random } = Math;
const { lerp, clamp, smooth, rnd, at } = World, $ = id => document.getElementById(id);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, coarse = matchMedia('(pointer: coarse)').matches;

/* ===== Chỉnh độ khó tại đây ===== */
const MODES = {
  easy:   { speed: 13,   gain: 5, twist: .75, r0: 3.7, r1: 3.0, side: 4,   drift: 0,   assist: true },
  normal: { speed: 15.5, gain: 7, twist: 1,   r0: 3.5, r1: 2.6, side: 5.5, drift: .32 },
  hard:   { speed: 18.5, gain: 8, twist: 1.12, r0: 3.1, r1: 2.3, side: 6.5, drift: .5 },
};
/* ===== Luật: mỗi khung 1 điểm; tiền xu tính riêng, không cộng vào điểm. server.js có bản sao để kiểm tra điểm gửi lên, đổi ở đây thì đổi cả bên đó ===== */
const GATE = 1, COIN = 10, SACK = 500, SACK_EVERY = 100, PARTY_EVERY = 500;
const GRAVITY = 23, FLAP = 8.6, STEER = 12, BIRD_R = .4, CEILING = 17;

/* ===== Bốn buổi trong ngày, đổi sau mỗi 12 khung ===== */
const SKIES = [
  { top: '#3f8fd0', hor: '#dfeef0', fog: '#b9d2cc', sun: '#ffe9b8', light: '#ffeccb', li: 4.6, hemi: 1.5, sky: '#cfe8f2', gnd: '#5d7440', deep: '#06363a', shal: '#2f9c93', star: 0, lum: 1, ex: 1, glow: .5 },
  { top: '#1f74cc', hor: '#cfe9f7', fog: '#abcfda', sun: '#fff6df', light: '#fffaf0', li: 5.2, hemi: 1.6, sky: '#cdeaff', gnd: '#64804a', deep: '#053a4c', shal: '#2aa3ad', star: 0, lum: 1.05, ex: 1, glow: .4 },
  { top: '#5a5fae', hor: '#ffc08a', fog: '#d99f86', sun: '#ffb064', light: '#ffb673', li: 4.8, hemi: 1.25, sky: '#f0c4c8', gnd: '#6a5a4a', deep: '#1c2c48', shal: '#8a7c8c', star: .1, lum: .85, ex: 1.02, glow: 2.2 },
  { top: '#081638', hor: '#3a5f96', fog: '#24446b', sun: '#cfe0ff', light: '#a8c6ff', li: 2.1, hemi: 1, sky: '#6f8fd8', gnd: '#2a3c58', deep: '#04142c', shal: '#174a6c', star: 1, lum: .5, ex: 1.42, glow: 2.2 },
].map(s => { for (const k in s) if (typeof s[k] === 'string') s[k] = new T.Color(s[k]); return s; });

let renderer;
try { renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: false, powerPreference: 'high-performance' }); }
catch (e) { $('fail').hidden = false; $('menu').hidden = true; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.info.autoReset = false;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(66, 1, .3, 900); cam.layers.enable(1);
scene.fog = new T.Fog(0xffffff, 1, 2);
const sun = new T.DirectionalLight(0xffffff, 2.6), hemi = new T.HemisphereLight(0xffffff, 0x88aa66, 1.7);
sun.castShadow = true; sun.shadow.mapSize.setScalar(2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .09;
Object.assign(sun.shadow.camera, { left: -44, right: 44, top: 44, bottom: -44, near: 1, far: 190 });
scene.add(sun, sun.target, hemi, FX.sky, Fireworks.points);
World.init(scene);
const U = FX.U;

/* ===== Mức đồ họa: tự hạ khi máy chạy chậm ===== */
const LEVELS = [{ dpr: .7, msaa: 0, refl: false, shells: 13 }, { dpr: 1, msaa: 2, refl: false, shells: 18 }, { dpr: 1.25, msaa: 4, refl: true, shells: 22 }];
let eve = true; try { eve = localStorage.getItem('boica.start') !== 'day'; } catch {}      // mở màn bằng đêm giao thừa hay ban ngày
const base = () => eve ? 3 : 0;
let gfx = 'auto', level = coarse ? 1 : 2; try { const v = localStorage.getItem('boica.gfx'); if (v === '0' || v === '2') { gfx = v; level = +v; } } catch {}

/* ===== Đàn cò bay ngang ===== */
const egretGeo = World.build([[new T.CapsuleGeometry(.1, .5, 4, 8), '#ffffff', [0, 0, 0], [PI / 2, 0, 0]], [new T.ConeGeometry(.04, .4, 6), '#f0b040', [0, .02, -.55], [-PI / 2, 0, 0]], [new T.PlaneGeometry(1.1, .34, 5, 1), '#f4f8fa', [.6, .03, 0], [-PI / 2, 0, 0]], [new T.PlaneGeometry(1.1, .34, 5, 1), '#f4f8fa', [-.6, .03, 0], [-PI / 2, 0, 0]]]);
const egretMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
egretMat.onBeforeCompile = s => { s.uniforms.time = U.time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;').replace('#include <begin_vertex>', '#include <begin_vertex>\n{float a=abs(position.x),p=instanceMatrix[3].y*3.;transformed.y+=sin(time*7.+p-a*1.2)*a*.55;}'); };
const egrets = new T.InstancedMesh(egretGeo, egretMat, 11); egrets.frustumCulled = false; scene.add(egrets);
const flock = { s: 90, x: -30, y: 20, dx: 5 };

/* ===== Hạt ===== */
const PN = 420, parts = Array.from({ length: PN }, () => ({ life: 0 })); let pi = 0;
const pg = new T.BufferGeometry(), pp = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), ps = new Float32Array(PN);
pg.setAttribute('position', new T.BufferAttribute(pp, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3)); pg.setAttribute('size', new T.BufferAttribute(ps, 1));
const pUni = { px: { value: 1 }, lum: U.lum };
const points = new T.Points(pg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: pUni,
  vertexShader: 'attribute vec3 color;attribute float size;uniform float px;varying vec3 c;void main(){c=color;vec4 m=modelViewMatrix*vec4(position,1.);gl_PointSize=size*px/max(.5,-m.z)*smoothstep(3.,5.5,-m.z);gl_Position=projectionMatrix*m;}',
  fragmentShader: `uniform float lum;varying vec3 c;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c*lum*1.5,smoothstep(.5,.1,d));}` }));
points.layers.set(1); points.frustumCulled = false; points.renderOrder = 3; scene.add(points);
const PAL = a => a.map(c => new T.Color(c)), PETAL = PAL(['#ff8db4', '#ffd0df', '#ffd21f', '#ff6f9c']), SPARK = PAL(['#ffd23f', '#ffffff', '#ff8a2a', '#5ff0ff']), DROP = PAL(['#ffffff', '#c8f6ff', '#7fe0ee']), PLUME = PAL(['#1267c4', '#19b4f0', '#ff8126', '#ffffff']);
function burst(x, y, z, n, pal, sp, g = 6, size = .22, up = 0) {
  for (let i = 0; i < n; i++) { const p = parts[pi = (pi + 1) % PN], a = rnd(6.28), b = rnd(-1, 1), q = Math.sqrt(1 - b * b) * sp * rnd(.4, 1); Object.assign(p, { x, y, z, vx: cos(a) * q, vy: b * sp * .7 + up * rnd(.5, 1), vz: sin(a) * q, g, life: rnd(.5, 1.1), size: size * rnd(.5, 1.3), c: pal[floor(rnd(pal.length))] }); }
}

/* ===== Chim, bóng, đồng xu, túi xu ===== */
const bird = Bird(22); scene.add(bird.root); bird.root.rotation.order = 'YXZ'; bird.root.scale.setScalar(1.28);
const blob = new T.Mesh(new T.CircleGeometry(1, 20).rotateX(-PI / 2), new T.MeshBasicMaterial({ color: 0x02222e, transparent: true, opacity: .35, depthWrite: false })); blob.renderOrder = 2; blob.layers.set(1); scene.add(blob);
// đồng xu cổ có lỗ vuông, và túi gấm đựng xu
const disc = (R, h, d) => { const q = new T.Shape().absarc(0, 0, R, 0, PI * 2), k = new T.Path([[-h, -h], [-h, h], [h, h], [h, -h]].map(v => new T.Vector2(...v))); q.holes.push(k); return new T.ExtrudeGeometry(q, { depth: d, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -d / 2); };
const coin = (R = .4) => [[disc(R, R * .3, .05), '#ffffff'], [new T.TorusGeometry(R * .93, R * .1, 8, 32), '#ffffff'], [new T.TorusGeometry(R * .47, R * .07, 6, 4).rotateZ(PI / 4), '#ffffff']];
const SN = 90, goldMat = new T.MeshStandardMaterial({ color: '#ffb320', metalness: 1, roughness: .22, emissive: '#ff9a10', emissiveIntensity: .55 });
const seedMesh = new T.InstancedMesh(World.build(coin()), goldMat, SN); seedMesh.frustumCulled = false; scene.add(seedMesh);
const pouch = new T.LatheGeometry([[0, -.78], [.42, -.76], [.72, -.55], [.82, -.22], [.74, .12], [.48, .42], [.27, .56], [.25, .64], [.36, .78], [.52, .92], [.46, .9], [.3, .76], [.18, .66]].map(v => new T.Vector2(...v)), 40);
{ const q = pouch.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x), k = 1 + sin(a * 9) * (.02 + .09 * smooth(.15, .6, y)); q.setXYZ(i, x * k, y, z * k); } pouch.computeVertexNormals(); }
const pouchGeo = World.build([[pouch, '#d3202a', , , , (x, y) => y > .5 ? '#ff9d2e' : y < -.6 ? '#8f1410' : '#d3202a']]);
const ring = (R, y, t) => [new T.TorusGeometry(R, t, 8, 40).rotateX(PI / 2), '#ffffff', [0, y, 0]], put = (R, p, r) => coin(R).map(([g, c]) => [g, c, p, r]);
const pouchGold = World.build([ring(.29, .6, .055), ring(.83, -.2, .02), ...put(.36, [0, -.14, .84], [-.08, 0, 0]), ...put(.36, [0, -.14, -.84], [.08, 0, 0]), ...put(.24, [-.1, .92, .05], [.3, .4, .5]), ...put(.24, [.16, .98, -.04], [-.2, -.5, -.3]), ...put(.22, [.02, 1.08, .1], [.5, .1, .1])]);
const pouchMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .48, side: T.DoubleSide, emissive: '#5a0a08', emissiveIntensity: .5 });
const haloMat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { time: U.time }, vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy;gl_Position=projectionMatrix*m;}', fragmentShader: 'uniform float time;varying vec2 v;void main(){float d=length(v),a=atan(v.y,v.x);float r=pow(.5+.5*cos(a*10.+time*1.3),3.)*.7+.3;gl_FragColor=vec4(vec3(1.,.66,.18)*max(0.,1.-d)*r*.85,1.);}' });
function sackMesh() { const g = new T.Group(), h = new T.Mesh(new T.PlaneGeometry(5.4, 5.4), haloMat); h.layers.set(1); h.renderOrder = 2; g.add(new T.Mesh(pouchGeo, pouchMat), new T.Mesh(pouchGold, goldMat), h); g.scale.setScalar(.95); scene.add(g); return g; }
const mtx = new T.Matrix4(), qu = new T.Quaternion(), eu = new T.Euler(), v1 = new T.Vector3(), v2 = new T.Vector3();

/* ===== Trạng thái ===== */
let mode = 'normal', cfg = MODES.normal, state = 'menu', G, gates = [], seeds = [], gen, skyT = 0, clock = 0;
let party = 0, dusk = 0, sacks = [], bests = {}; try { bests = JSON.parse(localStorage.getItem('boica.best3')) || {}; mode = MODES[localStorage.getItem('boica.mode')] ? localStorage.getItem('boica.mode') : 'normal'; } catch {}
const store = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
$('m-' + mode).checked = true;
const keys = {}, ptr = { on: false, steer: 0 };

function reset() {
  cfg = MODES[mode];
  gates.forEach(g => dropGate(g)); sacks.forEach(q => scene.remove(q.root)); gates = []; seeds = []; sacks = [];
  World.resetPath(cfg.twist);
  G = { s: 0, x: 0, y: 6, vx: 0, vy: 0, speed: cfg.speed, score: 0, gates: 0, perfect: 0, coins: 0, sacks: 0, inv: 0, flapT: 9, shake: 0, wing: 0, wing2: 0, roll: 0, dead: 0, met: new Set() };
  gen = { s: 48, x: 0, y: 6, n: 0, run: 0, ph: rnd(6) };
  World.clear(); World.update(0, true); spawn(); camSnap = true; skyT = base(); bag = []; hold = party = dusk = 0; Fireworks.clear();
}
function dropGate(g) { scene.remove(g.root); g.rim.material.dispose(); }

let bag = [], force = -1;                                   // rút lần lượt để lượt nào cũng gặp đủ 12 kiểu
function draw12() { if (!bag.length) bag = Tet.KINDS.map((_, i) => i).sort(() => random() - .5); return bag.pop(); }
function spawn() {
  while (gen.s < G.s + 215) {
    const n = gen.n, k = smooth(0, 45, n), kind = force >= 0 ? force : gen.run ? gen.kind : draw12();
    let r = lerp(cfg.r0, cfg.r1, k) * (gen.run ? 1.08 : 1);
    if (gen.run) { gen.ph += .75; gen.x = clamp(gen.x + cos(gen.ph) * 1.15, -cfg.side, cfg.side); gen.y = clamp(gen.y + sin(gen.ph * 1.1) * 1, r + 1.4, 11); }
    else if (n) { gen.x = clamp(gen.x + rnd(-1, 1) * lerp(4, 9, k) * cfg.side / 5.5, -cfg.side, cfg.side); gen.y = clamp(gen.y + rnd(-1, 1) * lerp(3, 6, k), r + 1.6, 12); }
    const g = { s: gen.s, x: gen.x, y: gen.y, y0: gen.y, r, kind, t: 0, done: 0, move: !gen.run && n > 22 && random() < .35 ? rnd(.8, 1.5) : 0, ph: rnd(6), root: new T.Group() };
    const body = new T.Mesh(World.gateGeo[kind], World.gateMat), K = Tet.KINDS[kind]; body.castShadow = true; body.receiveShadow = true;
    g.rim = new T.Mesh(World.rimGeo[kind], new T.MeshBasicMaterial({ color: 0xffdf80, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }));
    g.posts = [-1, 1].map(s => { const p = new T.Mesh(World.postGeo, World.woodMat); p.position.set(s * K.post[0], K.post[1], 0); p.castShadow = true; g.root.add(p); return p; });
    g.rim.layers.set(1); g.root.add(body, g.rim); g.root.rotation.order = 'YXZ'; placeGate(g); scene.add(g.root); gates.push(g);
    // đồng xu dẫn đường giữa hai khung
    if (gen.last && !gen.run && n % 2 === 0) for (let i = 1; i < 5; i++) { const t = i / 5, e = t * t * (3 - 2 * t); seeds.push({ s: lerp(gen.last.s, g.s, t), x: lerp(gen.last.x, g.x, e), y: lerp(gen.last.y, g.y, e) + sin(t * PI) * .7 }); }
    gen.last = g; gen.n++;
    if (gen.run) gen.run--; else if (n > 11 && n % 8 === 6) { gen.run = n > 25 ? 7 : 5; gen.kind = Tet.RUNS[floor(rnd(Tet.RUNS.length))]; gen.ph = rnd(6); }
    gen.s += gen.run ? lerp(13, 11.5, k) : lerp(33, 27, k) * (cfg.speed / 15.5) ** .6;
  }
}
const o1 = {};
function placeGate(g) {
  if (g.move) g.y = g.y0 + sin(clock * 1.3 + g.ph) * g.move;
  at(g.s, g.x, o1); g.root.position.set(o1.x, g.y, o1.z); g.root.rotation.y = -o1.h; g.root.scale.setScalar(g.r);
  g.posts.forEach(p => { p.scale.set(.75, (g.y + p.position.y * g.r + 3) / g.r, .75); });
}

function flap() {
  if (state === 'ready') { state = 'play'; $('hint').textContent = ''; }
  if (state !== 'play') return;
  G.vy = FLAP; G.flapT = 0; Sound.flap();
}
let hold = 0;                                               // lời báo mốc điểm và túi xu không bị lời báo thường đè lên
function toast(t, big) { if (!big && clock < hold) return; hold = big ? clock + 1.7 : 0; const e = $('toast'); e.textContent = t; e.classList.remove('on'); void e.offsetWidth; e.classList.add('on'); }
const money = () => G.coins * COIN + G.sacks * SACK, vnd = v => v.toLocaleString('vi-VN') + 'đ';
function hud() { $('score').textContent = G.score; $('cash').textContent = vnd(money()); }
function pop(id) { const e = $(id); e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); }
// mỗi 100 điểm thả một túi xu ở chỗ ngẫu nhiên giữa hai khung sắp tới, lệch khỏi đường thẳng nhưng vẫn với tới được
function dropSack() {
  const ahead = gates.filter(g => !g.done && g.s > G.s + 6), pairs = ahead.slice(1, 7).map((b, i) => [ahead[i], b]), wide = pairs.filter(([a, b]) => b.s - a.s > 20), list = wide.length ? wide : pairs; if (!list.length) return;
  const [a, b] = list[floor(random() * list.length)], t = rnd(.4, .6), k = wide.length ? 1 : .3, sg = () => random() < .5 ? -1 : 1;
  sacks.push({ s: lerp(a.s, b.s, t), x: clamp(lerp(a.x, b.x, t) + sg() * rnd(.8, 2.4) * k, -cfg.side - 1.5, cfg.side + 1.5), y: clamp(lerp(a.y, b.y, t) + sg() * rnd(.3, 1.5) * k, 2, 13), root: sackMesh() });
}
function addScore(n) {                                      // trả về lời báo nếu vừa qua mốc
  const was = G.score; G.score += n; let say = '';
  if (floor(G.score / SACK_EVERY) > floor(was / SACK_EVERY)) { dropSack(); say = 'Túi xu ' + vnd(SACK) + ' phía trước!'; }
  if (floor(G.score / PARTY_EVERY) > floor(was / PARTY_EVERY)) { say = 'Chúc mừng ' + floor(G.score / PARTY_EVERY) * PARTY_EVERY + ' điểm!'; Fireworks.salvo(20); party = 8; Sound.heal(); }
  return say;
}
function hurt(why) {                                        // chỉ có một mạng: chạm là kết thúc lượt
  if (G.inv > 0 || state !== 'play') return;
  G.shake = calm ? 0 : 1; Sound.hit(); const p = bird.root.position; burst(p.x, p.y, p.z, 26, PLUME, 5, 3, .26);
  state = 'fall'; G.why = why; G.dead = 0; G.vy = why === 'water' ? 3 : 5; Sound.mood(.45);
}
function finish() {
  state = 'over'; const b = bests[mode] || 0, rec = G.score > b; if (rec) { bests[mode] = G.score; store('boica.best3', JSON.stringify(bests)); }
  $('overT').textContent = rec ? 'Kỷ lục mới!' : { miss: 'Lỡ mất khung rồi!', water: 'Rơi xuống sông rồi!', frame: 'Va vào khung rồi!' }[G.why];
  $('oScore').textContent = G.score; $('oBest').textContent = max(b, G.score); $('oCash').textContent = vnd(money()); if (rec) Fireworks.salvo(8); $('over').hidden = false; $('again').focus({ preventScroll: true });
  saveRun({ mode, gates: G.gates, perfect: G.perfect, coins: G.coins, sacks: G.sacks, score: G.score, money: money() });
}

/* ===== Vật lý: bước cố định 1/120 giây ===== */
const o2 = {};
function autopilot() {
  let g = gates.find(g => !g.done); if (!g) return 0; const q = sacks.find(q => q.s > G.s); if (q && q.s < g.s) g = q;
  if (G.y < g.y - .55 && G.vy < 1) { G.vy = FLAP; G.flapT = 0; }
  return clamp((g.x - G.x) * .6, -1, 1);
}
function step(dt) {
  clock += dt; G.flapT += dt; G.inv = max(0, G.inv - dt); G.shake = max(0, G.shake - dt * 2.4);
  if (state === 'ready') { Tilt.follow(dt); G.y = 6 + sin(clock * 2.4) * .3; G.vy = 0; if (G.flapT > .55) G.flapT = 0; return; }
  if (state === 'fall') { G.dead += dt; G.vy -= GRAVITY * dt; G.y += G.vy * dt; G.s += G.speed * .35 * dt; if (G.y < 0 && !G.sunk) { G.sunk = 1; const p = bird.root.position; burst(p.x, .2, p.z, 60, DROP, 4, 14, .3, 9); Sound.splash(); } if (G.dead > 1.25) finish(); return; }
  if (state === 'over') return;
  const demo = state === 'menu';
  G.speed = cfg.speed + cfg.gain * smooth(0, 50, G.gates);
  const was = G.s; G.s += G.speed * dt; at(G.s, 0, o2);
  let st = (keys.r ? 1 : 0) - (keys.l ? 1 : 0) + (Tilt.live ? Tilt.steer() : ptr.on ? ptr.steer : 0);
  if (demo || test) st = autopilot(); else if (cfg.assist) { const g = gates.find(g => !g.done); st = clamp(st * .6 + clamp((g.x - G.x) * .5, -.8, .8), -1, 1); }
  G.vx = lerp(G.vx, clamp(st, -1, 1) * STEER, 1 - Math.exp(-7 * dt)); G.st = st;
  G.x += (G.vx - (demo ? 0 : clamp(o2.k * G.speed ** 2 * cfg.drift, -6, 6))) * dt;          // cua đẩy chim ra ngoài
  if (abs(G.x) > 11.5) { G.x = clamp(G.x, -11.5, 11.5); G.vx = 0; }
  G.vy = max(-15, G.vy - GRAVITY * dt); G.y += G.vy * dt; if (G.y > CEILING) { G.y = CEILING; G.vy = min(0, G.vy); }
  if (G.y < .55) { G.y = .55; G.vy = 7; if (!demo) { const p = bird.root.position; burst(p.x, .2, p.z, 34, DROP, 4, 14, .28, 8); Sound.splash(); hurt('water'); if (state !== 'play') return; } }
  for (const g of gates) {
    if (g.done || g.s > G.s) continue;
    const m = Tet.inside(g.kind, (G.x - g.x) / g.r, (G.y - g.y) / g.r) * g.r; g.done = 1;
    if (demo) continue;
    if (m > BIRD_R) {
      G.gates++; const per = hypot(G.x - g.x, G.y - g.y) < g.r * .34, name = Tet.KINDS[g.kind].name, fresh = !G.met.has(name); G.met.add(name); if (per) G.perfect++;
      let say = fresh ? name + '!' : per ? 'Chuẩn tâm!' : '';
      Sound.gate(G.gates, per); burst(g.root.position.x, g.y, g.root.position.z, per ? 34 : 16, SPARK, g.r * 2.4, 2, .24);
      if (G.gates % 12 === 0) { const k = (base() + G.gates / 12) % 4; say = ['Sáng mùng Một', 'Giữa trưa', 'Hoàng hôn', 'Đêm giao thừa!'][k]; if (k === 3) Fireworks.salvo(9); }
      if (fresh && G.met.size === Tet.KINDS.length) { say = 'Đủ bộ 12 khung Tết!'; Sound.heal(); Fireworks.salvo(7); }
      const big = addScore(GATE); if (big || say) toast(big || say, big); hud(); pop('score');
    } else { g.bad = 1; hurt(m > -.35 * g.r ? 'frame' : 'miss'); if (state !== 'play') return; }
  }
  if (!demo) for (const q of seeds) if (!q.got && abs(q.s - G.s) < 1 && hypot(q.x - G.x, q.y - G.y) < 1.35) {
    q.got = 1; G.coins++; Sound.seed(G.coins); const p = bird.root.position; burst(p.x, p.y, p.z, 5, SPARK, 3, 2, .16); hud(); pop('cash');
  }
  for (const q of sacks) if (!q.got && abs(q.s - G.s) < 1.2 && hypot(q.x - G.x, q.y - G.y) < 1.7) {
    q.got = 1; G.sacks++; Sound.heal(); const p = q.root.position; burst(p.x, p.y, p.z, 60, SPARK, 6, 5, .3, 7); toast('+' + vnd(SACK) + '!', true); hud(); pop('cash');
  }
}

/* ===== Vẽ ===== */
let camSnap = true, envAt = -9; const camP = new T.Vector3(), look = new T.Vector3(), oc = {}, ol = {}, ob = {};
function mixSky(dt) {
  const target = base() + (state === 'menu' ? 0 : G.gates / 12); skyT = target < skyT - 1 ? target : skyT + clamp(target - skyT, -dt, dt * .25);
  party = max(0, party - dt); dusk = clamp(dusk + (party ? dt : -dt) * .9, 0, .9);              // mừng mốc điểm: trời tối lại cho pháo hoa nổi rõ rồi sáng dần
  const i = floor(skyT), t = smooth(.72, 1, skyT - i), a = SKIES[i % 4], b = SKIES[(i + 1) % 4], N = SKIES[3], mx = (o, k) => o.copy(a[k]).lerp(b[k], t).lerp(N[k], dusk), n = k => lerp(lerp(a[k], b[k], t), N[k], dusk);
  mx(U.top.value, 'top'); mx(U.hor.value, 'hor'); mx(U.fogC.value, 'fog'); mx(U.sunC.value, 'sun'); mx(U.deep.value, 'deep'); mx(U.shal.value, 'shal');
  U.star.value = n('star'); U.lum.value = n('lum'); FX.final.uniforms.ex.value = n('ex'); scene.fog.color.copy(U.fogC.value); mx(sun.color, 'light'); sun.intensity = n('li'); mx(hemi.color, 'sky'); mx(hemi.groundColor, 'gnd'); hemi.intensity = n('hemi'); World.gateMat[2].emissiveIntensity = n('glow');
  if (abs(i + t + dusk - envAt) > .12) { envAt = i + t + dusk; FX.env(renderer, scene); }
  const f = Fireworks.flash, k = calm ? 0 : f.k * f.k * smooth(.2, .8, U.star.value);           // pháo nổ hắt sáng xuống hẻm núi
  if (k > .01) { hemi.color.lerp(f.c, k * .45); hemi.intensity += k * .9; U.fogC.value.lerp(f.c, k * .1); U.top.value.lerp(f.c, k * .05); }
  return U.star.value;
}
function draw(dt) {
  U.time.value = clock; const lamp = mixSky(dt);
  // chim
  at(G.s, G.x, ob); const r = bird.root; r.position.set(ob.x, G.y, ob.z);
  const falling = state === 'fall' || state === 'over';
  G.roll = lerp(G.roll, falling ? G.roll + dt * 7 : clamp(-G.vx * .06 - ob.k * 9, -.85, .85), falling ? 1 : 1 - Math.exp(-9 * dt));
  r.rotation.set(falling ? -1 : clamp(G.vy * .045, -.6, .42), -ob.h - G.vx * .025, G.roll);
  const w = G.flapT / .42, tgt = falling ? 1 : w < 1 ? .12 + .95 * cos(w * PI * 2) * (1 - w * .35) : .16 + sin(clock * 5) * .05 - clamp(G.vy, -12, 0) * .035;
  G.wing = lerp(G.wing, tgt, 1 - Math.exp(-34 * dt)); G.wing2 = lerp(G.wing2, G.wing, 1 - Math.exp(-17 * dt));
  bird.wings.forEach(q => { q.inner.rotation.z = G.wing; q.inner.rotation.x = .3 + G.wing * .12; q.outer.rotation.z = (G.wing2 - G.wing) * 1.1 - .12; q.outer.rotation.y = -max(0, G.wing2) * .25; });
  bird.tail.rotation.x = -G.vy * .02; bird.tail.rotation.y = G.vx * .03;
  r.visible = !(G.sunk && G.y < -1.5);
  blob.position.set(ob.x, .06, ob.z); blob.scale.setScalar(.7 + G.y * .05); blob.material.opacity = clamp(.42 - G.y * .02, .1, .4); blob.visible = r.visible && G.y > 0;

  // khung
  const next = gates.find(g => !g.done);
  for (let i = gates.length - 1; i >= 0; i--) {
    const g = gates[i]; if (G.s - g.s > 14) { dropGate(g); gates.splice(i, 1); continue; }
    placeGate(g);
    if (g.done) { g.t += dt; const e = smooth(0, .3, g.t); if (g.bad) g.root.rotation.z = sin(g.t * 40) * .12 * max(0, 1 - g.t * 2); g.root.scale.setScalar(g.r * (1 + e * 1.1)); g.rim.material.opacity = .42 * (1 - e) ** 2; g.rim.material.color.set(g.bad ? 0xff3020 : 0x60ff98); }
    else g.rim.material.opacity = g === next ? .75 + .25 * sin(clock * 7) : .12 + lamp * .55;
  }
  // đồng xu
  let n = 0; for (let i = seeds.length - 1; i >= 0; i--) { const q = seeds[i]; if (q.got || q.s < G.s - 8) { seeds.splice(i, 1); continue; } if (n >= SN || state === 'menu') continue; at(q.s, q.x, o1); mtx.compose(v1.set(o1.x, q.y + sin(clock * 3 + q.s) * .1, o1.z), qu.setFromEuler(eu.set(0, clock * 2.5 + q.s, 0)), v2.set(1, 1, 1)); seedMesh.setMatrixAt(n++, mtx); }
  seedMesh.count = n; seedMesh.instanceMatrix.needsUpdate = true;
  for (let i = sacks.length - 1; i >= 0; i--) { const q = sacks[i]; if (q.got || q.s < G.s - 8) { scene.remove(q.root); sacks.splice(i, 1); continue; } at(q.s, q.x, o1); q.root.position.set(o1.x, q.y + sin(clock * 2.6) * .16, o1.z); q.root.rotation.set(0, -o1.h + sin(clock * 1.7) * .5, sin(clock * 2.1) * .08); }

  // máy quay sau lưng
  const tall = cam.aspect < .8, menu = state === 'menu', back = menu ? (tall ? 7.2 : 4.6) : tall ? 7.4 : 5.7;
  at(G.s - back, G.x * .86, oc); at(G.s + 13, G.x * .55, ol);
  v1.set(oc.x, max(1.3, G.y * .86 + (menu ? 1.35 : 2.25)), oc.z); v2.set(ol.x, G.y * .72 + (menu ? 1 : .9), ol.z);
  if (falling) v1.y = max(v1.y, 3.4);
  const f = camSnap ? 1 : 1 - Math.exp(-13 * dt); camSnap = false;
  // bù phần đường đi được trong khung hình để máy quay không bị tụt lại
  if (f < 1) { camP.x += oc.x - (draw.ox ?? oc.x); camP.z += oc.z - (draw.oz ?? oc.z); look.x += ol.x - (draw.lx ?? ol.x); look.z += ol.z - (draw.lz ?? ol.z); }
  draw.ox = oc.x; draw.oz = oc.z; draw.lx = ol.x; draw.lz = ol.z;
  camP.lerp(v1, f); look.lerp(v2, f); cam.position.copy(camP);
  if (G.shake) { cam.position.x += rnd(-.3, .3) * G.shake; cam.position.y += rnd(-.3, .3) * G.shake; }
  cam.lookAt(look); if (!calm) cam.rotateZ(clamp(-ob.k * 4 - G.vx * .006, -.2, .2));
  const fov = (tall ? 78 : 66) + (calm ? 0 : (G.speed - 13) * .7); if (abs(fov - cam.fov) > .05) { cam.fov = lerp(cam.fov, fov, .1); cam.updateProjectionMatrix(); pUni.px.value = renderer.domElement.height / (2 * Math.tan(cam.fov * PI / 360)); }

  FX.sky.position.copy(cam.position); sun.target.position.set(lerp(ob.x, ol.x, 1.6), 4, lerp(ob.z, ol.z, 1.6)); sun.position.copy(sun.target.position).addScaledVector(FX.SUN, 95);
  // đàn cò
  flock.x += flock.dx * dt; if (abs(flock.x) > 46 || flock.s < G.s - 10) { flock.dx = (random() < .5 ? -1 : 1) * rnd(3.5, 6); flock.x = -Math.sign(flock.dx) * 40; flock.s = G.s + rnd(90, 130); flock.y = rnd(17, 24); }
  for (let i = 0; i < 11; i++) { const k = (i + 1) >> 1, sd = i % 2 ? 1 : -1; at(flock.s + sd * k * 1.7, flock.x - Math.sign(flock.dx) * k * 1.9, o1); mtx.compose(v1.set(o1.x, flock.y + sin(clock * .8 + i) * .5 + k * .15, o1.z), qu.setFromEuler(eu.set(0, -o1.h - Math.sign(flock.dx) * PI / 2, 0)), v2.set(1.25, 1.25, 1.25)); egrets.setMatrixAt(i, mtx); } egrets.instanceMatrix.needsUpdate = true;
  Sound.river(clamp(1 - World.nearFall(ob.x, ob.z) / 55, 0, 1));

  if (state !== 'paused') Fireworks.update(dt, cam, U.star.value > .6, pUni.px.value, Sound.boom);
  // hạt bay và cánh hoa
  if (state !== 'paused' && random() < dt * 16) { const p = parts[pi = (pi + 1) % PN]; at(G.s + rnd(12, 34), rnd(-14, 14), o1); Object.assign(p, { x: o1.x, y: rnd(3, 13), z: o1.z, vx: rnd(-1, 1), vy: -.5, vz: rnd(-1, 1), g: .15, life: 3, size: rnd(.08, .17), c: PETAL[floor(rnd(4))] }); }
  parts.forEach((p, i) => { if (p.life > 0) { p.life -= dt; p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pp.set([p.x, p.y, p.z], i * 3); pc.set([p.c.r, p.c.g, p.c.b], i * 3); ps[i] = p.size * min(1, p.life * 3); } else ps[i] = 0; });
  for (const k of ['position', 'color', 'size']) pg.attributes[k].needsUpdate = true;

  const kk = at(G.s + 26, 0, o1).k, tn = $('turn'); tn.className = (state === 'play' && abs(kk) > .017 ? 'on' : '') + (kk < 0 ? ' l' : '');
  renderer.info.reset(); FX.render(renderer, scene, cam, LEVELS[level]);
}

/* ===== Vòng lặp ===== */
let last = 0, acc = 0, test = false, slow = 0, seen = 0;
function watch(ms) {                                        // máy chạy chậm thì hạ mức đồ họa
  if (gfx !== 'auto' || document.hidden || ms > 400) return; seen++; slow = lerp(slow || 16, ms, .04);
  if (seen > 100 && slow > 25 && level > 0) { level--; seen = 0; slow = 16; size(); }
}
function advance(dt) { acc += dt; while (acc >= 1 / 120) { step(1 / 120); acc -= 1 / 120; } spawn(); at(G.s, 0, o1); World.update(o1.z); if (state === 'menu' && G.s > 6000) reset(); }
function frame(t) { requestAnimationFrame(frame); const ms = t - last, dt = min(.05, ms / 1000 || 0); last = t; if (test) return; watch(ms); if (state !== 'paused') { advance(dt); draw(dt); } }
function size() {
  const w = innerWidth, h = innerHeight, q = LEVELS[level]; renderer.setPixelRatio(min(devicePixelRatio, 2) * min(1, q.dpr / min(devicePixelRatio, q.dpr > 1 ? 1.25 : 1)) * (devicePixelRatio > 1.25 ? 1.25 / min(devicePixelRatio, 2) : 1)); renderer.setSize(w, h, false);
  const c = renderer.domElement; FX.size(c.width, c.height, q.msaa); bird.shells(q.shells); cam.aspect = w / h; cam.fov += .2; cam.updateProjectionMatrix(); pUni.px.value = c.height / (2 * Math.tan(cam.fov * PI / 360)); if (state === 'paused') draw(0);
}
addEventListener('resize', size);

/* ===== Giao diện và điều khiển ===== */
const show = id => { for (const k of ['menu', 'over', 'paused', 'board']) $(k).hidden = k !== id; $('hud').hidden = id === 'menu' || id === 'board'; };
function start() {
  Board.begin(); if ($('name').value) store('boica.name', $('name').value = Board.clean($('name').value));
  Sound.init(); Sound.mood(1); if (!Sound.playing) Sound.restart(); Sound.play(); reset(); state = 'ready'; show(''); hud(); if (eve) { toast('Chúc mừng năm mới!'); Fireworks.salvo(6); } document.activeElement?.blur();
  hint(); Tilt.center(); Tilt.ask().then(ok => ok || toast('Lái bằng cách chạm nhé!', true));
}
function hint() {
  $('hint').textContent = Tilt.live ? 'Chạm để vỗ cánh, nghiêng máy sang trái hoặc phải để lái' : coarse ? (cfg.assist ? 'Chạm để vỗ cánh' : 'Chạm để vỗ cánh, chạm bên trái hoặc phải để lái') : cfg.assist ? 'Nhấn Space để vỗ cánh' : 'Nhấn Space để vỗ cánh, giữ ← → để lái';
}
function home() { Sound.play(); Sound.mood(.45); state = 'menu'; reset(); show('menu'); }
let held; function pause() { if (state === 'play' || state === 'ready') { held = state; state = 'paused'; Sound.stop(); show('paused'); $('resume').focus({ preventScroll: true }); } else if (state === 'paused') { state = held; show(''); keys.l = keys.r = false; Tilt.center(); Sound.play(); document.activeElement?.blur(); } }
$('play').onclick = start; $('again').onclick = start; $('home').onclick = home; $('quit').onclick = home; $('resume').onclick = pause; $('pause').onclick = pause;
const gfxUI = () => $('gfx').textContent = 'Đồ họa: ' + { auto: 'tự động', 2: 'cao', 0: 'nhẹ' }[gfx]; gfxUI();
$('gfx').onclick = () => { gfx = { auto: '2', 2: '0', 0: 'auto' }[gfx]; level = gfx === 'auto' ? (coarse ? 1 : 2) : +gfx; seen = slow = 0; store('boica.gfx', gfx); gfxUI(); size(); };
const tiltUI = () => { $('tilt').textContent = 'Lái: ' + (Tilt.want ? 'nghiêng máy' : 'chạm'); $('how').textContent = Tilt.want ? 'Chạm để vỗ cánh, nghiêng máy để lái.' : 'Chạm để vỗ cánh. Chạm lệch trái hoặc phải để lái.'; }; $('tilt').hidden = !Tilt.can; tiltUI();
$('tilt').onclick = () => { Tilt.toggle(); tiltUI(); Tilt.ask(); };
Tilt.onlive(() => { if (state === 'ready') hint(); });
// xoay máy giữa chừng thì tạm dừng, bay tiếp sẽ lấy lại điểm giữa
const turned = () => { if (Tilt.live && state === 'play') pause(); }; screen.orientation?.addEventListener ? screen.orientation.addEventListener('change', turned) : addEventListener('orientationchange', turned);
const timeUI = () => $('time').textContent = 'Bắt đầu: ' + (eve ? 'đêm giao thừa' : 'ban ngày'); timeUI();
$('time').onclick = () => { eve = !eve; store('boica.start', eve ? 'eve' : 'day'); timeUI(); skyT = base(); };
const musicUI = v => { $('music').textContent = 'Nhạc: ' + (v ? 'bật' : 'tắt'); $('note').classList.toggle('off', !v); }, music = () => musicUI(Sound.toggleMusic()); musicUI(Sound.musicOn);
$('music').onclick = music; $('note').onclick = () => { music(); $('note').blur(); };
const muteUI = m => $('mute').classList.toggle('muted', m); muteUI(Sound.muted); $('mute').onclick = () => { muteUI(Sound.toggle()); $('mute').blur(); };
document.querySelectorAll('[name=mode]').forEach(e => e.onchange = () => { mode = e.value; store('boica.mode', mode); });

/* ===== Tên và bảng xếp hạng ===== */
const LABEL = { easy: 'Dễ', normal: 'Vừa', hard: 'Khó' }; let pend = null, turn = 0;
try { $('name').value = localStorage.getItem('boica.name') || ''; } catch {}
const HEAD = ['Hạng', 'Tên', 'Điểm', 'Tiền xu'];
function table(el, res, n, me) {                            // tên là chữ người khác gõ nên chỉ đưa vào bằng textContent
  const row = (cells, cls) => { const li = document.createElement('li'); if (cls) li.className = cls; for (const t of cells) li.append(Object.assign(document.createElement('span'), { textContent: t })); return li; };
  const rows = res.rows.slice(0, n).map((q, i) => row([i + 1, q.name, q.score, vnd(q.money)], me && q.name.toLowerCase() === me.toLowerCase() ? 'me' : ''));
  el.replaceChildren(...(rows.length ? [row(HEAD, 'head'), ...rows] : []));
}
const HERE = 'Chưa nối máy chủ, điểm chỉ lưu trên máy này.';
async function saveRun(run) {
  pend = run; const id = ++turn, name = Board.clean($('name').value); $('oTop').replaceChildren(); $('save').hidden = !!name; $('oName').value = ''; $('retry').hidden = true;
  if (!run.score) { $('save').hidden = true; $('oMsg').textContent = 'Qua khung đầu tiên là có điểm để lưu.'; return; }
  if (!name) { $('oMsg').textContent = 'Nhập tên để ghi điểm vào bảng xếp hạng'; return; }
  $('oMsg').textContent = 'Đang lưu điểm…';
  try {
    const res = await Board.submit({ ...run, name }); if (id !== turn) return; pend = null;
    $('oMsg').textContent = `${name} đang hạng ${res.rank} mức ${LABEL[run.mode]}` + (res.best > run.score ? `, điểm cao nhất ${res.best}` : '') + (res.local ? '. ' + HERE : ''); table($('oTop'), res, 5, name);
  } catch (e) { if (id === turn) { $('oMsg').textContent = e.message; $('retry').hidden = !!e.final; } }
}
$('save').onsubmit = e => { e.preventDefault(); const v = Board.clean($('oName').value); if (!v || !pend) return $('oName').focus(); $('name').value = v; store('boica.name', v); saveRun(pend); $('again').focus({ preventScroll: true }); };
$('retry').onclick = () => pend && saveRun(pend);
async function board(m) {
  show('board'); $('b-' + m).checked = true; const id = ++turn; $('bTop').replaceChildren(); $('bMsg').textContent = 'Đang tải…';
  try { const res = await Board.top(m); if (id !== turn) return; table($('bTop'), res, 20, Board.clean($('name').value)); $('bMsg').textContent = res.rows.length ? (res.local ? HERE : '') : (res.local ? HERE + ' ' : '') + 'Chưa có ai ở mức này.'; }
  catch (e) { if (id === turn) $('bMsg').textContent = e.message; }
}
$('rank').onclick = () => board(mode); $('bBack').onclick = () => { turn++; show('menu'); };
document.querySelectorAll('[name=bmode]').forEach(e => e.onchange = () => board(e.value));
$('name').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) start(); };

addEventListener('keydown', e => {
  const c = e.code; if (e.target.matches?.('input[type=text]')) return;
  if (!$('board').hidden) { if (c === 'Escape') $('bBack').click(); return; }
  if (c === 'KeyP' || c === 'Escape') { if (!e.repeat) pause(); return; }
  if (c === 'KeyM' && !e.repeat) { muteUI(Sound.toggle()); return; }
  if (c === 'KeyN' && !e.repeat) { music(); return; }
  if (state === 'menu') { if (c === 'Space' && !e.repeat && document.activeElement !== $('play')) { e.preventDefault(); start(); } return; }
  if (state !== 'play' && state !== 'ready') return;
  if (c === 'ArrowLeft' || c === 'KeyA') keys.l = true; else if (c === 'ArrowRight' || c === 'KeyD') keys.r = true;
  else if (c === 'Space' || c === 'ArrowUp' || c === 'KeyW') { if (!e.repeat) flap(); } else return;
  e.preventDefault();
});
addEventListener('keyup', e => { if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.l = false; if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.r = false; });
const aim = e => { const v = (e.clientX - innerWidth / 2) / (innerWidth * .3); ptr.steer = abs(v) < .22 ? 0 : clamp(v, -1, 1); };
$('view').addEventListener('pointerdown', e => { if (e.button) return; aim(e); ptr.on = true; flap(); if (state === 'play' && !Tilt.live) G.vx += ptr.steer * 5; });
addEventListener('pointermove', e => ptr.on && aim(e)); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => ptr.on = false);
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { keys.l = keys.r = ptr.on = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden && (state === 'play' || state === 'ready')) pause(); });

size(); reset(); $('load').remove(); $('menu').hidden = false; requestAnimationFrame(frame);
// Công cụ kiểm thử: chạy tự lái không cần chờ thời gian thực
window.boica = { get G() { return G; }, get state() { return state; }, start, flap, home, auto(on) { test = on; }, run(sec, dt = 1 / 60, blind) { for (let t = 0; t < sec && state !== 'over'; t += dt) advance(dt); if (!blind) draw(dt); }, view(n = 30, dt = 1 / 60) { for (let i = 0; i < n; i++) { advance(dt); draw(dt); } }, set(o) { Object.assign(G, o); }, sky(v) { skyT = v; }, kind(v) { force = v; }, sack: dropSack, get sacks() { return sacks; }, addScore, fire: n => Fireworks.salvo(n), spots: () => gates.map(g => [g.s, g.x, g.y]), level(v) { gfx = v ? '2' : '0'; level = v; size(); }, cam, scene, info: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, prog: renderer.info.programs.length }) };
}).catch(e => { console.error(e); document.getElementById('load')?.remove(); document.getElementById('fail').hidden = false; });
