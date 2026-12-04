/* Lume Odontologia · dente 3D do hero (Three.js)
   Geometria procedural: um molar com coroa, cúspides e duas raízes, envolto por
   uma malha de "escaneamento digital", um cubo de planejamento e partículas de luz. */
import * as THREE from 'three';
import { RoomEnvironment } from './vendor/RoomEnvironment.js';

const host = document.getElementById('tooth3d');
const hero = document.querySelector('.hero');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const small = matchMedia('(max-width: 760px)').matches;

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

/* Molar a partir de uma esfera: s vai de 0 (topo) a 1 (ponta das raízes) */
function toothGeometry() {
  const W = small ? 110 : 170, H = small ? 100 : 150;
  const g = new THREE.SphereGeometry(1, W, H);
  const p = g.attributes.position;
  const v = new THREE.Vector3();
  const cusps = [[.46, .4], [-.46, .4], [.46, -.4], [-.46, -.4]];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const s = (1 - v.y) / 2;
    const phi = Math.atan2(v.z, v.x);
    const c = Math.cos(phi), sn = Math.sin(phi);
    let R, Y;
    if (s < .2) {                       // face oclusal
      const k = s / .2;
      R = 1.06 * Math.sin(k * Math.PI / 2);
      Y = 1.02 - .2 * k * k;
    } else if (s < .44) {               // paredes da coroa até o colo
      const k = (s - .2) / .24;
      R = 1.06 + .08 * Math.sin(Math.min(1, k * 1.6) * Math.PI * .5) - .3 * smooth(.3, 1, k);
      Y = .82 - .82 * k;
    } else {                            // raízes
      const k = (s - .44) / .56;
      R = .73 * (1 - k) ** .75 * (1 - .2 * k) + .11 * (1 - k * .4);
      Y = -.0 - 2.0 * k ** 1.08;
    }
    // coroa levemente retangular
    let x = R * c * 1.05, z = R * sn * .9;
    // cúspides e sulco central
    if (s < .26) {
      let bump = 0;
      for (const [cx, cz] of cusps) bump += Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / .11);
      Y += .17 * bump * (1 - smooth(.16, .26, s));
      Y -= .07 * (Math.exp(-(x * x) / .02) + Math.exp(-(z * z) / .02)) * (1 - smooth(.1, .2, s));
    }
    // separação das duas raízes (furca)
    if (s > .46) {
      const k = smooth(.46, 1, s);
      const mid = Math.exp(-(c * c) / .05);
      const yF = -.62;
      if (Y < yF) Y += (yF - Y) * mid * smooth(.46, .6, s);
      x += Math.tanh(c * 5) * .5 * k;
      x *= 1 - .12 * k; z *= 1 - .25 * k;
      z += .12 * k * k;
    }
    p.setXYZ(i, x, Y + .45, z);
  }
  g.computeVertexNormals();
  // costura da esfera: média das normais da primeira e última coluna
  const n = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let iy = 0; iy <= H; iy++) {
    const i0 = iy * (W + 1), i1 = i0 + W;
    a.fromBufferAttribute(n, i0); b.fromBufferAttribute(n, i1);
    a.add(b).normalize();
    n.setXYZ(i0, a.x, a.y, a.z); n.setXYZ(i1, a.x, a.y, a.z);
  }
  return g;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(.25, 'rgba(190,225,255,.85)');
  gr.addColorStop(1, 'rgba(120,180,255,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function shadowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(11,37,69,.42)'); gr.addColorStop(1, 'rgba(11,37,69,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function start() {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) { return; }
  if (!renderer.getContext()) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  host.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;

  const camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  camera.position.set(0, .35, 9);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0x8fc6ff, 2.2); rim.position.set(-4, 1, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9d3ee, 1.1));

  const root = new THREE.Group(); scene.add(root);
  const tooth = new THREE.Group(); root.add(tooth);

  const geo = toothGeometry();
  const enamel = new THREE.MeshPhysicalMaterial({
    color: 0xf6faff, roughness: .3, metalness: 0,
    clearcoat: 1, clearcoatRoughness: .08,
    sheen: .8, sheenColor: new THREE.Color(0xcfe6ff), sheenRoughness: .45,
    iridescence: .12, iridescenceIOR: 1.3, envMapIntensity: 1.25
  });
  tooth.add(new THREE.Mesh(geo, enamel));

  // malha de escaneamento: linhas com brilho nas bordas + faixa de varredura
  const scanMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uScan: { value: 1 }, uAlpha: { value: 0 }, uColor: { value: new THREE.Color(0x2f86e8) } },
    vertexShader: `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vUv=uv; vY=position.y; vec4 mv=modelViewMatrix*vec4(position,1.); vV=-mv.xyz; vN=normalMatrix*normal; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `
      uniform float uScan; uniform float uAlpha; uniform vec3 uColor;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vY;
      float line(float x){ float d=abs(fract(x-.5)-.5)/fwidth(x); return 1.-min(d,1.); }
      void main(){
        float g=max(line(vUv.x*40.),line(vY*9.));
        float fr=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2);
        float band=exp(-pow((vY-uScan)*6.,2.));
        float a=g*(.04+.55*fr+1.1*band)+band*.18+fr*.12;
        gl_FragColor=vec4(mix(uColor,vec3(.75,.9,1.),band*.6),a*uAlpha);
      }`
  });
  const scan = new THREE.Mesh(geo, scanMat); scan.scale.setScalar(1.004); tooth.add(scan);

  // cubo de planejamento
  const box = new THREE.BoxGeometry(3.3, 3.9, 3);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(box),
    new THREE.LineBasicMaterial({ color: 0x9fd2ff, transparent: true, opacity: 0, depthWrite: false }));
  edges.position.y = -.05; root.add(edges);
  const glow = glowTexture();
  const corners = new THREE.Points(new THREE.BufferGeometry().setAttribute('position',
    new THREE.Float32BufferAttribute(new THREE.EdgesGeometry(box).attributes.position.array, 3)),
    new THREE.PointsMaterial({ size: .34, map: glow, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  corners.position.copy(edges.position); root.add(corners);

  // partículas
  const N = small ? 70 : 140, pos = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const r = 2.2 + Math.random() * 2.4, t = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(t) * r; pos[i * 3 + 1] = (Math.random() - .5) * 5; pos[i * 3 + 2] = Math.sin(t) * r * .6;
    seeds[i] = Math.random() * 10;
  }
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)),
    new THREE.PointsMaterial({ size: .09, map: glow, transparent: true, opacity: .0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(dust);

  // sombra suave
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.4), new THREE.MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -2.15; root.add(shadow);

  /* Tamanho */
  const resize = () => {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.zoom = Math.min(small ? 1 : 1.12, camera.aspect / .7);
    camera.updateProjectionMatrix();
    if (reduce) renderer.render(scene, camera);
  };
  const ro = new ResizeObserver(resize); ro.observe(host);
  resize();

  /* Interação */
  const ptr = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  let drag = null, spin = 0, vel = 0;
  addEventListener('pointermove', e => {
    ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = e.clientY / innerHeight * 2 - 1;
    if (drag !== null) { const dx = e.clientX - drag; drag = e.clientX; vel = dx * .006; spin += vel; }
  }, { passive: true });
  renderer.domElement.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { drag = e.clientX; host.style.cursor = 'grabbing'; } });
  addEventListener('pointerup', () => { drag = null; host.style.cursor = ''; });
  host.style.cursor = 'grab';

  /* Loop */
  let visible = true, raf = 0, last = performance.now(), t = 0, intro = 0;
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (visible) loop(); }, { threshold: 0 });
  io.observe(host);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });

  function frame(dt) {
    t += dt;
    intro = Math.min(1, intro + dt / 2.2);
    const e = 1 - (1 - intro) ** 3;
    const heroH = hero.offsetHeight || innerHeight;
    const sp = Math.min(1, Math.max(0, scrollY / heroH));

    cur.x += (ptr.x - cur.x) * .05; cur.y += (ptr.y - cur.y) * .05;
    if (drag === null) { vel *= .95; spin += vel; }

    tooth.rotation.y = Math.sin(t * .38) * .75 + spin + sp * 2.4 + (1 - e) * -2.2;
    tooth.position.y = Math.sin(t * .9) * .07;
    root.rotation.x = .12 + cur.y * .14 + sp * .35;
    root.rotation.y = cur.x * .32;
    root.scale.setScalar((.8 + .2 * e) * (1 - sp * .18));
    root.position.y = sp * .9;
    edges.rotation.y = corners.rotation.y = -t * .06 + cur.x * .1;

    scanMat.uniforms.uAlpha.value = e;
    scanMat.uniforms.uScan.value = 1.75 - ((t * .32) % 1) * 4.4;
    edges.material.opacity = .75 * smooth(.25, 1, intro);
    corners.material.opacity = smooth(.4, 1, intro);
    dust.material.opacity = .9 * e;
    dust.rotation.y = t * .03;
    const a = dust.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      let y = a.getY(i) + dt * (.12 + (seeds[i] % 1) * .15);
      if (y > 2.6) y = -2.6;
      a.setY(i, y);
    }
    a.needsUpdate = true;
    shadow.material.opacity = .9 - Math.abs(Math.sin(t * .9)) * .15;

    renderer.render(scene, camera);
  }

  function loop() {
    cancelAnimationFrame(raf);
    const step = now => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (!visible || document.hidden) return;
      frame(dt);
      raf = requestAnimationFrame(step);
    };
    last = performance.now();
    raf = requestAnimationFrame(step);
  }

  if (reduce) { intro = 1; frame(0); }
  else loop();
  hero.classList.add('is-3d');
}

if (host && hero) {
  // inicia depois que o conteúdo principal já apareceu
  const go = () => { try { start(); } catch (e) { console.warn('3D indisponível', e); } };
  if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: 600 }); else setTimeout(go, 200);
}
