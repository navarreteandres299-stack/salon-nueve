// Salón Nueve: estado, saldo, lobby, hojas y controles comunes a todos los juegos.
const $ = i => document.getElementById(i), fmt = n => '$' + Math.round(n).toLocaleString('es-MX'), signo = n => (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n)), una = a => a[Math.floor(Math.random() * a.length)];
const App = (() => {
  const CLAVE = 'salon-nueve-casino-1', INICIO = 25000000, SALAS = { clasica: { n: 'Sala Clásica', f: [100, 500, 1000, 5000, 25000], max: 250000, lado: 50000 }, vip: { n: 'Sala VIP', f: [50000, 100000, 500000, 1000000, 5000000], max: 10000000, lado: 2000000 } };
  const NIVEL = [['Bronce', 0], ['Plata', 2000], ['Oro', 15000], ['Platino', 80000], ['Diamante', 400000]];
  const base = () => ({ v: 1, vozOk: 1, bal: INICIO, base: INICIO, sala: 'clasica', op: { vol: .8, mudo: false, voz: true, rap: false, des: false, mus: false, consejo: true, plat: true }, est: {}, act: [], serie: [INICIO], pts: 0, lim: { perdida: 0, aviso: 30, pausa: 0 }, j: {}, mayor: false });
  let S = base(), actual = null, tempo = 1, ses = { t: Date.now(), neto: 0, aviso: Date.now() }, sel = 500, vSaldo = null, raf, tabA = 'lobby';
  const JUEGOS = {}, orden = ['blackjack', 'baccarat', 'poker', 'ruleta', 'dados', 'maquinas'];
  const guarda = () => { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch {} };
  let gen = 0; // al salir de una mesa, las esperas pendientes ya no continúan
  const espera = ms => new Promise(r => { const g = gen; setTimeout(() => g === gen && r(), ms * tempo); });
  const sala = () => SALAS[S.sala];

  /* ── Saldo y registro ── */
  function saldo(n = S.bal, anima = false) { const e = document.querySelectorAll('.js-saldo'), a = vSaldo ?? n; vSaldo = n; cancelAnimationFrame(raf); const p = v => e.forEach(x => x.textContent = fmt(v)); if (!anima || a === n || matchMedia('(prefers-reduced-motion:reduce)').matches) return p(n); const t0 = performance.now(), f = t => { const k = Math.min(1, (t - t0) / 900); p(a + (n - a) * (1 - (1 - k) ** 3)); if (k < 1) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  function registra(j, ap, neto, d = '') { const e = S.est[j] = S.est[j] || { n: 0, ap: 0, neto: 0, mejor: 0 }; e.n++; e.ap += ap; e.neto += neto; e.mejor = Math.max(e.mejor, neto); S.pts += Math.floor(ap / 1000); ses.neto += neto; S.act.unshift({ j, t: Date.now(), ap, neto, d }); S.act.length = Math.min(S.act.length, 60); S.serie.push(S.bal); if (S.serie.length > 300) S.serie.splice(1, 1); guarda(); }
  function puede(n) { // juego responsable: se revisa antes de aceptar cualquier apuesta
    if (S.lim.pausa > Date.now()) { aviso('Tienes una pausa activa. Vuelve cuando termine.'); return false; }
    if (S.lim.perdida && -ses.neto + n > S.lim.perdida) { Son.no(); aviso(`Llegaste a tu límite de pérdida de ${fmt(S.lim.perdida)} por sesión.`); return false; }
    if (S.lim.aviso && Date.now() - ses.aviso > S.lim.aviso * 60000) { ses.aviso = Date.now(); dialogo('Un momento', `Llevas ${Math.round((Date.now() - ses.t) / 60000)} minutos jugando y tu resultado de la sesión es ${signo(ses.neto)}. ¿Quieres seguir?`, 'Seguir jugando', null, 'Salir al lobby', () => salir()); return false; }
    return true;
  }
  let tAv; const aviso = t => { const a = $('aviso'); a.textContent = t; a.classList.add('ve'); clearTimeout(tAv); tAv = setTimeout(() => a.classList.remove('ve'), 2600); };
  function dialogo(t, p, ok, f, no, g) { $('dT').textContent = t; $('dP').textContent = p; $('dOk').textContent = ok; $('dNo').hidden = no === undefined; $('dNo').textContent = no || 'Cancelar'; $('dOk').onclick = () => { $('dlg').close(); f && f(); }; $('dNo').onclick = () => { $('dlg').close(); g && g(); }; if (!$('dlg').open) $('dlg').showModal(); }
  function sinFondos(min) { dialogo('Te quedaste corto', `Necesitas al menos ${fmt(min)} para esta mesa. Puedes recargar fichas de demostración, son gratis.`, 'Recargar 25 millones', () => recarga(), 'Ahora no'); }
  function recarga() { S.bal += INICIO; S.base += INICIO; S.serie.push(S.bal); guarda(); Son.monedas(20); saldo(S.bal, true); aviso('Listo: 25 millones en fichas de demostración.'); if (actual) JUEGOS[actual].refresca?.(); pinta(); }

  /* ── Voz y mensajes del crupier ── */
  const ult = {}; // evita repetir la misma frase dos veces seguidas
  function frase(cat, n) { const L = Voces.CAT[cat]; if (!L) return null; if (n) return Voces.F[L[n - 1]]; let k = Math.floor(Math.random() * L.length); if (L.length > 1 && L[k] === ult[cat]) k = (k + 1) % L.length; ult[cat] = L[k]; return Voces.F[L[k]]; }
  let turnoV = 0, finV = 0, habla = Promise.resolve(), sale = habla; // una sola voz a la vez
  // '@categoria', '@categoria#3' o varias unidas con '|' salen del guion; cualquier otro texto se muestra tal cual
  function di(t, nota = '') {
    let fs = []; if (t[0] === '@') { fs = t.slice(1).split('|').map(x => { const [c, n] = x.split('#'); return frase(c, +n || 0); }).filter(Boolean); t = fs.map(f => f.t).join(' '); }
    const d = $('dice'); d.textContent = t; if (nota) { const s = document.createElement('small'); s.textContent = nota; d.append(s); }
    const con = fs.filter(f => Voces.LISTAS.has(f.id)); if (con.length && S.op.voz && !S.op.mudo) { const yo = ++turnoV; habla = (async () => { await sale; const w = finV - Date.now(); if (w > 0) await new Promise(r => setTimeout(r, Math.min(w, 3200))); for (const f of con) { if (yo !== turnoV) return; const ms = await Son.voz(f.id, true); finV = Date.now() + ms; await new Promise(r => setTimeout(r, ms + 60)); } })(); }
  }

  /* ── Pláticas: jugadores que acompañan la mesa y comentan ── */
  const Platica = (() => {
    let ocup = false, compas = [], vez = 0, tId = null, ultPl = [];
    const el = (q, lado) => { const e = document.createElement('div'); e.className = 'com ' + lado; e.innerHTML = `<img src="img/av-${q}.webp" alt="" width="46" height="46"><b>${Voces.QUIEN[q].n}</b><span></span>`; $('compas').append(e); return e; };
    const donde = q => { const c = compas.find(x => x.q === q); return c && c.e; };
    async function globo(f) { const e = donde(f.q); if (!e) return; const v = vez, oye = Voces.LISTAS.has(f.id) && S.op.voz && !S.op.mudo; if (oye) { const t0 = Date.now(); let h; do { h = habla; await Promise.race([h, new Promise(r => setTimeout(r, 4200))]); } while (h !== habla && Date.now() - t0 < 5000); if (v !== vez) return; } const g = document.createElement('div'); g.className = 'glo'; g.textContent = f.t; e.append(g); requestAnimationFrame(() => g.classList.add('ve')); let ms = 1100 + f.t.length * 52; if (oye) { const d = await (sale = Son.voz(f.id).then(d => { if (d) finV = Date.now() + d; return d; })); if (d) ms = d + 350; } await new Promise(r => setTimeout(r, ms)); g.classList.remove('ve'); setTimeout(() => g.remove(), 260); }
    async function dice(q, tipo, p = 1) { if (!S.op.plat || ocup || Math.random() > p || !donde(q)) return; const f = frase(q + '-' + tipo); if (!f) return; ocup = true; await globo(f); ocup = false; }
    async function charla() { if (!S.op.plat || ocup) return; const aqui = compas.filter(c => !c.fuera).map(c => c.q), L = Voces.PL.map((p, i) => i).filter(i => !ultPl.includes(i) && Voces.PL[i].every(id => aqui.includes(Voces.F[id].q))); if (!L.length) { ultPl = []; return; } const i = una(L), v = vez; ultPl.push(i); if (ultPl.length > 5) ultPl.shift(); ocup = true; for (const id of Voces.PL[i]) { if (v !== vez) break; await globo(Voces.F[id]); } if (v === vez) ocup = false; }
    const reloj = () => { clearTimeout(tId); tId = setTimeout(() => { if (actual && !document.hidden && !JUEGOS[actual].ocupado?.()) charla(); reloj(); }, 16000 + Math.random() * 14000); };
    function cierra() { vez++; ocup = false; compas = []; clearTimeout(tId); $('compas').innerHTML = ''; }
    function abre(par) { // dos acompañantes que comparten alguna plática
      cierra(); const pares = [...new Set(Voces.PL.map(p => [...new Set(p.map(id => Voces.F[id].q))]).filter(a => a.length === 2).map(a => a.sort().join()))], [a, b] = (par || una(pares)).split(','); compas = [a, b].map((q, i) => ({ q, e: el(q, i ? 'de' : 'iz') })); const v = vez; setTimeout(() => v === vez && dice(una([a, b]), 'llega'), 1700); reloj(); }
    function mesa(L) { cierra(); compas = L; const v = vez; setTimeout(() => v === vez && dice(una(L).q, 'llega'), 1500); } // póker: los rivales ya tienen lugar
    // opciones: [[clave, texto]]; cada acompañante escoge por su cuenta
    function apuesta(op) { compas.forEach(c => { const o = una(op); c.k = o[0]; c.e.querySelector('span').textContent = o[1]; c.e.classList.remove('gana', 'pierde'); }); if (compas.length) dice(una(compas).q, 'espera', .4); }
    // acierta(clave) → 1 gana, 0 igual, -1 pierde. neto: tu resultado
    async function resulta(acierta, neto) { compas.forEach(c => { c.r = acierta(c.k); c.e.classList.toggle('gana', c.r > 0); c.e.classList.toggle('pierde', c.r < 0); }); if (!compas.length) return; const c = una(compas), v = vez; if (neto && Math.random() < .55) await dice(c.q, neto > 0 ? 'tubien' : 'tumal'); else if (c.r) await dice(c.q, c.r > 0 ? 'gana' : 'pierde', .8); if (v === vez && Math.random() < .28) setTimeout(() => v === vez && charla(), 900); reloj(); }
    return { abre, mesa, cierra, dice, charla, apuesta, resulta, get ocup() { return ocup; } };
  })();
  let tR; function cartel(t, neto, ms = 1500) { const k = $('res'); k.style.top = JUEGOS[actual]?.maquina ? '46%' : ''; k.querySelector('b').textContent = t; const n = k.querySelector('span'); n.textContent = neto === null ? '' : neto ? signo(neto) : 'Sin cambio'; n.style.color = neto > 0 ? '#7be6b6' : neto < 0 ? '#ff9aa2' : '#fbf4e4'; k.classList.add('ve'); clearTimeout(tR); tR = setTimeout(() => k.classList.remove('ve'), ms * tempo); }

  /* ── Controles de mesa ── */
  function fichas(ve = true) { const f = $('fichas'); f.hidden = !ve; if (!ve) return; const L = sala().f; if (!L.includes(sel)) sel = L[1]; const cl = S.sala; if (f.dataset.s !== cl) { f.dataset.s = cl; f.innerHTML = L.map(v => `<button class="fi${Dibujo.esPlaca(v) ? ' pl' : ''}" data-f="${v}" aria-label="${Dibujo.esPlaca(v) ? 'Placa' : 'Ficha'} de ${fmt(v)}"></button>`).join(''); f.querySelectorAll('.fi').forEach(b => { const v = +b.dataset.f; b.append(Dibujo.esPlaca(v) ? Dibujo.caraPlaca(v) : Dibujo.caraFicha(v)); }); } marca(); }
  const marca = () => $('fichas').querySelectorAll('.fi').forEach(b => { const v = +b.dataset.f; b.setAttribute('aria-pressed', v === sel); });
  $('fichas').onclick = e => { const b = e.target.closest('.fi'); if (b) { sel = +b.dataset.f; suena(sel); marca(); } };
  const suena = v => v >= 1e6 ? Son.placa() : Son.ficha();
  // acciones: [{t, s, f, p (principal), d (deshabilitado), a (ancho en columnas)}]
  function acciones(L) { const a = $('acc'); a.style.gridTemplateColumns = L.map(x => `minmax(0,${x.a || (x.p ? 2 : 1)}fr)`).join(' '); a.innerHTML = ''; L.forEach(x => { const b = document.createElement('button'); b.textContent = x.t; if (x.s) { const s = document.createElement('small'); s.textContent = x.s; b.append(s); } if (x.p) b.className = 'pri'; if (x.c) b.classList.add(x.c); b.disabled = !!x.d; b.onclick = x.f; if (x.id) b.id = x.id; a.append(b); }); mide(); }
  const extra = h => { const e = $('extra'); e.innerHTML = ''; if (h) { e.append(h); } e.hidden = !h; mide(); };
  const hist = L => { $('hist').innerHTML = L.map(x => `<i style="background:${x.c}">${x.t}</i>`).join(''); }, lado = b => { $('lado').innerHTML = ''; b && $('lado').append(b); };
  function etiqueta(cls, p, html = '') { const e = document.createElement('div'); e.className = 'et ' + cls; e.innerHTML = html; $('etiquetas').append(e); const r = Escena.etiqueta(e, p); return { e, r, quita() { Escena.suelta(r); e.remove(); }, mueve(q) { r.p = q; Escena.pinta(); } }; }

  // Tablero de apuestas con fichas: lo comparten baccarat, blackjack, ruleta y dados
  class Tablero {
    constructor(j, { tope, pos, valida, cambia, junta, esc, etq = .34 }) { Object.assign(this, { j, tope, pos, valida, cambia, junta, esc, etq }); this.ap = {}; this.pasos = []; this.lab = {}; this.on = true; }
    total() { return Object.values(this.ap).reduce((a, b) => a + b, 0); } libre() { return S.bal - this.total(); }
    pinta(k, n) { const [x, z] = this.pos(k); Escena.pila(k, x, z, n, { junta: this.junta, esc: this.esc || 1 }); if (n) { const t = Dibujo.corto(n); if (!this.lab[k]) this.lab[k] = etiqueta('ap num', [x, 0, z + this.etq]); this.lab[k].e.textContent = t; } else if (this.lab[k]) { this.lab[k].quita(); delete this.lab[k]; } }
    todo(m = this.ap) { for (const k of new Set([...Object.keys(this.lab), ...Object.keys(m)])) this.pinta(k, m[k] || 0); }
    pone(k, v = sel) { if (!this.on) return false; const e = this.valida && this.valida(k, v); if (e) { Son.no(); aviso(e); return false; } if (v > this.libre()) { Son.no(); this.libre() < sala().f[0] && !this.total() ? sinFondos(sala().f[0]) : aviso('No te alcanza para esa ficha.'); return false; } const T = this.tope(k); if ((this.ap[k] || 0) + v > T) { Son.no(); aviso(`El máximo ahí es ${fmt(T)}.`); return false; } if (!puede(this.total() + v)) return false; this.ap[k] = (this.ap[k] || 0) + v; this.pasos.push([[k, v]]); this.cambia(); const p = this.pos(k); Escena.vuela([0, 6.6], p, [v]).then(() => { if (this.on) this.pinta(k, this.ap[k] || 0); suena(v); }); return true; }
    repite() { if (!this.on) return; const t = this.total(), o = t ? { ...this.ap } : S.j[this.j]?.ult; if (!o) return; const s = Object.values(o).reduce((a, b) => a + b, 0); if (s > this.libre()) { Son.no(); aviso(t ? 'No te alcanza para doblar.' : 'No te alcanza para repetir.'); return; } if (Object.entries(o).some(([k, v]) => (this.ap[k] || 0) + v > this.tope(k) || (this.valida && this.valida(k, v)))) { Son.no(); aviso(t ? 'Si doblas, pasas el máximo de la mesa.' : 'Esa apuesta no se puede repetir ahora.'); return; } if (!puede(t + s)) return; for (const [k, v] of Object.entries(o)) this.ap[k] = (this.ap[k] || 0) + v; this.pasos.push(Object.entries(o)); Son.fichas(6); this.todo(); this.cambia(); }
    deshace() { if (!this.on || !this.pasos.length) return; for (const [k, v] of this.pasos.pop()) { this.ap[k] -= v; if (!this.ap[k]) delete this.ap[k]; } Son.ficha(); this.todo(); this.cambia(); }
    quita() { if (!this.on || !this.total()) return; this.ap = {}; this.pasos = []; Son.barre(); this.todo(); this.cambia(); }
    toma() { const a = this.ap; this.ap = {}; this.pasos = []; if (Object.keys(a).length) (S.j[this.j] = S.j[this.j] || {}).ult = { ...a }; return a; }
    limpia() { for (const k in this.lab) { this.lab[k].quita(); } this.lab = {}; }
    botones(txt, f, sub) { const t = this.total(); return [{ t: 'Deshacer', f: () => this.deshace(), d: !this.on || !t }, { t: 'Quitar', f: () => this.quita(), d: !this.on || !t }, { t: t ? 'Doblar' : 'Repetir', f: () => this.repite(), d: !this.on || (!t && !S.j[this.j]?.ult) }, { t: txt, s: sub ?? (t ? fmt(t) : ''), f, p: 1 }]; }
    // la casa recoge lo perdido y luego paga
    async cobra(det, grande) { const casa = [0, -5.2], pi = det.filter(d => !d.vuelve), ga = det.filter(d => d.vuelve); if (pi.length) { Son.barre(); pi.forEach(d => this.pinta(d.id, 0)); await Promise.all(pi.map(d => Escena.vuela(this.pos(d.id), casa, d.ap, 0, 5))); } if (ga.length) { const pg = ga.filter(d => d.neto > 0); if (pg.length) { Son.fichas(grande ? 16 : 8); await Promise.all(pg.map(d => Escena.vuela(casa, this.pos(d.id), d.neto, 0, 7))); } ga.forEach(d => this.pinta(d.id, d.vuelve)); await espera(600); Son.fichas(6); ga.forEach(d => this.pinta(d.id, 0)); saldo(S.bal, true); await Promise.all(ga.map(d => Escena.vuela(this.pos(d.id), [0, 6.6], d.vuelve, 0, 6))); } saldo(S.bal, true); }
  }

  /* ── Navegación ── */
  let pieK = '', pieH = 0; // el encuadre no salta cuando cambian los botones
  const mide = () => { const s = $('juego'); if (s.hidden || !actual) return; const w = s.clientWidth, h = s.clientHeight; if (w && h) { const k = actual + w + '-' + h; if (pieK !== k) { pieK = k; pieH = 0; } pieH = Math.max(pieH, $('pie').offsetHeight); Escena.talla(w, h, 58, pieH - 14); } };
  async function abre(id) {
    if (S.lim.pausa > Date.now()) return aviso('Tienes una pausa activa. Vuelve cuando termine.'); const J = JUEGOS[id]; if (App.sin3d && !J.maquina) return aviso('Este navegador no puede mostrar las mesas 3D. Prueba en Safari o Chrome actualizado.'); Son.boton(); Son.abre();
    $('carga').classList.add('ve'); $('cargaI').src = `img/port-${id}.webp`; $('cargaT').textContent = J.nombre; actual = id; document.body.dataset.v = 'juego'; $('lobby').hidden = true; $('juego').hidden = false; $('etiquetas').innerHTML = ''; $('gT').textContent = J.nombre; $('gS').textContent = sala().n; tempo = S.op.rap ? .5 : 1; Escena.tempo(tempo); extra(null); hist([]); lado(null); $('maq').hidden = !J.maquina; $('mesa3d').hidden = !!J.maquina; saldo();
    const t0 = Date.now(); if (!J.maquina) { const im = $('placa'); await new Promise(r => { const u = `img/mesa-${id}.webp`; if (im.getAttribute('src') === u && im.complete) return r(); im.onload = im.onerror = r; im.src = u; }); try { await im.decode(); } catch {} mide(); Escena.mesa(id); Escena.activa(true); }
    await J.abre(); if (id !== 'poker' && !J.maquina) Platica.abre(); mide(); await new Promise(r => setTimeout(r, Math.max(0, 650 - (Date.now() - t0)))); $('carga').classList.remove('ve'); if (S.op.mus) Son.musica(true);
  }
  function salir() { if (!actual) return; const J = JUEGOS[actual]; if (J.ocupado && J.ocupado()) return aviso('Termina la jugada antes de salir.'); J.cierra && J.cierra(); gen++; turnoV++; Platica.cierra(); Escena.activa(false); actual = null; document.body.dataset.v = 'lobby'; $('juego').hidden = true; $('lobby').hidden = false; $('res').classList.remove('ve'); guarda(); pinta(); saldo(); }
  const hoja = (h) => { $('hojaC').innerHTML = h; $('hoja').classList.add('ve'); $('velo').classList.add('ve'); $('hojaC').scrollTop = 0; }; const cierraHoja = () => { $('hoja').classList.remove('ve'); $('velo').classList.remove('ve'); };

  /* ── Lobby ── */
  const nivel = () => { let i = 0; NIVEL.forEach((n, k) => { if (S.pts >= n[1]) i = k; }); const a = NIVEL[i], b = NIVEL[i + 1]; return { i, n: a[0], sig: b && b[0], falta: b ? b[1] - S.pts : 0, k: b ? (S.pts - a[1]) / (b[1] - a[1]) : 1 }; };
  const hace = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'ahora' : m < 60 ? `hace ${m} min` : m < 1440 ? `hace ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString('es-MX'); };
  function pinta() {
    document.querySelectorAll('[data-sala]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sala === S.sala)); $('salaT').textContent = S.sala === 'vip' ? 'Fichas desde $50,000, hasta $10 millones por mano.' : 'Fichas desde $100, hasta $250,000 por mano.';
    $('cartelera').innerHTML = orden.map((id, i) => { const J = JUEGOS[id]; return `<button class="pos" data-j="${id}"><img src="img/port-${id}.webp" alt="" width="780" height="1040" ${i > 1 ? 'loading="lazy"' : ''}><span><b>${J.nombre}</b><small>${J.sub}</small></span></button>`; }).join('');
    const tot = Object.values(S.est).reduce((a, e) => ({ n: a.n + e.n, ap: a.ap + e.ap, neto: a.neto + e.neto }), { n: 0, ap: 0, neto: 0 });
    $('actL').innerHTML = S.act.length ? S.act.slice(0, 40).map(a => `<li><div><b>${JUEGOS[a.j].nombre}</b><small>${a.d || 'Apuesta ' + fmt(a.ap)} · ${hace(a.t)}</small></div><span class="num ${a.neto > 0 ? 'g' : a.neto < 0 ? 'p' : ''}">${a.neto ? signo(a.neto) : 'Sin cambio'}</span></li>`).join('') : '<li class="vac">Aquí verás cada jugada con su resultado. Abre una mesa para empezar.</li>';
    $('actR').innerHTML = [['Resultado', signo(tot.neto)], ['Jugadas', tot.n.toLocaleString('es-MX')], ['Total apostado', fmt(tot.ap)]].map(([a, b]) => `<div><span>${a}</span><b class="num">${b}</b></div>`).join(''); graf();
    const N = nivel(); $('nivN').textContent = 'Nivel ' + N.n; $('nivB').style.width = Math.round(N.k * 100) + '%'; $('nivT').textContent = N.sig ? `${S.pts.toLocaleString('es-MX')} puntos. Te faltan ${N.falta.toLocaleString('es-MX')} para ${N.sig}.` : `${S.pts.toLocaleString('es-MX')} puntos. Estás en el nivel más alto.`;
    $('perJ').innerHTML = orden.filter(id => S.est[id]).map(id => { const e = S.est[id]; return `<tr><td>${JUEGOS[id].nombre}</td><td>${e.n.toLocaleString('es-MX')}</td><td>${signo(e.neto)}</td></tr>`; }).join('') || '<tr><td colspan="3">Todavía no hay jugadas.</td></tr>';
    $('oMud').checked = !S.op.mudo; $('oVol').value = S.op.vol; $('oMus').checked = S.op.mus; $('oVoz').checked = S.op.voz; $('oPla').checked = S.op.plat; $('oRap').checked = S.op.rap; $('oLim').value = S.lim.perdida; $('oAvi').value = S.lim.aviso; $('pausaT').textContent = S.lim.pausa > Date.now() ? 'Pausa activa hasta ' + new Date(S.lim.pausa).toLocaleString('es-MX', { weekday: 'short', hour: 'numeric', minute: '2-digit' }) + '.' : 'Bloquea todas las mesas por el tiempo que elijas. No se puede cancelar antes.'; saldo();
  }
  function graf() { const s = $('graf'), w = s.clientWidth, d = S.serie; if (!w) return; const lo = Math.min(...d), hi = Math.max(...d), r = hi - lo || 1, X = i => 4 + (w - 12) * (d.length > 1 ? i / (d.length - 1) : 0), Y = v => 112 - (v - lo) / r * 84, p = d.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' '); s.innerHTML = `<polygon points="4,124 ${p} ${X(d.length - 1)},124" fill="#e6c07a2e"/><polyline points="${p}" fill="none" stroke="#f7e4b2" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${X(d.length - 1)}" cy="${Y(d.at(-1))}" r="4.5" fill="#fff"/><text x="0" y="13" font-size="13" fill="#fbf4e4">Saldo máximo ${fmt(hi)}</text>`; }
  function tab(t) { tabA = t; document.querySelectorAll('.vista').forEach(v => v.hidden = v.id !== 'v-' + t); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === t ? 'page' : 'false')); $('lobby').scrollTop = 0; pinta(); }
  function cambiaSala(s) { if (S.sala === s) return; S.sala = s; sel = SALAS[s].f[1]; guarda(); Son.placa(); pinta(); }
  async function probar() {
    const p = $('pruebaT'), L = [['val', 'v-pkreparte-1', 'Valeria'], ['ram', [...Voces.LISTAS].find(i => i.startsWith('r-')), 'Ramiro'], ['dama', 'dama-gana-1', 'Regina'], ['torre', 'torre-llega-1', 'Tomás'], ['alfil', 'alfil-llega-1', 'Íker'], ['rey', 'rey-llega-1', 'Elena'], ['peon', 'peon-llega-1', 'Beto']];
    S.op.mudo = false; S.op.voz = true; if (S.op.vol < .3) S.op.vol = .8; guarda(); sonido(); $('oMud').checked = $('oVoz').checked = true; $('oVol').value = S.op.vol; $('prueba').disabled = true;
    let ok = 0; for (const [, id, n] of L) { p.textContent = `${n}: «${Voces.F[id].t}»`; const ms = await Son.voz(id, true); if (ms) ok++; await new Promise(r => setTimeout(r, ms ? ms + 250 : 300)); }
    p.textContent = ok < L.length ? 'No se pudieron cargar todas las voces. Revisa tu conexión y prueba otra vez.' : Son.estado() !== 'running' ? 'El teléfono tiene bloqueado el audio. Cierra la app por completo, ábrela y prueba otra vez.' : 'Listo, hablaron los siete. Si no oíste nada, sube el volumen con los botones del teléfono y revisa que no esté conectado a otros audífonos o bocina.'; $('prueba').disabled = false;
  }
  const sonido = () => { Son.mudo = S.op.mudo; Son.vol_ = S.op.vol; Son.vol(); document.querySelectorAll('.js-mudo').forEach(b => { b.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${S.op.mudo ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a9 9 0 0 1 0 12"/>'}</svg>`; b.setAttribute('aria-label', S.op.mudo ? 'Activar sonido' : 'Silenciar'); }); };

  function eventos() {
    document.addEventListener('click', e => { const j = e.target.closest('[data-j]'), t = e.target.closest('[data-tab]'), s = e.target.closest('[data-sala]'), m = e.target.closest('.js-mudo'), p = e.target.closest('[data-pausa]'); if (j) abre(j.dataset.j); else if (t) { Son.boton(); tab(t.dataset.tab); } else if (s) cambiaSala(s.dataset.sala); else if (m) { S.op.mudo = !S.op.mudo; sonido(); guarda(); Son.ficha(); if ($('oMud')) $('oMud').checked = !S.op.mudo; } else if (p) { const h = +p.dataset.pausa; dialogo('¿Tomar un descanso?', `Se bloquean todas las mesas por ${h === 1 ? 'una hora' : h + ' horas'}. No se puede cancelar antes.`, 'Activar pausa', () => { S.lim.pausa = Date.now() + h * 3600000; guarda(); pinta(); }, 'Cancelar'); } });
    $('atras').onclick = salir; $('info').onclick = () => { Son.boton(); hoja(JUEGOS[actual].reglas()); JUEGOS[actual].alAbrirReglas?.(); }; $('cierraH').onclick = $('velo').onclick = cierraHoja; $('recarga').onclick = recarga;
    $('oMud').onchange = e => { S.op.mudo = !e.target.checked; sonido(); guarda(); Son.ficha(); }; $('oVol').oninput = e => { S.op.vol = +e.target.value; sonido(); }; $('oVol').onchange = () => { guarda(); Son.ficha(); }; $('oMus').onchange = e => { S.op.mus = e.target.checked; guarda(); Son.musica(S.op.mus); }; $('oVoz').onchange = e => { S.op.voz = e.target.checked; guarda(); }; $('oPla').onchange = e => { S.op.plat = e.target.checked; guarda(); Son.boton(); }; $('oRap').onchange = e => { S.op.rap = e.target.checked; guarda(); Son.boton(); }; $('oLim').onchange = e => { S.lim.perdida = +e.target.value; guarda(); aviso(S.lim.perdida ? 'Límite activado.' : 'Sin límite de pérdida.'); }; $('oAvi').onchange = e => { S.lim.aviso = +e.target.value; guarda(); };
    $('cero').onclick = () => dialogo('¿Empezar de cero?', 'Se borran saldo, puntos, actividad y ajustes de este dispositivo.', 'Borrar todo', () => { S = base(); S.mayor = true; ses = { t: Date.now(), neto: 0, aviso: Date.now() }; guarda(); sonido(); pinta(); aviso('Listo, saldo nuevo de 25 millones.'); }, 'Cancelar');
    $('entra').onclick = () => { S.mayor = true; guarda(); Son.abre(); Son.placa(); $('entrada').classList.add('va'); setTimeout(() => $('entrada').remove(), 700); };
    $('lVoz').hidden = !Voces.LISTAS.size; for (const t of ['touchend', 'click']) addEventListener(t, () => { if (!S.op.mudo) Son.despierta(); }, { capture: true, passive: true }); $('prueba').onclick = probar; addEventListener('pointerdown', () => { if (S.op.mus) Son.musica(true); }, { once: true });
    new ResizeObserver(() => { mide(); if (actual) JUEGOS[actual].talla?.(); else if (tabA === 'actividad') graf(); }).observe(document.body);
    const c = $('lz'), xy = e => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, ev = (n, e) => { const J = JUEGOS[actual]; if (J && J[n]) { const [x, y] = xy(e), m = Escena.mundo(x, y); J[n](m, { x, y, e }); } };
    c.onpointerdown = e => { try { c.setPointerCapture(e.pointerId); } catch {} ev('baja', e); }; c.onpointermove = e => ev('mueve', e); c.onpointerup = e => ev('sube', e); c.onpointercancel = e => ev('cancela', e);
    addEventListener('keydown', e => { if (!actual || $('dlg').open || e.ctrlKey || e.metaKey || e.altKey || e.target.matches('input,select')) return; if (e.key === 'Escape') return cierraHoja(); const n = '12345'.indexOf(e.key); if (n >= 0 && e.key) { sel = sala().f[n]; marca(); } else if (e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); $('acc').querySelector('.pri')?.click(); } else JUEGOS[actual].tecla?.(e.key.toLowerCase()); });
  }
  async function inicia(d) {
    let g = d && d.v === 1 ? d : null; if (!g) try { g = JSON.parse(localStorage.getItem(CLAVE)); } catch {} if (g && g.v === 1) { const b = base(); S = { ...b, ...g, op: { ...b.op, ...g.op }, lim: { ...b.lim, ...g.lim } }; if (!g.vozOk) S.op.voz = S.op.plat = true; /* las primeras versiones guardaban las voces apagadas */ }
    if (S.enJuego) { S.bal += S.enJuego; S.enJuego = 0; guarda(); } // una mano interrumpida se anula y se devuelve
    sel = sala().f[1]; sonido(); eventos(); tab('lobby'); if (S.mayor) $('entrada').remove(); else $('entrada').hidden = false;
    try { await Promise.race([Promise.all(['40px Marcellus', '400 40px Figtree', '600 40px Figtree', '800 40px Figtree'].map(f => document.fonts.load(f, 'Salón $9'))), new Promise(r => setTimeout(r, 4000))]); await Escena.inicia($('lz'), $('placa')); } catch (e) { console.error(e); App.sin3d = true; aviso('Este navegador no pudo iniciar las mesas 3D. Las maquinitas sí funcionan.'); }
    listo = true; document.body.dataset.listo = 1;
  }
  let listo = false;
  function arranca() { const h = window.claude?.hot; h?.snapshot?.(() => S); h?.ready ? h.ready(inicia) : inicia(h?.data); }
  return { JUEGOS, Tablero, arranca, guarda, espera, saldo, registra, puede, aviso, dialogo, sinFondos, di, cartel, fichas, acciones, extra, hist, lado, Platica, etiqueta, hoja, cierraHoja, salir, abre, mide, suena, corto: Dibujo.corto, get S() { return S; }, get sala() { return sala(); }, get sel() { return sel; }, get tempo() { return tempo; }, get actual() { return actual; } };
})();
