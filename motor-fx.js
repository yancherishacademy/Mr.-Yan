// Mesin efek untuk Gaspol Jakarta: tekstur PBR dari kode, pantulan planar, bloom, cahaya volumetrik,
// bayangan lampu jalan + AO, hujan, dan color grading. Tidak menyentuh fisika atau aturan balapan.
window.GaspolFX = opts => {
'use strict';
const { renderer, scene, camera, isTouch } = opts;
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}`;

// ---------- pass layar penuh ----------
const fsScene = new THREE.Scene(), fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsQuad.frustumCulled = false; fsScene.add(fsQuad);
const fsMat = (uniforms, fragmentShader) => new THREE.ShaderMaterial({ uniforms, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 u;\n' + NOISE + fragmentShader });
const pass = (mat, rt) => { fsQuad.material = mat; renderer.setRenderTarget(rt); renderer.render(fsScene, fsCam); };

// ---------- tekstur PBR prosedural ----------
// Tiap lapisan digambar shader: tinggi permukaan -> normal map; bersama albedo, roughness, rongga, dan masker (karat/kelupas).
const LAYER = { plester: 0, bata: 1, rolling: 2, aspal: 3, cat: 4, beton: 5, seng: 6, genteng: 7, kayu: 8, kain: 9, paving: 10, daun: 11 }, LAYERS = 12;
const TEX = isTouch ? 256 : 512;
const texFrag = `uniform float L,px;uniform int outB;
float hp(vec2 p,vec2 r){return h21(mod(p,r)+.37);}
float tn(vec2 p,vec2 r){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hp(i,r),hp(i+vec2(1,0),r),f.x),mix(hp(i+vec2(0,1),r),hp(i+vec2(1,1),r),f.x),f.y);}
float fb(vec2 x,vec2 r){float s=0.,a=.5;for(int k=0;k<5;k++){s+=a*tn(x*r,r);r*=2.;a*=.5;}return s;}
vec3 vo(vec2 x,vec2 r){vec2 p=x*r,i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec2 g=vec2(z,y),q=i+g;vec2 o=vec2(hp(q,r),hp(q+71.,r));float d=length(g+o-f);if(d<a){b=a;a=d;id=hp(q+13.,r);}else if(d<b)b=d;}return vec3(a,b-a,id);}
float scr(vec2 x){float s=0.;for(int k=0;k<9;k++){float K=float(k);vec2 d=vec2(floor(h21(vec2(K,1.))*7.)-3.,floor(h21(vec2(K,2.))*5.)+1.);float t=fract(dot(x,d)+h21(vec2(K,3.)));float al=tn(vec2(dot(x,vec2(d.y,-d.x))*3.,K),vec2(3.*d.y+0.,64.)*1.);
  s=max(s,(1.-smoothstep(.0,.0035*length(d)+.002,abs(t-.5)))*smoothstep(.45,.7,tn(x*vec2(7.)+K*3.,vec2(7.)))*(.4+.6*h21(vec2(K,5.))));}return s;}
void S(vec2 x,out vec3 c,out float h,out float r,out float m){c=vec3(1.);r=.8;m=0.;h=.5;float f=fb(x,vec2(5.)),g=fb(x+.31,vec2(24.));
 if(L<.5){vec2 w=x+vec2(fb(x,vec2(4.)),fb(x+.5,vec2(4.)))*.16;float e=vo(w,vec2(4.)).y,e2=vo(w+.13,vec2(9.)).y;float k=(1.-smoothstep(.0,.045,e))*smoothstep(.38,.55,tn(x*3.,vec2(3.)));k=max(k,.6*(1.-smoothstep(.0,.04,e2))*smoothstep(.55,.7,tn(x*4.+9.,vec2(4.))));
  h=.55+.25*f+.18*g-k*.55;c=vec3(.8+.3*f+.1*g)*(1.-.6*k);r=.78+.2*g;m=fb(x+.77,vec2(3.));}
 else if(L<1.5){vec2 q=x*vec2(6.,18.);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 b=vec2(mod(floor(q.x),6.),row),e=fract(q);vec2 d=min(e,1.-e)/vec2(6.,18.)*18.;float br=smoothstep(.05,.17,min(d.x,d.y)+(g-.5)*.12);float id=h21(b+4.);
  c=mix(vec3(.55,.52,.47)*(.7+.5*g),mix(vec3(.5,.17,.09),vec3(.68,.31,.18),id)*(.65+.6*g),br);h=.2+br*(.5+.2*id)+.15*g;r=.92;}
 else if(L<2.5){float s=fract(x.y*10.);h=.25+.6*sqrt(max(0.,1.-pow(abs(s*2.-1.),2.4)));m=smoothstep(.36,.62,fb(x*vec2(1.,1.),vec2(6.,3.))*.75+fb(x+.2,vec2(26.,5.))*.35+(1.-smoothstep(.0,.2,s))*.12);h+=m*(g-.5)*.35;c=vec3(.86+.22*f)*(1.-.45*(1.-smoothstep(.0,.13,s)));r=.42+.15*g;}
 else if(L<3.5){vec3 v=vo(x,vec2(44.)),v2=vo(x+.4,vec2(90.));float st=smoothstep(.62,.12,v.x)*step(.25,v.z),k=1.-smoothstep(.0,.05,vo(x+vec2(fb(x,vec2(5.)))*.2,vec2(3.)).y);h=.25+.5*st+.22*smoothstep(.6,.1,v2.x)-.0*k;c=vec3(.62+.5*v.z*st+.25*g);r=.72+.25*(1.-st);m=k;}
 else if(L<4.5){float s=scr(x);h=.6-.35*s+.03*g;c=vec3(1.+.75*s-.12*smoothstep(.5,.8,f));r=.2+.5*s+.16*f;m=s;}
 else if(L<5.5){float p=smoothstep(.32,.1,vo(x,vec2(26.)).x)*step(.62,vo(x,vec2(26.)).z);h=.55+.3*f+.2*g-p*.5;c=vec3(.75+.35*f+.15*g-p*.35);r=.82+.15*g;m=f;}
 else if(L<6.5){h=.5+.45*sin(x.x*6.28318*8.);m=smoothstep(.42,.62,fb(x,vec2(5.,4.))*.8+g*.22);c=vec3(.9+.2*f);r=.4+.2*g;}
 else if(L<7.5){vec2 q=x*vec2(8.,7.);float row=floor(q.y);vec2 e=fract(q);float a=1.-pow(abs(e.x*2.-1.),2.);h=.15+.45*a+.4*(1.-e.y);float id=h21(vec2(floor(q.x),row));c=vec3(.7+.45*id+.2*g)*(.45+.55*smoothstep(.0,.16,e.y));r=.85;m=f;}
 else if(L<8.5){float w=fb(x*vec2(1.),vec2(22.,2.)),pl=fract(x.x*4.);float j=1.-smoothstep(.0,.03,min(pl,1.-pl));h=.5+.35*w-j*.5;c=vec3(.65+.6*w)*(1.-.5*j);r=.7+.2*w;m=w;}
 else if(L<9.5){vec2 q=x*48.;float w=.5+.25*sin(q.x*6.2832)*cos(floor(q.y)*3.1416)+.25*sin(q.y*6.2832);float fo=fb(x+.1,vec2(3.,2.));h=.4*w+.9*fo;c=vec3(.82+.12*w+.2*fo);r=.88;}
 else if(L<10.5){vec2 q=x*vec2(5.,10.);float row=floor(q.y);q.x+=mod(row,2.)*.5;vec2 e=fract(q);vec2 d=min(e,1.-e)*vec2(2.,1.);float b=smoothstep(.03,.12,min(d.x,d.y));float id=h21(vec2(mod(floor(q.x),5.),row)+9.);h=.15+b*(.5+.3*id)+.15*g;c=vec3((.72+.4*id)*(.75+.4*g))*(.45+.55*b);r=.85;m=1.-b;}
 else{vec3 v=vo(x,vec2(11.)),w=vo(x+.37,vec2(19.));float l=max(smoothstep(.75,.0,v.x)*(.6+.4*v.z),smoothstep(.7,.0,w.x)*.7);h=l;c=vec3(.3+1.*l)*mix(vec3(.85,1.,.8),vec3(1.15,1.05,.7),v.z);r=.55+.2*g;}
}
void main(){vec3 c;float h,r,m;S(u,c,h,r,m);if(outB==0){gl_FragColor=vec4(clamp(c*.5,0.,1.),r);return;}
 float hx,hy,q;vec3 z;S(u+vec2(px,0.),z,hx,q,q);S(u+vec2(0.,px),z,hy,q,q);float k=(L>2.5&&L<3.5)?1.9:(L>3.5&&L<4.5)?2.2:(L>8.5&&L<9.5)?2.4:3.4;
 vec3 n=normalize(vec3((h-hx)*k,(h-hy)*k,px*256.));gl_FragColor=vec4(n.xy*.5+.5,clamp(.35+h,0.,1.),m);}`;
function makeTextures() {
  const n = TEX, rt = new THREE.WebGLRenderTarget(n, n, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out = [];
  const m = fsMat({ L: { value: 0 }, px: { value: 1 / n }, outB: { value: 0 } }, texFrag); m.blending = THREE.NoBlending;
  for (let b = 0; b < 2; b++) {
    const all = new Uint8Array(n * n * 4 * LAYERS);
    for (let l = 0; l < LAYERS; l++) { m.uniforms.L.value = l; m.uniforms.outB.value = b; pass(m, rt); renderer.readRenderTargetPixels(rt, 0, 0, n, n, all.subarray(l * n * n * 4, (l + 1) * n * n * 4)); }
    const t = new THREE.DataTexture2DArray(all, n, n, LAYERS); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = isTouch ? 2 : 6; t.needsUpdate = true; out.push(t);
  }
  renderer.setRenderTarget(null); rt.dispose(); m.dispose(); return out;
}
const [tA, tB] = makeTextures();

// ---------- uniform bersama ----------
const NLMAX = 10, NEAR = isTouch ? 32 : 46, NL = isTouch ? 6 : NLMAX, LCUT = 25, LANG = 1.13, LPEN = .62, LDEC = 1.4, LINT = 2.1;
const U = {
  tA: { value: tA }, tB: { value: tB }, uPBR: { value: 1 }, uT: { value: 0 }, uRain: { value: 1 }, uNL: { value: 0 }, uL: { value: Array.from({ length: NLMAX }, () => new V4()) }, uLC: { value: new THREE.Color(1, .62, .27) },
  uF: { value: new V4(0, 0, 0, NEAR) }, uNH: { value: 0 }, uHP: { value: Array.from({ length: 6 }, () => new V4()) }, uHD: { value: Array.from({ length: 6 }, () => new V3()) },
  tR: { value: null }, uRM: { value: new THREE.Matrix4() }, uRef: { value: 1 }, uPN: { value: new V4(0, 1, 0, 0) }, uHz: { value: new THREE.Color() }, uMir: { value: 0 }, uDay: { value: 0 }, uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, .9, .75) }, uZen: { value: new THREE.Color(.1, .25, .6) }
};
const LIGHTDEF = `uniform float uDay;uniform vec3 uHz,uZen;uniform vec4 uL[${NLMAX}];uniform int uNL;uniform vec3 uLC;uniform vec4 uF;uniform vec4 uHP[6];uniform vec3 uHD[6];uniform int uNH;
float lampAt(vec3 L,float d){float s=smoothstep(${Math.cos(LANG).toFixed(4)},${Math.cos(LANG * (1 - LPEN)).toFixed(4)},L.y);return s*pow(clamp(1.-d/${LCUT}.,0.,1.),${LDEC});}
float headAt(int i,vec3 L,float d){float c=dot(-L,uHD[i]);return smoothstep(.9,.985,c)*uHP[i].w*pow(clamp(1.-d/42.,0.,1.),2.)*smoothstep(.2,2.,d);}`;
// cahaya untuk partikel (hujan, semburan): murah, dihitung di vertex shader
const PLIGHT = LIGHTDEF + `vec3 airLight(vec3 p){vec3 c=mix(vec3(.035,.05,.08),uHz*.75,uDay);for(int i=0;i<uNL;i++){vec3 L=uL[i].xyz-p;float d=length(L);c+=uLC*uL[i].w*(lampAt(L/d,d)*.55+.5/(1.+d*d));}for(int i=0;i<uNH;i++){vec3 L=uHP[i].xyz-p;float d=length(L);c+=vec3(1.,.9,.7)*headAt(i,L/d,d)*.8;}return c;}`;

let pid = 0;
// Semua bahan lewat sini: tekstur PBR, lampu jalan & lampu motor, dan kanal alfa = "bagian yang nyala" untuk bloom.
function dress(mat, { surf = '', vert = '', post = '', vhead = '', fhead = '', uniforms = {}, uv } = {}) {
  const id = 'fx' + pid++, basic = mat.isMeshBasicMaterial;
  mat.customProgramCacheKey = () => id;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    s.vertexShader = 'varying vec3 vL,vW,vNo,vNw;\n' + vhead + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
      vec3 sc=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vL=position*sc;vW=(instanceMatrix*vec4(position,1.)).xyz;vNo=normal;vNw=normalize(mat3(instanceMatrix)*(normal/sc));
#else
      vL=position;vW=(modelMatrix*vec4(position,1.)).xyz;vNo=normal;vNw=normalize(mat3(modelMatrix)*normal);
#endif
      ${vert}`);
    if (uv) s.vertexShader = s.vertexShader.replace('#include <uv_vertex>', uv);
    let f = 'varying vec3 vL,vW,vNo,vNw;uniform highp sampler2DArray tA,tB;uniform float uPBR,uT,uRain,uMir;\n' + NOISE + LIGHTDEF + `
      float sR=.8,sM=0.,sG=0.;vec3 sN=vec3(0.,0.,1.);vec2 sU=vec2(0.);vec4 gA,gB;
      vec2 boxUV(){vec3 a=abs(vNo);return a.x>a.y&&a.x>a.z?vL.zy:a.y>a.z?vL.xz:vL.xy;}
      void lay(vec2 m,float L){if(uPBR>.5){gA=texture(tA,vec3(m,L));gB=texture(tB,vec3(m,L));}else{gA=vec4(.5,.5,.5,.7);gB=vec4(.5,.5,1.,0.);}sU=m;sR=gA.a;sN=vec3((gB.xy*2.-1.)*(uMir>.5?0.:1.),1.);}
      vec3 pn(vec3 e,vec3 n,vec3 m,vec2 t){vec3 q0=dFdx(e),q1=dFdy(e);vec2 a=dFdx(t),b=dFdy(t);float dt=a.x*b.y-a.y*b.x;if(abs(dt)<1e-12)return n;float k=dt<0.?-1.:1.;vec3 S=(q0*b.y-q1*a.y)*k,T=(-q0*b.x+q1*a.x)*k;S/=max(length(S),1e-9);T/=max(length(T),1e-9);return normalize(n+S*m.x*1.3+T*m.y*1.3);}
      ` + fhead + s.fragmentShader;
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.2));\n' + (basic ? 'vec3 totalEmissiveRadiance=vec3(0.);' : '') + surf + (basic ? 'diffuseColor.rgb+=totalEmissiveRadiance;' : ''));
    if (!basic) f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(sR,.03,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=sM;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nif(sN.x!=0.||sN.y!=0.)normal=pn(-vViewPosition,normal,sN,sU);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {IncidentLight dl;dl.visible=true;
       for(int i=0;i<uNL;i++){vec3 L=uL[i].xyz-vW;float d=length(L);if(d<${LCUT}.&&uL[i].w>.004){L/=d;float k=lampAt(L,d)*uL[i].w;if(k>.003){dl.color=uLC*k;dl.direction=normalize((viewMatrix*vec4(L,0.)).xyz);RE_Direct(dl,geometry,material,reflectedLight);}}}
       for(int i=0;i<uNH;i++){vec3 L=uHP[i].xyz-vW;float d=length(L);if(d<42.){L/=d;float k=headAt(i,L,d);if(k>.003){dl.color=vec3(1.,.88,.68)*k;dl.direction=normalize((viewMatrix*vec4(L,0.)).xyz);RE_Direct(dl,geometry,material,reflectedLight);}}}
       float fr=smoothstep(uF.w-16.,uF.w+6.,distance(vW.xz,uF.xy));reflectedLight.directDiffuse+=(1.-uDay)*uLC*diffuseColor.rgb*fr*.42*exp(-max(vW.y-7.,0.)*.5)*(.55+.45*vNw.y);}
      ${post}`);
    s.fragmentShader = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a=clamp(sG,0.,1.);');
  };
  return mat;
}
const std = (color, o = {}, fx = {}) => dress(new THREE.MeshStandardMaterial({ color, roughness: .8, metalness: 0, ...o }), fx);
// bahan transparan tidak boleh mengubah kanal alfa (masker bloom)
const airy = (m, add) => { m.transparent = true; m.depthWrite = false; m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = add ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };

// ---------- lampu jalan ----------
const lamps = [], NS = isTouch ? 1 : 2, spots = [];
for (let k = 0; k < NS; k++) {
  const l = new THREE.SpotLight(0xffffff, 0, LCUT, LANG, LPEN, LDEC); l.color.copy(U.uLC.value); l.castShadow = true; l.shadow.mapSize.setScalar(isTouch ? 512 : 1024); l.shadow.camera.near = .7; l.shadow.bias = -.0012; l.shadow.normalBias = .03; l.shadow.radius = isTouch ? 1.6 : 3; scene.add(l, l.target); spots.push(l);
}
// matahari: satu bayangan ortografis yang mengikuti pemain
const SR = isTouch ? 27 : 42, sun = new THREE.DirectionalLight(0xffffff, 1); sun.castShadow = true; sun.visible = false; sun.shadow.mapSize.setScalar(isTouch ? 1024 : 2048); Object.assign(sun.shadow.camera, { left: -SR, right: SR, top: SR, bottom: -SR, near: 1, far: 190 }); sun.shadow.bias = -.0005; sun.shadow.normalBias = isTouch ? .05 : .035; sun.shadow.radius = 1.4; scene.add(sun, sun.target);
const sR1 = new V3(), sU1 = new V3(), sT = new V3();
function placeSun(g) { const d = U.uSun.value, px = SR * 2 / sun.shadow.mapSize.x; sR1.set(d.z, 0, -d.x).normalize(); sU1.crossVectors(d, sR1); sT.set(g.x + g.dx * SR * .62, g.y, g.z + g.dz * SR * .62); const a = sT.dot(sR1), b = sT.dot(sU1); sT.addScaledVector(sR1, Math.round(a / px) * px - a).addScaledVector(sU1, Math.round(b / px) * px - b); sun.target.position.copy(sT); sun.position.copy(sT).addScaledVector(d, 95); }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;

// ---------- sorot cahaya volumetrik ----------
const volScene = new THREE.Scene(), volMat = new THREE.ShaderMaterial({
  uniforms: { ...U, tD: { value: null }, uRes: { value: new V2() }, uNF: { value: new V2() } }, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  vertexShader: `attribute vec4 aC;varying vec3 vO,vD;varying vec4 vC;varying float vZ,vLen;varying vec3 vP;void main(){mat4 I=inverse(instanceMatrix);vO=(I*vec4(cameraPosition,1.)).xyz;vD=position-vO;vec4 w=instanceMatrix*vec4(position,1.);vP=w.xyz;vLen=distance(w.xyz,cameraPosition);vec4 v=viewMatrix*w;vZ=-v.z;vC=aC;gl_Position=projectionMatrix*v;}`,
  fragmentShader: `uniform sampler2D tD;uniform vec2 uRes,uNF;uniform float uT;varying vec3 vO,vD;varying vec4 vC;varying float vZ,vLen;varying vec3 vP;${NOISE}
  void main(){float z=texture2D(tD,gl_FragCoord.xy/uRes).r;float sz=uNF.x*uNF.y/(uNF.y-z*(uNF.y-uNF.x));float t1=min(1.,sz/vZ),t0=0.;
    float a=dot(vD.xz,vD.xz),b=dot(vO.xz,vD.xz),c=dot(vO.xz,vO.xz)-1.,q=b*b-a*c;if(q<0.)discard;q=sqrt(q);t0=max(t0,(-b-q)/a);t1=min(t1,(-b+q)/a);
    vec2 y=(vec2(0.,1.)-vO.y)/vD.y;t0=max(t0,min(y.x,y.y));t1=min(t1,max(y.x,y.y));if(t1<=t0)discard;
    float s=0.,dt=(t1-t0)/9.,t=t0+dt*ign(gl_FragCoord.xy);for(int i=0;i<9;i++){vec3 p=vO+vD*t;float r=length(p.xz)/max(p.y,.02);float k=1.-smoothstep(.1,1.,r);s+=k*k*(1.-p.y)*(1.-p.y*.6)/(.05+p.y*(.5+2.*p.y));t+=dt;}
    vec3 m=mix(cameraPosition,vP,(t0+t1)*.5);float n=.55+.9*vn(m.xz*.35+vec2(uT*.35,m.y*.6-uT*.2));
    gl_FragColor=vec4(vC.rgb*vC.a*min(s*dt*vLen*.03*n,1.2),1.);}` });
const NV = isTouch ? 8 : 14, volGeo = new THREE.InstancedBufferGeometry(), coneSrc = new THREE.ConeGeometry(1, 1, 16, 1).rotateX(Math.PI).translate(0, .5, 0);
volGeo.setIndex(coneSrc.index); volGeo.setAttribute('position', coneSrc.attributes.position); volGeo.setAttribute('normal', coneSrc.attributes.normal);
const volC = new THREE.InstancedBufferAttribute(new Float32Array((NV + 6) * 4), 4); volGeo.setAttribute('aC', volC);
const vol = new THREE.InstancedMesh(volGeo, volMat, NV + 6); vol.frustumCulled = false; volScene.add(vol); volScene.autoUpdate = true;

// ---------- hujan ----------
const rnd = n => { const a = new Float32Array(n * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return new THREE.InstancedBufferAttribute(a, 4); };
const quadInst = n => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aR', rnd(n)); g.instanceCount = n; return g; };
const NR = isTouch ? 1100 : 2600, NSP = isTouch ? 260 : 620, RBOX = new V3(26, 15, 26), wind = new V3(1.6, -12, .8), rainOff = new V3();
const UR = { ...U, uOff: { value: rainOff }, uRel: { value: new V3() }, uC: { value: new V3() }, uP0: { value: new V3() } };
const rain = new THREE.Mesh(quadInst(NR), airy(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: UR,
  vertexShader: PLIGHT + `attribute vec4 aR;uniform vec3 uOff,uRel,uC;varying vec4 vC;varying float vX;void main(){vec3 B=vec3(26.,15.,26.);vec3 p=mod(aR.xyz*B+uOff-uC,B)-B*.5+uC;float sp=length(uRel);vec3 d=uRel/sp;vec3 e=p-cameraPosition;float z=length(e);vec3 s=normalize(cross(d,e/z));
    float len=.22+sp*.013;vec3 w=p+d*len*position.y+s*(position.x-.5)*(.005+z*.0024);vX=position.x;vC=vec4(airLight(p),.5*smoothstep(.7,2.2,z)*(1.-smoothstep(9.,13.,z))*(.5+.5*aR.w));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
  fragmentShader: 'varying vec4 vC;varying float vX;void main(){gl_FragColor=vec4(vC.rgb*1.5+.02,vC.a*(1.-abs(vX*2.-1.)));}' }), true));
const splash = new THREE.Mesh(quadInst(NSP), airy(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: UR,
  vertexShader: PLIGHT + NOISE + `attribute vec4 aR;uniform float uT;uniform vec3 uC,uP0;uniform vec4 uPN;varying vec3 vC;varying vec2 vQ;varying float vA;void main(){float q=uT*2.6+aR.w*7.,id=floor(q);vA=fract(q);vec2 B=vec2(26.);vec2 o=vec2(h21(aR.xy*91.+id),h21(aR.yz*57.+id*1.7))*B;vec2 p=mod(o-uC.xz,B)-B*.5+uC.xz;
    float y=uP0.y-(uPN.x*(p.x-uP0.x)+uPN.z*(p.y-uP0.z))/uPN.y;vec3 c=vec3(p.x,y+.015,p.y),r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);float s=.02+.04*aR.z;vQ=vec2(position.x*2.-1.,position.y);vC=airLight(c+vec3(0.,.1,0.));gl_Position=projectionMatrix*viewMatrix*vec4(c+r*vQ.x*s+vec3(0.,vQ.y*s,0.),1.);}`,
  fragmentShader: `varying vec3 vC;varying vec2 vQ;varying float vA;void main(){float a=0.;for(int i=0;i<5;i++){float f=(float(i)-2.)*.4;vec2 c=vec2(f*vA*1.1,(1.-f*f*.6)*vA*(1.-vA)*3.2+.05);a+=smoothstep(.24,.05,length((vQ-c)*vec2(1.,.75)));}a+=smoothstep(.3,.0,vQ.y+vA*.2)*smoothstep(1.,.5,abs(vQ.x)+vA*.2)*.7;a*=1.-vA;if(a<.02)discard;gl_FragColor=vec4(vC*1.1+.01,min(a,1.)*.3);}` }), true));
rain.frustumCulled = splash.frustumCulled = false; scene.add(rain, splash);

// ---------- semburan air roda ----------
const PM = isTouch ? 380 : 1000, sp = { p: new Float32Array(PM * 3).fill(-999), v: new Float32Array(PM * 3), a: new Float32Array(PM * 2), l: new Float32Array(PM), m: new Float32Array(PM), s: new Float32Array(PM), n: 0 };
const spGeo = new THREE.BufferGeometry(); spGeo.setAttribute('position', new THREE.BufferAttribute(sp.p, 3)); spGeo.setAttribute('aS', new THREE.BufferAttribute(sp.a, 2));
const spray = new THREE.Points(spGeo, airy(new THREE.ShaderMaterial({ uniforms: { ...U, uPx: { value: 500 } },
  vertexShader: PLIGHT + 'attribute vec2 aS;uniform float uPx;varying vec4 vC;void main(){vec4 v=viewMatrix*vec4(position,1.);vC=vec4(airLight(position)*.95+vec3(.03,.036,.045),aS.y);gl_PointSize=min(aS.x*uPx/max(-v.z,.4),220.);gl_Position=projectionMatrix*v;}',
  fragmentShader: 'varying vec4 vC;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;gl_FragColor=vec4(vC.rgb,vC.a*(1.-r)*(1.-r));}' }))); spray.frustumCulled = false; scene.add(spray);
function emit(x, y, z, vx, vy, vz, size = .28, life = .5, alpha = .13) { const i = sp.n; sp.n = (i + 1) % PM; sp.p.set([x, y, z], i * 3); sp.v.set([vx, vy, vz], i * 3); sp.l[i] = sp.m[i] = life * (.7 + Math.random() * .6); sp.s[i] = size; sp.a[i * 2 + 1] = alpha; sp.a[i * 2] = size; sp.m[i] = sp.l[i]; }
const spAlpha = new Float32Array(PM);
function wheelSpray(x, y, z, h, v, puddle, dt) { // tetes halus di belakang + sayap air ke samping
  if (v < 5 || !fx.on.hujan) return; const fxx = Math.sin(h), fzz = Math.cos(h), n = v / 50 * (isTouch ? 45 : 130) * (1 + puddle) * dt, R = Math.random; let c = Math.floor(n) + (R() < n % 1 ? 1 : 0);
  while (c--) { const side = R() < .5 ? -1 : 1, wing = R() < .4, s = (wing ? 1.6 + R() * 1.6 : R() * .5) * side, up = (wing ? .8 : 1.2 + v * .05) * (.5 + R()), back = v * (.72 - R() * .3); emit(x - fxx * (.75 + R() * .3) + (R() - .5) * .16, y + .08, z - fzz * (.75 + R() * .3) + (R() - .5) * .16, fxx * back + fzz * s, up, fzz * back - fxx * s, .12 + R() * .3, .5, .07 + .09 * R()); }
}
function moveSpray(dt) { const { p, v, l, m, s, a } = sp; for (let i = 0; i < PM; i++) { if (l[i] <= 0) continue; if (l[i] === m[i]) spAlpha[i] = a[i * 2 + 1]; l[i] -= dt; const k = Math.max(0, l[i] / m[i]); v[i * 3 + 1] -= 4.5 * dt; const dr = Math.exp(-1.6 * dt); v[i * 3] *= dr; v[i * 3 + 2] *= dr; for (let q = 0; q < 3; q++) p[i * 3 + q] += v[i * 3 + q] * dt; a[i * 2] = s[i] * (1 + (1 - k) * 3); a[i * 2 + 1] = spAlpha[i] * k; if (l[i] <= 0) p[i * 3 + 1] = -999; } spGeo.attributes.position.needsUpdate = spGeo.attributes.aS.needsUpdate = true; }

// ---------- target render ----------
const hdr = renderer.extensions.has ? (renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float')) : renderer.extensions.get('EXT_color_buffer_float'), HT = hdr ? THREE.HalfFloatType : THREE.UnsignedByteType;
const mk = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: HT, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, ...o });
const rtMain = mk({ depthBuffer: true }), rtRef = mk({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), rtAO = mk({ type: THREE.UnsignedByteType }), rtVol = mk(), rtLDR = mk({ type: THREE.UnsignedByteType });
rtMain.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); rtMain.depthTexture.minFilter = rtMain.depthTexture.magFilter = THREE.NearestFilter;
const BL = 5, down = [], up = []; for (let i = 0; i < BL; i++) { down.push(mk()); up.push(mk()); }
U.tR.value = rtRef.texture; volMat.uniforms.tD.value = rtMain.depthTexture;
let W = 4, H = 4;
function resize(w, h) {
  W = Math.max(4, Math.round(w)); H = Math.max(4, Math.round(h)); rtMain.setSize(W, H); rtLDR.setSize(W, H); rtRef.setSize(Math.ceil(W * .5), Math.ceil(H * .5)); rtAO.setSize(Math.ceil(W / 2), Math.ceil(H / 2)); rtVol.setSize(Math.ceil(W / 3), Math.ceil(H / 3));
  for (let i = 0; i < BL; i++) { const a = Math.max(2, W >> (i + 1)), b = Math.max(2, H >> (i + 1)); down[i].setSize(a, b); up[i].setSize(a, b); }
  volMat.uniforms.uRes.value.set(rtVol.width, rtVol.height); spray.material.uniforms.uPx.value = H;
}
const mAO = fsMat({ tD: { value: rtMain.depthTexture }, iP: { value: new THREE.Matrix4() }, uK: { value: new V2() }, uR: { value: new V2() } }, `uniform sampler2D tD;uniform mat4 iP;uniform vec2 uK,uR;
 vec3 P(vec2 v){vec4 p=iP*vec4(vec3(v,texture2D(tD,v).r)*2.-1.,1.);return p.xyz/p.w;}
 void main(){vec3 p=P(u);float z=-p.z;if(z>110.){gl_FragColor=vec4(1.);return;}vec3 px=P(u+vec2(uR.x,0.))-p,pX=p-P(u-vec2(uR.x,0.)),py=P(u+vec2(0.,uR.y))-p,pY=p-P(u-vec2(0.,uR.y));vec3 n=normalize(cross(abs(px.z)<abs(pX.z)?px:pX,abs(py.z)<abs(pY.z)?py:pY));
  float a=ign(gl_FragCoord.xy)*6.283,o=0.;vec2 R=min(uK*1.15/z,vec2(.16));for(int i=0;i<${isTouch ? 8 : 12};i++){float f=(float(i)+.5)/${isTouch ? 8 : 12}.;vec2 d=vec2(cos(a+float(i)*2.4),sin(a+float(i)*2.4))*sqrt(f)*R;vec3 q=P(u+d)-p;float l=dot(q,q);o+=max(0.,dot(q,n)-.035-.0055*z)/(l+.04)*smoothstep(2.6,.6,l);}
  gl_FragColor=vec4(vec3(mix(pow(clamp(1.-o*${isTouch ? '.15' : '.1'},0.,1.),1.35),1.,smoothstep(60.,110.,z))),1.);}`);
const mPre = fsMat({ t: { value: rtMain.texture }, d: { value: new V2() } }, `uniform sampler2D t;uniform vec2 d;vec3 s(vec2 o){vec4 c=texture2D(t,u+o*d);vec3 e=min(c.rgb,vec3(14.))*c.a;return e/(1.+max(e.r,max(e.g,e.b))*.12);}void main(){gl_FragColor=vec4((s(vec2(-.5,-.5))+s(vec2(.5,-.5))+s(vec2(-.5,.5))+s(vec2(.5,.5)))*.25,1.);}`);
const mDown = fsMat({ t: { value: null }, d: { value: new V2() } }, 'uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,u)*4.;c+=texture2D(t,u+d)+texture2D(t,u-d)+texture2D(t,u+vec2(d.x,-d.y))+texture2D(t,u+vec2(-d.x,d.y));gl_FragColor=c/8.;}');
const mUp = fsMat({ t: { value: null }, b: { value: null }, d: { value: new V2() }, k: { value: 1 } }, `uniform sampler2D t,b;uniform vec2 d;uniform float k;void main(){vec4 c=texture2D(t,u+vec2(-2.*d.x,0.))+texture2D(t,u+vec2(2.*d.x,0.))+texture2D(t,u+vec2(0.,2.*d.y))+texture2D(t,u-vec2(0.,2.*d.y));c+=2.*(texture2D(t,u+d)+texture2D(t,u-d)+texture2D(t,u+vec2(d.x,-d.y))+texture2D(t,u+vec2(-d.x,d.y)));gl_FragColor=texture2D(b,u)+c/12.*k;}`);
const mGrade = fsMat({ t: { value: rtMain.texture }, tO: { value: rtAO.texture }, tV: { value: rtVol.texture }, tG: { value: up[0].texture }, dO: { value: new V2() }, dV: { value: new V2() }, k: { value: new V4(1, 1, 1, 1) }, uDay: U.uDay, uW: { value: new V4(1, 1, 1, 1.35) } }, `uniform sampler2D t,tO,tV,tG;uniform vec2 dO,dV;uniform vec4 k,uW;uniform float uDay;
 vec3 aces(vec3 x){return clamp(x*(2.51*x+.03)/(x*(2.43*x+.59)+.14),0.,1.);}
 void main(){vec4 m=texture2D(t,u);vec3 c=max(m.rgb,0.);
  if(k.x>0.){float a=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++)a+=texture2D(tO,u+(vec2(x,y)*2.-1.)*dO).r;c*=mix(a*.25,1.,m.a);}
  if(k.y>0.){vec3 v=texture2D(tV,u).rgb*2.;for(int i=0;i<4;i++){float a=float(i)*1.5708+.6;v+=texture2D(tV,u+vec2(cos(a),sin(a))*dV*1.6).rgb;}c+=v/6.;}
  if(k.z>0.)c+=texture2D(tG,u).rgb*.15;
  c=pow(aces(c*uW.w),vec3(1./2.2));
  if(k.w>0.&&uDay>.5){float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.38);c*=mix(vec3(1.),uW.rgb,smoothstep(.05,.8,l));c+=vec3(-.004,.002,.012)*(1.-smoothstep(0.,.35,l));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.13);vec2 q=u-.5;c*=1.-smoothstep(.2,.7,dot(q,q)*1.25)*.34;}
  else if(k.w>0.){float l=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.55);c+=vec3(-.006,.004,.026)*(1.-smoothstep(0.,.3,l));c*=mix(vec3(1.),vec3(1.09,1.,.84),smoothstep(.15,.8,l));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.1);vec2 q=u-.5;c*=1.-smoothstep(.12,.62,dot(q,q)*1.25)*.62;}
  gl_FragColor=vec4(c,1.);}`);
const mOut = fsMat({ t: { value: rtLDR.texture }, d: { value: new V2() }, g: { value: 1 }, s: { value: 0 }, uDay: U.uDay } , `uniform sampler2D t;uniform vec2 d;uniform float g,s,uDay;float L(vec3 c){return dot(c,vec3(.3,.59,.11));}
 void main(){vec3 m=texture2D(t,u).rgb;float a=L(texture2D(t,u-d).rgb),b=L(texture2D(t,u+vec2(d.x,-d.y)).rgb),c=L(texture2D(t,u+vec2(-d.x,d.y)).rgb),e=L(texture2D(t,u+d).rgb),l=L(m);float lo=min(l,min(min(a,b),min(c,e))),hi=max(l,max(max(a,b),max(c,e)));
  vec2 r=vec2(-((a+b)-(c+e)),(a+c)-(b+e));float q=max((a+b+c+e)*.03125,.0078);r=clamp(r/(min(abs(r.x),abs(r.y))+q),-8.,8.)*d;
  vec3 A=.5*(texture2D(t,u+r*(1./3.-.5)).rgb+texture2D(t,u+r*(2./3.-.5)).rgb),B=A*.5+.25*(texture2D(t,u-r*.5).rgb+texture2D(t,u+r*.5).rgb);float lb=L(B);vec3 o=(lb<lo||lb>hi)?A:B;
  vec3 nb=(texture2D(t,u+vec2(d.x,0.)).rgb+texture2D(t,u-vec2(d.x,0.)).rgb+texture2D(t,u+vec2(0.,d.y)).rgb+texture2D(t,u-vec2(0.,d.y)).rgb)*.25;o+=clamp((m-nb)*.55,-.045,.045);
  if(g>0.)o+=mix(1.,.35,uDay)*(fract(sin(dot(floor(gl_FragCoord.xy)+s*1.37,vec2(12.9898,78.233)))*43758.5453)-.5)*.045*(1.-.5*l);gl_FragColor=vec4(o,1.);}`);

// ---------- pantulan planar ----------
const mirCam = new THREE.PerspectiveCamera(), n3 = new V3(0, 1, 0), p0 = new V3(), a3 = new V3(), b3 = new V3(), c3 = new V3(), plane = new THREE.Plane(), clip = new V4(), qv = new V4(), rot = new THREE.Matrix4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1);
function mirror(hidden, before, after) {
  a3.setFromMatrixPosition(camera.matrixWorld); rot.extractRotation(camera.matrixWorld); b3.subVectors(p0, a3); if (b3.dot(n3) > 0) return; b3.reflect(n3).negate().add(p0);
  c3.set(0, 0, -1).applyMatrix4(rot).add(a3); const tg = p0.clone().sub(c3).reflect(n3).negate().add(p0);
  mirCam.position.copy(b3); mirCam.up.set(0, 1, 0).applyMatrix4(rot).reflect(n3); mirCam.lookAt(tg); mirCam.near = camera.near; mirCam.far = camera.far; mirCam.updateMatrixWorld(); mirCam.projectionMatrix.copy(camera.projectionMatrix);
  U.uRM.value.copy(bias).multiply(mirCam.projectionMatrix).multiply(mirCam.matrixWorldInverse);
  plane.setFromNormalAndCoplanarPoint(n3, p0).applyMatrix4(mirCam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = mirCam.projectionMatrix.elements;
  qv.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(qv)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1 - .003; e[14] = clip.w;
  const vis = hidden.map(o => o.visible); hidden.forEach(o => o.visible = false); before(); U.uMir.value = 1; renderer.setRenderTarget(rtRef); renderer.clear(); renderer.render(scene, mirCam); U.uMir.value = 0; after(); hidden.forEach((o, i) => o.visible = vis[i]);
}

// ---------- per frame ----------
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S3 = new V3(), T3 = new V3(), UPV = new V3(0, 1, 0), DOWN = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), camPrev = new V3(), camVel = new V3(), fwd = new V3(); let frame = 0;
const fx = {
  on: { pbr: true, pantul: true, bloom: true, sorot: true, film: true, hujan: true, kamera: true, bayang: true }, U, LAYER, NOISE, dress, std, airy, emit, wheelSpray, resize, lamps, spots, noMirror: [rain, splash, spray], shadowEvery: 1, maxLamps: 99,
  tick(dt) {
    U.uT.value += dt; if (dt > 0) { T3.subVectors(camera.position, camPrev).divideScalar(dt); if (T3.length() > 90) T3.set(0, 0, 0); camVel.lerp(T3, Math.min(1, dt * 10)); } camPrev.copy(camera.position);
    rainOff.addScaledVector(wind, dt); for (const k of ['x', 'y', 'z']) rainOff[k] = (rainOff[k] % RBOX[k] + RBOX[k]) % RBOX[k];
    UR.uRel.value.copy(wind).sub(camVel); moveSpray(dt);
  },
  // heads: [{x,y,z,h,w}]; ground: titik jalan + kemiringan
  sun, HT, grade: mGrade.uniforms.uW.value,
  render(heads, ground, hooks) {
    const on = fx.on, day = U.uDay.value > .5; if (day) { heads = []; placeSun(ground); } frame++; renderer.info.reset(); camera.updateMatrixWorld(); camera.getWorldDirection(fwd);
    p0.set(ground.x, ground.y, ground.z); n3.set(ground.nx, 1, ground.nz).normalize(); U.uPN.value.set(n3.x, n3.y, n3.z, -n3.dot(p0)); UR.uP0.value.copy(p0); UR.uC.value.copy(camera.position).addScaledVector(fwd, 9);
    // lampu jalan terdekat; dua teratas pindah halus ke lampu berbayangan
    const cx = ground.x + ground.dx * (NEAR * .42), cz = ground.z + ground.dz * (NEAR * .42); U.uF.value.set(cx, cz, 0, NEAR);
    for (const l of lamps) l.d = Math.hypot(l.x - cx, l.z - cz); const near = lamps.filter(l => l.d < 175).sort((a, b) => a.d - b.d), n = day ? 0 : Math.min(NL, fx.maxLamps, near.length); const edge = Math.min(NEAR, near[n] ? near[n].d : NEAR);
    const byP = near.slice(0, n).map(l => ({ l, q: Math.hypot(l.x - ground.x - ground.dx * 5, l.z - ground.z - ground.dz * 5) })).sort((a, b) => a.q - b.q); spots.forEach(s => s.intensity = 0);
    for (let i = 0; i < n; i++) { const l = near[i], w = LINT * (1 - sstep(edge - 9, edge, l.d)); let sh = 0; if (on.bayang) { const k = byP.findIndex(o => o.l === l); if (k < NS) { sh = byP[NS] ? sstep(0, 5, byP[NS].q - byP[k].q) : 1; const s = spots[k]; s.position.set(l.x, l.y, l.z); s.target.position.set(l.x, l.y - 5, l.z); s.intensity = w * sh; } } U.uL.value[i].set(l.x, l.y, l.z, w * (1 - sh)); l.w = w; }
    U.uNL.value = n; for (let i = 0; i < heads.length && i < 6; i++) { const h = heads[i]; U.uHP.value[i].set(h.x, h.y, h.z, h.w); U.uHD.value[i].set(Math.sin(h.h), -.1, Math.cos(h.h)).normalize(); } U.uNH.value = day ? 0 : isTouch ? 1 : heads.length;
    U.uPBR.value = on.pbr ? 1 : 0; U.uRef.value = on.pantul ? 1 : 0; U.uRain.value = on.hujan ? day ? .5 : 1 : 0; rain.visible = splash.visible = on.hujan && !day; if (sun.castShadow !== on.bayang) sun.castShadow = on.bayang;
    if (on.pantul) mirror(fx.noMirror, hooks.mirrorOn, hooks.mirrorOff);
    if (on.bayang && frame % fx.shadowEvery === 0) { hooks.casters(spots, day && sun.target.position); renderer.shadowMap.needsUpdate = true; }
    renderer.setRenderTarget(rtMain); renderer.clear(); renderer.render(scene, camera); fx.calls = renderer.info.render.calls; fx.tris = renderer.info.render.triangles;
    if (on.bayang) { mAO.uniforms.iP.value.copy(camera.projectionMatrix).invert(); const e = camera.projectionMatrix.elements; mAO.uniforms.uK.value.set(e[0] * .5, e[5] * .5); mAO.uniforms.uR.value.set(1 / W, 1 / H); pass(mAO, rtAO); }
    if (on.sorot && !day) {
      let c = 0; const add = (col, a) => { vol.setMatrixAt(c, M); volC.setXYZW(c++, col.r, col.g, col.b, a); }, white = { r: 1, g: .86, b: .62 };
      for (const l of near) { if (c >= NV) break; T3.set(l.x, 0, l.z); const d = Math.hypot(l.x - camera.position.x, l.z - camera.position.z); if (d > 14 && (l.x - camera.position.x) * fwd.x + (l.z - camera.position.z) * fwd.z < 0) continue; const h = l.y - l.g; M.compose(T3.set(l.x, l.y, l.z), DOWN, S3.set(h * .78, h, h * .78)); add(U.uLC.value, 1.5 * (1 - sstep(70, 130, d))); }
      for (let i = 0; i < heads.length; i++) { const h = heads[i]; T3.copy(U.uHD.value[i]); Q.setFromUnitVectors(UPV, T3); M.compose(T3.set(h.x, h.y, h.z), Q, S3.set(3.1, 17, 3.1)); add(white, .5 * h.w); }
      vol.count = c; volGeo.instanceCount = c; vol.instanceMatrix.needsUpdate = true; volC.needsUpdate = true; volMat.uniforms.uNF.value.set(camera.near, camera.far); renderer.setRenderTarget(rtVol); renderer.clear(); renderer.render(volScene, camera);
    }
    if (on.bloom) {
      mPre.uniforms.d.value.set(1 / W, 1 / H); pass(mPre, down[0]); for (let i = 1; i < BL; i++) { mDown.uniforms.t.value = down[i - 1].texture; mDown.uniforms.d.value.set(1 / down[i - 1].width, 1 / down[i - 1].height); pass(mDown, down[i]); }
      for (let i = BL - 2; i >= 0; i--) { const s = i === BL - 2 ? down[BL - 1] : up[i + 1]; mUp.uniforms.t.value = s.texture; mUp.uniforms.b.value = down[i].texture; mUp.uniforms.d.value.set(.5 / s.width, .5 / s.height); pass(mUp, up[i]); }
    }
    mGrade.uniforms.k.value.set(+on.bayang, +(on.sorot && !day), +on.bloom, +on.film); mGrade.uniforms.dO.value.set(1 / rtAO.width, 1 / rtAO.height); mGrade.uniforms.dV.value.set(1 / rtVol.width, 1 / rtVol.height); pass(mGrade, rtLDR);
    mOut.uniforms.d.value.set(1 / W, 1 / H); mOut.uniforms.g.value = +on.film; mOut.uniforms.s.value = frame % 61; pass(mOut, null);
  }
};
renderer.info.autoReset = false; renderer.setClearColor(0x000000, 0); return fx;
};
