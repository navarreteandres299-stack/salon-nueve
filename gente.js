// Personas 3D de las salas de competencia. Modelos: Microsoft Rocketbox (licencia MIT), convertidos a un formato compacto.
const Gente = (() => {
  const T3 = THREE, PI = Math.PI, V = (x, y, z) => new T3.Vector3(x, y, z), Q = () => new T3.Quaternion();
  const SEXO = { val: 'f', dama: 'f', rey: 'f', torre: 'm', alfil: 'm', peon: 'm' }, datos = {}, anims = {};
  const url = f => 'gente/' + f, trae = (f, t) => fetch(url(f)).then(r => { if (!r.ok) throw Error(f); return r[t](); });
  const CL = new T3.TextureLoader(), tex = (f, srgb) => new Promise(r => CL.load(url(f), t => { if (srgb) t.colorSpace = T3.SRGBColorSpace; t.anisotropy = 4; r(t); }, 0, () => r(null)));
  const anim = g => anims[g] = anims[g] || Promise.all([trae(`anim_${g}.json`, 'json'), trae(`anim_${g}.bin`, 'arrayBuffer')]).then(([h, b]) => { const n = h.huesos.length; for (const k in h.clips) { const [o, f, d] = h.clips[k]; h.clips[k] = { n: f, d, q: new Int16Array(b, o, f * n * 4), r: new Float32Array(b.slice(Math.ceil((o + f * n * 8) / 4) * 4, Math.ceil((o + f * n * 8) / 4) * 4 + f * 28)) }; } return h; });
  function piel(m, k) { // la luz entra un poco en la piel: suaviza la sombra hacia rojo
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_pars_fragment>', T3.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );', 'reflectedLight.directDiffuse += suave * BRDF_Lambert( material.diffuseColor );').replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );\n\tvec3 irradiance = dotNL * directLight.color;', `float crudo = dot( geometryNormal, directLight.direction ), dotNL = saturate( crudo );\n\tvec3 irradiance = dotNL * directLight.color;\n\tvec3 suave = saturate( ( vec3( crudo ) + vec3( .34, .13, .08 ) * ${k.toFixed(2)} ) / ( 1. + vec3( .34, .13, .08 ) * ${k.toFixed(2)} ) ) * directLight.color;`)); }; return m;
  }
  async function carga(k) {
    if (datos[k]) return datos[k];
    return datos[k] = (async () => {
      const [h, b, a] = await Promise.all([trae(k + '.json', 'json'), trae(k + '.bin', 'arrayBuffer'), anim(SEXO[k])]), n = h.n, [o0, o1, o2, o3, o4, o5] = h.off, g = new T3.BufferGeometry(), p16 = new Uint16Array(b, o0, n * 3), pos = new Float32Array(n * 3), u16 = new Uint16Array(b, o2, n * 2), uv = new Float32Array(n * 2);
      for (let i = 0; i < n * 3; i++) pos[i] = h.c[i % 3] + p16[i] / 65535 * h.e[i % 3]; for (let i = 0; i < n * 2; i++) uv[i] = h.u[i % 2] + u16[i] / 65535 * h.u[2 + i % 2];
      g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('normal', new T3.BufferAttribute(new Int8Array(b, o1, n * 3), 3, true)); g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); g.setAttribute('skinIndex', new T3.BufferAttribute(new Uint8Array(b, o3, n * 4), 4)); g.setAttribute('skinWeight', new T3.BufferAttribute(new Uint8Array(b, o4, n * 4), 4, true)); g.setIndex(new T3.BufferAttribute(new Uint16Array(b, o5), 1));
      let ini = 0; const mats = await Promise.all(h.mats.map(async ([t, c], i) => {
        g.addGroup(ini, c, i); ini += c;
        if (/head/.test(t)) { const [m, nm] = await Promise.all([tex(k + '-c.webp', 1), tex(k + '-cn.webp')]); return piel(new T3.MeshStandardMaterial({ map: m, normalMap: nm, roughness: .56, envMapIntensity: .85 }), 1); }
        if (/glass/.test(t)) return new T3.MeshPhysicalMaterial({ map: await tex(k + '-lentes.webp', 1), transparent: true, roughness: .08, metalness: .2, depthWrite: false, side: T3.DoubleSide });
        if (/opacity/.test(t)) return new T3.MeshStandardMaterial({ map: await tex(k + '-pelo.webp', 1), transparent: true, alphaTest: .04, depthWrite: false, side: T3.DoubleSide, roughness: .6, envMapIntensity: .7 });
        const [m, nm] = await Promise.all([tex(k + '-r.webp', 1), tex(k + '-rn.webp')]); return piel(new T3.MeshStandardMaterial({ map: m, normalMap: nm, roughness: .8, envMapIntensity: .8 }), .35);
      }));
      // el pelo va aparte: no recibe sombra, para que no salgan manchas entre los mechones
      const ip = h.mats.findIndex(x => /opacity/.test(x[0])); let gp = null; if (ip >= 0) { const gr = g.groups[ip]; gp = new T3.BufferGeometry(); for (const n in g.attributes) gp.setAttribute(n, g.attributes[n]); gp.setIndex(new T3.BufferAttribute(new Uint16Array(b, o5 + gr.start * 2, gr.count), 1)); g.groups.splice(ip, 1); }
      return { h, g, mats, a, gp, pelo: mats[ip] };
    })();
  }
  // Blender (x al frente, y izquierda, z arriba, cm) → escena
  const ARR = new Set(['Spine1', 'Spine2', 'Neck', 'Head']), brazo = n => /Clavicle|UpperArm|Forearm|Hand|Finger/.test(n), MUNDO = new T3.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
  const t1 = V(), t2 = V(), t3 = V(), t4 = V(), q1 = Q(), q2 = Q(), q3 = Q(), m1 = new T3.Matrix4(), m2 = new T3.Matrix4();
  class Persona {
    constructor(k, d, pie) {
      this.k = k; this.d = d; this.o = new T3.Group(); this.raiz = new T3.Group(); this.raiz.matrixAutoUpdate = false; this.o.add(this.raiz); this.b = {}; this.base = {};
      const H = d.h.huesos, inv = H.map(h => new T3.Matrix4().set(...h[2], 0, 0, 0, 1)), hs = H.map((h, i) => { const b = new T3.Bone(); b.name = h[0]; const m = h[1] < 0 ? inv[i].clone() : inv[h[1]].clone().invert().multiply(inv[i]); m.decompose(b.position, b.quaternion, b.scale); b.scale.set(1, 1, 1); this.b[h[0]] = b; this.base[h[0]] = b.quaternion.clone(); return b; });
      H.forEach((h, i) => (h[1] < 0 ? this.raiz : hs[h[1]]).add(hs[i])); const s = new T3.SkinnedMesh(d.g, d.mats); s.bind(new T3.Skeleton(hs, inv.map(m => m.clone().invert())), new T3.Matrix4()); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; this.raiz.add(s); this.malla = s; if (d.gp) { const z = new T3.SkinnedMesh(d.gp, d.pelo); z.bind(s.skeleton, new T3.Matrix4()); z.castShadow = false; z.frustumCulled = false; this.raiz.add(z); this.cabello = z; }
      this.hu = d.a.huesos.map(n => this.b[n]); this.pie = pie; this.reposo = pie ? ['pie'] : ['idle1', 'idle2', 'relax', 'resp', 'espera'].concat(k === 'alfil' ? ['nervios', 'nervios'] : []); this.cap = [{ c: una(this.reposo), t: Math.random() * 9, p: 1 }]; this.gesto = null; this.pg = 0; this.mirada = null; this.mk = 0; this.dir = V(0, 0, 1); this.boca = 0; this.parp = 1 + Math.random() * 3; this.ik = { R: { k: 0, p: V() }, L: { k: 0, p: V() } }; this.ojos = 0;
    }
    pon(x, z, ang) { this.o.position.set(x, 0, z); this.o.rotation.y = ang; return this; }
    haz(c) { if (this.d.a.clips[c]) this.gesto = { c, t: 0, arr: !/^(idle|relax|resp|espera|mira|hombros|piensa|cara|cabeza|nervios|pie|trabaja)/.test(c) }; } // gesto suelto; los de pie solo mueven el torso
    muestra(c, t, dest, peso, filtro) { const C = this.d.a.clips[c], N = this.hu.length, f = Math.min(C.n - 1.001, Math.max(0, t * this.d.a.fps)), i = f | 0, u = f - i, q = C.q, a = i * N * 4, b = a + N * 4; for (let j = 0; j < N; j++) { const h = this.hu[j]; if (!h || filtro && !filtro(h.name)) continue; const o = j * 4; q1.set(q[a + o], q[a + o + 1], q[a + o + 2], q[a + o + 3]); q2.set(q[b + o], q[b + o + 1], q[b + o + 2], q[b + o + 3]); q1.normalize().slerp(q2.normalize(), u); if (peso >= 1) h.quaternion.copy(q1); else h.quaternion.slerp(q1, peso); } }
    actualiza(dt, cam) {
      const A = this.d.a.clips, cap = this.cap, u = cap[cap.length - 1]; for (const c of cap) c.t += dt; const lar = (A[u.c].n - 1) / this.d.a.fps; if (u.t > lar - .8) cap.push({ c: una(this.reposo), t: 0, p: 0 }); for (let i = 1; i < cap.length; i++) cap[i].p = Math.min(1, cap[i].p + dt / .8); if (cap.length > 1 && cap[1].p >= 1) cap.shift();
      cap.forEach((c, i) => this.muestra(c.c, c.t, 0, i ? c.p * c.p * (3 - 2 * c.p) : 1));
      const g = this.gesto; if (g) { g.t += dt; const L = Math.min(g.arr ? 3.4 : 5.5, (A[g.c].n - 1) / this.d.a.fps), p = Math.min(1, g.t / .4, Math.max(0, (L - g.t) / .5)); this.muestra(g.c, g.t, 0, Math.max(0, p), g.arr ? n => brazo(n) || ARR.has(n) : null); if (g.t >= L) this.gesto = null; }
      const c0 = A[cap[0].c], r = c0.r; m1.compose(t1.set(0, 0, r[2] * (this.alto || 1)), q1.set(r[3], r[4], r[5], r[6]), t2.set(.01, .01, .01)); this.raiz.matrix.multiplyMatrices(MUNDO, m1); this.raiz.matrixWorldNeedsUpdate = true; this.o.updateMatrixWorld(true);
      if (this.cuerpo) this.cuerpo(dt); this.mira(dt); if (this.manos) this.manos(dt); else for (const l of ['R', 'L']) this.alcanza(l, dt); this.cara(dt); // la cabeza va antes: en este esqueleto los hombros cuelgan del cuello
    }
    // Brazo: hombro-codo-mano hacia un punto del mundo
    alcanza(l, dt) { const I = this.ik[l], k = I.k * I.k * (3 - 2 * I.k); if (I.quiere) I.k = Math.min(1, I.k + dt / .32); else I.k = Math.max(0, I.k - dt / .42); if (!k) return; const A = this.b[l + ' UpperArm'], B = this.b[l + ' Forearm'], C = this.b[l + ' Hand'], qa = A.quaternion.clone(), qb = B.quaternion.clone(), qc = C.quaternion.clone(); I.v = I.v || I.p.clone(); I.v.lerp(I.p, Math.min(1, dt * 9));
      for (let n = 0; n < 7; n++) { for (const H of [B, A]) { H.getWorldPosition(t1); C.getWorldPosition(t2).sub(t1).normalize(); t3.copy(I.v).sub(t1).normalize(); q1.setFromUnitVectors(t2, t3); if (H === B) { H.getWorldQuaternion(q2); q1.multiply(q2); H.parent.getWorldQuaternion(q3).invert(); H.quaternion.copy(q3.multiply(q1)); } else { H.getWorldQuaternion(q2); q1.multiply(q2); H.parent.getWorldQuaternion(q3).invert(); H.quaternion.copy(q3.multiply(q1)); } H.updateMatrixWorld(true); } }
      A.quaternion.slerpQuaternions(qa, A.quaternion.clone(), k); B.quaternion.slerpQuaternions(qb, B.quaternion.clone(), k); A.updateMatrixWorld(true); }
    toma(l, p) { const I = this.ik[l]; I.quiere = true; if (!I.k && !I.v) I.v = this.b[l + ' Hand'].getWorldPosition(V()); I.p.copy(p); if (!I.k) I.v.copy(this.b[l + ' Hand'].getWorldPosition(t1)); }
    suelta(l) { this.ik[l].quiere = false; }
    mira(dt) { // cuello y cabeza voltean hacia lo que importa, con límite humano
      const H = this.b.Head, N = this.b.Neck, F = this.o.rotation.y; H.getWorldPosition(t1); const quiere = this.mirada; this.mk += ((quiere ? 1 : 0) - this.mk) * Math.min(1, dt * 3); if (quiere) { t2.copy(quiere).sub(t1); this.meta = this.meta || [0, 0]; let y = Math.atan2(t2.x, t2.z) - F; y = Math.atan2(Math.sin(y), Math.cos(y)); const p = Math.atan2(-t2.y, Math.hypot(t2.x, t2.z)); this.meta = [Math.max(-1.15, Math.min(1.15, y)), Math.max(-.3, Math.min(.62, p))]; } if (!this.meta || this.mk < .01) return; this.act = this.act || [0, 0]; const v = Math.min(1, dt * 4.2); this.act[0] += (this.meta[0] - this.act[0]) * v; this.act[1] += (this.meta[1] - this.act[1]) * v;
      // dirección actual de la cara en el mundo (x del hueso de la base = frente)
      const Y = this.act[0] + F, P = this.act[1]; t3.set(Math.sin(Y) * Math.cos(P), -Math.sin(P), Math.cos(Y) * Math.cos(P)); H.getWorldQuaternion(q2); t4.copy(this.frente()).applyQuaternion(q2); q1.setFromUnitVectors(t4, t3); q3.identity().slerp(q1, .4 * this.mk); this.giraMundo(N, q3); N.updateMatrixWorld(true); H.getWorldQuaternion(q2); t4.copy(this.frente()).applyQuaternion(q2); q1.setFromUnitVectors(t4, t3); q3.identity().slerp(q1, .9 * this.mk); this.giraMundo(H, q3); H.updateMatrixWorld(true);
    }
    frente() { if (!this.fr) { q3.setFromRotationMatrix(m2.set(...this.d.h.huesos.find(h => h[0] === 'Head')[2], 0, 0, 0, 1)).invert(); this.fr = V(1, 0, 0).applyQuaternion(q3); this.lat = V(0, 1, 0).applyQuaternion(q3); } return this.fr; }
    giraMundo(h, q) { const w = h.getWorldQuaternion(new T3.Quaternion()), p = h.parent.getWorldQuaternion(new T3.Quaternion()).invert(); h.quaternion.copy(p.multiply(q.clone().multiply(w))); }
    gira(n, a) { const h = this.b[n]; if (!h) return; this.frente(); q1.setFromAxisAngle(this.lat, a); h.quaternion.copy(q1).multiply(this.base[n]); }
    cara(dt) {
      this.parp -= dt; let c = 0; if (this.parp < .16) c = Math.sin(Math.max(0, .16 - this.parp) / .16 * PI) ; if (this.parp < 0) this.parp = 1.6 + Math.random() * 4; for (const l of ['R', 'L']) { this.gira(l + 'EyeBlinkTop', .1 + c * .32); }
      this.bs = (this.bs || 0) + ((this.boca || 0) - (this.bs || 0)) * Math.min(1, dt * 22); this.gira('MJaw', this.bs * .13);
    }
    cabeza(v = V()) { return this.b.Head.getWorldPosition(v); }
  }
  return { carga, async crea(k, pie) { return new Persona(k, await carga(k), pie); }, SEXO };
})();
