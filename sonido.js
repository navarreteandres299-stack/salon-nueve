// Sonidos sintetizados del salón: fichas, placas, cartas, premios y música
const Son = (() => {
  let ac, sal, ruido, sala;
  const abre = () => {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
      ac = new AC(); sal = ac.createGain(); const comp = ac.createDynamicsCompressor(); sal.connect(comp).connect(ac.destination);
      ruido = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const ir = ac.createBuffer(2, ac.sampleRate * .9, ac.sampleRate);
      for (let c = 0; c < 2; c++) { const x = ir.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length) ** 4; }
      sala = ac.createConvolver(); sala.buffer = ir; const g = ac.createGain(); g.gain.value = .16; sala.connect(g).connect(sal);
      vol();
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
    return true;
  };
  // iPhone: que suene aunque el botón de silencio esté puesto, y que el audio reviva después de una llamada o de salir de la app
  let mudita, tR;
  const despierta = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; else if (/iP(hone|ad|od)/.test(navigator.userAgent) && !mudita) { const n = 4000, b = new Uint8Array(44 + n).fill(128), d = new DataView(b.buffer), w = (o, s) => [...s].forEach((c, i) => b[o + i] = c.charCodeAt(0)); w(0, 'RIFF'); d.setUint32(4, 36 + n, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 1, true); d.setUint32(24, 8000, true); d.setUint32(28, 8000, true); d.setUint16(32, 1, true); d.setUint16(34, 8, true); w(36, 'data'); d.setUint32(40, n, true); mudita = new Audio(URL.createObjectURL(new Blob([b], { type: 'audio/wav' }))); mudita.loop = true; } if (mudita && mudita.paused) mudita.play().catch(() => {}); } catch {}
    const viejo = ac; if (!abre() || ac.state === 'running') return; clearTimeout(tR);
    tR = setTimeout(() => { if (viejo && ac === viejo && ac.state !== 'running' && !document.hidden) { try { ac.close(); } catch {} ac = null; actualV = null; } }, 1500); // si no revive, el siguiente toque crea uno nuevo
  };
  document.addEventListener('visibilitychange', () => { if (mudita) document.hidden ? mudita.pause() : mudita.play().catch(() => {}); if (ac && !document.hidden) ac.resume().catch(() => {}); });
  const vol = () => { if (sal) sal.gain.value = api.mudo ? 0 : api.vol_; };
  const env = (t, a, d, pan = 0) => { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(a, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + d); let o = g; if (ac.createStereoPanner) { o = ac.createStereoPanner(); o.pan.value = pan; g.connect(o); } o.connect(sal); o.connect(sala); return g; };
  const soplo = (t, tipo, f1, f2, q, a, d, pan) => { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = ruido; f.type = tipo; f.Q.value = q; f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + d); s.connect(f).connect(env(t, a, d, pan)); s.start(t, Math.random() * .7, d + .05); };
  const tono = (t, f, a, d, tipo = 'sine', pan) => { const o = ac.createOscillator(); o.type = tipo; o.frequency.value = f; o.connect(env(t, a, d, pan)); o.start(t); o.stop(t + d + .05); };
  // Ficha de arcilla: golpe seco + dos parciales inarmónicos y un rebote
  const golpe = (t, a, pan) => { const k = .92 + Math.random() * .16; soplo(t, 'bandpass', 3800 * k, 2600 * k, 1.4, a, .035, pan); tono(t, 2350 * k, a * .34, .05, 'sine', pan); tono(t, 4120 * k, a * .2, .032, 'sine', pan); tono(t, 640 * k, a * .3, .03, 'triangle', pan); };
  const campana = (t, f, a, d) => { tono(t, f, a, d); tono(t, f * 2.76, a * .35, d * .5); tono(t, f * 5.4, a * .14, d * .25); };
  const S_ = {
    ficha: (pan = 0) => { const t = ac.currentTime; golpe(t, .6, pan); golpe(t + .045 + Math.random() * .02, .26, pan); golpe(t + .085, .1, pan); },
    fichas: (n = 6) => { let t = ac.currentTime; for (let i = 0; i < n; i++) { golpe(t, .28 + Math.random() * .3, Math.random() * .8 - .4); t += .035 + Math.random() * .05; } },
    barre: () => { const t = ac.currentTime; soplo(t, 'bandpass', 900, 2200, .8, .22, .32, 0); for (let i = 0; i < 7; i++) golpe(t + .05 + i * .035, .16, -.2); },
    desliza: pan => soplo(ac.currentTime, 'bandpass', 5200, 1500, .7, .42, .15, pan),
    voltea: pan => { const t = ac.currentTime; soplo(t, 'highpass', 2600, 5200, .5, .2, .07, pan); soplo(t + .1, 'lowpass', 1500, 380, 1, .75, .06, pan); },
    baraja: () => { const t = ac.currentTime; for (const r of [0, .75]) { for (let i = 0; i < 30; i++) soplo(t + r + i * .015 + Math.random() * .006, 'bandpass', 3000 + i * 60, 1800, 1.1, .1 + i * .006, .025, i % 2 ? .3 : -.3); soplo(t + r + .5, 'lowpass', 2400, 500, .6, .4, .18, 0); } },
    cascada: (ms = 600, suave = 0) => { const t = ac.currentTime, n = Math.round(ms / 14); for (let i = 0; i < n; i++) { const u = t + i / n * ms / 1000 + Math.random() * .004; soplo(u, 'bandpass', 3400 + i / n * 1500 + Math.random() * 500, 1900, 1.3, (suave ? .13 : .2) + Math.random() * .07, .02, i % 2 ? .22 : -.22); } soplo(t + ms / 1000, 'lowpass', 1900, 500, .8, .4, .07, 0); },
    riega: (ms = 500) => { const t = ac.currentTime; for (let i = 0; i < ms / 26; i++) soplo(t + i * .026 + Math.random() * .012, 'bandpass', 2300 + Math.random() * 1900, 1200, .9, .11 + Math.random() * .06, .06, Math.random() - .5); },
    revuelve: (ms = 2000) => { const t = ac.currentTime, n = ms / 42; for (let i = 0; i < n; i++) { const w = .5 + .5 * Math.sin(i * .37); soplo(t + i * .042 + Math.random() * .02, 'bandpass', 1500 + Math.random() * 1700 + w * 700, 900, .7, .08 + w * .1, .11, Math.sin(i * .19) * .4); } },
    barreC: (ms = 700) => { const t = ac.currentTime; soplo(t, 'bandpass', 1500, 2700, .7, .2, ms / 1000, 0); for (let i = 0; i < ms / 60; i++) soplo(t + i * .06 + Math.random() * .02, 'highpass', 3200, 2000, .7, .1, .035, (i / (ms / 60) - .5) * .8); },
    toca: () => { const t = ac.currentTime; soplo(t, 'lowpass', 1500, 320, .9, .42, .06, 0); soplo(t + .004, 'bandpass', 3400, 1800, 1, .16, .025, 0); },
    lanza: (pan = 0) => { const t = ac.currentTime; soplo(t, 'highpass', 5200, 2800, .6, .24, .05, pan); soplo(t + .03, 'bandpass', 2600, 5200, .8, .3, .2, pan); soplo(t + .27, 'lowpass', 1500, 420, .8, .4, .05, pan); },
    puerta: (abre = 0) => { const t = ac.currentTime; if (abre) { soplo(t, 'lowpass', 240, 620, 1.2, .5, 1.1, 0); tono(t + .05, 62, .22, .9); } else { soplo(t, 'lowpass', 500, 200, 1, .35, .5, 0); soplo(t + .5, 'lowpass', 700, 90, .9, 1.1, .22, 0); tono(t + .5, 74, .5, .35); } },
    timbre: () => campana(ac.currentTime, 1318, .13, .9),
    gana: () => { const t = ac.currentTime; [523, 659, 784, 1047].forEach((f, i) => campana(t + i * .085, f, .17, .7)); },
    grande: () => { const t = ac.currentTime; [523, 659, 784, 1047, 1319, 1568, 2093].forEach((f, i) => campana(t + i * .08, f, .17, 1.1)); [523, 659, 784].forEach(f => tono(t + .6, f, .09, 1.3, 'triangle')); },
    pierde: () => { const t = ac.currentTime; tono(t, 233, .2, .3, 'triangle'); tono(t + .16, 175, .2, .5, 'triangle'); },
    empate: () => { const t = ac.currentTime; campana(t, 698, .13, .5); campana(t + .14, 698, .11, .6); },
    boton: () => tono(ac.currentTime, 880, .07, .04, 'triangle'),
    placa: (pan = 0) => { const t = ac.currentTime; soplo(t, 'lowpass', 2600, 700, 1, .75, .05, pan); tono(t, 1180, .16, .11, 'sine', pan); tono(t, 1790, .1, .07, 'sine', pan); golpe(t + .06, .16, pan); },
    dado: (v = 1) => { const t = ac.currentTime, k = .9 + Math.random() * .25; soplo(t, 'bandpass', 2400 * k, 1300 * k, 1.6, .5 * v, .03, Math.random() * .6 - .3); tono(t, 1650 * k, .16 * v, .035); tono(t, 520 * k, .22 * v, .05, 'triangle'); soplo(t, 'lowpass', 420, 160, .8, .45 * v, .07, 0); },
    agita: () => { const t = ac.currentTime; for (let i = 0; i < 7; i++) { const u = t + i * .062 + Math.random() * .02; soplo(u, 'bandpass', 2600 + Math.random() * 900, 1500, 1.8, .26, .026, 0); tono(u, 1900 + Math.random() * 500, .07, .03); } },
    bola: (s = 6.4) => { const t = ac.currentTime, b = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); b.buffer = ruido; b.loop = true; f.type = 'bandpass'; f.Q.value = 3.2; f.frequency.setValueAtTime(1500, t); f.frequency.linearRampToValueAtTime(620, t + s * .74); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .25); g.gain.linearRampToValueAtTime(.09, t + s * .7); g.gain.linearRampToValueAtTime(.0001, t + s * .76); b.connect(f).connect(g); g.connect(sal); g.connect(sala); b.start(t); b.stop(t + s * .8); for (let i = 0; i < 8; i++) { const u = t + s * (.74 + .235 * (1 - (1 - i / 8) ** 1.6)); tono(u, 2900 + Math.random() * 700, .13 * (1 - i / 10), .045); soplo(u, 'bandpass', 3600, 2200, 1.5, .2 * (1 - i / 10), .025, 0); } },
    rodillo: () => { const t = ac.currentTime; soplo(t, 'lowpass', 900, 240, 1.1, .6, .07, 0); tono(t, 150, .3, .08, 'triangle'); tono(t, 1250, .05, .04); },
    gira: (s = 1) => { const t = ac.currentTime; for (let i = 0; i < s * 22; i++) soplo(t + i / 22, 'bandpass', 1500, 900, 2, .05, .02, 0); },
    palanca: () => { const t = ac.currentTime; soplo(t, 'lowpass', 1400, 300, 1, .4, .1, 0); tono(t, 210, .2, .12, 'triangle'); },
    casi: () => { const t = ac.currentTime; for (let i = 0; i < 10; i++) tono(t + i * .09, 420 + i * 46, .05, .1, 'triangle'); },
    monedas: (n = 14) => { let t = ac.currentTime; for (let i = 0; i < n; i++) { const f = 2100 + Math.random() * 1500; tono(t, f, .09, .16); tono(t, f * 1.52, .05, .1); t += .045 + Math.random() * .04; } },
    turno: () => campana(ac.currentTime, 988, .1, .4),
    dobla: () => soplo(ac.currentTime, 'bandpass', 2200, 900, 2, .1, .09, 0),
    no: () => tono(ac.currentTime, 160, .22, .13, 'square'),
  };
  // Acorde de piano eléctrico y contrabajo para la música de salón
  let mus = null;
  const nota = m => 440 * 2 ** ((m - 69) / 12);
  const tecla = (t, m, a, d) => { const o = ac.createOscillator(), mo = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain(), f = nota(m); o.frequency.value = f; mo.frequency.value = f * 2; mg.gain.setValueAtTime(f * .7, t); mg.gain.exponentialRampToValueAtTime(f * .04, t + d); mo.connect(mg).connect(o.frequency); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(a, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(sal); g.connect(sala); o.start(t); mo.start(t); o.stop(t + d); mo.stop(t + d); };
  const VUELTA = [[38, [65, 69, 72, 76]], [43, [65, 69, 71, 76]], [36, [64, 67, 71, 74]], [45, [64, 67, 71, 73]], [38, [65, 69, 72, 76]], [43, [63, 65, 69, 71]], [36, [64, 67, 69, 74]], [36, [64, 67, 71, 74]]];
  function musica(on) {
    if (!on) { clearInterval(mus); mus = null; return; } if (mus || !abre()) return;
    let c = 0, prox = ac.currentTime + .1; const P = 60 / 76;
    mus = setInterval(() => { if (document.hidden || ac.state !== 'running') return; if (prox < ac.currentTime) prox = ac.currentTime + .1; while (prox < ac.currentTime + 1.2) {
      const [b, ac_] = VUELTA[c++ % 8], t = prox; ac_.forEach((m, i) => { tecla(t + i * .018, m, .022, 2.6); if (Math.random() < .6) tecla(t + P * 2.66 + i * .01, m, .013, 1.1); });
      [b, b + 7, b + 12, b + (Math.random() < .5 ? 10 : 7)].forEach((m, i) => tecla(t + i * P, m, .05, .75));
      if (Math.random() < .7) { const e = ac_[Math.floor(Math.random() * 4)] + 12; tecla(t + P * 1.66, e, .018, 1.3); tecla(t + P * 2, e - (Math.random() < .5 ? 2 : 3), .014, 1); }
      for (let i = 0; i < 4; i++) { soplo(t + i * P, 'highpass', 5200, 7800, .4, i % 2 ? .035 : .016, .13, .25); soplo(t + (i + .66) * P, 'highpass', 6500, 7800, .4, .011, .06, .25); }
      prox += P * 4; } }, 400);
  }
  // Voces grabadas: se decodifican una vez y salen por la misma mezcla
  const vz = {}; let actualV = null, med = null, hablando = null; const onda = new Uint8Array(512);
  const nivel = () => { if (!hablando) return null; med.getByteTimeDomainData(onda); let a = 0; for (const x of onda) a += (x - 128) ** 2; return { q: hablando.q, v: Math.min(1, Math.max(0, Math.sqrt(a / 512) / 128 * 7 - .06)) }; }; // para mover la boca de quien habla
  async function voz(id, corta) { if (api.mudo || !abre()) return 0; try { const b = vz[id] = vz[id] || await fetch(`voz/${id}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((si, no) => ac.decodeAudioData(a, si, no))); if (corta && actualV) try { actualV.stop(); } catch {} const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = 1.9; s.connect(g).connect(sal); try { med = med || ac.createAnalyser(); if (med.context !== ac) med = ac.createAnalyser(); med.fftSize = 512; s.connect(med); const q = /^v-/.test(id) ? 'val' : /^r-/.test(id) ? 'ram' : /^pl/.test(id) ? id.split('-')[2] : id.split('-')[0]; hablando = { q, s }; s.onended = () => { if (hablando && hablando.s === s) hablando = null; }; } catch {} s.start(); if (corta) actualV = s; return b.duration * 1000; } catch { return 0; } }
  const api = { nivel, vol, abre, despierta, estado: () => ac ? ac.state : 'sin abrir', musica, voz, mudo: false, vol_: .8 }; for (const k in S_) api[k] = (...a) => { try { if (!api.mudo && abre()) S_[k](...a); } catch {} };
  return api;
})();

