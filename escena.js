// Escena compartida: placa fotográfica de la mesa + fichas, cartas, dados y ruleta en 3D alineados con ella.
const Escena = (() => {
  const T3 = THREE, D = Dibujo, PI = Math.PI, { CW, CH } = D, RR = .2, NX = 6, NY = 40, LADO = .42;
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches, suave = t => t * t * (3 - 2 * t), ss = (a, b, x) => suave(Math.min(1, Math.max(0, (x - a) / (b - a)))), salida = t => 1 - (1 - t) ** 3;
  let ren, esc, cam, lz, placa, W = 1, H = 1, ins = { t: 60, b: 190 }, base = null, vista = null, foco = { x: 0, z: 0, m: 1, k: 0 }, sucio = true, vel = 1, tw = [], etiq = new Set(), juego = null, zonas = {}, luces = {}, G, matCosto = {}, pilas = {}, cartas = [], hojas, rot = null, bola = null, dados = null, fijos = {}, activo = false, modo = null; // modo: sala 3D completa en lugar de la placa
  // Misma cámara que el render: ver CAM en los renders
  const POS = new T3.Vector3(0, 16.5 * Math.sin(55 * PI / 180), -.6 + 16.5 * Math.cos(55 * PI / 180)), MIRA = new T3.Vector3(0, 0, -.6);
  const CAJAS = { baccarat: [[-4.05, 3.95], [4.05, 3.95], [-4, -4], [4, -4], [0, -5.7]], blackjack: [[-3.95, 4.05], [3.95, 4.05], [-3.6, -4], [3.6, -4], [0, -5.7]], poker: [[-4.35, 4.1], [4.35, 4.1], [-4.3, -4.2], [4.3, -4.2], [0, -5.2]], dados: [[-4.05, 4.05], [4.05, 4.05], [-4, -4], [4, -4], [0, -5.7]], ruleta: [[-4.05, 3.95], [4.1, 3.95], [-2.6, -4.8], [2.6, -4.8], [0, -5.75]] };
  const anim = (ms, f, e = suave, d = 0) => new Promise(r => { if (quieto) { f(1); sucio = true; return r(); } tw.push({ t0: performance.now() + d * vel, ms: ms * vel, f, e, r, j: juego }); });
  const tex = (c, srgb = true) => { const t = new T3.CanvasTexture(c); if (srgb) t.colorSpace = T3.SRGBColorSpace; t.anisotropy = Math.min(8, ren.capabilities.getMaxAnisotropy()); return t; };
  const oro = () => matCosto.oro = matCosto.oro || new T3.MeshStandardMaterial({ color: 0xe0ac58, metalness: 1, roughness: .2 });

  /* ── Fichas ── */
  let geoF, geoP; const matF = {}, VAL = Object.keys(D.COL).map(Number).sort((a, b) => b - a);
  function materialFicha(v) {
    if (matF[v]) return matF[v]; const pl = D.esPlaca(v), m = new T3.MeshPhysicalMaterial({ map: tex(pl ? D.caraPlaca(v) : D.caraFicha(v)), roughness: pl ? .18 : .36, clearcoat: pl ? 1 : .3, clearcoatRoughness: pl ? .05 : .2 });
    return matF[v] = pl ? [m, oro()] : [new T3.MeshStandardMaterial({ map: tex(D.cantoFicha(v)), roughness: .45 }), m, m];
  }
  function geometrias() {
    const R = .345, h = .0425, b = .012; // ficha con canto biselado
    geoF = new T3.CylinderGeometry(R, R, .085, 64, 5); const p = geoF.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z); if (r > R - .001 && Math.abs(y) > h - .001) { const k = (R - b) / r; p.setX(i, x * k); p.setZ(i, z * k); } else if (r > R - .001 && Math.abs(y) > .02) p.setY(i, Math.sign(y) * (h - b)); } geoF.computeVertexNormals();
    const s = new T3.Shape(), w = .52, H_ = .345, r = .07; s.moveTo(-w + r, -H_); s.lineTo(w - r, -H_); s.absarc(w - r, -H_ + r, r, -PI / 2, 0); s.lineTo(w, H_ - r); s.absarc(w - r, H_ - r, r, 0, PI / 2); s.lineTo(-w + r, H_); s.absarc(-w + r, H_ - r, r, PI / 2, PI); s.lineTo(-w, -H_ + r); s.absarc(-w + r, -H_ + r, r, PI, PI * 1.5);
    geoP = new T3.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3, curveSegments: 8 }); geoP.rotateX(-PI / 2); geoP.translate(0, -.035, 0); const q = geoP.attributes.position, uv = geoP.attributes.uv; for (let i = 0; i < q.count; i++) uv.setXY(i, (q.getX(i) + w) / (2 * w), (-q.getZ(i) + H_) / (2 * H_));
  }
  const pieza = v => { const m = new T3.Mesh(D.esPlaca(v) ? geoP : geoF, materialFicha(v)); m.castShadow = m.receiveShadow = true; return m; };
  const parte = n => { const r = []; for (const v of VAL) while (n >= v && r.length < 60) { r.push(v); n -= v; } return r; };

  /* ── Cartas ── */
  let matDor, idx, uvD, uvC; const matC = {};
  function baseCarta() { matDor = new T3.MeshStandardMaterial({ map: tex(D.dorso()), roughness: .5, alphaTest: .5, envMapIntensity: .7, shadowSide: T3.DoubleSide }); idx = []; uvD = []; uvC = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { uvD.push(i / NX, j / NY); uvC.push(i / NX, 1 - j / NY); if (i < NX && j < NY) { const a = j * (NX + 1) + i, b = a + 1, c = a + NX + 1, d = c + 1; idx.push(a, b, c, b, d, c); } } }
  function dobla(c, t) { // la carta se enrolla desde el borde cercano hasta quedar boca arriba
    c.t = t; const p = c.p.array, f = t * (CH + PI * RR), sh = (CH + PI * RR) * ss(.35, 1, t), baja = 1 - ss(.78, 1, t); let o = 0;
    for (let j = 0; j <= NY; j++) { const v = j / NY * CH, s = f - v; let y = v, h = 0; if (s > 0) { const a = s / RR; if (a < PI) { y = f - RR * Math.sin(a); h = RR * (1 - Math.cos(a)); } else { y = f + s - PI * RR; h = 2 * RR; } } for (let i = 0; i <= NX; i++) { p[o++] = (i / NX - .5) * CW; p[o++] = h * baja; p[o++] = CH / 2 - (y - sh); } }
    c.p.needsUpdate = true; c.g.computeVertexNormals(); c.g2.attributes.normal = c.g.attributes.normal; sucio = true;
  }
  function nuevaCarta(k) {
    const g = new T3.BufferGeometry(), g2 = new T3.BufferGeometry(), p = new T3.BufferAttribute(new Float32Array((NX + 1) * (NY + 1) * 3), 3); g.setAttribute('position', p); g2.setAttribute('position', p); g.setAttribute('uv', new T3.Float32BufferAttribute(uvD, 2)); g2.setAttribute('uv', new T3.Float32BufferAttribute(uvC, 2)); g.setIndex(idx); g2.setIndex(idx);
    matC[k] = matC[k] || new T3.MeshStandardMaterial({ map: tex(D.caraCarta(k)), roughness: .6, envMapIntensity: .6, alphaTest: .5, side: T3.BackSide });
    const c = { k, g, g2, p, t: 0, o: new T3.Group() }, a = new T3.Mesh(g, matDor), b = new T3.Mesh(g2, matC[k]); a.castShadow = true; a.receiveShadow = b.receiveShadow = true; a.frustumCulled = b.frustumCulled = false; c.o.add(a, b); dobla(c, 0); G.add(c.o); cartas.push(c); return c;
  }
  const quitaCarta = c => { G.remove(c.o); c.g.dispose(); c.g2.dispose(); const i = cartas.indexOf(c); if (i >= 0) cartas.splice(i, 1); sucio = true; };

  /* ── Luz y arranque ── */
  function ambiente() {
    const e = new T3.Scene(), caja = (x, y, z, w, h, d, c, k) => { const m = new T3.Mesh(new T3.BoxGeometry(w, h, d), new T3.MeshBasicMaterial({ color: new T3.Color(c).multiplyScalar(k), side: T3.DoubleSide })); m.position.set(x, y, z); e.add(m); };
    caja(0, 0, 0, 40, 24, 40, '#1c120d', .6); caja(-5, 11, 9, 9, .2, 6, '#ffe6c2', 15); caja(-13, 7, 3, .2, 5, 9, '#ffcf9a', 5); caja(13, 7, 3, .2, 5, 9, '#ffcf9a', 6); caja(0, 3, -17, 18, 1.4, .2, '#ffb070', 5); const p = new T3.PMREMGenerator(ren), t = p.fromScene(e, .03).texture; p.dispose(); return t;
  }
  async function inicia(canvas, img) {
    lz = canvas; placa = img; ren = new T3.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setClearColor(0, 0); ren.toneMapping = T3.LinearToneMapping; ren.toneMappingExposure = .92; ren.shadowMap.enabled = true; ren.shadowMap.type = T3.PCFSoftShadowMap;
    esc = new T3.Scene(); cam = new T3.PerspectiveCamera(64, 1, .5, 80); cam.position.copy(POS); cam.lookAt(MIRA); cam.updateMatrixWorld(); esc.environment = ambiente(); G = new T3.Group(); esc.add(G);
    const sp = new T3.SpotLight('#fff0da', 700, 60, .6, .8, 2); sp.position.set(-4.5, 19, 6.5); sp.target.position.set(0, 0, -1); sp.castShadow = true; sp.shadow.mapSize.set(2048, 2048); sp.shadow.camera.near = 8; sp.shadow.camera.far = 32; sp.shadow.bias = -.0005; sp.shadow.normalBias = .012; sp.shadow.radius = 6; esc.add(sp, sp.target); esc.add(new T3.HemisphereLight('#ffe9cf', '#20120c', .35));
    const pi = new T3.Mesh(new T3.PlaneGeometry(18, 13), new T3.ShadowMaterial({ opacity: .5 })); pi.rotation.x = -PI / 2; pi.position.z = -.7; pi.receiveShadow = true; esc.add(pi);
    geometrias(); await D.cargaFig(); baseCarta();
    hojas = new T3.InstancedMesh(new T3.PlaneGeometry(.13, .19), new T3.MeshStandardMaterial({ color: '#ffd98a', metalness: 1, roughness: .25, side: T3.DoubleSide, emissive: '#5a3b08' }), 130); hojas.visible = false; hojas.frustumCulled = false; esc.add(hojas);
    canvas.addEventListener('webglcontextrestored', () => sucio = true); requestAnimationFrame(bucle);
  }

  /* ── Encuadre: recorta la placa y la cámara igual, así el zoom nunca las desalinea ── */
  const v3 = new T3.Vector3(), uv = (x, y, z) => { cam.clearViewOffset(); cam.aspect = 1; cam.updateProjectionMatrix(); v3.set(x, y, z).project(cam); return [(v3.x + 1) / 2, (1 - v3.y) / 2]; };
  function encuadra() {
    if (!juego || modo || !CAJAS[juego]) return; const P = CAJAS[juego].map(([x, z]) => uv(x, z < -5 ? .4 : 0, z)), u0 = Math.min(...P.map(p => p[0])), u1 = Math.max(...P.map(p => p[0])), a0 = Math.min(...P.map(p => p[1])), a1 = Math.max(...P.map(p => p[1])), alto = H - ins.t - ins.b;
    const Sz = Math.min((W - 10) / (u1 - u0), alto / (a1 - a0)), so = alto - (a1 - a0) * Sz; base = { S: Sz, ox: (u0 + u1) / 2 * Sz - W / 2, oy: a1 * Sz - (H - ins.b) + Math.min(so * .28, 34) }; aplica();
  }
  function aplica() {
    if (!base) return; const k = foco.k, S = base.S * (1 + (foco.m - 1) * k); let ox = (base.ox + W / 2) / base.S * S - W / 2, oy = (base.oy + H / 2) / base.S * S - H / 2; if (k) { const [u, v] = uv(foco.x, 0, foco.z), cy = (ins.t + H - ins.b) / 2; ox += (u * S - W / 2 - ox) * k; oy += (v * S - cy - oy) * k; }
    vista = { S, ox, oy }; cam.setViewOffset(S, S, ox, oy, W, H); cam.updateProjectionMatrix(); placa.style.width = placa.style.height = S + 'px'; placa.style.transform = `translate3d(${-ox}px,${-oy}px,0)`; sucio = true;
  }
  function bucle(t) {
    requestAnimationFrame(bucle); if (!activo) return;
    for (const a of [...tw]) { const k = (t - a.t0) / a.ms; if (k < 0) continue; a.f(a.e(Math.min(1, k))); sucio = true; if (k >= 1) { tw.splice(tw.indexOf(a), 1); a.r(); } }
    if (rot && rot.w) { const n = t; rot.a += rot.w * Math.min(50, n - (rot.t || n)) / 1000; rot.t = n; rot.o.rotation.y = rot.a; if (bola.fija !== null) ponBola(rot.a + bola.fija, RP, .075); sucio = true; } else if (rot) rot.t = 0;
    if (modo) modo.paso(t); else { if (!sucio) return; sucio = false; ren.render(esc, cam); } const cm = modo ? modo.cam : cam;
    for (const e of etiq) { if (modo) v3.copy(modo.punto(e.p)); else v3.set(e.p[0], e.p[1], e.p[2]); v3.project(cm); if (modo) e.el.style.visibility = v3.z < 1 ? '' : 'hidden'; e.el.style.transform = `translate(${((v3.x + 1) / 2 * W).toFixed(1)}px,${((1 - v3.y) / 2 * H).toFixed(1)}px) translate(-50%,-50%)`; }
  }
  const ray = new T3.Raycaster(), pt = new T3.Vector2(), plano = new T3.Plane(new T3.Vector3(0, 1, 0), 0), toque = new T3.Vector3();
  const mundo = (x, y) => { pt.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(pt, cam); return ray.ray.intersectPlane(plano, toque) ? [toque.x, toque.z] : null; };

  /* ── Ruleta ── */
  const RC = [0, -3.35], RO = 1.7586, RP = RO * .715, RPISTA = 2.32 * .905;
  const ponBola = (a, r, y) => bola.o.position.set(RC[0] + r * Math.cos(a), y, RC[1] - r * Math.sin(a));
  function creaRuleta(url) {
    const o = new T3.Group(), pf = [[1.008, .1], [1.008, .15], [.985, .135], [.806, .13], [.80, .145], [.792, .13], [.79, .01], [.625, .02], [.622, .065], [.605, .06], [.5, .1], [.3, .2], [.17, .3], [0, .3]].map(([r, y]) => new T3.Vector2(r * RO, y)), g = new T3.LatheGeometry(pf.reverse(), 148), p = g.attributes.position, u = g.attributes.uv, e = 2 * RO * 1.014; for (let i = 0; i < p.count; i++) u.setXY(i, .5 + p.getX(i) / e, .5 - p.getZ(i) / e);
    const m = new T3.MeshStandardMaterial({ color: '#ffffff', roughness: .28, metalness: .1, side: T3.DoubleSide, envMapIntensity: .7 }); new T3.TextureLoader().load(url, t => { t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.needsUpdate = true; sucio = true; }); const a = new T3.Mesh(g, m); a.receiveShadow = true; o.add(a);
    const O = oro(), tq = new T3.Mesh(new T3.LatheGeometry([[.2, .27], [.19, .33], [.12, .36], [.09, .42], [.1, .5], [.06, .56], [.045, .66], [.07, .72], [.05, .8], [0, .83]].map(([r, y]) => new T3.Vector2(r * RO, y)), 48), O); tq.castShadow = true; o.add(tq);
    for (let i = 0; i < 4; i++) { const A = i * PI / 2 + PI / 4, b = new T3.Mesh(new T3.CylinderGeometry(.022, .03, RO * .3, 14), O); b.rotation.z = -PI / 2; b.position.x = RO * .15; const s = new T3.Mesh(new T3.SphereGeometry(.07, 20, 14), O); s.position.x = RO * .31; const w = new T3.Group(); w.add(b, s); w.position.y = .47; w.rotation.y = A; b.castShadow = s.castShadow = true; o.add(w); }
    const sg = new T3.InstancedMesh(new T3.BoxGeometry(.31, .13, .018), O, 37), q = new T3.Object3D(); for (let i = 0; i < 37; i++) { const A = PI / 2 - (i - .5) / 37 * 2 * PI; q.position.set(RO * .71 * Math.cos(A), .07, -RO * .71 * Math.sin(A)); q.rotation.y = A; q.updateMatrix(); sg.setMatrixAt(i, q.matrix); } o.add(sg);
    o.position.set(RC[0], .01, RC[1]); const bo = new T3.Mesh(new T3.SphereGeometry(.085, 28, 20), new T3.MeshPhysicalMaterial({ color: '#fffaf0', roughness: .12, clearcoat: 1 })); bo.castShadow = true; rot = { o, a: 0, w: 0 }; bola = { o: bo, fija: 0 }; fijos.ruleta = [o, bo];
  }

  /* ── Dados ── */
  function creaDados() {
    const g = new T3.BoxGeometry(LADO, LADO, LADO, 9, 9, 9), p = g.attributes.position, r = .055, h = LADO / 2 - r, n = g.attributes.normal, a = new T3.Vector3(), c = new T3.Vector3(); for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); c.set(Math.max(-h, Math.min(h, a.x)), Math.max(-h, Math.min(h, a.y)), Math.max(-h, Math.min(h, a.z))); a.sub(c); if (a.lengthSq() > 1e-9) { a.normalize(); n.setXYZ(i, a.x, a.y, a.z); a.multiplyScalar(r).add(c); p.setXYZ(i, a.x, a.y, a.z); } }
    const PT = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [-1, 1], [1, -1], [1, 1]], 5: [[-1, -1], [-1, 1], [1, -1], [1, 1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
    const cara = k => { const c = D.lienzo(256, 256), x = c.getContext('2d'), q = x.createRadialGradient(100, 80, 10, 128, 128, 200); q.addColorStop(0, '#d3142b'); q.addColorStop(.6, '#a30a1d'); q.addColorStop(1, '#6d0410'); x.fillStyle = q; x.fillRect(0, 0, 256, 256); for (const [a, b] of PT[k]) { const X = 128 + a * 64, Y = 128 + b * 64; x.fillStyle = '#5a020c'; x.beginPath(); x.arc(X, Y + 1.5, 27, 0, 7); x.fill(); const w = x.createRadialGradient(X - 5, Y - 6, 2, X, Y, 25); w.addColorStop(0, '#fff'); w.addColorStop(1, '#e4dcd2'); x.fillStyle = w; x.beginPath(); x.arc(X, Y, 24.5, 0, 7); x.fill(); } return tex(c); };
    // orden de caras en BoxGeometry: +x −x +y −y +z −z. Opuestas suman 7
    const N = [3, 4, 6, 1, 2, 5], ms = N.map(k => new T3.MeshPhysicalMaterial({ map: cara(k), roughness: .08, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 1.3 })); const hz = () => { const o = new T3.Group(), m = new T3.Mesh(g, ms); m.castShadow = true; o.add(m); return { o, m }; }; dados = { d: [hz(), hz()], N }; fijos.dados = dados.d.map(x => x.o); dados.d.forEach((x, i) => { x.o.position.set(-.4 + i * .8, LADO / 2, -3.4 + i * .3); x.o.rotation.y = .4 + i; });
  }
  const EJ = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => new T3.Vector3(...v));
  const disco = (txt, a, b) => { const c = D.lienzo(256, 256), g = c.getContext('2d'); g.fillStyle = a; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.strokeStyle = b; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke(); g.fillStyle = b; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${txt.length > 3 ? 62 : 92}px Figtree,sans-serif`; g.fillText(txt, 128, 134); const m = new T3.MeshPhysicalMaterial({ map: tex(c), roughness: .25, clearcoat: 1 }), e = new T3.MeshStandardMaterial({ color: a, roughness: .3 }), o = new T3.Mesh(new T3.CylinderGeometry(.36, .36, .1, 48), [e, m, e]); o.castShadow = true; return o; };

  const api = {
    get ren() { return ren; }, cartas: () => [...cartas], modo(m) { modo = m; if (m) { m.raiz.add(G); ren.toneMapping = T3.ACESFilmicToneMapping; ren.toneMappingExposure = 1.02; placa.style.visibility = 'hidden'; } else { esc.add(G); ren.toneMapping = T3.LinearToneMapping; ren.toneMappingExposure = .92; placa.style.visibility = ''; } sucio = true; },
    inicia, anim, parte, quieto, uv, mundo, dobla, disco, RC,
    talla(w, h, t, b) { if (!ren) return; W = w; H = h; ins = { t, b }; if (modo) return modo.talla(w, h, ins); ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setSize(w, h, false); encuadra(); }, tempo(v) { vel = v; }, pinta() { sucio = true; }, activa(v) { activo = v; sucio = true; }, get vel() { return vel; },
    mesa(j, extra) { // cambia de mesa: limpia objetos y carga la placa
      tw = []; for (const c of [...cartas]) quitaCarta(c); G.clear(); pilas = {}; etiq.clear(); luces = {}; foco.k = 0; juego = j; zonas = D.ZONAS[j] || {};
      if (j === 'ruleta') { if (!fijos.ruleta) creaRuleta('img/rotor.webp'); G.add(...fijos.ruleta); bola.fija = PI / 2; ponBola(bola.fija, RP, .075); } if (j === 'dados') { if (!fijos.dados) creaDados(); G.add(...fijos.dados); }
      encuadra(); sucio = true;
    },
    etiqueta(el, p) { const e = { el, p }; etiq.add(e); sucio = true; return e; }, suelta(e) { etiq.delete(e); },
    zona(x, z) { for (const k in zonas) { const [a, b, c, d] = zonas[k]; if (x >= a && x <= b && z >= c && z <= d) return k; } return null; },
    cartaEn(x, z) { return cartas.find(c => { const r = c.giro ? [CH / 2, CW / 2] : [CW / 2, CH / 2]; return c.t < 1 && Math.abs(x - c.o.position.x) < r[0] + .08 && Math.abs(z - c.o.position.z) < r[1] + .12; }) || null; },
    ilumina(ids, modo = 'gana') { // resalta casillas; [] apaga
      for (const k in luces) { G.remove(luces[k].o); } luces = {}; for (const k of ids) { const z = zonas[k]; if (!z) continue; const [a, b, c0, c1] = z, w = b - a, h = c1 - c0, red = juego === 'blackjack', s = new T3.Shape(), o = new T3.Group(); if (red) s.absarc(0, 0, (k === 'P' ? 1.04 : .8), 0, 7); else { s.moveTo(-w / 2 - .04, -h / 2 - .04); s.lineTo(w / 2 + .04, -h / 2 - .04); s.lineTo(w / 2 + .04, h / 2 + .04); s.lineTo(-w / 2 - .04, h / 2 + .04); } const hh = new T3.Path(); if (red) hh.absarc(0, 0, (k === 'P' ? .97 : .73), 0, 7); else { hh.moveTo(-w / 2 + .035, -h / 2 + .035); hh.lineTo(w / 2 - .035, -h / 2 + .035); hh.lineTo(w / 2 - .035, h / 2 - .035); hh.lineTo(-w / 2 + .035, h / 2 - .035); } s.holes.push(hh); const m1 = new T3.MeshBasicMaterial({ color: '#fff0c0', transparent: true, toneMapped: false, opacity: modo === 'gana' ? 1 : .5 }), m2 = new T3.MeshBasicMaterial({ color: '#ffe9b0', transparent: true, blending: T3.AdditiveBlending, depthWrite: false, opacity: modo === 'gana' ? .2 : .14 }); const A = new T3.Mesh(new T3.ShapeGeometry(s, 24), m1); o.add(A); if (!red) o.add(new T3.Mesh(new T3.PlaneGeometry(w, h), m2)); o.rotation.x = -PI / 2; o.position.set((a + b) / 2, .014, (c0 + c1) / 2); G.add(o); luces[k] = { o, m1, m2 }; } if (modo === 'gana' && ids.length) { const l = luces; anim(2200, t => { for (const k in l) { const c = Math.cos(t * PI * 8); l[k].m1.opacity = .55 + .45 * c; l[k].m2.opacity = .13 + .1 * c; } }, t => t); } sucio = true;
    },
    foco(x, z, m, ms = 700) { const a = { ...foco }; if (!foco.k) Object.assign(a, { x, z, m }); return anim(ms, t => { foco.x = a.x + (x - a.x) * t; foco.z = a.z + (z - a.z) * t; foco.m = a.m + (m - a.m) * t; foco.k = a.k + (1 - a.k) * t; aplica(); }); },
    fuera(ms = 700) { const k0 = foco.k; return k0 ? anim(ms, t => { foco.k = k0 * (1 - t); aplica(); }) : Promise.resolve(); },
    // Cartas: sale del zapato (o de un punto) y cae en [x, z, giro]
    async reparte(k, [x, z, a = 0], { esc: e = 1, de = [3.35, -4.35], ms = 430, i = 0, de3, r0, ya } = {}) { const c = nuevaCarta(k); if (ya) ya(c); c.giro = Math.abs(a) > 1; c.o.scale.setScalar(e);
      if (de3) { // sale de la mano girando, toca el paño a media carrera y se desliza hasta frenar
        const [x0, y0, z0] = de3, v = (Math.random() - .5) * .14, y1 = .014 + i * .006, dir = x < x0 ? 1 : -1, r1 = a + v; let g0 = (r0 ?? r1) + PI / 2; g0 = r1 + ((g0 - r1) % PI); const lar = Math.hypot(x - x0, z - z0), gi = dir * PI * (lar > 14 ? 4 : lar > 6 ? 2 : 0), e0 = .626 / e, cae = .56; c.o.position.set(x0, y0, z0); c.o.rotation.set(0, g0, 0); c.o.scale.setScalar(e * e0);
        await anim(ms, t => { const s = 1 - (1 - t) ** 2.1, q = Math.min(1, t / cae), h = 1 - q * q, w = 1 - (1 - t) ** 2.6; c.o.position.set(x0 + (x - x0) * s, y1 + (y0 - y1) * h + (t > cae ? Math.sin((t - cae) / (1 - cae) * PI) * .05 : 0), z0 + (z - z0) * s); c.o.rotation.set(Math.sin(t * 15) * .07 * (1 - q), g0 + (r1 + gi - g0) * w, Math.cos(t * 13) * .09 * (1 - q)); c.o.scale.setScalar(e * (e0 + (1 - e0) * Math.min(1, t * 1.5))); }, t => t); c.o.position.set(x, y1, z); c.o.rotation.set(0, r1, 0); return c; } await anim(ms, t => { c.o.position.set(de[0] + (x - de[0]) * t, .014 + i * .006 + Math.sin(t * PI) * .32, de[1] + (z - de[1]) * t); c.o.rotation.y = -.42 + (a + .42) * t - Math.sin(t * PI) * .5; }, salida); return c; },
    voltea(c, ms = 620) { const a = c.t; if (a >= 1) return Promise.resolve(); const f = t => dobla(c, a + (1 - a) * t); return ms > 1200 ? anim(ms, f, t => t < .55 ? suave(t / .55) * .3 : .3 + suave((t - .55) / .45) * .7) : anim(ms * (1 - a * .6), f); },
    mueve(c, [x, z, a], { ms = 300, esc: e, i } = {}) { const p = c.o.position.clone(), r0 = c.o.rotation.y, s0 = c.o.scale.x, y1 = i === undefined ? p.y : .014 + i * .006; return anim(ms, t => { c.o.position.set(p.x + (x - p.x) * t, p.y + (y1 - p.y) * t + Math.sin(t * PI) * .04, p.z + (z - p.z) * t); if (a !== undefined) c.o.rotation.y = r0 + (a - r0) * t; if (e) c.o.scale.setScalar(s0 + (e - s0) * t); }); },
    async recoge(cs = [...cartas], a = [-4.4, -4.4]) { if (!cs.length) return; const d = cs.map(c => [c.o.position.x, c.o.position.z]); await anim(420, t => cs.forEach((c, i) => c.o.position.set(d[i][0] + (a[0] - d[i][0]) * t, .02 + Math.sin(t * PI) * .16 + i * .012, d[i][1] + (a[1] - d[i][1]) * t))); cs.forEach(quitaCarta); },
    quitaCarta, lugar: c => [c.o.position.x, c.o.position.z], atenua(c, v) { c.o.children.forEach(m => { m.material = m.material.clone(); m.material.color.setScalar(v); }); sucio = true; },
    pila(clave, x, z, n, { max = 9, junta = false, esc: e = 1 } = {}) { let g = pilas[clave]; if (!g) { g = pilas[clave] = new T3.Group(); G.add(g); } g.clear(); if (!n) { sucio = true; return; } g.position.set(x, 0, z); g.scale.setScalar(e); const v = parte(n), P = v.filter(D.esPlaca).slice(0, 10), F = v.filter(q => !D.esPlaca(q)).slice(0, max), dos = P.length && F.length && !junta; let y = .01; P.forEach((p, i) => { const m = pieza(p); m.position.set((dos ? -.5 : 0) + Math.sin(i * 2.3) * .015, y + .047, Math.cos(i * 1.7) * .012); m.rotation.y = Math.sin(i * 5.1) * .06; y += .096; g.add(m); }); if (dos) y = .01; F.forEach((p, i) => { const m = pieza(p); m.position.set((dos ? .55 : 0) + Math.sin(i * 1.9 + x) * .014, y + .043, Math.cos(i * 2.9 + z) * .014); m.rotation.y = i * 1.3 + x; y += .087; g.add(m); }); sucio = true; },
    async vuela(p0, p1, n, ret = 0, tope = 7) { const vs = Array.isArray(n) ? n : parte(n).slice(0, tope); if (quieto) return; await Promise.all(vs.map((v, i) => { const m = pieza(v), r = Math.random() * 3, dx = (Math.random() - .5) * .25, pl = D.esPlaca(v); m.visible = false; G.add(m); return anim(460, t => { m.visible = true; m.position.set(p0[0] + (p1[0] - p0[0]) * t + dx * (1 - t), .06 + i * .05 + Math.sin(t * PI) * 1.2, p0[1] + (p1[1] - p0[1]) * t); m.rotation.set(0, r + t * (pl ? -r : 5), 0); }, suave, ret + i * 60).then(() => { G.remove(m); sucio = true; }); })); },
    pon(o, x, y, z) { if (o.parent !== G) G.add(o); o.position.set(x, y, z); sucio = true; }, saca(o) { G.remove(o); sucio = true; }, desliza(o, x, z, ms = 500) { const p = o.position.clone(); return anim(ms, t => o.position.set(p.x + (x - p.x) * t, p.y, p.z + (z - p.z) * t)); },
    confeti() { if (quieto) return; const q = new T3.Object3D(), d = Array.from({ length: 130 }, () => [(Math.random() - .5) * 9, 5 + Math.random() * 4, -5 + Math.random() * 9, Math.random() * 6, 2 + Math.random() * 6, .8 + Math.random() * .7]); hojas.visible = true; anim(3600 / vel, t => { d.forEach((p, i) => { q.position.set(p[0] + Math.sin(t * p[4] + p[3]) * .5, Math.max(.03, p[1] - t * 11 * p[5]), p[2]); const s = q.position.y <= .03; q.rotation.set(s ? PI / 2 : t * p[4] * 3 + p[3], s ? 0 : t * p[4] * 2, p[3]); q.scale.setScalar(1 - ss(.82, 1, t)); q.updateMatrix(); hojas.setMatrixAt(i, q.matrix); }); hojas.instanceMatrix.needsUpdate = true; }, t => t).then(() => { hojas.visible = false; sucio = true; }); },
    // Ruleta: gira y cae en la casilla i de la rueda
    async giraRuleta(i, ms = 6800) { const of = PI / 2 - i / 37 * 2 * PI; if (quieto) { bola.fija = of; ponBola(rot.a + of, RP, .075); sucio = true; return; } rot.w = .9; rot.t = 0; bola.fija = null; const a0 = rot.a, T = ms * vel / 1000, fin = a0 + .9 * T + of, vueltas = 9 * 2 * PI + Math.random(); await anim(ms, t => { const k = 1 - (1 - t) ** 1.75, a = fin - .0 - vueltas * (1 - k) * 1, cae = ss(.70, .97, t), bote = t > .74 ? Math.abs(Math.sin((t - .74) * 38)) * (1 - ss(.74, 1, t)) * .16 : 0; ponBola(a + (t > .74 && t < .97 ? Math.sin(t * 60) * .05 * (1 - ss(.74, .97, t)) : 0), RPISTA + (RP - RPISTA) * cae, .37 - .295 * cae + bote); }, t => t); bola.fija = of; anim(3000, t => { rot.w = .9 - .72 * t; }); },
    paraRuleta() { if (rot) rot.w = 0; },
    // Dados: reproduce un tiro simulado con física y acomoda las caras para que salga a, b
    async tiraDados(tiro, vals, golpe) { const { d, N } = dados, n = tiro.f.length / 14, q = new T3.Quaternion(), q2 = new T3.Quaternion(); d.forEach((x, i) => { const de = EJ[N.indexOf(vals[i])], a = EJ[tiro.top[i]], r = new T3.Quaternion(); if (de.dot(a) < -.5) r.setFromAxisAngle(Math.abs(de.y) > .5 ? EJ[0] : EJ[2], PI); else r.setFromUnitVectors(de, a); r.premultiply(new T3.Quaternion().setFromAxisAngle(a, Math.floor(Math.random() * 4) * PI / 2)); x.m.quaternion.copy(r); }); let gi = 0; await anim(n * 16.7, t => { const f = t * (n - 1), k = Math.min(n - 2, Math.floor(f)), u = f - k; while (gi < tiro.g.length && tiro.g[gi] <= k) { golpe && golpe(gi); gi++; } d.forEach((x, i) => { const a = k * 14 + i * 7, b = a + 14, F = tiro.f; x.o.position.set(F[a] + (F[b] - F[a]) * u, F[a + 1] + (F[b + 1] - F[a + 1]) * u, F[a + 2] + (F[b + 2] - F[a + 2]) * u); q.set(F[a + 3], F[a + 4], F[a + 5], F[a + 6]).normalize(); q2.set(F[b + 3], F[b + 4], F[b + 5], F[b + 6]).normalize(); x.o.quaternion.copy(q.slerp(q2, u)); }); }, t => t); },
  };
  return api;
})();
