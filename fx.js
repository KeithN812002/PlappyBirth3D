// Vật liệu, ánh sáng, bầu trời, mặt nước phản chiếu, sương và hậu kỳ.
const FX = (() => {
  const T = THREE, V3 = (...a) => new T.Vector3(...a), C = () => ({ value: new T.Color() });
  const SUN = V3(-.4, .6, -.69).normalize(), SUNG = `vec3(${SUN.toArray().map(v => v.toFixed(4))})`;
  const U = { time: { value: 0 }, top: C(), hor: C(), fogC: C(), sunC: C(), deep: C(), shal: C(), star: { value: 0 }, lum: { value: 1 }, refl: { value: null }, reflOn: { value: 1 }, res: { value: new T.Vector2(1, 1) }, tWater: { value: null }, tMist: { value: null } };
  const tex = {};

  /* ---------- sương theo khoảng cách, dày hơn sát mặt nước, sáng về phía mặt trời ---------- */
  const FOGFN = `vec3 airFog(vec3 c,vec3 w,vec3 f){vec3 r=w-cameraPosition;float D=length(r);r/=D;float a=1.-exp(-pow(D/150.,1.7));
    a=1.-(1.-a)*(1.-.5*exp(-max(w.y,0.)*.16)*smoothstep(14.,110.,D));return mix(c,f*(1.+1.1*pow(max(dot(r,${SUNG}),0.),7.)),a);}\n`;
  Object.assign(T.ShaderChunk, {
    fog_pars_vertex: '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif',
    fog_vertex: '#ifdef USE_FOG\nvFogW=cameraPosition+mvPosition.xyz*mat3(viewMatrix);\n#endif',
    fog_pars_fragment: '#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogNear,fogFar;varying vec3 vFogW;\n' + FOGFN + '#endif',
    fog_fragment: '#ifdef USE_FOG\ngl_FragColor.rgb=airFog(gl_FragColor.rgb,vFogW,fogColor);\n#endif',
  });
  const NOISE = `float h21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
    float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}\n`;

  function load() {
    const srgb = { rock_c: 1, moss_c: 1, leaves: 1, feather: 1 };
    return Promise.all(Object.entries(ASSETS).map(([k, src]) => new Promise((ok, no) => {
      const im = new Image(); im.onload = () => { const t = tex[k] = new T.Texture(im); t.wrapS = t.wrapT = k === 'leaves' || k === 'feather' || k === 'mist' ? T.ClampToEdgeWrapping : T.RepeatWrapping; if (srgb[k]) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok(); };
      im.onerror = no; im.src = src;
    }))).then(() => { U.tWater.value = tex.water; U.tMist.value = tex.mist; });
  }

  /* ---------- đá: chiếu vật liệu ba trục, rêu ở mặt ngửa, ướt sát nước ---------- */
  const TRI = `vec3 triC(sampler2D t,vec3 p,vec3 b){return texture2D(t,p.zy).rgb*b.x+texture2D(t,p.xz).rgb*b.y+texture2D(t,p.xy).rgb*b.z;}
    vec4 triN(sampler2D t,vec3 p,vec3 n,vec3 b,float k){vec3 x=texture2D(t,p.zy).rgb,y=texture2D(t,p.xz).rgb,z=texture2D(t,p.xy).rgb;float h=x.z*b.x+y.z*b.y+z.z*b.z;
    x=(x*2.-1.)*k;y=(y*2.-1.)*k;z=(z*2.-1.)*k;return vec4(normalize(vec3(n.x,x.y+n.y,x.x+n.z)*b.x+vec3(y.x+n.x,n.y,y.y+n.z)*b.y+vec3(z.x+n.x,z.y+n.y,n.z)*b.z),h);}\n`;
  function rock(o = {}) {
    const m = new T.MeshStandardMaterial({ roughness: 1, envMapIntensity: .8, side: o.side || T.FrontSide });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { rc: { value: tex.rock_c }, rn: { value: tex.rock_n }, mc: { value: tex.moss_c }, mn: { value: tex.moss_n } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;')
        .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);vec3 n=objectNormal;
          #ifdef USE_INSTANCING\nq=instanceMatrix*q;n=mat3(instanceMatrix)*n;\n#endif\nvWP=(modelMatrix*q).xyz;vWN=mat3(modelMatrix)*n;}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP,vWN;uniform sampler2D rc,rn,mc,mn;\n' + NOISE + TRI)
        .replace('#include <map_fragment>', `vec3 gN=normalize(vWN);vec3 b=pow(abs(gN),vec3(5.));b/=b.x+b.y+b.z;vec3 P=vWP;
          vec4 R=triN(rn,P*.085,gN,b,1.15);vec3 rcol=triC(rc,P*.085,b)*.95;
          vec4 R2=triN(rn,P*.31+.37,R.xyz,b,.6);rcol*=.55+.9*triC(rc,P*.31+.37,b).g*1.6;
          float big=vn(P.xz*.13+P.y*.09)*.6+vn(P.xz*.5-P.y*.3)*.4;
          float mo=smoothstep(.5,.8,R.y*.8+big*.4+R.w*.14-.05*float(${o.bare ? 6 : 0}))*smoothstep(.5,2.4,P.y+big*2.);
          float moB=smoothstep(.02,.35,gN.y)*0.+smoothstep(.66,.9,big)*.42;mo=max(mo,moB*smoothstep(1.5,5.,P.y)*${o.bare ? '.4' : '1.'});
          vec4 M=triN(mn,P*.22,gN,b,.8);vec3 mcol=triC(mc,P*.22,b)*(.65+.8*M.w);
          float wet=1.-smoothstep(.4,3.6,P.y+big*2.6-1.);float streak=smoothstep(.55,.8,vn(vec2(P.x+P.z,P.y*.06)*.8))*(1.-mo);
          diffuseColor.rgb=mix(rcol*1.75*mix(1.,.45,max(wet,streak*.6)),mcol,mo)*(.62+.38*smoothstep(0.,14.,P.y));
          vec3 wN=normalize(mix(R2.xyz,M.xyz,mo));float tR=mix(mix(.86-.25*R.w,.22,max(wet,streak*.75)),.95,mo);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=tR;')
        .replace('#include <normal_fragment_maps>', 'normal=normalize(mat3(viewMatrix)*wN);');
    };
    m.customProgramCacheKey = () => 'rock' + (o.bare ? 1 : 0);
    return m;
  }

  /* ---------- lá: ảnh cụm lá, pháp tuyến tròn, ánh sáng xuyên qua lá, đung đưa theo gió ---------- */
  function leaf() {
    const m = new T.MeshLambertMaterial({ map: tex.leaves, vertexColors: true, side: T.DoubleSide, alphaTest: .4, alphaToCoverage: true });
    m.onBeforeCompile = s => {
      s.uniforms.time = U.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float time;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n{float p=position.x*.7;
          #ifdef USE_INSTANCING\np+=instanceMatrix[3].x*.35+instanceMatrix[3].z*.27;\n#endif\ntransformed.xz+=vec2(sin(time*1.7+p),cos(time*1.3+p*1.3))*.035*min(abs(position.y),3.);}`);
      s.fragmentShader = s.fragmentShader
        .replace('#include <normal_fragment_begin>', T.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
        .replace('#include <alphatest_fragment>', `{vec2 dx=dFdx(vMapUv)*vec2(1536.,1024.),dy=dFdy(vMapUv)*vec2(1536.,1024.);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));
          float a=diffuseColor.a*(1.+mip*.28);diffuseColor.a=clamp((a-.45)/max(fwidth(a),.001)+.5,0.,1.);if(diffuseColor.a<.06)discard;}`)
        .replace('#include <opaque_fragment>', `float back=pow(max(dot(normalize(-vViewPosition),directionalLights[0].direction),0.),2.5);
          outgoingLight*=vec3(.86,.8,.9);outgoingLight+=diffuseColor.rgb*vec3(1.1,1.15,.5)*directionalLights[0].color*back*.3*vColor.g;gl_FragColor=vec4(outgoingLight,diffuseColor.a);`);
    };
    return m;
  }
  // Sơn và gỗ: thêm vết bẩn, độ nhám không đều
  function paint(o) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, ...o });
    m.onBeforeCompile = s => {
      s.uniforms.rc = { value: tex.rock_c }; s.uniforms.rn = { value: tex.rock_n };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vON=normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP,vON;uniform sampler2D rc,rn;\n' + TRI)
        .replace('#include <map_fragment>', 'vec3 bb=pow(abs(normalize(vON)),vec3(4.));bb/=bb.x+bb.y+bb.z;float gr=triC(rc,vOP*vec3(.9,.45,.9),bb).g;diffuseColor.rgb*=.62+gr*1.15;')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+.25-gr*.7,.08,1.);')
        .replace('#include <normal_fragment_maps>', '{vec3 t=triC(rn,vOP*vec3(.9,.45,.9),bb)*2.-1.;normal=normalize(normal+vec3(t.xy*.22,0.));}');
    };
    return m;
  }

  /* ---------- trời ---------- */
  const skyMat = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, uniforms: U,
    vertexShader: 'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: NOISE + `uniform vec3 top,hor,fogC,sunC;uniform float star,time;varying vec3 v;
      float fb(vec2 p){return vn(p)*.5+vn(p*2.1+7.)*.27+vn(p*4.3+3.)*.14+vn(p*8.7)*.09;}
      void main(){vec3 d=normalize(v);float y=max(d.y,0.),s=max(dot(d,${SUNG}),0.);vec3 c=mix(fogC,hor,smoothstep(0.,.14,y));c=mix(c,top,smoothstep(.08,.75,y));
      vec2 q=d.xz/(y+.18)*1.15+time*.006;float n=fb(q),n2=fb(q-${SUNG}.xz*.12);float k=smoothstep(.46,.74,n);
      c=mix(c,mix(hor*.82,sunC*1.25,clamp(.45+(n-n2)*3.2,0.,1.)),k*.85*smoothstep(.02,.2,y));
      vec3 g=d*120.;vec2 h=floor(g.xy)+floor(g.z)*17.;float st=step(.988,h21(h))*smoothstep(.45,.0,length(fract(g)-.5));c+=star*st*(1.-k)*1.6;
      c+=sunC*(pow(s,6.)*.22+pow(s,48.)*.6);c+=sunC*smoothstep(.9975,.9986,s)*mix(9.,1.4,star);gl_FragColor=vec4(c,1.);}` });
  const sky = new T.Mesh(new T.SphereGeometry(600, 40, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = -10;

  /* ---------- nước sông: chảy theo khúc quanh, phản chiếu cảnh, bọt ven bờ ---------- */
  const water = new T.ShaderMaterial({ transparent: true, uniforms: U,
    vertexShader: 'attribute vec4 river;varying vec3 w;varying vec4 r;void main(){r=river;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: FOGFN + `uniform vec3 top,hor,fogC,sunC,deep,shal;uniform float time,lum,reflOn;uniform sampler2D refl,tWater;uniform vec2 res;varying vec3 w;varying vec4 r;
      void main(){vec2 f=vec2(r.y,-r.x);float d=r.z,D=distance(cameraPosition,w);
      vec3 a=texture2D(tWater,f*vec2(.05,.03)+vec2(.01,.06)*time).rgb,b=texture2D(tWater,f*vec2(.115,.075)+vec2(-.02,.12)*time+.4).rgb,c=texture2D(tWater,f*vec2(.021,.016)+vec2(0.,.03)*time).rgb;
      vec2 n2=(a.xy-.5)*1.1+(b.xy-.5)*.55+(c.xy-.5)*1.1;n2*=mix(.8,.22,smoothstep(10.,90.,D));float ch=cos(r.w),sh=sin(r.w);
      vec3 N=normalize(vec3(n2.x*ch+n2.y*sh,1.55,n2.x*sh-n2.y*ch)),V=normalize(cameraPosition-w);float nv=max(dot(N,V),0.),F=.03+.8*pow(1.-nv,4.);
      vec2 uv=gl_FragCoord.xy/res;uv.y=1.-uv.y;vec3 R=reflect(-V,N);R.y=abs(R.y);
      vec3 rf=mix(mix(fogC*.55,hor,smoothstep(.05,.3,R.y)),top,smoothstep(.2,.8,R.y));
      if(reflOn>.5)rf=texture2D(refl,clamp(uv+vec2(N.x,-N.z)*vec2(.09,.13),.002,.998)).rgb;
      float sha=smoothstep(8.,14.,d+(c.z-.3)*3.);vec3 body=mix(deep,shal,clamp(.22+sha*.6+c.z*.4+n2.y*.6,0.,1.))*lum;
      vec3 col=mix(body,rf,clamp(F*1.25+.05,0.,.92));col+=sunC*lum*(pow(max(dot(R,${SUNG}),0.),220.)*5.+pow(max(dot(R,${SUNG}),0.),24.)*.12);
      float fo=a.z*.55+b.z*.6;float edge=smoothstep(11.2,14.4,d+(c.z-.35)*3.4);float foam=smoothstep(.6,1.05,fo*.75+edge*.42)*edge*.9;float rap=smoothstep(.5,.85,texture2D(tWater,f*vec2(.012,.006)+.7).z);foam+=smoothstep(.55,1.05,fo)*(.03+.45*rap);
      col=mix(col,vec3(.86,.95,.97)*lum*1.05,clamp(foam,0.,.85)*smoothstep(110.,20.,D));
      gl_FragColor=vec4(airFog(col,w,fogC),mix(.93,.45,smoothstep(13.2,15.2,d)*(1.-foam)));}` });

  const fall = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U,
    vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: FOGFN + `uniform vec3 fogC;uniform float time,lum;uniform sampler2D tWater;varying vec2 u;varying vec3 w;
      void main(){float v=u.y;float a=texture2D(tWater,vec2(u.x*.55,v*.09-time*.32)).z,b=texture2D(tWater,vec2(u.x*1.3+.3,v*.05-time*.42)).z,c=texture2D(tWater,vec2(u.x*.23,v*.03-time*.22)).x;
      float k=a*.8+b*.7+(c-.3)*.7;float e=smoothstep(0.,.22,u.x)*smoothstep(1.,.78,u.x);float al=smoothstep(.12,.75,k*(.55+e))*e;
      vec3 col=mix(vec3(.22,.42,.48),vec3(1.05,1.12,1.15),smoothstep(.3,1.05,k))*lum;gl_FragColor=vec4(airFog(col,w,fogC),al*.92);}` });
  const BILL = (body, frag, add) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: add ? T.AdditiveBlending : T.NormalBlending, uniforms: U,
    vertexShader: `uniform float time;varying vec2 u;varying float k;void main(){u=uv;vec3 c=instanceMatrix[3].xyz;vec2 z=vec2(instanceMatrix[0].x,instanceMatrix[1].y);float ph=instanceMatrix[2].z;vec3 p;${body}}`,
    fragmentShader: `uniform vec3 fogC,sunC;uniform float lum,time;uniform sampler2D tMist;varying vec2 u;varying float k;void main(){${frag}}` });
  const mist = BILL(`c.x+=sin(time*.17+ph)*2.;c.y+=sin(time*.23+ph*2.)*.5;vec4 m=viewMatrix*vec4(c,1.);float a=ph+time*.05;vec2 q=position.xy*z;m.xy+=vec2(q.x*cos(a)-q.y*sin(a)*.6,q.x*sin(a)*.6+q.y*cos(a));gl_Position=projectionMatrix*m;k=smoothstep(5.,16.,-m.z)*smoothstep(170.,60.,-m.z);`,
    'float a=texture2D(tMist,u).r;gl_FragColor=vec4(mix(fogC*1.1,vec3(1.)*lum,.35),a*k*.34);');
  const shaft = BILL(`vec3 ax=${SUNG};vec3 sd=normalize(cross(ax,cameraPosition-c));p=c+ax*position.y*z.y+sd*position.x*z.x;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;k=smoothstep(6.,26.,-m.z)*smoothstep(120.,50.,-m.z)*(.7+.3*sin(time*.4+ph));`,
    'float e=smoothstep(0.,.5,u.x)*smoothstep(1.,.5,u.x);gl_FragColor=vec4(sunC*lum*e*smoothstep(0.,.45,u.y)*smoothstep(1.,.6,u.y)*k*.13,1.);', true);

  /* ---------- phản chiếu phẳng ---------- */
  const rCam = new T.PerspectiveCamera(), rRT = new T.WebGLRenderTarget(640, 360, { type: T.HalfFloatType }), FL = new T.Matrix4().makeScale(1, -1, 1), pl = new T.Plane(), v4 = new T.Vector4(), q4 = new T.Vector4();
  function reflect(R, scene, cam) {
    rCam.matrixAutoUpdate = false; rCam.matrixWorldAutoUpdate = false; rCam.matrixWorld.copy(FL).multiply(cam.matrixWorld).multiply(FL); rCam.matrixWorldInverse.copy(rCam.matrixWorld).invert(); rCam.matrix.copy(rCam.matrixWorld);
    rCam.projectionMatrix.copy(cam.projectionMatrix); rCam.near = cam.near; rCam.far = cam.far;
    pl.setComponents(0, 1, 0, .05).applyMatrix4(rCam.matrixWorldInverse); v4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant);   // cắt phần dưới mặt nước
    const e = rCam.projectionMatrix.elements; q4.set((Math.sign(v4.x) + e[8]) / e[0], (Math.sign(v4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); v4.multiplyScalar(2 / v4.dot(q4));
    e[2] = v4.x; e[6] = v4.y; e[10] = v4.z + 1; e[14] = v4.w; rCam.projectionMatrixInverse.copy(rCam.projectionMatrix).invert();
    U.refl.value = null; R.setRenderTarget(rRT); R.clear(); R.render(scene, rCam); U.refl.value = rRT.texture;
  }

  /* ---------- hậu kỳ: quầng sáng, tông phim, tối góc ---------- */
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), qs = new T.Scene(), qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', pass = (f, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: 'varying vec2 u;' + f, uniforms: u, depthTest: false, depthWrite: false });
  const bright = pass('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i%2,i/2)*2.-1.;c+=min(texture2D(t,u+o*px).rgb,vec3(12.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.9,2.2,l),1.);}', { t: { value: null }, px: { value: new T.Vector2() } });
  const blur = pass('uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.227;c+=(texture2D(t,u+d*1.38).rgb+texture2D(t,u-d*1.38).rgb)*.316;c+=(texture2D(t,u+d*3.23).rgb+texture2D(t,u-d*3.23).rgb)*.07;gl_FragColor=vec4(c,1.);}', { t: { value: null }, d: { value: new T.Vector2() } });
  const final = pass(`uniform sampler2D t,b1,b2;uniform float ex,time,boost;vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    void main(){vec3 c=texture2D(t,u).rgb+texture2D(b1,u).rgb*.35+texture2D(b2,u).rgb*.5;vec2 q=u-.5;c*=ex*(1.-dot(q,q)*.75);c=aces(c);float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.14);c=mix(c,c*c*(3.-2.*c),.22);
    c=mix(c*12.92,1.055*pow(max(c,.0031),vec3(1./2.4))-.055,step(.0031,c));c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2))+time)*43758.5)-.5)/170.;gl_FragColor=vec4(c,1.);}`,
    { t: { value: null }, b1: { value: null }, b2: { value: null }, ex: { value: 1 }, time: U.time, boost: { value: 1 } });
  let main, B = [];
  function size(w, h, samples) {
    [main, ...B].forEach(t => t && t.dispose()); main = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples }); U.res.value.set(w, h);
    B = [4, 4, 12, 12].map(k => new T.WebGLRenderTarget(Math.max(1, w / k | 0), Math.max(1, h / k | 0), { type: T.HalfFloatType, depthBuffer: false }));
  }
  function run(R, m, to) { quad.material = m; R.setRenderTarget(to); R.render(qs, qc); }
  function render(R, scene, cam, q) {
    cam.updateMatrixWorld(); U.reflOn.value = q.refl ? 1 : 0; if (q.refl) reflect(R, scene, cam); R.shadowMap.needsUpdate = true;
    R.setRenderTarget(main); R.clear(); R.render(scene, cam); const s = main;
    bright.uniforms.t.value = s.texture; bright.uniforms.px.value.set(1 / s.width, 1 / s.height); run(R, bright, B[0]);
    const bl = (a, b, x, y) => { blur.uniforms.t.value = a.texture; blur.uniforms.d.value.set(x / a.width, y / a.height); run(R, blur, b); };
    bl(B[0], B[1], 1, 0); bl(B[1], B[0], 0, 1); bl(B[0], B[2], 1, 0); bl(B[2], B[3], 0, 1); bl(B[3], B[2], 1.6, 0); bl(B[2], B[3], 0, 1.6);
    Object.assign(final.uniforms, { t: { value: s.texture }, b1: { value: B[0].texture }, b2: { value: B[3].texture } }); run(R, final, null);
  }

  /* ---------- ánh sáng môi trường lấy từ bầu trời ---------- */
  let pm, envRT; const es = new T.Scene(), dome = new T.Mesh(new T.SphereGeometry(500, 24, 12, 0, 6.3, Math.PI * .47, Math.PI * .53), new T.MeshBasicMaterial({ side: T.BackSide, color: 0x2c4022, fog: false }));
  function env(R, scene) {
    pm ||= new T.PMREMGenerator(R); if (!es.children.length) es.add(new T.Mesh(sky.geometry, skyMat), dome); dome.material.color.set(0x35502a).multiplyScalar(U.lum.value);
    const n = pm.fromScene(es, .03, 1, 1000); scene.environment = n.texture; envRT?.dispose(); envRT = n;
  }
  return { U, SUN, tex, load, rock, leaf, paint, sky, water, fall, mist, shaft, size, render, env, final, NOISE };
})();
