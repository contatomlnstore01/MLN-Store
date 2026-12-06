/* ==========================================================================
   Secador profissional 3D · Three.js
   --------------------------------------------------------------------------
   • Modelo procedural (sem arquivos externos): corpo laqueado, bocal
     concentrador, grade traseira, cabo com botões, fio, anéis metálicos e o
     nome do salão gravado na lateral.
   • Vento: partículas, ondas de ar e brilho da resistência no bocal.
   • Mechas de cabelo com física (Verlet) que reagem ao jato de ar.
   • O bocal segue o cursor/toque; a rolagem gira, inclina e aproxima a peça.
   • Qualidade adaptativa: menos partículas/mechas e resolução menor em
     celulares; a renderização pausa fora da tela ou com a aba oculta.
   ========================================================================== */
import * as THREE from "three";
import { RoomEnvironment } from "three";

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const damp = (k, dt) => 1 - Math.exp(-k * dt);

export function createDryerScene(canvas, opts = {}) {
  const cores = opts.cores || {};
  const reduced = !!opts.reducedMotion;
  const mobile = matchMedia("(max-width: 900px)").matches;
  const low = mobile || (navigator.hardwareConcurrency || 8) <= 4;
  const Q = {
    dpr: Math.min(window.devicePixelRatio || 1, low ? 1.5 : 2),
    particles: reduced ? 300 : low ? 650 : 1400,
    strands: low ? 110 : 230,
    pts: low ? 16 : 20,
    seg: low ? 56 : 96,
  };

  /* ---------------------------------------------------------------- Render */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Q.dpr);
  renderer.setClearColor(0x000000, 0);
  // Luz aditiva que soma cor sem alterar a transparência do canvas
  const ADD = { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60);
  camera.position.set(0, 0, 8);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const C = {
    body: new THREE.Color(cores.secador || "#141214"),
    rose: new THREE.Color(cores.rose || "#d9a39a"),
    champ: new THREE.Color(cores.champagne || "#e8d2b0"),
    metal: new THREE.Color(cores.metal || "#c9a27e"),
    hair: (cores.cabelo || ["#3a2219", "#b07a52", "#ecc9a0"]).map(c => new THREE.Color(c)),
  };

  // Iluminação de estúdio: luz principal champagne, recorte rosé e preenchimento frio
  const key = new THREE.DirectionalLight(C.champ.clone().lerp(new THREE.Color("#fff"), 0.5), 2.4);
  key.position.set(-3, 5, 6);
  const rim = new THREE.DirectionalLight(C.rose, 5.5);
  rim.position.set(5, 2, -5);
  const rim2 = new THREE.DirectionalLight(C.champ, 2.2);
  rim2.position.set(-5, -2, -4);
  const fill = new THREE.HemisphereLight(0xffffff, 0x221418, 0.35);
  scene.add(key, rim, rim2, fill);

  /* ------------------------------------------------------- Brilho de fundo */
  const glowMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...ADD,
    uniforms: { uColA: { value: C.rose }, uColB: { value: C.champ }, uI: { value: 0.0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColA; uniform vec3 uColB; uniform float uI;
      void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.2);
      vec3 c = mix(uColB, uColA, smoothstep(0., .9, d)); gl_FragColor = vec4(c * a * uI, 0.);
      #include <colorspace_fragment>
      }`,
  });
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMat);
  glow.position.z = -3;
  scene.add(glow);

  /* ================================================================ SECADOR */
  const dryer = buildDryer();
  scene.add(dryer.root);

  function buildDryer() {
    const root = new THREE.Group();
    const model = new THREE.Group();
    root.add(model);

    const bodyMat = new THREE.MeshPhysicalMaterial({ color: C.body, metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 });
    const softMat = new THREE.MeshPhysicalMaterial({ color: C.body.clone().multiplyScalar(1.15), metalness: 0.15, roughness: 0.62, clearcoat: 0.25, clearcoatRoughness: 0.5 });
    const roseGold = new THREE.MeshPhysicalMaterial({ color: C.rose.clone().lerp(C.metal, 0.35), metalness: 1, roughness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.6 });
    const chrome = new THREE.MeshPhysicalMaterial({ color: C.champ, metalness: 1, roughness: 0.1, envMapIntensity: 1.8 });
    const rubber = new THREE.MeshStandardMaterial({ color: C.body.clone().multiplyScalar(0.8), roughness: 0.7, metalness: 0.05 });

    // Corpo (torno): perfil do traseiro ao bocal
    const prof = [
      [0.0, -1.2], [0.2, -1.2], [0.36, -1.18], [0.46, -1.13], [0.525, -1.04], [0.556, -0.9], [0.566, -0.7],
      [0.566, -0.25], [0.556, 0.08], [0.53, 0.38], [0.49, 0.62], [0.445, 0.8], [0.415, 0.92], [0.4, 0.99],
    ];
    const curve = new THREE.SplineCurve(prof.map(([r, y]) => new THREE.Vector2(r, y)));
    const pts = curve.getPoints(80);
    const bodyGeo = new THREE.LatheGeometry(pts, Q.seg);
    bodyGeo.rotateZ(-Math.PI / 2); // eixo do torno (Y) passa a ser o eixo X do secador
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    model.add(body);
    const rAt = x => { // raio do corpo na posição x
      for (let i = 1; i < pts.length; i++) if (pts[i].y >= x) {
        const a = pts[i - 1], b = pts[i]; return lerp(a.x, b.x, (x - a.y) / (b.y - a.y || 1));
      }
      return 0.4;
    };

    // Anéis metálicos
    const ring = (x, r, tube, mat) => {
      const g = new THREE.TorusGeometry(r, tube, 16, Q.seg);
      g.rotateY(Math.PI / 2);
      const m = new THREE.Mesh(g, mat); m.position.x = x; model.add(m); return m;
    };
    ring(-1.1, rAt(-1.1) + 0.004, 0.028, roseGold);
    ring(0.62, rAt(0.62) + 0.002, 0.012, chrome);
    ring(0.975, 0.405, 0.022, roseGold);

    // Grade traseira (textura de furos)
    const grill = new THREE.Mesh(new THREE.CircleGeometry(0.43, Q.seg).rotateY(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: grillTexture(), metalness: 0.8, roughness: 0.4, color: 0x9a9a9a }));
    grill.position.x = -1.205;
    model.add(grill);

    // Bocal concentrador: transição de círculo para fenda achatada
    const R0 = 0.4, SA = 0.47, SB = 0.085, X0 = 0.96, X1 = 1.64;
    function crossSection(t, grow, out, j, seg) {
      const s = t * t * (3 - 2 * t);
      const a = (j / seg) * TAU, ca = Math.cos(a), sa = Math.sin(a);
      const sy = SB * Math.sign(sa) * Math.pow(Math.abs(sa), 0.4);
      const sz = SA * Math.sign(ca) * Math.pow(Math.abs(ca), 0.4);
      out.set(lerp(X0, X1, t), lerp(R0 * sa, sy, s) * (1 + grow), lerp(R0 * ca, sz, s) * (1 + grow));
      return out;
    }
    function nozzleGeo(t0, t1, grow, rings) {
      const seg = Q.seg, pos = [], uv = [], idx = [], v = new THREE.Vector3();
      for (let i = 0; i <= rings; i++) {
        const t = lerp(t0, t1, i / rings);
        for (let j = 0; j <= seg; j++) { crossSection(t, grow, v, j, seg); pos.push(v.x, v.y, v.z); uv.push(j / seg, t); }
      }
      for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
        const a = i * (seg + 1) + j, b = a + seg + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    }
    const nozzleMat = bodyMat.clone(); nozzleMat.side = THREE.DoubleSide; nozzleMat.roughness = 0.38;
    model.add(new THREE.Mesh(nozzleGeo(0, 0.93, 0, 28), nozzleMat));
    const lipMat = roseGold.clone(); lipMat.side = THREE.DoubleSide;
    model.add(new THREE.Mesh(nozzleGeo(0.92, 1, 0.012, 4), lipMat));

    // Resistência incandescente vista pela fenda
    const heatTex = heatTexture();
    const heatMat = new THREE.MeshBasicMaterial({ map: heatTex, color: 0xffffff, toneMapped: false, side: THREE.DoubleSide });
    {
      const tCap = 0.72, seg = Q.seg, v = new THREE.Vector3(), pos = [0, 0, 0], uv = [0.5, 0.5], idx = [];
      for (let j = 0; j <= seg; j++) {
        crossSection(tCap, -0.04, v, j, seg); pos.push(v.x, v.y, v.z);
        uv.push(0.5 + v.z / (2 * SA), 0.5 + v.y / (2 * 0.2));
        if (j) idx.push(0, j, j + 1);
      }
      pos[0] = lerp(X0, X1, tCap);
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      model.add(new THREE.Mesh(g, heatMat));
    }
    const heatLight = new THREE.PointLight(0xff8a4a, 0, 2.5, 2);
    heatLight.position.set(1.75, 0, 0);
    model.add(heatLight);

    // Cabo
    const handle = new THREE.Group();
    handle.position.set(-0.3, -0.92, 0);
    handle.rotation.z = -0.2;
    model.add(handle);
    const hGeo = new THREE.CapsuleGeometry(0.2, 1.1, 12, Math.max(32, Q.seg / 2)); hGeo.scale(1, 1, 0.8);
    handle.add(new THREE.Mesh(hGeo, softMat));
    const hRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.014, 12, 64).rotateX(Math.PI / 2).scale(1, 1, 0.8), roseGold);
    hRing.position.y = 0.24; handle.add(hRing);
    const hRing2 = hRing.clone(); hRing2.position.y = -0.58; handle.add(hRing2);
    // Botões (temperatura, velocidade e jato frio)
    const btnGeo = new THREE.CapsuleGeometry(0.03, 0.12, 4, 12);
    for (const y of [0.02, -0.24]) { const b = new THREE.Mesh(btnGeo, roseGold); b.position.set(0.19, y, 0); handle.add(b); }
    const cool = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12).scale(0.55, 1, 1), chrome);
    cool.position.set(0.185, 0.36, 0); handle.add(cool);
    // Argola, protetor e fio
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.012, 10, 32), chrome);
    loop.position.set(-0.13, -0.8, 0); handle.add(loop);
    const relief = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.034, 0.3, 20), rubber);
    relief.position.y = -0.84; handle.add(relief);
    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.96, 0), new THREE.Vector3(0.03, -1.35, 0.05), new THREE.Vector3(0.25, -1.9, 0.25),
      new THREE.Vector3(0.1, -2.6, 0.1), new THREE.Vector3(0.5, -3.6, -0.2), new THREE.Vector3(0.2, -5.5, -0.4),
    ]);
    handle.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, low ? 60 : 120, 0.032, 8), rubber));

    // Nome do salão gravado nas duas laterais do corpo
    if (opts.marca) {
      const decalMat = new THREE.MeshPhysicalMaterial({ map: null, transparent: true, metalness: 1, roughness: 0.25, color: C.champ, envMapIntensity: 1.8, depthWrite: false });
      for (const side of [1, -1]) {
        const mat = decalMat.clone();
        mat.map = brandTexture(opts.marca, side);
        const g = new THREE.CylinderGeometry(0.569, 0.569, 1.0, 32, 1, true, side > 0 ? -0.42 : Math.PI - 0.42, 0.84);
        g.rotateZ(-Math.PI / 2);
        const m = new THREE.Mesh(g, mat);
        m.position.x = -0.42;
        model.add(m);
      }
    }

    // Ponto de origem do ar e eixos do bocal (no espaço local)
    const tip = new THREE.Object3D(); tip.position.set(X1 + 0.02, 0, 0); model.add(tip);
    model.position.set(0.1, 0.2, 0); // centraliza o conjunto no ponto de giro
    return { root, model, tip, heatMat, heatLight };
  }

  function grillTexture() {
    const s = 256, cv = document.createElement("canvas"); cv.width = cv.height = s;
    const g = cv.getContext("2d");
    const grd = g.createRadialGradient(s / 2, s / 2, 10, s / 2, s / 2, s / 2);
    grd.addColorStop(0, "#3a3a3a"); grd.addColorStop(1, "#1a1a1a");
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    g.fillStyle = "#050505";
    for (let r = 26; r < s / 2 - 8; r += 13) {
      const n = Math.floor((TAU * r) / 13);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + r;
        g.beginPath(); g.arc(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r, 3.6, 0, TAU); g.fill();
      }
    }
    g.strokeStyle = "#777"; g.lineWidth = 3; g.beginPath(); g.arc(s / 2, s / 2, 16, 0, TAU); g.stroke();
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  function heatTexture() {
    const w = 256, h = 128, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d");
    g.fillStyle = "#0a0505"; g.fillRect(0, 0, w, h);
    g.shadowColor = "#ff6a2a"; g.shadowBlur = 14;
    g.strokeStyle = "#ffb070"; g.lineWidth = 3.2;
    for (let row = 0; row < 3; row++) {
      g.beginPath();
      for (let x = 0; x <= w; x += 4) g.lineTo(x, h / 2 + (row - 1) * 18 + Math.sin(x * 0.35 + row) * 5);
      g.stroke();
    }
    g.shadowBlur = 0; g.strokeStyle = "rgba(0,0,0,.85)"; g.lineWidth = 5;
    for (let x = 12; x < w; x += 18) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  function brandTexture(text, side) {
    const w = 256, h = 1024, cv = document.createElement("canvas"); cv.width = w; cv.height = h;
    const g = cv.getContext("2d");
    const serif = getComputedStyle(document.documentElement).getPropertyValue("--serif") || "Georgia, serif";
    g.translate(w / 2, h / 2);
    g.rotate(side > 0 ? -Math.PI / 2 : Math.PI / 2);
    const label = text.toUpperCase().split("").join(String.fromCharCode(8202));
    let size = 92;
    g.font = `500 ${size}px ${serif}`;
    while (g.measureText(label).width > h * 0.8 && size > 30) { size -= 4; g.font = `500 ${size}px ${serif}`; }
    g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = "#fff";
    g.fillText(label, 0, 4);
    const tw = g.measureText(label).width;
    g.fillRect(-tw / 2, size * 0.62, tw, 2.5);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  /* ============================================================ PARTÍCULAS */
  const PN = Q.particles;
  const pPos = new Float32Array(PN * 3), pVel = new Float32Array(PN * 3);
  const pAge = new Float32Array(PN).fill(1), pLife = new Float32Array(PN), pSeed = new Float32Array(PN);
  for (let i = 0; i < PN; i++) { pSeed[i] = Math.random(); pPos[i * 3 + 1] = -999; }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute("aAge", new THREE.BufferAttribute(pAge, 1).setUsage(THREE.DynamicDrawUsage));
  pGeo.setAttribute("aSeed", new THREE.BufferAttribute(pSeed, 1));
  const pMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...ADD,
    uniforms: { uDpr: { value: Q.dpr }, uColA: { value: C.champ }, uColB: { value: C.rose }, uPower: { value: 1 } },
    vertexShader: `attribute float aAge; attribute float aSeed; uniform float uDpr; varying float vA; varying float vSeed;
      void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); gl_Position = projectionMatrix * mv;
        float big = step(.7, aSeed);
        float size = mix(3.4 + aSeed * 3.5, 22. + aSeed * 30., big) * (1. + aAge * mix(1.6, 2.6, big));
        gl_PointSize = size * uDpr * (8. / -mv.z);
        vA = sin(clamp(aAge,0.,1.) * 3.14159) * mix(1.1, .13, big); vSeed = aSeed; }`,
    fragmentShader: `uniform vec3 uColA; uniform vec3 uColB; uniform float uPower; varying float vA; varying float vSeed;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); a *= a * vA * uPower;
        vec3 c = mix(uColA, uColB, fract(vSeed * 7.3)); c = mix(c, vec3(1.), .35);
        gl_FragColor = vec4(c * a * a, a);
        #include <colorspace_fragment>
      }`,
  });
  const particles = new THREE.Points(pGeo, pMat);
  particles.frustumCulled = false;
  scene.add(particles);

  /* ========================================================= ONDAS DE AR */
  const waveMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...ADD, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uCol: { value: C.champ } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uA; uniform vec3 uCol;
      void main(){ float d = length(vUv - .5) * 2.; float r = smoothstep(.16, 0., abs(d - .78)) * .9 + smoothstep(.5, 0., abs(d - .6)) * .15;
        float a = r * uA; gl_FragColor = vec4(uCol * a * a * 1.6, a);
        #include <colorspace_fragment>
      }`,
  });
  const WAVES = reduced ? 2 : 5;
  const waves = [];
  for (let i = 0; i < WAVES; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), waveMat.clone());
    m.userData.phase = i / WAVES;
    waves.push(m); scene.add(m);
  }

  /* =============================================================== MECHAS */
  const S = Q.strands, P = Q.pts;
  const hp = new Float32Array(S * P * 3), hq = new Float32Array(S * P * 3); // posição atual e anterior
  const anchors = new Float32Array(S * 3), sLen = new Float32Array(S), sW = new Float32Array(S), sPhase = new Float32Array(S);
  const hGeo = new THREE.BufferGeometry();
  const hVerts = new Float32Array(S * P * 2 * 3);
  const hUv = new Float32Array(S * P * 2 * 2), hSeed = new Float32Array(S * P * 2);
  const hIdx = [];
  for (let s = 0; s < S; s++) {
    const seed = Math.random();
    for (let i = 0; i < P; i++) {
      const v = (s * P + i) * 2;
      hUv.set([0, i / (P - 1), 1, i / (P - 1)], v * 2);
      hSeed[v] = hSeed[v + 1] = seed;
      if (i < P - 1) hIdx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  hGeo.setAttribute("position", new THREE.BufferAttribute(hVerts, 3).setUsage(THREE.DynamicDrawUsage));
  hGeo.setAttribute("uv", new THREE.BufferAttribute(hUv, 2));
  hGeo.setAttribute("aSeed", new THREE.BufferAttribute(hSeed, 1));
  hGeo.setIndex(hIdx);
  const hairMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, transparent: true, depthWrite: false,
    uniforms: { uRoot: { value: C.hair[0] }, uMid: { value: C.hair[1] || C.hair[0] }, uTip: { value: C.hair[2] || C.hair[1] || C.hair[0] }, uSheen: { value: C.champ }, uRim: { value: C.rose }, uTime: { value: 0 } },
    vertexShader: `attribute float aSeed; varying vec2 vUv; varying float vSeed; varying float vDepth;
      void main(){ vUv = uv; vSeed = aSeed; vec4 mv = modelViewMatrix * vec4(position,1.); vDepth = mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uRoot; uniform vec3 uMid; uniform vec3 uTip; uniform vec3 uSheen; uniform vec3 uRim; uniform float uTime;
      varying vec2 vUv; varying float vSeed; varying float vDepth;
      void main(){
        float v = vUv.y; float x = abs(vUv.x - .5) * 2.;
        vec3 c = mix(uRoot, uMid, smoothstep(.0, .55, v + vSeed * .15));
        c = mix(c, uTip, smoothstep(.5, 1., v + (vSeed - .5) * .3));
        float fib = .86 + .14 * sin(vUv.x * 23. + vSeed * 40.);
        float band = exp(-pow((v - .32 - .08 * sin(vSeed * 9. + uTime * .6)) * 7., 2.));
        c *= fib * (.55 + .45 * (1. - x * x));
        c += uSheen * band * .55 * (1. - x) + uRim * .08 * v;
        c *= .55 + .45 * smoothstep(-12., -6., vDepth);
        float a = (1. - smoothstep(.55, 1., x)) * (1. - smoothstep(.86, 1., v)) * .92;
        if (a < .02) discard;
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  hairMat.toneMapped = true;
  const hair = new THREE.Mesh(hGeo, hairMat);
  hair.frustumCulled = false;
  hair.renderOrder = 2;
  scene.add(hair);

  /* ================================================================ PENTE */
  // Pente metálico que desce pelas mechas: separa os fios entre os dentes,
  // alinha o que já foi penteado e puxa as pontas, em ciclos contínuos.
  const CB = { active: false, x: 0, y: 0, z: -0.2, vy: 0, halfW: 0.6, sp: 0.07, sumX: 0, sumZ: 0, n: 0, prevY: null };
  const comb = (() => {
    const W = 1.0, H = 0.13, TL = 0.24, N = 17, tw = 0.026, r = 0.05, sp = W / N;
    const sh = new THREE.Shape();
    sh.moveTo(-W / 2, 0);
    sh.lineTo(-W / 2, H - r); sh.quadraticCurveTo(-W / 2, H, -W / 2 + r, H);
    sh.lineTo(W / 2 - r, H); sh.quadraticCurveTo(W / 2, H, W / 2, H - r);
    sh.lineTo(W / 2, 0);
    for (let k = N - 1; k >= 0; k--) {
      const cx = -W / 2 + sp * (k + 0.5);
      const len = TL * (k === 0 || k === N - 1 ? 0.8 : 1);
      sh.lineTo(cx + tw / 2, 0);
      sh.lineTo(cx + tw * 0.35, -len + tw / 2);
      sh.quadraticCurveTo(cx, -len - tw * 0.3, cx - tw * 0.35, -len + tw / 2);
      sh.lineTo(cx - tw / 2, 0);
    }
    sh.lineTo(-W / 2, 0);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.028, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 2, curveSegments: 6 });
    geo.translate(0, -0.02, -0.014);
    const mat = new THREE.MeshPhysicalMaterial({ color: C.rose.clone().lerp(C.champ, 0.35), metalness: 0.95, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.7 });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, W, N };
  })();

  function stepComb(dt, t, ik) {
    const sc = L.combScale;
    const per = reduced ? 9 : 5.4, stroke = 0.6, start = 1.4;
    comb.mesh.visible = t > start;
    if (t <= start) { CB.active = false; return; }
    const ph = ((t - start) / per) % 1;
    const yTop = Math.min(L.hairTop - 0.4, L.halfH - 0.3);
    const yBot = L.hairTop - L.hairLen * 1.05 - 0.15;
    let y, zOff, act;
    if (ph < stroke) {
      const u = ph / stroke, e = u * u * (3 - 2 * u);
      y = lerp(yTop, yBot, e); zOff = 0; act = true;
    } else {
      const u = (ph - stroke) / (1 - stroke), e = u * u * (3 - 2 * u);
      y = lerp(yBot, yTop, e); zOff = Math.sin(u * Math.PI) * 1.2; act = false;
    }
    // Acompanha a posição real das mechas na altura do pente
    const tx = CB.n > 0 ? CB.sumX / CB.n : L.hairX, tz = CB.n > 0 ? CB.sumZ / CB.n : -0.2;
    CB.x += (tx - CB.x) * damp(act ? 3 : 1.5, dt);
    CB.z += (tz - CB.z) * damp(2, dt);
    CB.vy = CB.prevY === null ? 0 : (y - CB.prevY) / Math.max(dt, 1e-3);
    CB.prevY = y;
    CB.y = y - 0.12 * sc;
    CB.active = act && ik > 0.9;
    CB.halfW = (comb.W / 2) * sc;
    CB.sp = (comb.W / comb.N) * sc;
    const m = comb.mesh;
    const lim = Math.max(0, L.halfW - CB.halfW - 0.08);
    CB.x = clamp(CB.x, -lim, lim);
    m.position.set(CB.x, y, CB.z + 0.2 * sc + zOff * sc);
    m.rotation.set(1.0 + (act ? 0 : 0.35), Math.sin(t * 1.3) * 0.08, Math.sin(t * 0.9) * 0.05 + (act ? 0 : 0.22));
    m.scale.setScalar(sc * ik);
  }

  /* ============================================================== LAYOUT */
  // Composição muda conforme a proporção da tela (desktop x celular)
  const L = {};
  function layout() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / h;
    camera.aspect = aspect;
    const portrait = aspect < 0.95;
    L.portrait = portrait;
    L.camZ = portrait ? 10.5 : 8;
    camera.position.z = L.camZ;
    camera.updateProjectionMatrix();
    const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * L.camZ;
    const halfW = halfH * aspect;
    L.halfW = halfW; L.halfH = halfH;
    if (!portrait) {
      L.scale = clamp(halfW / 5.2, 0.62, 0.95);
      L.dryerA = new THREE.Vector3(halfW * 0.6, -0.55, 0.4);
      L.dryerMid = new THREE.Vector3(halfW * 0.42, -0.15, 1.6);
      L.dryerB = new THREE.Vector3(halfW * 0.55, -1.25, 0.6);
      L.hairX = halfW * 0.16; L.hairTop = halfH + 0.4; L.hairLen = halfH * 1.45; L.hairSpread = 1.25; L.wind = 1; L.combScale = 1.35;
    } else {
      L.scale = clamp(halfW / 3, 0.38, 0.55);
      L.dryerA = new THREE.Vector3(halfW * 0.42, halfH * 0.36, 0.4);
      L.dryerMid = new THREE.Vector3(halfW * 0.15, halfH * 0.42, 1.3);
      L.dryerB = new THREE.Vector3(halfW * 0.3, halfH * 0.3, 0.6);
      L.hairX = -halfW * 0.32; L.hairTop = halfH + 0.3; L.hairLen = halfH * 1.05; L.hairSpread = halfW * 0.6; L.wind = 0.55; L.combScale = 0.8;
    }
    glow.scale.set(halfH * 2.6, halfH * 2.6, 1);
    initHair();
  }

  function initHair() {
    for (let s = 0; s < S; s++) {
      const u = (Math.random() + Math.random() + Math.random()) / 3 - 0.5; // concentra no centro
      const ax = L.hairX + u * 2 * L.hairSpread;
      const az = (Math.random() - 0.5) * 0.9 - 0.2;
      const ay = L.hairTop + Math.random() * 0.25 - Math.abs(u) * 0.6;
      anchors.set([ax, ay, az], s * 3);
      sLen[s] = L.hairLen * (0.75 + Math.random() * 0.35) * (1 - Math.abs(u) * 0.35);
      sW[s] = (L.portrait ? 0.03 : 0.04) * (0.5 + Math.random() * 0.9);
      sPhase[s] = Math.random() * TAU;
      const seg = sLen[s] / (P - 1);
      for (let i = 0; i < P; i++) {
        const k = (s * P + i) * 3;
        hp[k] = hq[k] = ax + Math.sin(i * 0.5 + sPhase[s]) * 0.02;
        hp[k + 1] = hq[k + 1] = ay - i * seg;
        hp[k + 2] = hq[k + 2] = az;
      }
    }
    settled = false;
  }

  /* ========================================================== INTERAÇÃO */
  const pointer = { x: 0, y: 0, active: false, last: -10 };
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const pointerWorld = new THREE.Vector3();
  const onPointer = e => {
    const r = canvas.getBoundingClientRect();
    if (e.clientY < r.top || e.clientY > r.bottom) return;
    pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
    pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
    pointer.active = true; pointer.last = clock.elapsedTime;
  };
  addEventListener("pointermove", onPointer, { passive: true });
  addEventListener("pointerdown", onPointer, { passive: true });

  let progress = 0, progS = 0;

  /* ======================================================== SIMULAÇÃO */
  const clock = { t0: performance.now() / 1000, last: performance.now() / 1000, elapsedTime: 0, getDelta() { const n = performance.now() / 1000, d = n - this.last; this.last = n; this.elapsedTime = n - this.t0; return d; } };
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const dir = new THREE.Vector3(-1, 0.3, 0).normalize(), prevDir = dir.clone();
  const slotZ = new THREE.Vector3(), slotY = new THREE.Vector3(), tipW = new THREE.Vector3();
  const aim = new THREE.Vector3(), aimS = new THREE.Vector3();
  const pos = new THREE.Vector3(), posS = new THREE.Vector3(), prevPos = new THREE.Vector3();
  const UP = new THREE.Vector3(0, 1, 0), XA = new THREE.Vector3(1, 0, 0);
  const qT = new THREE.Quaternion(), qR = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const camDir = new THREE.Vector3();
  let bank = 0, power = 0, spawnAcc = 0, settled = false, intro = 0, first = true;

  function windAt(x, y, z, t, out) {
    // Cone achatado saindo da fenda do bocal
    const rx = x - tipW.x, ry = y - tipW.y, rz = z - tipW.z;
    const along = rx * dir.x + ry * dir.y + rz * dir.z;
    out.set(0, 0, 0);
    if (along <= -0.05) return out;
    const px = rx - dir.x * along, py = ry - dir.y * along, pz = rz - dir.z * along;
    const dz = px * slotZ.x + py * slotZ.y + pz * slotZ.z;
    const dy = px * slotY.x + py * slotY.y + pz * slotY.z;
    const cz = 0.5 + along * 0.38, cy = 0.18 + along * 0.38;
    const k = Math.exp(-(dz * dz) / (cz * cz) - (dy * dy) / (cy * cy));
    const str = power * 30 * L.wind * k / (1 + along * 0.55);
    if (str < 0.01) return out;
    const tb = Math.sin(t * 13 + x * 3.1 + y * 2.3) * 0.45 + Math.sin(t * 7.3 - z * 4.0) * 0.3;
    out.set(dir.x * str + slotZ.x * tb * str * 0.6 + slotY.x * tb * str * 0.4,
      dir.y * str + slotZ.y * tb * str * 0.6 + slotY.y * tb * str * 0.4,
      dir.z * str + slotZ.z * tb * str * 0.6 + slotY.z * tb * str * 0.4);
    return out;
  }

  const wv = new THREE.Vector3();
  function stepHair(dt, t) {
    const g = -9.8 * 0.55, dd = dt * dt;
    for (let s = 0; s < S; s++) {
      const base = s * P * 3, seg = sLen[s] / (P - 1);
      // integração Verlet
      for (let i = 1; i < P; i++) {
        const k = base + i * 3;
        const x = hp[k], y = hp[k + 1], z = hp[k + 2];
        windAt(x, y, z, t + sPhase[s], wv);
        const sway = Math.sin(t * 0.8 + sPhase[s] + i * 0.15) * 0.35 * (i / P);
        hp[k] += (x - hq[k]) * 0.965 + (wv.x + sway) * dd;
        hp[k + 1] += (y - hq[k + 1]) * 0.965 + (wv.y + g) * dd;
        hp[k + 2] += (z - hq[k + 2]) * 0.965 + (wv.z + sway * 0.4) * dd;
        hq[k] = x; hq[k + 1] = y; hq[k + 2] = z;
        const cx = hp[k] - CB.x, cy = hp[k + 1] - CB.y;
        if (cy > -0.3 && cy < 0.3) { CB.sumX += hp[k]; CB.sumZ += hp[k + 2]; CB.n++; }
        if (CB.active && Math.abs(cx) < CB.halfW && Math.abs(hp[k + 2] - CB.z) < 0.75) {
          if (cy > 0 && cy < 0.75) {
            // trecho já penteado: os fios se acomodam nos vãos entre os dentes
            const gap = CB.x + (Math.floor(cx / CB.sp) + 0.5) * CB.sp;
            const f = 0.14 * (1 - cy / 0.75);
            hp[k] += (gap - hp[k]) * f;
            hp[k + 2] += (CB.z - hp[k + 2]) * f * 0.6;
          } else if (cy <= 0 && cy > -0.12) {
            // os dentes empurram o fio para baixo, deixando-o esticado
            hp[k + 1] = CB.y - 0.12;
            hq[k + 1] = hp[k + 1] - CB.vy * dt;
          }
        }
      }
      hp[base] = anchors[s * 3]; hp[base + 1] = anchors[s * 3 + 1]; hp[base + 2] = anchors[s * 3 + 2];
      // restrições de comprimento e rigidez
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < P; i++) {
          const a = base + (i - 1) * 3, b = base + i * 3;
          const dx = hp[b] - hp[a], dy = hp[b + 1] - hp[a + 1], dz = hp[b + 2] - hp[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = (d - seg) / d;
          if (i === 1) { hp[b] -= dx * diff; hp[b + 1] -= dy * diff; hp[b + 2] -= dz * diff; }
          else { hp[a] += dx * diff * 0.5; hp[a + 1] += dy * diff * 0.5; hp[a + 2] += dz * diff * 0.5; hp[b] -= dx * diff * 0.5; hp[b + 1] -= dy * diff * 0.5; hp[b + 2] -= dz * diff * 0.5; }
        }
        for (let i = 2; i < P; i++) {
          const a = base + (i - 2) * 3, b = base + i * 3;
          const dx = hp[b] - hp[a], dy = hp[b + 1] - hp[a + 1], dz = hp[b + 2] - hp[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, diff = ((d - seg * 1.96) / d) * 0.12;
          if (diff < 0) { hp[a] += dx * diff; hp[a + 1] += dy * diff; hp[a + 2] += dz * diff; hp[b] -= dx * diff; hp[b + 1] -= dy * diff; hp[b + 2] -= dz * diff; }
        }
      }
    }
  }

  function buildHairMesh() {
    const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
    for (let s = 0; s < S; s++) {
      const base = s * P * 3;
      for (let i = 0; i < P; i++) {
        const k = base + i * 3;
        const a = base + Math.max(0, i - 1) * 3, b = base + Math.min(P - 1, i + 1) * 3;
        let tx = hp[b] - hp[a], ty = hp[b + 1] - hp[a + 1], tz = hp[b + 2] - hp[a + 2];
        const vx = cx - hp[k], vy = cy - hp[k + 1], vz = cz - hp[k + 2];
        // lado = tangente × direção da câmera
        let sx = ty * vz - tz * vy, sy = tz * vx - tx * vz, sz = tx * vy - ty * vx;
        const sl = Math.sqrt(sx * sx + sy * sy + sz * sz) || 1;
        const u = i / (P - 1);
        const w = sW[s] * (0.55 + 0.45 * Math.sin(Math.min(1, u * 1.4 + 0.15) * Math.PI)) * (1 - u * 0.65);
        const wave = Math.sin(u * 7 + sPhase[s]) * 0.05 * u * u;
        sx /= sl; sy /= sl; sz /= sl;
        const px = hp[k] + sx * wave, py = hp[k + 1] + sy * wave, pz = hp[k + 2] + sz * wave;
        const o = (s * P + i) * 6;
        hVerts[o] = px - sx * w; hVerts[o + 1] = py - sy * w; hVerts[o + 2] = pz - sz * w;
        hVerts[o + 3] = px + sx * w; hVerts[o + 4] = py + sy * w; hVerts[o + 5] = pz + sz * w;
      }
    }
    hGeo.attributes.position.needsUpdate = true;
  }

  function spawnParticle(i) {
    const r1 = Math.random() - 0.5, r2 = Math.random() - 0.5;
    const k = i * 3;
    pPos[k] = tipW.x + slotZ.x * r1 * 0.75 + slotY.x * r2 * 0.12;
    pPos[k + 1] = tipW.y + slotZ.y * r1 * 0.75 + slotY.y * r2 * 0.12;
    pPos[k + 2] = tipW.z + slotZ.z * r1 * 0.75 + slotY.z * r2 * 0.12;
    const sp = (3.2 + Math.random() * 3.2) * (0.6 + power * 0.6);
    const sz = (Math.random() - 0.5) * 1.3, sy = (Math.random() - 0.5) * 0.55;
    pVel[k] = dir.x * sp + slotZ.x * sz + slotY.x * sy;
    pVel[k + 1] = dir.y * sp + slotZ.y * sz + slotY.y * sy;
    pVel[k + 2] = dir.z * sp + slotZ.z * sz + slotY.z * sy;
    pAge[i] = 0; pLife[i] = 0.5 + Math.random() * 0.7;
  }

  let cursorP = 0;
  function stepParticles(dt, t) {
    spawnAcc += dt * (PN / 1.15) * clamp(power, 0, 1.2);
    let n = Math.floor(spawnAcc); spawnAcc -= n;
    const drag = Math.pow(0.4, dt);
    for (let j = 0; j < PN; j++) {
      const i = (cursorP + j) % PN;
      if (pAge[i] >= 1) { if (n > 0) { spawnParticle(i); n--; } else continue; }
      const k = i * 3;
      const x = pPos[k], y = pPos[k + 1], z = pPos[k + 2];
      pVel[k] = pVel[k] * drag + Math.sin(y * 2.7 + t * 3.1 + pSeed[i] * 9) * 1.6 * dt;
      pVel[k + 1] = pVel[k + 1] * drag + (Math.cos(x * 2.3 - t * 2.4 + pSeed[i] * 5) * 1.6 + 0.35) * dt;
      pVel[k + 2] = pVel[k + 2] * drag + Math.sin(x * 1.9 + y * 1.7 + t * 2.0) * 1.2 * dt;
      pPos[k] = x + pVel[k] * dt; pPos[k + 1] = y + pVel[k + 1] * dt; pPos[k + 2] = z + pVel[k + 2] * dt;
      pAge[i] += dt / pLife[i];
    }
    cursorP = (cursorP + 97) % PN;
    pGeo.attributes.position.needsUpdate = true;
    pGeo.attributes.aAge.needsUpdate = true;
  }

  function stepWaves(dt) {
    for (const m of waves) {
      m.userData.phase = (m.userData.phase + dt * 0.75 * (0.6 + power * 0.5)) % 1;
      const ph = m.userData.phase;
      m.position.copy(tipW).addScaledVector(dir, 0.05 + ph * 2.4);
      m4.makeBasis(slotZ, tmp.copy(slotY).negate(), dir);
      m.quaternion.setFromRotationMatrix(m4);
      const sc = (0.55 + ph * 1.9) * L.scale;
      m.scale.set(sc * 1.25, sc * 0.55, 1);
      m.material.uniforms.uA.value = Math.sin(ph * Math.PI) * 0.22 * power;
    }
  }

  /* ============================================================ QUADRO */
  function frame() {
    const dtRaw = Math.min(clock.getDelta(), 0.05);
    const dt = reduced ? dtRaw * 0.5 : dtRaw;
    const t = clock.elapsedTime;

    intro = Math.min(1, intro + dtRaw / 1.9);
    const ik = ease(intro);
    progS += (progress - progS) * damp(5, dtRaw);
    const e = ease(progS), bell = Math.sin(progS * Math.PI);

    // Posição: keyframes de rolagem + flutuação + entrada
    if (progS < 0.5) pos.lerpVectors(L.dryerA, L.dryerMid, ease(progS * 2));
    else pos.lerpVectors(L.dryerMid, L.dryerB, ease((progS - 0.5) * 2));
    const fl = reduced ? 0.3 : 1;
    pos.x += (Math.sin(t * 0.63) * 0.07 + Math.sin(t * 0.21) * 0.05) * fl;
    pos.y += (Math.sin(t * 1.05) * 0.11 + Math.sin(t * 0.37 + 1) * 0.05) * fl;
    pos.z += Math.sin(t * 0.5) * 0.08 * fl;
    pos.x += (1 - ik) * 3.2; pos.y -= (1 - ik) * 0.6;
    if (first) { posS.copy(pos); prevPos.copy(pos); }
    posS.lerp(pos, damp(6, dtRaw));

    // Mira: mechas, cursor ou a câmera (no meio da rolagem)
    const idle = !pointer.active || t - pointer.last > 3;
    const hairMidY = L.hairTop - L.hairLen * (L.portrait ? 0.55 : 0.5);
    aim.set(L.hairX + Math.sin(t * 0.55) * L.hairSpread * 0.55, hairMidY + Math.cos(t * 0.4) * L.hairLen * 0.18, 0);
    if (!idle) {
      ndc.set(pointer.x, pointer.y);
      ray.setFromCamera(ndc, camera);
      if (ray.ray.intersectPlane(plane, pointerWorld)) aim.lerp(pointerWorld, 0.85);
    }
    aim.y = lerp(aim.y, L.hairTop - L.hairLen * 0.9, e * 0.6);
    if (first) aimS.copy(aim);
    aimS.lerp(aim, damp(idle ? 2 : 4, dtRaw));
    tmp.subVectors(aimS, posS).normalize();
    camDir.subVectors(camera.position, posS).normalize();
    tmp.lerp(camDir, bell * 0.72).normalize();
    tmp.y = clamp(tmp.y, -0.85, 0.85);
    // Garante que o bico nunca aponte "para dentro" da cena
    if (tmp.z < -0.35) tmp.z = -0.35;
    tmp.normalize();
    prevDir.copy(dir);
    dir.copy(tmp);

    // Inclinação (banking) proporcional ao movimento lateral
    const vx = (posS.x - prevPos.x) / Math.max(dtRaw, 1e-3);
    const turn = (dir.x - prevDir.x + dir.y - prevDir.y) / Math.max(dtRaw, 1e-3);
    bank += (clamp(-vx * 0.25 - turn * 0.18, -0.6, 0.6) - bank) * damp(3, dtRaw);
    prevPos.copy(posS);

    // Orientação: base apontando para "dir" + giro da rolagem + balanço
    tmp2.crossVectors(dir, UP).normalize();
    const yv = tmp.crossVectors(tmp2, dir);
    m4.makeBasis(dir, yv, tmp2);
    qT.setFromRotationMatrix(m4);
    const roll = e * TAU + bank + Math.sin(t * 0.9) * 0.07 * fl + (1 - ik) * Math.PI * 1.2;
    qR.setFromAxisAngle(XA, roll);
    qT.multiply(qR);
    if (first) dryer.root.quaternion.copy(qT);
    dryer.root.quaternion.slerp(qT, damp(7, dtRaw));
    dryer.root.position.copy(posS);
    dryer.root.scale.setScalar(L.scale * (0.6 + 0.4 * ik) * (1 + bell * 0.12));

    dryer.root.updateMatrixWorld(true);
    dryer.tip.getWorldPosition(tipW);
    // eixos reais do bocal (após o giro), para o leque de ar acompanhar a peça
    slotZ.set(0, 0, 1).applyQuaternion(dryer.root.quaternion);
    slotY.set(0, 1, 0).applyQuaternion(dryer.root.quaternion);
    dir.set(1, 0, 0).applyQuaternion(dryer.root.quaternion);

    // Potência do vento
    const target = (reduced ? 0.55 : 0.78 + bell * 0.3) * ik;
    power += (target - power) * damp(2.5, dtRaw);
    const heat = 0.55 + power * 0.9 + Math.sin(t * 23) * 0.03;
    dryer.heatMat.color.setRGB(heat * 1.4, heat * 0.9, heat * 0.75);
    dryer.heatLight.intensity = power * 1.6;
    pMat.uniforms.uPower.value = 0.5 + power * 0.6;

    // Câmera: aproxima e orbita levemente com a rolagem e o cursor
    const px = pointer.active ? pointer.x : 0, py = pointer.active ? pointer.y : 0;
    camera.position.x += ((px * 0.25 - bell * 0.5) - camera.position.x) * damp(2, dtRaw);
    camera.position.y += ((py * 0.15 + bell * 0.15) - camera.position.y) * damp(2, dtRaw);
    camera.position.z = L.camZ - bell * 0.9;
    camera.lookAt(0, 0, 0);

    glow.position.set(lerp(posS.x, L.hairX, 0.45), lerp(posS.y, 0, 0.3), -3);
    glowMat.uniforms.uI.value = 0.22 * ik;

    // Física das mechas em passos fixos (estável em qualquer taxa de quadros)
    if (!settled) { for (let i = 0; i < 90; i++) stepHair(1 / 60, i / 60); settled = true; }
    stepComb(dtRaw, t, ik);
    CB.sumX = CB.sumZ = CB.n = 0;
    const sub = dt > 1 / 45 ? 2 : 1;
    for (let i = 0; i < sub; i++) stepHair(Math.min(dt / sub, 1 / 50), t);
    buildHairMesh();
    hairMat.uniforms.uTime.value = t;

    stepParticles(dt, t);
    stepWaves(dt);

    renderer.render(scene, camera);
    first = false;
    adapt(dtRaw);
  }

  /* ======================================= Qualidade adaptativa e pausa */
  let acc = 0, frames = 0, dpr = Q.dpr;
  function adapt(dt) {
    acc += dt; frames++;
    if (acc < 2) return;
    const avg = acc / frames; acc = 0; frames = 0;
    if (avg > 1 / 40 && dpr > 1) { dpr = Math.max(1, dpr - 0.25); renderer.setPixelRatio(dpr); pMat.uniforms.uDpr.value = dpr; layout(); }
  }

  let running = false, visible = true, raf = 0;
  const loop = () => { raf = requestAnimationFrame(loop); frame(); };
  const sync = () => {
    const should = visible && !document.hidden;
    if (should && !running) { running = true; clock.getDelta(); raf = requestAnimationFrame(loop); }
    else if (!should && running) { running = false; cancelAnimationFrame(raf); }
  };
  new IntersectionObserver(([en]) => { visible = en.isIntersecting; sync(); }).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  let rz;
  addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(layout, 120); });

  layout();
  sync();

  return {
    setProgress(p) { progress = clamp(p, 0, 1); },
  };
}
