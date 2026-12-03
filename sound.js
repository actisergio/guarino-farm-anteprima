/* ===== Giovanni Guarino Farm — sound design =====
   Layer: musica di sottofondo, ambiente, click, hover, transizioni, particelle + suoni di scena sincronizzati al film.
   Il sito parte muto: il suono si attiva solo con l'icona in alto (la scelta resta valida da una pagina all'altra).

   SUONI DEFINITIVI: metti i file in sito/audio/ e scrivi qui il percorso del layer.
   Un layer con il percorso vuoto usa il suono provvisorio sintetizzato nel browser.
   - music: brano di sottofondo in loop (lieve; vuoto = musica provvisoria suonata dal browser)
   - ambient: loop continuo di natura (meglio .mp3 o .m4a, con inizio e fine che si raccordano; senza vento)
   - click / hover / transition / particle: suoni brevi; se ne metti piu' di uno, separati da virgola, ne sceglie uno a caso
*/
const SOUND_FILES = {
  music: "",        // es. "audio/musica-sottofondo.mp3"
  ambient: "",      // es. "audio/ambiente-noccioleto.mp3"
  click: "",        // es. "audio/click-legno.mp3"
  hover: "",        // es. "audio/hover-1.mp3, audio/hover-2.mp3"
  transition: "",   // es. "audio/transizione.mp3"
  particle: ""      // es. "audio/scintilla-1.mp3, audio/scintilla-2.mp3"
};
const SOUND_MIX = { master: 0.9, music: 0.32, ambient: 0.55, click: 0.7, hover: 0.35, transition: 0.6, particle: 0.45, scene: 0.9 };

/* ===== SUONI DI SCENA del film (sincronizzati ai fotogrammi, seguono lo scorrimento) =====
   Metti il file in sito/audio/ e scrivi il percorso accanto al suono. Vuoto = suono provvisorio sintetizzato.
   "colpo"  = suona una volta quando il film passa quel fotogramma andando avanti (nocciola, guscio, coperchio...).
   "scorre" = suona finche' il film e' dentro quell'intervallo e si sta scorrendo; il volume segue la velocita'
              (dai un file in loop, senza silenzio all'inizio e alla fine).
   "segue"  = la registrazione e' distesa su tutto l'intervallo: ogni punto dell'audio corrisponde a un fotogramma,
              va avanti solo se si scorre in avanti e alla velocita' dello scorrimento. */
const SCENE_FILES = {
  stacco: "",              // colpo  — il picciolo che si spezza e la foglia/il riccio che si muove: "tac"
  caduta: "",              // scorre — la nocciola che scende nell'aria (senza file resta muto: niente fruscio)
  guscio: "",              // colpo  — il guscio della nocciola che si spacca
  crema_filo: "",          // scorre — la crema densa che si stira e cola dal guscio
  crema_tocco: "",         // colpo  — il filo di crema che tocca il vasetto: il "plop" denso della crema
  crema_vasetto: "",       // scorre — la crema che cade nel vasetto di vetro e lo riempie
  coperchio_chiusura: "audio/coperchio-chiusura.mp3", // segue — dalla mano che prende il coperchio alla chiusura (registrazione vera)
  vasetto_alzato: ""       // colpo  — il vasetto sollevato dalla pietra
};
/* Fotogrammi dei due film (d = desktop 16:9, m = mobile 9:16). Cambiali solo se rimonti il film. */
const SCENES = {
  d: [ { id:"stacco", at:20 }, { id:"caduta", from:20, to:72 }, { id:"guscio", at:74 },
       { id:"crema_filo", from:78, to:160 }, { id:"crema_tocco", at:160 }, { id:"crema_vasetto", from:160, to:276 },
       { id:"coperchio_chiusura", from:292, to:342, segue:true }, { id:"vasetto_alzato", at:352 } ],
  m: [ { id:"stacco", at:12 }, { id:"caduta", from:12, to:76 }, { id:"guscio", at:78 },
       { id:"crema_filo", from:82, to:186 }, { id:"crema_tocco", at:186 }, { id:"crema_vasetto", from:186, to:308 },
       { id:"coperchio_chiusura", from:376, to:414, segue:true }, { id:"vasetto_alzato", at:420 } ]
};

(function(){
  "use strict";
  // suono ACCESO di base: la scelta "spento" vale solo per la visita in corso (sessionStorage),
  // a ogni nuova visita il sito riparte con il suono attivo
  const KEY = "gg-sound-v2";
  const store = { get(){ try { return sessionStorage.getItem(KEY); } catch(e){ return null; } },
                  set(v){ try { sessionStorage.setItem(KEY, v); } catch(e){} } };
  const AC = window.AudioContext || window.webkitAudioContext;
  let ctx = null, meter = null, master = null, bus = {}, buffers = {}, noise = null, brown = null;
  let wanted = store.get() !== "off", running = false, amb = null, birdsT = 0, progress = 0;

  /* ---------- motore ---------- */
  function boot(){
    if (ctx || !AC) return !!ctx;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .25;
    master = ctx.createGain(); master.gain.value = 0;
    master.connect(comp).connect(ctx.destination);
    meter = ctx.createAnalyser(); meter.fftSize = 1024; master.connect(meter);
    for (const k of ["music","ambient","click","hover","transition","particle","scene"]){
      bus[k] = ctx.createGain(); bus[k].gain.value = SOUND_MIX[k]; bus[k].connect(master);
    }
    noise = makeNoise(false); brown = makeNoise(true);
    setTimeout(renderHits, 0);
    loadFiles();
    return true;
  }
  function makeNoise(isBrown){
    const len = ctx.sampleRate * 3, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++){
      const d = b.getChannelData(ch); let last = 0;
      for (let i = 0; i < len; i++){
        const w = Math.random() * 2 - 1;
        if (isBrown){ last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return b;
  }
  function loadFiles(){
    for (const k in SCENE_FILES){
      const u = (SCENE_FILES[k] || "").trim(); if (!u) continue;
      fetch(u).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a)).then(buf => { buffers["scene:" + k] = buf; }).catch(() => {});
    }
    for (const k in SOUND_FILES){
      const list = (SOUND_FILES[k] || "").split(",").map(s => s.trim()).filter(Boolean);
      if (!list.length) continue;
      buffers[k] = [];
      list.forEach(u => fetch(u).then(r => r.arrayBuffer()).then(a => ctx.decodeAudioData(a))
        .then(buf => { buffers[k].push(buf); if (k === "ambient" && running) restartAmbient(); if (k === "music" && running){ stopMusic(); startMusic(); } })
        .catch(() => {}));
    }
  }
  const now = () => ctx.currentTime;
  const rnd = (a, b) => a + Math.random() * (b - a);
  function playBuffer(k, gain, pan){
    const list = buffers[k]; if (!list || !list.length) return false;
    const s = ctx.createBufferSource(); s.buffer = list[(Math.random() * list.length) | 0];
    const g = ctx.createGain(); g.gain.value = gain;
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p){ p.pan.value = pan || 0; s.connect(g).connect(p).connect(bus[k]); } else s.connect(g).connect(bus[k]);
    s.start(); return true;
  }
  function env(g, t, peak, a, d){
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
  }
  function panner(v){ const p = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain(); if (p.pan) p.pan.value = v; return p; }

  /* ---------- 1. ambiente: la natura della campagna, senza vento ----------
     Solo grilli della sera, lontani (gli uccelli sono stati tolti; il codice resta ma non viene chiamato).
     Nessun letto di rumore continuo: non c'e' niente che si possa sentire come vento. */
  let space = null, birdWave = null, crT = 0, lastDove = -99, motifs = null;
  function makeSpace(){
    // coda d'aria aperta: da' distanza agli uccelli (riverbero breve, non un fruscio continuo)
    const len = (ctx.sampleRate * 1.6) | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++){ const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.4); }
    const cv = ctx.createConvolver(); cv.buffer = ir;
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 4500;
    const g = ctx.createGain(); g.gain.value = .3;
    cv.connect(lp).connect(g).connect(bus.ambient);
    return cv;
  }
  function birdOut(pan, level){
    const g = ctx.createGain(); g.gain.value = level;
    const p = panner(pan); g.connect(p); p.connect(bus.ambient); p.connect(space);
    return g;
  }
  // una nota d'uccello: fischio con un filo di armonica, glissato, con trillo facoltativo
  function note(t, f0, f1, dur, peak, out, mid, vib){
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.setPeriodicWave(birdWave);
    o.frequency.setValueAtTime(f0, t);
    if (mid){ o.frequency.exponentialRampToValueAtTime(mid, t + dur * .4); o.frequency.exponentialRampToValueAtTime(f1, t + dur); }
    else o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    if (vib){ const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = vib; lg.gain.value = f0 * .04; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .05); }
    const a = Math.min(.014, dur * .25);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + dur * .55); g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(out); o.start(t); o.stop(t + dur + .05);
  }
  // il merlo ripete le sue frasi: ne inventa tre all'inizio e le varia ogni volta
  function makeMotif(){
    const n = (rnd(4, 8)) | 0, m = [];
    for (let i = 0; i < n; i++){
      const f = rnd(1500, 2900), d = rnd(.08, .26);
      m.push({ f0: f, f1: f * rnd(.82, 1.22), mid: Math.random() < .4 ? f * rnd(1.08, 1.3) : 0, d, gap: rnd(.03, .12) });
    }
    return { notes: m, twitter: Math.random() < .6 };
  }
  const BIRDS = {
    merlo(t, dist){
      const mo = motifs[(Math.random() * motifs.length) | 0], out = birdOut(rnd(-.7, .7), dist);
      let x = t; const k = rnd(.96, 1.04);
      mo.notes.forEach(nt => { note(x, nt.f0 * k, nt.f1 * k, nt.d, .05, out, nt.mid && nt.mid * k, Math.random() < .25 ? rnd(18, 30) : 0); x += nt.d + nt.gap; });
      if (mo.twitter){ const c = (rnd(3, 7)) | 0; for (let i = 0; i < c; i++){ const f = rnd(4200, 6200); note(x, f, f * rnd(.7, .9), .028, .022, out); x += rnd(.035, .055); } }
    },
    passero(t, dist){
      const out = birdOut(rnd(-.9, .9), dist), c = (rnd(2, 7)) | 0; let x = t;
      for (let i = 0; i < c; i++){ const f = rnd(2900, 3500); note(x, f, f * rnd(.9, 1.05), rnd(.06, .09), .026, out, f * rnd(1.25, 1.45)); x += rnd(.14, .38); }
    },
    cinciallegra(t, dist){
      const out = birdOut(rnd(-.8, .8), dist), c = (rnd(3, 6)) | 0, hi = rnd(4700, 5600), lo = hi * rnd(.64, .72); let x = t;
      for (let i = 0; i < c; i++){ note(x, hi, hi * .97, .085, .02, out); note(x + .11, lo, lo * .96, .11, .022, out); x += rnd(.32, .4); }
    },
    tortora(t, dist){ // lontana, bassa e morbida: "cu-cuuu-cu"
      const out = birdOut(rnd(-.6, .6), dist * .9), base = rnd(470, 540), r = (rnd(2, 4)) | 0; let x = t;
      for (let i = 0; i < r; i++){
        note(x, base, base * .97, .24, .08, out);
        note(x + .36, base * 1.06, base * 1.0, .55, .1, out);
        note(x + 1.02, base * .94, base * .9, .32, .075, out);
        x += rnd(2.1, 2.6);
      }
    }
  };
  function bird(){
    const t = now() + .05, dist = .55 + .45 * (1 - progress);   // in volo (fine del film) gli uccelli sono piu' lontani
    let r = Math.random();
    if (r < .14 && t - lastDove > 22){ lastDove = t; return BIRDS.tortora(t, dist); }
    r = Math.random();
    if (r < .42) BIRDS.merlo(t, dist); else if (r < .74) BIRDS.passero(t, dist); else BIRDS.cinciallegra(t, dist);
  }
  // grilli: ogni grillo e' un fischio acuto acceso a impulsi (3-4 impulsi per verso), ognuno col suo ritmo
  function startCrickets(cg){
    const list = [0, 1, 2].map(i => {
      const o = ctx.createOscillator(), g = ctx.createGain(), p = panner([-.6, .55, .1][i]);
      o.frequency.value = rnd(4300, 4900); g.gain.value = 0;
      o.connect(g).connect(p).connect(cg); o.start();
      return { o, g, next: now() + rnd(.2, 2), period: rnd(.55, .9), pulses: 3 + (Math.random() < .5 ? 1 : 0), lvl: [.01, .0075, .005][i], rest: 0 };
    });
    const plan = () => {
      const until = now() + 1.2;
      for (const c of list){
        while (c.next < until){
          if (Math.random() < .03){ c.next += rnd(2, 6); continue; }       // pausa ogni tanto, come in natura
          let x = c.next;
          for (let k = 0; k < c.pulses; k++){
            c.g.gain.setValueAtTime(0, x); c.g.gain.linearRampToValueAtTime(c.lvl, x + .004);
            c.g.gain.setValueAtTime(c.lvl, x + .012); c.g.gain.linearRampToValueAtTime(0, x + .017); x += .032;
          }
          c.next += c.period * rnd(.94, 1.06);
        }
      }
      crT = setTimeout(plan, 800);
    };
    plan();
    return list;
  }
  function startAmbient(){
    if (amb || !ctx) return;
    if (buffers.ambient && buffers.ambient.length){
      const s = ctx.createBufferSource(); s.buffer = buffers.ambient[0]; s.loop = true;
      const g = ctx.createGain(); g.gain.value = 0; s.connect(g).connect(bus.ambient); s.start();
      g.gain.setTargetAtTime(1, now(), 1.2);
      amb = { stop(){ g.gain.setTargetAtTime(0, now(), .4); setTimeout(() => s.stop(), 1500); }, file:true };
      return;
    }
    if (!space) space = makeSpace();
    if (!birdWave) birdWave = ctx.createPeriodicWave(new Float32Array([0, 0, 0, 0]), new Float32Array([0, 1, .14, .04]));
    if (!motifs) motifs = [makeMotif(), makeMotif(), makeMotif()];
    const cg = ctx.createGain(); cg.gain.value = 0; cg.connect(bus.ambient);
    cg.gain.setTargetAtTime(1, now(), 2);
    const crickets = startCrickets(cg);
    amb = { cg, stop(){ clearTimeout(crT); cg.gain.setTargetAtTime(0, now(), .3);
      setTimeout(() => { crickets.forEach(c => { try { c.o.stop(); } catch(e){} }); cg.disconnect(); }, 1500); } };
    // niente canti d'uccello (richiesta del 2026-12-03): restano solo i grilli lontani sotto la musica
  }
  function restartAmbient(){ if (amb){ amb.stop(); amb = null; } startAmbient(); }
  function scheduleBirds(){
    clearTimeout(birdsT);
    birdsT = setTimeout(() => { if (running && amb && !amb.file) bird(); scheduleBirds(); }, rnd(2200, 6500));
  }
  function setProgress(p){
    progress = p;
    if (!amb || amb.file || !ctx) return;
    // salendo verso la vista dall'alto i grilli si allontanano un po'
    amb.cg.gain.setTargetAtTime(1 - p * .45, now(), .6);
  }

  /* ---------- 0. musica di sottofondo: lieve, calda, lenta ----------
     Un tappeto morbido di accordi (Re maggiore) e poche note di pianoforte ovattato, sparse.
     Se in SOUND_FILES.music c'e' un brano, suona quello in loop al posto di questa. */
  let mus = null, musT = 0;
  const CHORDS = [   // Re maj9 - Si min7 - Sol maj7 - La sus: frequenze in Hz
    [146.83, 185.00, 220.00, 329.63], [123.47, 146.83, 185.00, 220.00],
    [98.00, 123.47, 146.83, 185.00], [110.00, 146.83, 164.81, 220.00]
  ];
  const MELODY = [293.66, 329.63, 369.99, 440.00, 493.88, 587.33, 659.25, 739.99]; // pentatonica di Re
  function padChord(t, notes, dur, out){
    notes.forEach((f, i) => {
      [-4, 4].forEach(cents => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = f; o.detune.value = cents + i;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.016, t + 2.6);
        g.gain.setValueAtTime(.016, t + dur - .4); g.gain.linearRampToValueAtTime(0, t + dur + 2.6);
        o.connect(g).connect(out); o.start(t); o.stop(t + dur + 2.7);
      });
    });
  }
  function pianoNote(t, f, peak, out){
    // pianoforte ovattato: fondamentale + armoniche deboli, attacco morbido e coda lunga
    const g = ctx.createGain(), p = panner(rnd(-.35, .35));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .02);
    g.gain.exponentialRampToValueAtTime(peak * .35, t + .6); g.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
    g.connect(p); p.connect(out); if (space) p.connect(space);
    [[1, 1], [2, .28], [3, .08]].forEach(([m, a]) => {
      const o = ctx.createOscillator(), og = ctx.createGain();
      o.frequency.value = f * m; og.gain.value = a; o.connect(og).connect(g); o.start(t); o.stop(t + 3.3);
    });
  }
  function startMusic(){
    if (mus || !ctx) return;
    const out = ctx.createGain(); out.gain.value = 0; out.connect(bus.music);
    out.gain.setTargetAtTime(1, now(), 2.5);
    if (buffers.music && buffers.music.length){
      const s = ctx.createBufferSource(); s.buffer = buffers.music[0]; s.loop = true; s.connect(out); s.start();
      mus = { out, stop(){ out.gain.setTargetAtTime(0, now(), .5); setTimeout(() => { try { s.stop(); } catch(e){} out.disconnect(); }, 2500); } };
      return;
    }
    if (!space) space = makeSpace();
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1100; lp.connect(out);   // tappeto scuro e morbido
    const BAR = 8;                                  // secondi per accordo
    let next = now() + .1, ci = 0, lastNote = -1;
    const plan = () => {
      const until = now() + 2;
      while (next < until){
        padChord(next, CHORDS[ci], BAR, lp);
        // poche note per accordo, mai fitte: 2-4 in 8 secondi
        let x = next + rnd(.6, 1.6); const n = 2 + (Math.random() * 3 | 0);
        for (let k = 0; k < n && x < next + BAR - 1; k++){
          let j; do { j = Math.random() * MELODY.length | 0; } while (j === lastNote);
          lastNote = j; pianoNote(x, MELODY[j], .05, out);
          x += rnd(1.4, 2.8);
        }
        next += BAR; ci = (ci + 1) % CHORDS.length;
      }
      musT = setTimeout(plan, 1000);
    };
    plan();
    mus = { out, stop(){ clearTimeout(musT); out.gain.setTargetAtTime(0, now(), .5); setTimeout(() => out.disconnect(), 4000); } };
  }
  function stopMusic(){ if (mus){ mus.stop(); mus = null; } }

  /* ---------- 2. click: tocco di legno caldo ---------- */
  function click(){
    if (!running) return;
    if (playBuffer("click", 1)) return;
    const t = now();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = "triangle"; o.frequency.setValueAtTime(420, t); o.frequency.exponentialRampToValueAtTime(170, t + .07);
    env(g, t, .32, .002, .11); o.connect(g).connect(bus.click); o.start(t); o.stop(t + .14);
    const n = ctx.createBufferSource(); n.buffer = noise;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 1.4;
    const ng = ctx.createGain(); env(ng, t, .09, .001, .035);
    n.connect(bp).connect(ng).connect(bus.click); n.start(t, rnd(0, 2)); n.stop(t + .05);
  }

  /* ---------- 3. hover: scintillio di vetro, appena accennato ---------- */
  function hover(){
    if (!running) return;
    if (playBuffer("hover", 1, rnd(-.2, .2))) return;
    const t = now(), f = [1318.5, 1568, 1760][(Math.random() * 3) | 0];
    [1, 1.5].forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = f * m;
      env(g, t, i ? .02 : .045, .006, .16); o.connect(g).connect(bus.hover); o.start(t); o.stop(t + .2);
    });
  }

  /* ---------- 4. transizione: soffio d'aria che attraversa lo spazio ---------- */
  function transition(dir){
    if (!running) return;
    const d = dir < 0 ? -1 : 1;
    if (playBuffer("transition", 1, 0)) return;
    const t = now(), dur = .95;
    const n = ctx.createBufferSource(); n.buffer = noise;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = .9;
    bp.frequency.setValueAtTime(320, t); bp.frequency.exponentialRampToValueAtTime(2200, t + dur * .45); bp.frequency.exponentialRampToValueAtTime(520, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.2, t + dur * .42); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    const p = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (p){ p.pan.setValueAtTime(-.7 * d, t); p.pan.linearRampToValueAtTime(.7 * d, t + dur); n.connect(bp).connect(g).connect(p).connect(bus.transition); }
    else n.connect(bp).connect(g).connect(bus.transition);
    n.start(t, rnd(0, 1.5)); n.stop(t + dur + .05);
  }

  /* ---------- 5. particelle: pulviscolo dorato che tintinna ---------- */
  let lastParticle = 0;
  function particle(force){
    if (!running) return;
    const t = now(); if (!force && t - lastParticle < .09) return; lastParticle = t;
    if (playBuffer("particle", rnd(.6, 1), rnd(-.7, .7))) return;
    const notes = [1567.98, 1760, 2093, 2349.3, 2637, 3136];
    const k = (rnd(1, 3.6)) | 0;
    for (let i = 0; i < k; i++){
      const s = t + i * rnd(.03, .1), o = ctx.createOscillator(), g = ctx.createGain();
      o.type = "sine"; o.frequency.value = notes[(Math.random() * notes.length) | 0];
      env(g, s, rnd(.012, .03), .003, rnd(.35, .7));
      o.connect(g).connect(panner(rnd(-.8, .8))).connect(bus.particle); o.start(s); o.stop(s + .8);
    }
  }

  /* ---------- 6. suoni di scena del film ---------- */
  // piccoli mattoni per i suoni provvisori
  function burst(t, freq, q, peak, dur, dest){
    const n = ctx.createBufferSource(); n.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); env(g, t, peak, .001, dur);
    n.connect(f).connect(g).connect(dest);
    n.start(t, rnd(0, 2.5)); n.stop(t + dur + .03);
    return n;
  }
  function tone(t, freq, peak, a, d, dest, type, toFreq){
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
    if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + a + d);
    env(g, t, peak, a, d); o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + .05);
  }
  function rustle(t, dur, peak, dest){
    // foglie: rumore acuto con un tremolio irregolare
    const n = ctx.createBufferSource(); n.buffer = noise;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 4200; f.Q.value = .8;
    const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t);
    let x = t;
    while (x < t + dur){ const v = peak * rnd(.25, 1) * (1 - (x - t) / dur); g.gain.linearRampToValueAtTime(Math.max(.0001, v), x + .012); x += rnd(.018, .05); }
    g.gain.linearRampToValueAtTime(.0001, t + dur + .05);
    n.connect(f).connect(g).connect(dest); n.start(t, rnd(0, 2)); n.stop(t + dur + .1);
  }
  const HITS = {
    stacco(t, d){ // il picciolo che si spezza: due scatti secchi + il riccio e le foglie che si muovono
      burst(t, 2600, 2.5, .5, .012, d); burst(t + .018, 3800, 3, .3, .009, d);
      tone(t, 520, .12, .001, .05, d, "triangle", 240);
      rustle(t + .01, .55, .16, d);
    },
    guscio(t, d){ // il guscio legnoso che si crepa: crepitio rapido + corpo del guscio
      const k = 4 + (Math.random() * 3 | 0);
      for (let i = 0; i < k; i++) burst(t + i * rnd(.008, .022), rnd(1800, 4200), rnd(2, 5), rnd(.25, .55) * (1 - i / k * .5), rnd(.006, .014), d);
      tone(t, 340, .22, .001, .06, d, "triangle", 160);
      tone(t + .004, 1150, .05, .001, .05, d, "sine", 700);
    },
    crema_tocco(t, d){ // il filo di crema tocca il vasetto: "plop" denso e morbido, corpo basso + schiocco umido + vetro ovattato
      tone(t, 190, .38, .004, .14, d, "sine", 62);
      tone(t + .006, 420, .1, .003, .07, d, "sine", 180);
      const n = ctx.createBufferSource(); n.buffer = brown;
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(1400, t); f.frequency.exponentialRampToValueAtTime(260, t + .16); f.Q.value = 3;
      const g = ctx.createGain(); env(g, t, .55, .003, .17);
      n.connect(f).connect(g).connect(d); n.start(t, rnd(0, 2)); n.stop(t + .25);
      burst(t + .002, 950, 1.4, .14, .03, d);
      [1180, 1730].forEach((fq, i) => tone(t + .01, fq, [.018, .009][i], .002, .3, d));
      tone(t + .1, 260, .06, .006, .06, d, "sine", 430);          // piccola bolla che si richiude
    },
    vasetto_alzato(t, d){ // il vetro che si stacca dalla pietra
      burst(t, 900, 1.2, .12, .05, d);
      tone(t, 130, .1, .004, .12, d, "sine", 90);
    }
  };
  /* ---------- audio al contrario: quando si torna indietro con lo scorrimento ----------
     I suoni di scena si sentono anche scorrendo all'indietro, rovesciati, come se il film tornasse indietro. */
  function reversedCopy(buf, maxSec){
    const len = maxSec ? Math.min(buf.length, Math.round(maxSec * buf.sampleRate)) : buf.length;
    const fade = maxSec ? Math.round(len * .45) : 0;                     // coda sfumata: rovesciata diventa un attacco morbido
    const r = ctx.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
    for (let ch = 0; ch < buf.numberOfChannels; ch++){
      const src = buf.getChannelData(ch), dst = r.getChannelData(ch);
      for (let i = 0; i < len; i++){
        let v = src[i];
        if (fade && i > len - fade) v *= (len - i) / fade;
        dst[len - 1 - i] = v;
      }
    }
    return r;
  }
  function revOf(key){ const k = key + ":rev"; if (!buffers[k] && buffers[key]) buffers[k] = reversedCopy(buffers[key]); return buffers[k]; }
  // i colpi sintetizzati si registrano una volta (OfflineAudioContext) per poterli rovesciare
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  function renderHits(){
    if (!OAC) return;
    for (const id in HITS){
      if (buffers["hit:" + id] || buffers["scene:" + id]) continue;
      const sr = ctx.sampleRate, off = new OAC(2, Math.round(sr * 1.2), sr), keep = ctx;
      ctx = off;
      try { HITS[id](.002, off.destination); } catch(e){ ctx = keep; continue; }
      ctx = keep;
      const done = b => { buffers["hit:" + id] = b; };
      const pr = off.startRendering(); if (pr && pr.then) pr.then(done, () => {}); else off.oncomplete = e => done(e.renderedBuffer);
    }
  }
  function hitRev(id){                                                   // colpo rovesciato, corto per restare a tempo col film
    const k = "hitrev:" + id; if (buffers[k]) return buffers[k];
    const b = buffers["scene:" + id] || buffers["hit:" + id];
    return b ? (buffers[k] = reversedCopy(b, .32)) : null;
  }

  // suoni che seguono lo scorrimento: una catena sempre pronta, il volume lo decide la velocita'
  function makeLoop(id){
    const out = ctx.createGain(); out.gain.value = 0; out.connect(bus.scene);
    const L = { out, id, acc: 0, src: null };
    const buf = buffers["scene:" + id];
    if (buf){
      const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(out); s.start(); L.src = s;
      L.rate = v => s.playbackRate.setTargetAtTime(v, now(), .1);
      return L;
    }
    if (id === "caduta"){
      // nessun suono provvisorio: allo scorrere non deve sentirsi nessun fruscio
    } else if (id === "crema_filo"){ // massa densa che si stira: solo gorgogli lenti e morbidi, nessun rumore di fondo
      L.tick = (moved) => { if (Math.random() < moved * .18) tone(now(), rnd(110, 170), .12, .02, .2, out, "sine", rnd(70, 100)); };
    } else if (id === "crema_vasetto"){ // crema che cade nel vetro: bolle dense che salgono di tono mentre il vasetto si riempie
      L.tick = (moved, k) => {
        if (Math.random() < moved * .3){ const b = 220 + k * 420; tone(now(), b, .1, .008, .12, out, "sine", b * 1.6); }
      };
    }
    return L;
  }
  let filmId = null, lastFrame = -1, loops = {}, motion = 0;
  // "segue": la registrazione avanza insieme ai fotogrammi (posizione audio = posizione nel tratto di film)
  const SEG = {};
  function segStop(S){
    if (!S.src) return;
    const t = now(); S.g.gain.cancelScheduledValues(t); S.g.gain.setTargetAtTime(0, t, .015);
    const src = S.src; setTimeout(() => { try { src.stop(); } catch(e){} }, 120);
    S.src = null; S.rate = 0;
  }
  function segUpdate(c, frame){
    const buf = buffers["scene:" + c.id]; if (!buf) return;
    const S = SEG[c.id] || (SEG[c.id] = { src: null, g: null, pos: 0, rate: 0, t: now(), f: frame, fps: 0, moveT: -9, dir: 0, way: 1 });
    const t = now(), dt = Math.max(.001, t - S.t), df = frame - S.f;
    S.t = t; S.f = frame;
    if (S.src) S.pos += S.rate * dt;                                   // dove si trova ora l'audio (nel buffer che suona)
    const span = c.to - c.from, dur = buf.duration;
    const inside = frame >= c.from && frame <= c.to;
    if (!inside || Math.abs(df) > 40){ segStop(S); S.fps = 0; return; } // fuori dal tratto o salto (ancora/menu): silenzio
    if (df !== 0){
      const w = df > 0 ? 1 : -1;
      if (w !== S.way){ S.way = w; S.fps = 0; }                          // cambio di verso: si riparte da capo con la velocita'
      const gap = Math.min(.25, Math.max(.008, t - S.moveT)); S.fps += (Math.abs(df) / gap - S.fps) * .4; S.moveT = t;
    }
    if (t - S.moveT > .22){ segStop(S); S.fps = 0; return; }             // fermo: l'audio si ferma con il film
    const way = S.way, fpos = (frame - c.from) / span * dur;
    const target = way > 0 ? fpos : dur - fpos;                          // avanti: audio dritto; indietro: audio rovesciato
    if (target >= dur - .02) { segStop(S); return; }
    let rate = Math.min(2, Math.max(.5, S.fps * dur / span));            // velocita' dello scorrimento -> velocita' dell'audio
    const lag = target - S.pos;                                          // >0 audio indietro, <0 audio avanti
    if (!S.src || S.dir !== way || lag > .12 || lag < -.3){              // parte (o si riallinea / cambia verso) nel punto giusto
      segStop(S);
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = way > 0 ? buf : revOf("scene:" + c.id);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .008);
      src.connect(g).connect(bus.scene); src.start(t, target);
      S.src = src; S.g = g; S.pos = target; S.dir = way;
      if (window.__ggDebug) (window.__ggLog = window.__ggLog || []).push(c.id + (way < 0 ? "<" : "") + "@" + frame + ":" + target.toFixed(2) + "s");
    } else rate = Math.max(.05, rate * (1 + Math.max(-.9, Math.min(.25, lag * 3))));   // se e' avanti rallenta fino quasi a fermarsi, se e' indietro accelera
    S.src.playbackRate.setTargetAtTime(rate, t, .03); S.rate = rate;
  }
  function sceneUpdate(id, frame){
    if (!running) { lastFrame = frame; return; }
    const list = SCENES[id]; if (!list) return;
    if (filmId !== id){ filmId = id; lastFrame = frame; }
    const moved = Math.abs(frame - lastFrame);
    motion += (Math.min(moved, 6) - motion) * .35;          // velocita' lisciata (fotogrammi per giro)
    const fwd = frame > lastFrame;
    for (const c of list){
      if (c.segue){ segUpdate(c, frame); continue; }
      if (c.at !== undefined){
        // colpo: andando avanti suona dritto, tornando indietro rovesciato (non se si e' saltato via con ancora/menu)
        if (fwd && lastFrame < c.at && frame >= c.at && frame - lastFrame < 40){
          const t = now() + .005;
          if (window.__ggDebug) (window.__ggLog = window.__ggLog || []).push(c.id + "@" + frame);
          if (buffers["scene:" + c.id]){ const s = ctx.createBufferSource(); s.buffer = buffers["scene:" + c.id]; s.connect(bus.scene); s.start(t); }
          else if (HITS[c.id]) HITS[c.id](t, bus.scene);
        } else if (!fwd && lastFrame >= c.at && frame < c.at && lastFrame - frame < 40){
          // tornando indietro: lo stesso colpo, rovesciato
          const rb = hitRev(c.id);
          if (window.__ggDebug) (window.__ggLog = window.__ggLog || []).push(c.id + "<@" + frame);
          if (rb){ const s = ctx.createBufferSource(); s.buffer = rb; s.connect(bus.scene); s.start(now() + .005); }
        }
      } else {
        const inside = frame >= c.from && frame <= c.to;
        let L = loops[c.id];
        if (inside && !L) L = loops[c.id] = makeLoop(c.id);
        if (!L) continue;
        const k = (frame - c.from) / Math.max(1, c.to - c.from);   // 0..1 dentro la scena
        const level = inside ? Math.min(1, motion / 1.6) : 0;
        if (Math.abs(level - (L.lv || 0)) > .01 || (level === 0 && L.lv !== 0)){ L.out.gain.setTargetAtTime(level, now(), level > (L.lv || 0) ? .05 : .18); L.lv = level; }
        if (inside && moved > 0){ if (L.tick) L.tick(moved, k); if (L.rate) L.rate(.9 + k * .25); }
        if (!inside && L.idle === undefined) L.idle = now();
        if (inside) L.idle = undefined;
        if (L.idle !== undefined && now() - L.idle > 2){ try { L.src && L.src.stop(); } catch(e){} L.out.disconnect(); delete loops[c.id]; }
      }
    }
    lastFrame = frame;
  }
  function stopScenes(){ for (const k in loops){ const L = loops[k]; L.out.gain.setTargetAtTime(0, now(), .1); } for (const k in SEG) segStop(SEG[k]); }

  /* ---------- accensione / spegnimento ---------- */
  function start(){
    if (!boot()) return;
    const go = () => {
      if (running || !wanted) return;   // la stessa accensione puo' arrivare due volte (tentativo automatico + primo tocco)
      running = true;
      master.gain.cancelScheduledValues(now());
      master.gain.setTargetAtTime(SOUND_MIX.master, now(), .35);
      startMusic(); startAmbient(); setProgress(progress);
    };
    if (ctx.state === "suspended") ctx.resume().then(go, () => {}); else go();
  }
  function stop(){
    running = false; clearTimeout(birdsT); if (ctx) stopScenes();
    if (!ctx) return;
    master.gain.cancelScheduledValues(now());
    master.gain.setTargetAtTime(0, now(), .2);
    setTimeout(() => { if (!running){ if (amb){ amb.stop(); amb = null; } stopMusic(); } }, 900);
  }
  function set(on){
    wanted = on; store.set(on ? "on" : "off"); paint();
    if (on){ start(); particle(true); } else stop();
  }

  /* ---------- icona ---------- */
  const btn = document.getElementById("snd");
  function paint(){
    if (!btn) return;
    btn.classList.toggle("on", wanted);
    btn.setAttribute("aria-pressed", wanted ? "true" : "false");
    btn.setAttribute("aria-label", wanted ? "Disattiva il suono" : "Attiva il suono");
    btn.title = wanted ? "Suono attivo" : "Attiva il suono";
  }
  if (!AC && btn){ btn.hidden = true; }
  paint();
  let gestureStartT = -1;   // quando il primo tocco ha acceso il suono
  if (btn) btn.addEventListener("click", e => {
    e.stopPropagation();
    // se questo stesso tocco ha appena acceso il suono (prima era bloccato dal browser), non spegnerlo subito
    if (wanted && performance.now() - gestureStartT < 800) return;
    set(!wanted);
  });

  // suono acceso di base: si prova a partire subito; se il browser lo blocca finché non c'è un gesto,
  // parte al primo tocco, clic o tasto (regola dei browser, non aggirabile)
  if (wanted){
    const EV = ["pointerdown","pointerup","click","keydown","touchend"];
    const resume = () => {
      if (!wanted || running){ EV.forEach(ev => removeEventListener(ev, resume, true)); return; }
      gestureStartT = performance.now(); start();
      setTimeout(() => { if (running) EV.forEach(ev => removeEventListener(ev, resume, true)); }, 300);
    };
    EV.forEach(ev => addEventListener(ev, resume, true));
    if (AC) try { start(); } catch(e){}
  }
  document.addEventListener("visibilitychange", () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (running) ctx.resume();
  });

  /* ---------- collegamenti all'interfaccia ---------- */
  const SEL = "a, button, .btn, .order, .chips a, .card, .pill, .xmas-card, .bundle";
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;
  let lastHoverEl = null, lastHoverT = 0;
  if (finePointer){
    document.addEventListener("pointerover", e => {
      const el = e.target.closest && e.target.closest(SEL);
      if (!el || el === lastHoverEl) return;
      lastHoverEl = el;
      const t = performance.now(); if (t - lastHoverT < 70) return; lastHoverT = t;
      if (el.classList.contains("xmas-card")) particle(true); else hover();
    });
    document.addEventListener("pointerout", e => { if (lastHoverEl && !lastHoverEl.contains(e.relatedTarget)) lastHoverEl = null; });
  }
  document.addEventListener("pointerdown", e => {
    const el = e.target.closest && e.target.closest("a, button, .btn");
    if (el && el.id !== "snd") click();
  }, true);
  // uscita verso un'altra pagina del sito: soffio di transizione
  document.addEventListener("click", e => {
    const a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target === "_blank") return;
    const h = a.getAttribute("href") || "";
    if (/^(index|prodotti|chi-siamo|contatti)\.html/.test(h) && !h.includes("#")) transition(1);
  });
  // arrivo delle sezioni nelle pagine interne: piccolo scintillio
  if (!document.getElementById("film") && "IntersectionObserver" in window){
    const io = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting){ particle(); io.unobserve(en.target); } }), { threshold: .35 });
    document.querySelectorAll(".group, .pill, .ccard, .xmas-card, .split").forEach(s => io.observe(s));
  }

  window.GGSound = {
    get on(){ return running; },
    get state(){ return ctx ? ctx.state : "off"; },
    level(){ if (!meter) return 0; const d = new Float32Array(meter.fftSize); meter.getFloatTimeDomainData(d); let q = 0; for (const v of d) q += v * v; return Math.sqrt(q / d.length); },
    click, hover, transition, particle,
    progress: setProgress,
    // dal film: ogni giro riceve progresso, velocita', fotogramma mostrato e quale film (d/m)
    film(p, speed, frame, id){
      if (frame !== undefined && id && ctx) sceneUpdate(id, frame);
      if (!running) return;
      if (Math.abs(p - progress) > .005) setProgress(p);
      if (p < .07 && Math.abs(speed) > .15 && Math.random() < Math.min(.5, Math.abs(speed) * .08)) particle();
    }
  };
})();
