// Motor de Salón Nueve VIP: reglas de punto y banca, pagos y probabilidades exactas.
// Carta = 0..51 → rango = c % 13 (0 = As … 12 = K), palo = floor(c / 13) (0♠ 1♥ 2♦ 3♣)
const Motor = (() => {
  const rank = c => c % 13, suit = c => (c / 13) | 0;
  const val = c => (c % 13) >= 9 ? 0 : (c % 13) + 1;
  const total = h => h.reduce((s, c) => s + val(c), 0) % 10;

  // Entero uniforme en [0, n) sin sesgo de módulo
  function azar(n) {
    const lim = Math.floor(4294967296 / n) * n, a = new Uint32Array(1);
    do crypto.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  function zapato(mazos = 8) {
    const z = Array.from({ length: 52 * mazos }, (_, i) => i % 52);
    for (let i = z.length - 1; i > 0; i--) { const j = azar(i + 1); [z[i], z[j]] = [z[j], z[i]]; }
    return z;
  }
  // ¿Pide la banca? t = total de la banca, v = valor de la 3.ª carta del jugador (null si se plantó)
  function bancaPide(t, v) {
    if (v === null) return t <= 5;
    if (t <= 2) return true;
    if (t === 3) return v !== 8;
    if (t === 4) return v >= 2 && v <= 7;
    if (t === 5) return v >= 4 && v <= 7;
    if (t === 6) return v === 6 || v === 7;
    return false;
  }
  function mano(saca) {
    const p = [], b = [];
    p.push(saca()); b.push(saca()); p.push(saca()); b.push(saca());
    const natural = total(p) >= 8 || total(b) >= 8;
    if (!natural) {
      let v = null;
      if (total(p) <= 5) { const c = saca(); p.push(c); v = val(c); }
      if (bancaPide(total(b), v)) b.push(saca());
    }
    const pt = total(p), bt = total(b);
    return { p, b, pt, bt, natural, gana: pt > bt ? 'J' : bt > pt ? 'B' : 'E',
      parJ: rank(p[0]) === rank(p[1]), parB: rank(b[0]) === rank(b[1]) };
  }
  // Pago "a 1" de cada apuesta: null = pierde, 0 = se devuelve
  const PAGO = { J: 1, B: 0.95, E: 8, PJ: 11, PB: 11, N2: 1, N3: 8, M: 2 };
  function multiplo(id, m) {
    const g = m.gana, n = g === 'J' ? m.p : m.b;
    switch (id) {
      case 'J': return g === 'E' ? 0 : g === 'J' ? PAGO.J : null;
      case 'B': return g === 'E' ? 0 : g === 'B' ? PAGO.B : null;
      case 'E': return g === 'E' ? PAGO.E : null;
      case 'PJ': return m.parJ ? PAGO.PJ : null;
      case 'PB': return m.parB ? PAGO.PB : null;
      case 'N': return g !== 'E' && total(n) === 9 ? (n.length === 2 ? PAGO.N2 : PAGO.N3) : null;
      case 'M': return m.p.length + m.b.length === 6 ? PAGO.M : null;
    }
  }
  // Todo en enteros: las apuestas son múltiplos de 50,000, así el 5% siempre es exacto
  function liquida(apuestas, m) {
    const r = { det: {}, apostado: 0, regresa: 0, comision: 0 };
    for (const [id, a] of Object.entries(apuestas)) {
      if (!a) continue;
      const x = multiplo(id, m);
      let vuelve = 0;
      if (x !== null) {
        if (id === 'B' && x > 0) { const com = Math.round(a / 20); r.comision += com; vuelve = 2 * a - com; }
        else vuelve = a + a * x;
      }
      r.det[id] = { apuesta: a, vuelve, neto: vuelve - a };
      r.apostado += a; r.regresa += vuelve;
    }
    r.neto = r.regresa - r.apostado;
    return r;
  }
  // Probabilidades exactas de la siguiente mano. cr = cartas no vistas por rango (13 números)
  function odds(cr) {
    const c = Array(10).fill(0); cr.forEach((n, i) => c[i >= 9 ? 0 : i + 1] += n);
    const N = c.reduce((a, b) => a + b, 0);
    const o = { J: 0, B: 0, E: 0, N2: 0, N3: 0, M: 0 };
    const fin = (pt, bt, np, nb, w) => {
      if (pt > bt) { o.J += w; if (pt === 9) np === 2 ? o.N2 += w : o.N3 += w; }
      else if (bt > pt) { o.B += w; if (bt === 9) nb === 2 ? o.N2 += w : o.N3 += w; }
      else o.E += w;
      if (np + nb === 6) o.M += w;
    };
    const con = (v, w, n, f) => { const q = w * c[v] / n; if (q > 0) { c[v]--; f(q); c[v]++; } };
    for (let a = 0; a < 10; a++) con(a, 1, N, w1 => { for (let d = 0; d < 10; d++) con(d, w1, N - 1, w2 => {
      const p = (a + d) % 10;
      for (let e = 0; e < 10; e++) con(e, w2, N - 2, w3 => { for (let f = 0; f < 10; f++) con(f, w3, N - 3, w4 => {
        const b = (e + f) % 10;
        if (p >= 8 || b >= 8) return fin(p, b, 2, 2, w4);
        const banca = (pt, np, v, w, n) => {
          if (!bancaPide(b, v)) return fin(pt, b, np, 2, w);
          for (let h = 0; h < 10; h++) con(h, w, n, q => fin(pt, (b + h) % 10, np, 3, q));
        };
        if (p >= 6) return banca(p, 2, null, w4, N - 4);
        for (let g = 0; g < 10; g++) con(g, w4, N - 4, w5 => banca((p + g) % 10, 3, g, w5, N - 5));
      }); });
    }); });
    const par = cr.reduce((s, n) => s + n * (n - 1), 0) / (N * (N - 1));
    // prob = probabilidad de ganar; ev = ganancia esperada por ficha apostada
    return {
      J: { prob: o.J, ev: o.J * PAGO.J - o.B }, B: { prob: o.B, ev: o.B * PAGO.B - o.J },
      E: { prob: o.E, ev: o.E * (PAGO.E + 1) - 1 },
      PJ: { prob: par, ev: par * (PAGO.PJ + 1) - 1 }, PB: { prob: par, ev: par * (PAGO.PB + 1) - 1 },
      N: { prob: o.N2 + o.N3, ev: o.N2 * (PAGO.N2 + 1) + o.N3 * (PAGO.N3 + 1) - 1, n2: o.N2, n3: o.N3 },
      M: { prob: o.M, ev: o.M * (PAGO.M + 1) - 1 },
    };
  }
  // Columnas del camino grande: [{g, e(mpates), pj, pb}, …] por racha
  function camino(hist) {
    const col = []; let pre = 0;
    for (const h of hist) {
      if (h.g === 'E') { const u = col.at(-1)?.at(-1); u ? u.e++ : pre++; continue; }
      const x = { g: h.g, e: pre, pj: h.pj, pb: h.pb }; pre = 0;
      col.length && col.at(-1)[0].g === h.g ? col.at(-1).push(x) : col.push([x]);
    }
    return col;
  }
  // Caminos derivados: salto 1 = gran ojo, 2 = chico, 3 = cucaracha. Devuelve columnas de 'R'/'A'
  function derivado(col, s) {
    const out = [], L = i => col[i].length;
    for (let i = s; i < col.length; i++) for (let j = 0; j < L(i); j++) {
      let r;
      if (j === 0) { if (i - s - 1 < 0) continue; r = L(i - 1) === L(i - s - 1); }
      else r = L(i - s) !== j;   // igual ocupación en las filas j y j-1
      const c = r ? 'R' : 'A';
      out.length && out.at(-1)[0] === c ? out.at(-1).push(c) : out.push([c]);
    }
    return out;
  }
  return { rank, suit, val, total, azar, zapato, bancaPide, mano, multiplo, liquida, odds, camino, derivado, PAGO };
})();
if (typeof module !== 'undefined') module.exports = Motor;
