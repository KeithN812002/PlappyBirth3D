// Chim bói cá: thân phủ lông mềm bằng nhiều lớp vỏ mỏng, cánh và đuôi ghép từ từng chiếc lông vũ.
const Bird = (() => {
  const T = THREE, { sin, cos, PI, abs, max, min, hypot } = Math, { smooth, lerp, hash } = World;
  const ell = (x, y, z, a, b, c) => { const k = hypot(x / a, y / b, z / c); return (k - 1) * min(a, b, c); };
  const sdf = (x, y, z) => { const a = ell(x, y, z - .1, .46, .43, .62), b = ell(x, y - .27, z + .47, .345, .33, .36), k = .24, h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
  function body() {
    const g = new T.SphereGeometry(1, 60, 40).rotateZ(PI / 2), p = g.attributes.position, n = p.count, c = [], len = [], col = new T.Color(), C = q => col.set(q);
    for (let i = 0; i < n; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let a = 0, b = 1.6; for (let k = 0; k < 22; k++) { const m = (a + b) / 2; sdf(x * m, y * m + .08, z * m - .08) < 0 ? a = m : b = m; }
      const X = x * a, Y = y * a + .08, Z = z * a - .08; p.setXYZ(i, X, Y, Z);
      const head = smooth(-.12, -.34, Z), belly = smooth(.02, -.16, Y + (head > .5 ? -.14 : 0)), stripe = smooth(.17, .05, abs(X)) * smooth(.12, .3, Y) * (1 - head * .75);
      C('#0b58b8').lerp(new T.Color('#0f7fe0'), smooth(.1, .4, Y)); if (head > .4) C(hash(Math.floor(X * 22), Math.floor(Z * 22)) > .6 ? '#37b9f5' : '#0a4c9f');
      col.lerp(new T.Color('#2be3ff'), stripe).lerp(new T.Color('#ff7a18'), belly);
      if (Z < -.28 && abs(X) > .2 && Y < .3 && Y > .08) C(Z > -.42 ? '#fff4e2' : '#ff8a24'); if (Z < -.45 && Y < .1) C('#fff2dd');
      c.push(col.r, col.g, col.b); len.push(lerp(.115, .07, head) * (Z < -.66 ? .35 : 1) * (Z > .45 ? 1.25 : 1));
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); g.setAttribute('len', new T.Float32BufferAttribute(len, 1)); g.computeVertexNormals(); return g;
  }
  function fur(shells) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, envMapIntensity: 1 });
    m.onBeforeCompile = s => {
      s.uniforms.time = FX.U.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float len,shell;uniform float time;varying float vH;varying vec3 vB;')
        .replace('#include <begin_vertex>', 'vH=shell;vB=position;vec3 transformed=position+objectNormal*len*shell+vec3(sin(time*9.+position.z*8.)*.012,-.05,.10)*shell*shell*len*8.;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vH;varying vec3 vB;\nfloat h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}')
        .replace('#include <color_fragment>', `#include <color_fragment>\n{vec3 q=vB*72.;vec3 i=floor(q);float r=h31(i),r2=h31(floor(vB*13.)+7.);vec3 f=fract(q)-.5-(vec3(h31(i+3.),h31(i+5.),h31(i+9.))-.5)*.35;
          float d=length(f);if(vH>.02&&(vH>.5+r*.5||d>.72*(1.1-vH*.7)))discard;diffuseColor.rgb*=mix(.3,1.22,pow(vH,.8))*(.88+.24*r)*(.9+.2*r2);}`)
        .replace('#include <opaque_fragment>', 'float rimL=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.);outgoingLight+=diffuseColor.rgb*directionalLights[0].color*rimL*.22;\n#include <opaque_fragment>');
    };
    const g = body(), ig = new T.InstancedBufferGeometry().copy(g); ig.instanceCount = shells; ig.setAttribute('shell', new T.InstancedBufferAttribute(new Float32Array(Array.from({ length: shells }, (_, i) => i / (shells - 1))), 1));
    const q = new T.Mesh(ig, m); q.frustumCulled = false; return q;
  }
  /* mỗi chiếc lông: lưới cong 2x6, gốc ở (x,y,z), xoay quanh trục đứng */
  function feathers(list) {
    const pos = [], uv = [], col = [], idx = [], v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), c = new T.Color(), c2 = new T.Color();
    for (const { p, r, l, w, a, b, tilt = 0, roll = 0, curl = .12 } of list) {
      q.setFromEuler(e.set(tilt, r, roll, 'YXZ')); c.set(a); c2.set(b || a); const o = pos.length / 3;
      for (let j = 0; j <= 6; j++) for (let i = 0; i <= 2; i++) { const t = j / 6; v.set((i - 1) * w, (1 - (i - 1) ** 2) * w * .28 - curl * l * t * t, t * l).applyQuaternion(q); pos.push(v.x + p[0], v.y + p[1], v.z + p[2]); uv.push(i / 2, t * .985 + .01); const k = smooth(.45, 1, t); col.push(lerp(c.r, c2.r, k), lerp(c.g, c2.g, k), lerp(c.b, c2.b, k)); if (j && i < 2) { const n = o + j * 3 + i; idx.push(n - 3, n, n - 2, n - 2, n, n + 1); } }
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  return function (shells = 22) {
    const fm = new T.MeshStandardMaterial({ map: FX.tex.feather, vertexColors: true, side: T.DoubleSide, alphaTest: .5, roughness: .95, envMapIntensity: .55 }), hard = new T.MeshStandardMaterial({ vertexColors: true, roughness: .25 });
    const root = new T.Group(), b = new T.Group(); root.add(b); const add = (p, g, m) => { const q = new T.Mesh(g, m); q.castShadow = true; q.receiveShadow = true; p.add(q); return q; };
    const f = fur(shells); b.add(f); const core = add(b, new T.SphereGeometry(.42, 16, 12), new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); core.scale.z = 1.4;
    const S = r => new T.SphereGeometry(r, 16, 12);
    add(b, World.build([[new T.ConeGeometry(.075, .62, 12), '#15181d', [0, .24, -1.08], [-PI / 2 - .06, 0, 0], [1, 1, .8]], [new T.ConeGeometry(.06, .5, 12), '#e2512a', [0, .19, -1.0], [-PI / 2, 0, 0], [1, 1, .6]],
      ...[-1, 1].flatMap(s => [[S(.07), '#07090c', [s * .3, .33, -.66]], [S(.02), '#ffffff', [s * .355, .36, -.69]], ...[-.05, .05].map(d => [new T.CapsuleGeometry(.022, .12, 4, 8), '#f4552a', [s * .15 + d, -.36, .42], [1.1, 0, 0]])])]), hard);
    const tail = new T.Group(); tail.position.set(0, .06, .58); b.add(tail);
    add(tail, feathers([...[-3, -2, -1, 0, 1, 2, 3].map(i => ({ p: [i * .045, -abs(i) * .012, 0], r: i * .13, l: .66 - abs(i) * .035, w: .085, a: '#0d56b0', b: '#083a80', tilt: .05 })), ...[-2, -1, 0, 1, 2].map(i => ({ p: [i * .05, .045, -.06], r: i * .16, l: .34, w: .085, a: '#29d0f5', b: '#1391e0', tilt: .1 }))]), fm);
    const wings = [1, -1].map(side => {
      const flip = new T.Group(); flip.scale.x = side; b.add(flip); const inner = new T.Group(); inner.position.set(.3, .16, -.16); flip.add(inner); const I = [], O = [], R = n => [...Array(n).keys()];
      R(8).forEach(i => I.push({ p: [.02 + i * .095, 0 + i * .002, .02], r: .02 + i * .015, l: .66 + i * .012, w: .092, a: '#0b4a9e', b: '#0a3677' }));
      R(8).forEach(i => I.push({ p: [i * .098, .03, -.05], r: .04, l: .42, w: .085, a: '#1272d2', b: '#0d57ab' }));
      R(9).forEach(i => I.push({ p: [i * .09, .055, -.12], r: .05, l: .27, w: .07, a: '#17a5ee', b: '#36d3fb' }));
      R(9).forEach(i => I.push({ p: [i * .09 + .03, .075, -.17], r: .06, l: .18, w: .06, a: '#0f7fd8', b: '#5fe4ff' }));
      add(inner, feathers(I), fm); add(inner, World.build([[S(1), '#1184de', [.38, .03, -.17], , [.46, .055, .075]]]), hard);
      const outer = new T.Group(); outer.position.set(.76, 0, 0); inner.add(outer);
      R(9).forEach(i => O.push({ p: [i * .05, .004 + i * .003, .02 - i * .016], r: .12 + i * .15, l: .72 + sin(i / 8 * PI) * .13, w: .088, a: i > 5 ? '#0a3576' : '#0b4796', b: '#061f4c' }));
      R(8).forEach(i => O.push({ p: [i * .048, .035, -.05 - i * .012], r: .1 + i * .14, l: .42, w: .078, a: '#1068c8', b: '#0c4f9f' }));
      R(7).forEach(i => O.push({ p: [i * .05, .06, -.1 - i * .006], r: .1 + i * .13, l: .26, w: .066, a: '#16a0ea', b: '#36d3fb' }));
      add(outer, feathers(O), fm); add(outer, World.build([[S(1), '#1184de', [.18, .035, -.13], [0, .1, 0], [.24, .045, .06]]]), hard); return { inner, outer };
    });
    return { root, body: b, tail, wings, mats: [f.material, fm, hard], shells: n => { f.geometry.instanceCount = n; } };
  };
})();
