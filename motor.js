// Reglas y matemáticas de todos los juegos. Sin interfaz: se prueba solo con Node.
const Reglas = (() => {
  const azar = Motor.azar, rango = c => c % 13, palo = c => (c / 13) | 0;
  const mezcla = a => { for (let i = a.length - 1; i > 0; i--) { const j = azar(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  /* ── Blackjack: 6 mazos, la casa se planta en 17, 3 a 2, doblar tras dividir, hasta 4 manos ── */
  const BJ = (() => {
    const v = c => { const r = rango(c); return r === 0 ? 11 : r > 8 ? 10 : r + 1; };
    const suma = h => { let t = 0, a = 0; for (const c of h) { t += v(c); if (v(c) === 11) a++; } while (t > 21 && a) { t -= 10; a--; } return { t, suave: a > 0 }; };
    const natural = h => h.length === 2 && suma(h).t === 21;
    // Estrategia básica para estas reglas. Devuelve P pedir, S plantarse, D doblar, V dividir
    function consejo(h, casa, puedeDoblar, puedeDividir) {
      const d = v(casa), { t, suave } = suma(h);
      if (puedeDividir && h.length === 2 && v(h[0]) === v(h[1])) { const x = v(h[0]); if (x === 11 || x === 8) return 'V'; if (x === 9 && ![7, 10, 11].includes(d)) return 'V'; if (x === 7 && d <= 7) return 'V'; if (x === 6 && d <= 6) return 'V'; if (x === 4 && (d === 5 || d === 6)) return 'V'; if ((x === 2 || x === 3) && d <= 7) return 'V'; }
      if (suave) {
        if (t >= 19) return 'S'; if (t === 18) { if (d >= 3 && d <= 6) return puedeDoblar ? 'D' : 'S'; return d >= 9 ? 'P' : 'S'; }
        if (puedeDoblar && ((t === 17 && d >= 3 && d <= 6) || ((t === 16 || t === 15) && d >= 4 && d <= 6) || ((t === 14 || t === 13) && (d === 5 || d === 6)))) return 'D'; return 'P';
      }
      if (t >= 17) return 'S'; if (t >= 13) return d <= 6 ? 'S' : 'P'; if (t === 12) return d >= 4 && d <= 6 ? 'S' : 'P';
      if (puedeDoblar) { if (t === 11 && d <= 10) return 'D'; if (t === 10 && d <= 9) return 'D'; if (t === 9 && d >= 3 && d <= 6) return 'D'; } return 'P';
    }
    const roja = c => palo(c) === 1 || palo(c) === 2;
    const parPerfecto = h => rango(h[0]) !== rango(h[1]) ? null : palo(h[0]) === palo(h[1]) ? ['Par perfecto', 25] : roja(h[0]) === roja(h[1]) ? ['Par del mismo color', 12] : ['Par mixto', 6];
    function tres(h, casa) { const c = [h[0], h[1], casa], r = c.map(rango).sort((a, b) => a - b), col = c.every(x => palo(x) === palo(c[0])), tri = r[0] === r[2], esc = (r[1] === r[0] + 1 && r[2] === r[1] + 1) || (r[0] === 0 && r[1] === 11 && r[2] === 12); return tri && col ? ['Trío del mismo palo', 100] : esc && col ? ['Escalera de color', 40] : tri ? ['Trío', 30] : esc ? ['Escalera', 10] : col ? ['Color', 5] : null; }
    const casaPide = h => suma(h).t < 17;
    return { v, suma, natural, consejo, parPerfecto, tres, casaPide };
  })();

  /* ── Póker: evaluador de 5 a 7 cartas y reparto de botes ── */
  const PK = (() => {
    const R = c => { const r = rango(c); return r === 0 ? 14 : r + 1; };
    const NOMBRE = ['Carta alta', 'Par', 'Dos pares', 'Tercia', 'Escalera', 'Color', 'Full', 'Póker', 'Escalera de color'];
    const escalera = m => { for (let h = 14; h >= 5; h--) { let ok = true; for (let i = 0; i < 5; i++) { const x = h - i === 1 ? 14 : h - i; if (!(m >> x & 1)) { ok = false; break; } } if (ok) return h; } return 0; };
    const cnt = new Uint8Array(15), ps = new Uint8Array(4), pm = new Uint32Array(4);
    function valor(cs) { // número comparable: categoría y desempates en base 15
      cnt.fill(0); ps.fill(0); pm.fill(0); let m = 0; for (const c of cs) { const r = R(c), p = palo(c); cnt[r]++; ps[p]++; pm[p] |= 1 << r; m |= 1 << r; }
      const em = (k, a) => { let x = k; for (let i = 0; i < 5; i++) x = x * 15 + (a[i] || 0); return x; };
      let fl = -1; for (let p = 0; p < 4; p++) if (ps[p] >= 5) fl = p;
      if (fl >= 0) { const e = escalera(pm[fl]); if (e) return em(8, [e]); }
      let q = 0, t = [], d = [], s = []; for (let r = 14; r > 1; r--) { if (cnt[r] === 4) q = q || r; else if (cnt[r] === 3) t.push(r); else if (cnt[r] === 2) d.push(r); else if (cnt[r] === 1) s.push(r); }
      if (q) { let k = 0; for (let r = 14; r > 1; r--) if (r !== q && cnt[r]) { k = r; break; } return em(7, [q, k]); }
      if (t.length && (t.length > 1 || d.length)) return em(6, [t[0], Math.max(t[1] || 0, d[0] || 0)]);
      if (fl >= 0) { const a = []; for (let r = 14; r > 1 && a.length < 5; r--) if (pm[fl] >> r & 1) a.push(r); return em(5, a); }
      const e = escalera(m); if (e) return em(4, [e]); if (t.length) return em(3, [t[0], s[0], s[1]]);
      if (d.length > 1) return em(2, [d[0], d[1], Math.max(d[2] || 0, s[0] || 0)]); if (d.length) return em(1, [d[0], s[0], s[1], s[2]]); return em(0, s.slice(0, 5));
    }
    const cat = v => Math.floor(v / 759375);
    const PL = r => ({ 14: 'ases', 13: 'reyes', 12: 'reinas', 11: 'jotas', 10: 'dieces', 9: 'nueves', 8: 'ochos', 7: 'sietes', 6: 'seises', 5: 'cincos', 4: 'cuatros', 3: 'treses', 2: 'doses' }[r]), SG = r => ({ 14: 'as', 13: 'rey', 12: 'reina', 11: 'jota' }[r] || '' + r);
    function describe(v) { const k = cat(v), d = []; let x = v; for (let i = 0; i < 5; i++) { d.unshift(x % 15); x = Math.floor(x / 15); } switch (k) { case 8: return d[0] === 14 ? 'Escalera real' : 'Escalera de color al ' + SG(d[0]); case 7: return 'Póker de ' + PL(d[0]); case 6: return `Full de ${PL(d[0])} y ${PL(d[1])}`; case 5: return 'Color al ' + SG(d[0]); case 4: return 'Escalera al ' + SG(d[0]); case 3: return 'Tercia de ' + PL(d[0]); case 2: return `Dos pares, ${PL(d[0])} y ${PL(d[1])}`; case 1: return 'Par de ' + PL(d[0]); default: return 'Carta alta, ' + SG(d[0]); } }
    function mejores5(cs) { let b = -1, m = null; const n = cs.length; const f = (i, a) => { if (a.length === 5) { const v = valor(a); if (v > b) { b = v; m = a; } return; } if (i >= n || a.length + n - i < 5) return; f(i + 1, [...a, cs[i]]); f(i + 1, a); }; f(0, []); return m || cs; }
    // botes: aportes[] por asiento, vivos[] = no se retiró. Devuelve [{monto, asientos}]
    function botes(ap, vivos) { const niv = [...new Set(ap.filter((x, i) => x > 0 && vivos[i]))].sort((a, b) => a - b), out = []; let prev = 0; for (const n of niv) { let m = 0; ap.forEach(x => m += Math.max(0, Math.min(x, n) - prev)); const s = ap.map((x, i) => i).filter(i => vivos[i] && ap[i] >= n); const u = out.at(-1); if (u && u.asientos.length === s.length) u.monto += m; else out.push({ monto: m, asientos: s }); prev = n; } const resto = ap.reduce((a, x) => a + Math.max(0, x - prev), 0); if (resto && out.length) out.at(-1).monto += resto; return out; }
    function equidad(mano, mesa, rivales, n = 260, filtro) { // Monte Carlo contra manos al azar (o filtradas por rango de apertura)
      const usadas = new Set([...mano, ...mesa]), maz = []; for (let c = 0; c < 52; c++) if (!usadas.has(c)) maz.push(c); let g = 0; const nec = 5 - mesa.length;
      for (let i = 0; i < n; i++) { let k = 0; const saca = () => { const j = k + Math.floor(Math.random() * (maz.length - k)); const x = maz[j]; maz[j] = maz[k]; maz[k++] = x; return x; }; const riv = []; for (let r = 0; r < rivales; r++) { let h = [saca(), saca()]; if (filtro) for (let t = 0; t < 4 && fuerza(h) < filtro; t++) { h = k < maz.length - 12 ? [saca(), saca()] : h; } riv.push(h); } const b = [...mesa]; for (let j = 0; j < nec; j++) b.push(saca()); const v = valor([...mano, ...b]); let emp = 1, p = false; for (const h of riv) { const w = valor([...h, ...b]); if (w > v) { p = true; break; } if (w === v) emp++; } if (!p) g += 1 / emp; } return g / n; }
    // fuerza preflop 0-1 (fórmula de Chen normalizada)
    function fuerza(h) { let a = R(h[0]), b = R(h[1]); if (b > a) [a, b] = [b, a]; const p = r => r === 14 ? 10 : r === 13 ? 8 : r === 12 ? 7 : r === 11 ? 6 : r / 2; let s = p(a); if (a === b) s = Math.max(5, s * 2); else { if (palo(h[0]) === palo(h[1])) s += 2; const g = a - b - 1; s -= g === 0 ? 0 : g === 1 ? 1 : g === 2 ? 2 : g === 3 ? 4 : 5; if (g < 2 && a < 12) s++; } return Math.max(0, Math.min(1, (s + 1) / 21)); }
    // decisión de un rival: st = {mano, mesa, bote, pagar, pila, minSube, rivales, ap, perfil:{suelto, agresivo, farol}}
    function decide(st) {
      const { mano, mesa, bote, pagar, pila, minSube, rivales, perfil: q, ciega } = st, azr = Math.random, pre = mesa.length === 0;
      const eq = equidad(mano, mesa, Math.min(rivales, 4), 220, pre ? 0 : .28), odds = pagar / (bote + pagar || 1), media = 1 / (rivales + 1); let f = eq + (azr() - .5) * .08;
      const sube = k => { let m = Math.round((bote + pagar) * k / ciega) * ciega; m = Math.max(minSube, m); return m >= pila - pagar ? { a: 'sube', m: Math.max(0, pila - pagar) } : { a: 'sube', m }; };
      if (pre) { const s = fuerza(mano); if (pagar > 0 && pagar >= ciega * 4 && s < .5 - q.suelto * .12) return { a: 'retira' }; if (s < .42 - q.suelto * .24 && pagar > 0) return azr() < .06 ? { a: 'paga' } : { a: 'retira' }; if (s > .6 - q.agresivo * .1 && azr() < .55 + q.agresivo * .4 && pagar < ciega * 12) return sube(.6 + azr() * .4); return pagar ? (pagar > pila * .35 && s < .62 ? { a: 'retira' } : { a: 'paga' }) : { a: 'pasa' }; }
      if (!pagar) { if (f > media * 1.55 && azr() < .5 + q.agresivo * .45) return sube(.45 + azr() * .45); if (azr() < q.farol) return sube(.5); return { a: 'pasa' }; }
      if (f > .8 && azr() < .35 + q.agresivo * .5) return sube(.7 + azr() * .5); if (f > media * 1.9 && azr() < q.agresivo * .4) return sube(.6);
      const pres = pagar / pila; if (f > odds + .03 + pres * .12 - q.suelto * .05) return { a: 'paga' }; if (azr() < q.farol * .3 && pres < .15) return sube(.8); return { a: 'retira' };
    }
    return { R, NOMBRE, valor, cat, describe, mejores5, botes, equidad, fuerza, decide };
  })();

  /* ── Dados ── */
  const DD = (() => {
    const formas = n => 6 - Math.abs(7 - n), PLACE = { 4: [9, 5], 5: [7, 5], 6: [7, 6], 8: [7, 6], 9: [7, 5], 10: [9, 5] }, JUSTO = { 4: [2, 1], 5: [3, 2], 6: [6, 5], 8: [6, 5], 9: [3, 2], 10: [2, 1] };
    const pg = (a, [n, d]) => Math.floor(a * n / d);
    const PTS = [4, 5, 6, 8, 9, 10];
    // m = {punto, L, NP, OL, ON (respaldos), P4.., C, V:{4:monto..}, F, H4.., S7, CR}. Devuelve jugadas [{id, neto, vuelve, queda}] y nuevo estado
    function tira(m, a, b) {
      const n = a + b, par = a === b, r = [], q = { ...m, V: { ...m.V } }; const gana = (id, ap, premio) => { r.push({ id, ap, neto: premio, vuelve: ap + premio }); }, pierde = (id, ap) => r.push({ id, ap, neto: -ap, vuelve: 0 }), dev = (id, ap) => r.push({ id, ap, neto: 0, vuelve: ap });
      // una tirada
      if (m.F) { [2, 3, 4, 9, 10, 11, 12].includes(n) ? gana('F', m.F, m.F * (n === 2 ? 2 : n === 12 ? 3 : 1)) : pierde('F', m.F); q.F = 0; }
      if (m.S7) { n === 7 ? gana('S7', m.S7, m.S7 * 4) : pierde('S7', m.S7); q.S7 = 0; } if (m.CR) { [2, 3, 12].includes(n) ? gana('CR', m.CR, m.CR * 7) : pierde('CR', m.CR); q.CR = 0; }
      // difíciles
      for (const [k, t, p] of [['H4', 4, 7], ['H6', 6, 9], ['H8', 8, 9], ['H10', 10, 7]]) if (m[k]) { if (n === 7 || (n === t && !par)) { pierde(k, m[k]); q[k] = 0; } else if (n === t) { gana(k, m[k], m[k] * p); q[k] = 0; } }
      // números: solo trabajan con punto puesto
      if (m.punto) for (const p of PTS) if (m['P' + p]) { if (n === 7) { pierde('P' + p, m['P' + p]); q['P' + p] = 0; } else if (n === p) { gana('P' + p, m['P' + p], pg(m['P' + p], PLACE[p])); q['P' + p] = 0; } }
      // venir ya puesto
      for (const p of PTS) if (m.V && m.V[p]) { if (n === 7) { pierde('V' + p, m.V[p]); q.V[p] = 0; } else if (n === p) { gana('V' + p, m.V[p], m.V[p]); q.V[p] = 0; } }
      if (m.C) { if (n === 7 || n === 11) { gana('C', m.C, m.C); q.C = 0; } else if ([2, 3, 12].includes(n)) { pierde('C', m.C); q.C = 0; } else { q.V[n] = (q.V[n] || 0) + m.C; q.C = 0; q.viaja = n; } }
      // línea
      if (!m.punto) { if (n === 7 || n === 11) { if (m.L) { gana('L', m.L, m.L); q.L = 0; } if (m.NP) { pierde('NP', m.NP); q.NP = 0; } } else if ([2, 3, 12].includes(n)) { if (m.L) { pierde('L', m.L); q.L = 0; } if (m.NP) { n === 12 ? dev('NP', m.NP) : gana('NP', m.NP, m.NP); q.NP = 0; } } else q.punto = n; }
      else if (n === m.punto) { if (m.L) { gana('L', m.L, m.L); q.L = 0; } if (m.OL) { gana('OL', m.OL, pg(m.OL, JUSTO[n])); q.OL = 0; } if (m.NP) { pierde('NP', m.NP); q.NP = 0; } if (m.ON) { pierde('ON', m.ON); q.ON = 0; } q.punto = 0; }
      else if (n === 7) { if (m.L) { pierde('L', m.L); q.L = 0; } if (m.OL) { pierde('OL', m.OL); q.OL = 0; } if (m.NP) { gana('NP', m.NP, m.NP); q.NP = 0; } if (m.ON) { const [x, y] = JUSTO[m.punto]; gana('ON', m.ON, pg(m.ON, [y, x])); q.ON = 0; } q.punto = 0; }
      return { n, jugadas: r, mesa: q };
    }
    return { tira, formas, PTS, PLACE, JUSTO };
  })();

  /* ── Ruleta europea ── */
  const RL = (() => {
    const RUEDA = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26], ROJ = Dibujo_ROJOS();
    const rg = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
    function nums(k) { if (k[0] === 'n' && k !== 'negro' && k !== 'non') return k.slice(1).split('-').map(Number); if (k[0] === 'c' && k.length === 2) return rg(1, 36).filter(n => n % 3 === +k[1] % 3); if (k[0] === 'd') return rg(+k[1] * 12 - 11, +k[1] * 12); return { rojo: rg(1, 36).filter(n => ROJ.has(n)), negro: rg(1, 36).filter(n => !ROJ.has(n)), par: rg(1, 36).filter(n => n % 2 === 0), non: rg(1, 36).filter(n => n % 2), bajo: rg(1, 18), alto: rg(19, 36) }[k]; }
    const paga = k => 36 / nums(k).length - 1;
    function liquida(ap, n) { const j = []; for (const k in ap) if (ap[k]) { const g = nums(k).includes(n); j.push({ id: k, ap: ap[k], neto: g ? ap[k] * paga(k) : -ap[k], vuelve: g ? ap[k] * (paga(k) + 1) : 0 }); } return j; }
    return { RUEDA, ROJ, nums, paga, liquida };
  })();
  function Dibujo_ROJOS() { return new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]); }

  /* ── Maquinitas ── */
  // Símbolos: 0 comodín (jaguar), 1 bono (corona), 2 siete, 3 diamante, 4 campana, 5 moneda, 6 herradura, 7 cerezas, 8 limón, 9 uvas
  const SL = (() => {
    const T = { // rodillos en texto: W comodín, S bono, 7 D B M H C L U
      jaguar: { nombre: 'Jaguar Dorado', filas: 3, lineas: 20, giros: 10, mult: 2,
        rod: ['LUCHLMUCBLUHCDLSUCHLMCUB7LUHC', 'CULHWMCLUBHLCUDSLCHMUL7CBUHLC', 'ULCHMLWUCBLHUCDLSMUCHL7BCULHU', 'LCUHBLCMWULHCDUSLCMHUL7BCLUHC', 'CLUHMLCBUWLHCUDSLMCHU7LBCUHLU'],
        paga: { W: [0, 10, 80, 400, 2500], 7: [0, 5, 50, 250, 1000], D: [0, 0, 45, 175, 500], B: [0, 0, 35, 110, 350], M: [0, 0, 25, 75, 200], H: [0, 0, 18, 55, 150], C: [0, 0, 10, 35, 100], L: [0, 0, 9, 30, 90], U: [0, 0, 9, 30, 90] }, bono: { 3: 2, 4: 10, 5: 50 } },
      siete: { nombre: 'Triple Siete', filas: 3, lineas: 5, giros: 0, mult: 1,
        rod: ['LCUBLC7MULCHBDLUCMLHCU', 'CLUMC7LBUHLCDUMLCHUBLC', 'ULCHLM7CUBLCDHULCMLBUC'],
        paga: { 7: [0, 0, 777], D: [0, 0, 250], B: [0, 0, 100], M: [0, 0, 60], H: [0, 0, 35], C: [0, 4, 20], L: [0, 0, 18], U: [0, 0, 18] }, bono: {} } };
    const LIN = { 5: [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0], [2, 1, 1, 1, 2], [1, 0, 1, 2, 1], [1, 2, 1, 0, 1], [0, 1, 0, 1, 0], [2, 1, 2, 1, 2], [1, 1, 0, 1, 1], [1, 1, 2, 1, 1], [0, 0, 2, 0, 0], [2, 2, 0, 2, 2], [0, 2, 2, 2, 0]], 3: [[1, 1, 1], [0, 0, 0], [2, 2, 2], [0, 1, 2], [2, 1, 0]] };
    function linea(t, s) { // mejor premio de izquierda a derecha
      let b = 0, k = 0, sim = null; for (const x in t.paga) { let n = 0; while (n < s.length && (s[n] === x || s[n] === 'W')) n++; if (x === 'W') { n = 0; while (n < s.length && s[n] === 'W') n++; } if (n && t.paga[x][n - 1] > b) { b = t.paga[x][n - 1]; k = n; sim = x; } } return { p: b, n: k, sim };
    }
    const ventana = (t, st) => st.map((p, r) => [0, 1, 2].map(f => t.rod[r][(p + f) % t.rod[r].length]));
    const gira = t => t.rod.map(r => azar(r.length));
    function evalua(t, st) { const w = ventana(t, st), lin = LIN[t.rod.length].slice(0, t.lineas).map((l, i) => ({ i, l, ...linea(t, l.map((f, r) => w[r][f])) })).filter(x => x.p); const bon = w.flat().filter(x => x === 'S').length; return { w, lin, bon, xlinea: lin.reduce((a, x) => a + x.p, 0), xtotal: t.bono[bon] || 0, giros: bon >= 3 ? t.giros : 0 }; }
    // Retorno teórico exacto: líneas por enumeración, bono por distribución de cada rodillo
    function rtp(t) {
      const pr = t.rod.map(r => { const o = {}; for (const c of r) o[c] = (o[c] || 0) + 1 / r.length; return o; }); let L = 0, hit = 0; const rec = (i, s, p) => { if (i === pr.length) { const x = linea(t, s).p; if (x) { L += p * x; hit += p; } return; } for (const c in pr[i]) rec(i + 1, [...s, c], p * pr[i][c]); }; rec(0, [], 1);
      let d = [1]; for (const r of t.rod) { const q = [0, 0, 0, 0]; for (let i = 0; i < r.length; i++) { let n = 0; for (let f = 0; f < 3; f++) if (r[(i + f) % r.length] === 'S') n++; q[n] += 1 / r.length; } const e = Array(d.length + 3).fill(0); d.forEach((x, a) => q.forEach((y, b) => e[a + b] += x * y)); d = e; }
      let B = 0, P = 0; for (let k = 3; k < d.length; k++) { B += d[k] * (t.bono[k] || 0); if (t.giros) P += d[k]; } const base = L + B, g = t.giros * P; const libre = t.giros ? base * t.mult / (1 - g) : 0; return { linea: L, bono: B, pBono: P, base, total: base + P * t.giros * libre, golpe: hit };
    }
    return { T, LIN, linea, ventana, gira, evalua, rtp };
  })();
  return { azar, rango, palo, mezcla, BJ, PK, DD, RL, SL };
})();
if (typeof module !== 'undefined') module.exports = Reglas;
