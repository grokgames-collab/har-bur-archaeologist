/* =========================================================
   SOUND ENGINE — 100% synthesized with the Web Audio API
   Instruments: lead, brass, flute, pluck (Karplus-Strong), bell (FM),
   bass, pad, drums (kick/snare/hat/darbuka/tabla/frame/gong/zill...)
   ========================================================= */
const SFX = (() => {
  let musicLP = null; let ctx = null, master, comp, musicBus, sfxBus, revSend, revOut, delaySend;
  const S = { master: 0.85, music: 0.6, sfx: 0.85, muted: false, voice: true };
  try { Object.assign(S, JSON.parse(localStorage.getItem('harbur_audio') || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem('harbur_audio', JSON.stringify(S)); } catch (e) {} };

  const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function n2m(s) { // "C#4", "Bb3"
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); if (!m) return null;
    return 12 * (parseInt(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  }

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ctx = new AC();
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
    master = ctx.createGain(); master.gain.value = S.muted ? 0 : S.master;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = S.music; musicLP = ctx.createBiquadFilter(); musicLP.type='lowpass'; musicLP.frequency.value=20000; musicLP.Q.value=0.5; musicBus.connect(musicLP); musicLP.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = S.sfx; sfxBus.connect(master);
    // reverb
    const conv = ctx.createConvolver(); conv.buffer = makeIR(2.8, 2.6);
    revSend = ctx.createGain(); revSend.gain.value = 1; revOut = ctx.createGain(); revOut.gain.value = 0.32;
    revSend.connect(conv); conv.connect(revOut); revOut.connect(master);
    // ping-pong-ish delay
    const dl = ctx.createDelay(1.5), dr = ctx.createDelay(1.5), fb = ctx.createGain(), lp = ctx.createBiquadFilter();
    dl.delayTime.value = 0.33; dr.delayTime.value = 0.5; fb.gain.value = 0.28; lp.type = 'lowpass'; lp.frequency.value = 3000;
    delaySend = ctx.createGain(); delaySend.gain.value = 1;
    const merger = ctx.createChannelMerger(2), dOut = ctx.createGain(); dOut.gain.value = 0.22;
    delaySend.connect(dl); dl.connect(lp); lp.connect(dr); dr.connect(fb); fb.connect(dl);
    dl.connect(merger, 0, 0); dr.connect(merger, 0, 1); merger.connect(dOut); dOut.connect(master);
    noiseBuf = makeNoise(2);
  }
  function makeIR(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 200 ? i / 200 : 1); }
    return b;
  }
  let noiseBuf;
  function makeNoise(sec) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; return b;
  }
  function noiseSrc() { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; return s; }

  // route helper: returns a gain node connected to dest (+ optional reverb/delay sends)
  function out(dest, vol, rev = 0.2, dly = 0, pan = 0) {
    const g = ctx.createGain(); g.gain.value = vol;
    let node = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    node.connect(dest);
    if (rev) { const r = ctx.createGain(); r.gain.value = rev; node.connect(r); r.connect(revSend); }
    if (dly) { const d = ctx.createGain(); d.gain.value = dly; node.connect(d); d.connect(delaySend); }
    return g;
  }
  function env(g, t, a, peak, d, sus, rel, end) {
    g.gain.cancelScheduledValues(t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + a);
    g.gain.setTargetAtTime(peak * sus, t + a, d);
    g.gain.setTargetAtTime(0.0001, end, rel);
  }

  /* ---------------- INSTRUMENTS ---------------- */
  const KS = {};
  function ksBuffer(midi, bright = 0.5, sec = 2.2) {
    const key = midi + '_' + bright; if (KS[key]) return KS[key];
    const sr = ctx.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f)), len = Math.floor(sr * sec);
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * bright);
    // pre-filter excitation for darker tone
    for (let k = 0; k < (1 - bright) * 3; k++) for (let i = 1; i < N; i++) ring[i] = 0.5 * (ring[i] + ring[i - 1]);
    let idx = 0; const damp = 0.4985 + bright * 0.0013;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % N];
      d[i] = a; ring[idx] = (a + b) * damp; idx = (idx + 1) % N;
    }
    KS[key] = buf; return buf;
  }
  const INST = {
    pluck(t, m, dur, v, o, dest) {
      const s = ctx.createBufferSource(); s.buffer = ksBuffer(m, o.bright ?? 0.6, Math.min(3, dur + (o.ring ?? 1.2)));
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.cut || 5000; f.Q.value = o.q || 0.7;
      const g = out(dest, v * (o.vol ?? 0.9), o.rev ?? 0.25, o.dly ?? 0, o.pan || 0);
      s.connect(f); f.connect(g);
      if (o.body) { const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = o.body; pk.gain.value = 6; pk.Q.value = 2; f.disconnect(); f.connect(pk); pk.connect(g); }
      g.gain.setValueAtTime(v * (o.vol ?? 0.9), t + dur + (o.ring ?? 1.2) * 0.6); g.gain.linearRampToValueAtTime(0.0001, t + dur + (o.ring ?? 1.2));
      s.start(t); s.stop(t + dur + (o.ring ?? 1.2) + 0.05);
    },
    lead(t, m, dur, v, o, dest) {
      const f0 = mtof(m), g = out(dest, 1, o.rev ?? 0.3, o.dly ?? 0.25, o.pan || 0), flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.value = o.cut || 2400; flt.Q.value = o.q || 2;
      const amp = ctx.createGain(); amp.connect(g); flt.connect(amp);
      const waves = o.waves || ['sawtooth', 'square'];
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = o.vibRate || 5.5; vg.gain.value = 0;
      vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f0 * (o.vib ?? 0.008), t + Math.min(0.5, dur * 0.6 + 0.1));
      vib.connect(vg);
      const oscs = waves.map((w, i) => { const os = ctx.createOscillator(); os.type = w; os.frequency.value = f0; os.detune.value = (i - (waves.length - 1) / 2) * (o.det ?? 9);
        vg.connect(os.frequency); const og = ctx.createGain(); og.gain.value = 1 / waves.length; os.connect(og); og.connect(flt); return os; });
      if (o.glide && o.from) { oscs.forEach(os => { os.frequency.setValueAtTime(mtof(o.from), t); os.frequency.exponentialRampToValueAtTime(f0, t + o.glide); }); }
      env(amp, t, o.att ?? 0.02, v * (o.vol ?? 0.35), 0.15, o.sus ?? 0.75, o.rel ?? 0.12, t + dur);
      if (o.fenv) { flt.frequency.setValueAtTime(o.cut * 0.3, t); flt.frequency.exponentialRampToValueAtTime(o.cut, t + o.fenv); }
      const end = t + dur + (o.rel ?? 0.12) * 6 + 0.1;
      oscs.forEach(os => { os.start(t); os.stop(end); }); vib.start(t); vib.stop(end);
    },
    flute(t, m, dur, v, o, dest) {
      const f0 = mtof(m), g = out(dest, 1, o.rev ?? 0.45, o.dly ?? 0.2, o.pan || 0);
      const amp = ctx.createGain(); amp.connect(g);
      const os = ctx.createOscillator(); os.type = 'sine'; os.frequency.value = f0;
      const os2 = ctx.createOscillator(); os2.type = 'triangle'; os2.frequency.value = f0 * 2; const g2 = ctx.createGain(); g2.gain.value = 0.12;
      const vib = ctx.createOscillator(), vg = ctx.createGain(); vib.frequency.value = 5; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f0 * 0.012, t + 0.35);
      vib.connect(vg); vg.connect(os.frequency);
      if (o.bend) { os.frequency.setValueAtTime(f0 * Math.pow(2, -o.bend / 12), t); os.frequency.exponentialRampToValueAtTime(f0, t + 0.12); }
      os.connect(amp); os2.connect(g2); g2.connect(amp);
      // breath
      const n = noiseSrc(), bp = ctx.createBiquadFilter(), ng = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = f0 * 2; bp.Q.value = 3;
      ng.gain.setValueAtTime(0.0001, t); ng.gain.linearRampToValueAtTime(v * 0.12, t + 0.03); ng.gain.setTargetAtTime(v * 0.03, t + 0.05, 0.1); ng.gain.setTargetAtTime(0.0001, t + dur, 0.05);
      n.connect(bp); bp.connect(ng); ng.connect(g);
      env(amp, t, o.att ?? 0.06, v * (o.vol ?? 0.42), 0.2, 0.85, 0.09, t + dur);
      const end = t + dur + 0.6; [os, os2, vib].forEach(x => { x.start(t); x.stop(end); }); n.start(t, Math.random()); n.stop(end);
    },
    bell(t, m, dur, v, o, dest) {
      const f0 = mtof(m), g = out(dest, 1, o.rev ?? 0.4, o.dly ?? 0.3, o.pan || 0), amp = ctx.createGain(); amp.connect(g);
      const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain();
      car.frequency.value = f0; mod.frequency.value = f0 * (o.ratio || 3.5);
      mg.gain.setValueAtTime(f0 * (o.index || 2.2), t); mg.gain.exponentialRampToValueAtTime(f0 * 0.05, t + (o.decay || 1.2));
      mod.connect(mg); mg.connect(car.frequency); car.connect(amp);
      amp.gain.setValueAtTime(0.0001, t); amp.gain.linearRampToValueAtTime(v * (o.vol ?? 0.25), t + 0.005); amp.gain.exponentialRampToValueAtTime(0.0001, t + (o.decay || 1.2) * 1.8);
      const end = t + (o.decay || 1.2) * 1.9; car.start(t); mod.start(t); car.stop(end); mod.stop(end);
    },
    epiano(t, m, dur, v, o, dest) { INST.bell(t, m, dur, v, Object.assign({ ratio: 1, index: 1.2, decay: 1.4, vol: 0.22 }, o), dest); },
    bass(t, m, dur, v, o, dest) {
      const f0 = mtof(m), g = out(dest, 1, o.rev ?? 0.05, 0, 0), amp = ctx.createGain(), flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.setValueAtTime(o.cut || 900, t); flt.frequency.exponentialRampToValueAtTime((o.cut || 900) * 0.35, t + 0.25); flt.Q.value = o.q || 4;
      const a = ctx.createOscillator(); a.type = o.wave || 'sawtooth'; a.frequency.value = f0;
      const b = ctx.createOscillator(); b.type = 'sine'; b.frequency.value = f0; const bg = ctx.createGain(); bg.gain.value = 0.9;
      a.connect(flt); flt.connect(amp); b.connect(bg); bg.connect(amp); amp.connect(g);
      env(amp, t, 0.008, v * (o.vol ?? 0.42), 0.12, o.sus ?? 0.6, 0.06, t + dur * 0.95);
      const end = t + dur + 0.5; a.start(t); b.start(t); a.stop(end); b.stop(end);
    },
    pad(t, m, dur, v, o, dest) {
      const f0 = mtof(m), g = out(dest, 1, o.rev ?? 0.5, 0, o.pan || 0), amp = ctx.createGain(), flt = ctx.createBiquadFilter();
      flt.type = 'lowpass'; flt.frequency.value = o.cut || 1400; flt.Q.value = 0.8;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.25; lg.gain.value = (o.cut || 1400) * 0.3; lfo.connect(lg); lg.connect(flt.frequency);
      const oscs = [-12, 0, 7].slice(0, o.voices || 2).concat([0]).map((d, i) => { const os = ctx.createOscillator(); os.type = o.wave || 'sawtooth'; os.frequency.value = f0; os.detune.value = (i % 2 ? 1 : -1) * (6 + i * 3); os.connect(flt); return os; });
      flt.connect(amp); amp.connect(g);
      env(amp, t, o.att ?? 0.5, v * (o.vol ?? 0.1), 0.6, 0.85, o.rel ?? 0.6, t + dur);
      const end = t + dur + (o.rel ?? 0.6) * 5; oscs.forEach(os => { os.start(t); os.stop(end); }); lfo.start(t); lfo.stop(end);
    },
    brass(t, m, dur, v, o, dest) {
      INST.lead(t, m, dur, v, Object.assign({ waves: ['sawtooth', 'sawtooth', 'sawtooth'], det: 7, cut: 2600, q: 1.2, fenv: 0.08, att: 0.03, vib: 0.006, vol: 0.32, rev: 0.3, dly: 0.08 }, o), dest);
    },
    strings(t, m, dur, v, o, dest) {
      INST.lead(t, m, dur, v, Object.assign({ waves: ['sawtooth', 'sawtooth'], det: 12, cut: 1800, q: 0.8, att: 0.12, vib: 0.007, vibRate: 5, sus: 0.9, rel: 0.25, vol: 0.22, rev: 0.5, dly: 0 }, o), dest);
    },
    stab(t, m, dur, v, o, dest) {
      INST.lead(t, m, Math.min(dur, 0.12), v, Object.assign({ waves: ['sawtooth', 'square'], det: 10, cut: 3000, q: 1, att: 0.005, sus: 0.3, rel: 0.05, vol: 0.28, rev: 0.25, dly: 0.05, vib: 0 }, o), dest);
    },
    drum(t, kind, dur, v, o, dest) { DRUM[kind] && DRUM[kind](t, v * (o.vol ?? 1), dest, o); },
  };

  /* ---------------- DRUMS ---------------- */
  function tone(t, dest, f1, f2, dec, vol, type = 'sine', rev = 0.1, pan = 0) {
    const g = out(dest, 1, rev, 0, pan), os = ctx.createOscillator(); os.type = type;
    os.frequency.setValueAtTime(f1, t); os.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dec * 0.6);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    os.connect(g); os.start(t); os.stop(t + dec + 0.05);
  }
  function nz(t, dest, type, freq, q, dec, vol, rev = 0.1, pan = 0, att = 0.001) {
    const g = out(dest, 1, rev, 0, pan), s = noiseSrc(), f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec);
    s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + att + dec + 0.05);
  }
  const DRUM = {
    k(t, v, d) { tone(t, d, 160, 42, 0.42, v * 0.9, 'sine', 0.02); nz(t, d, 'lowpass', 1200, 1, 0.02, v * 0.2, 0); },
    s(t, v, d) { tone(t, d, 220, 160, 0.12, v * 0.35, 'triangle', 0.2); nz(t, d, 'highpass', 1500, 0.7, 0.16, v * 0.42, 0.25); },
    br(t, v, d) { nz(t, d, 'bandpass', 3500, 0.6, 0.22, v * 0.18, 0.2, 0, 0.03); },
    h(t, v, d) { nz(t, d, 'highpass', 8000, 1, 0.04, v * 0.16, 0.05, 0.25); },
    oh(t, v, d) { nz(t, d, 'highpass', 7000, 1, 0.28, v * 0.13, 0.15, 0.25); },
    ride(t, v, d) { nz(t, d, 'bandpass', 9000, 2, 0.35, v * 0.12, 0.2, -0.2); tone(t, d, 5200, 5100, 0.4, v * 0.02, 'square', 0.2); },
    cl(t, v, d) { for (let i = 0; i < 3; i++) nz(t + i * 0.011, d, 'bandpass', 1400, 1.5, 0.05 + (i == 2 ? 0.12 : 0), v * 0.35, 0.3); },
    crash(t, v, d) { nz(t, d, 'highpass', 4000, 0.5, 1.8, v * 0.22, 0.5); },
    dum(t, v, d) { tone(t, d, 110, 70, 0.45, v * 0.8, 'sine', 0.15); nz(t, d, 'lowpass', 600, 1, 0.05, v * 0.2, 0.1); },
    tek(t, v, d) { nz(t, d, 'bandpass', 3200, 2, 0.06, v * 0.5, 0.2, 0.2); tone(t, d, 900, 700, 0.04, v * 0.15, 'sine', 0.1, 0.2); },
    ka(t, v, d) { nz(t, d, 'bandpass', 2400, 3, 0.04, v * 0.3, 0.2, -0.2); },
    na(t, v, d) { tone(t, d, 720, 690, 0.35, v * 0.35, 'sine', 0.25, 0.15); tone(t, d, 1440, 1400, 0.12, v * 0.1, 'sine', 0.1, 0.15); nz(t, d, 'bandpass', 3000, 3, 0.02, v * 0.2); },
    ge(t, v, d) { tone(t, d, 95, 140, 0.5, v * 0.7, 'sine', 0.2, -0.15); },
    dha(t, v, d) { DRUM.na(t, v, d); DRUM.ge(t, v, d); },
    tin(t, v, d) { tone(t, d, 820, 800, 0.15, v * 0.25, 'sine', 0.2, 0.15); },
    frame(t, v, d) { tone(t, d, 90, 60, 0.35, v * 0.6, 'sine', 0.3); nz(t, d, 'bandpass', 900, 1, 0.08, v * 0.25, 0.3); },
    tamb(t, v, d) { nz(t, d, 'highpass', 6000, 1, 0.12, v * 0.18, 0.2, 0.3, 0.005); for (let i = 0; i < 3; i++) tone(t + i * 0.008, d, 6500 + i * 900, 6400, 0.15, v * 0.02, 'square', 0.2, 0.3); },
    shk(t, v, d) { nz(t, d, 'bandpass', 6500, 1.2, 0.06, v * 0.15, 0.1, -0.3, 0.02); },
    wood(t, v, d) { tone(t, d, 1100, 1050, 0.07, v * 0.35, 'sine', 0.2, -0.2); },
    zill(t, v, d) { [2630, 3890, 5210].forEach((f, i) => tone(t, d, f, f, 1.6 - i * 0.3, v * 0.06, 'sine', 0.5, 0.3)); },
    gong(t, v, d) { [110, 167, 223, 297, 388].forEach((f, i) => tone(t, d, f * 1.02, f, 4 - i * 0.4, v * 0.12 / (i + 1), 'sine', 0.7)); nz(t, d, 'lowpass', 800, 1, 1.2, v * 0.05, 0.6, 0, 0.1); },
    taiko(t, v, d) { tone(t, d, 120, 55, 0.6, v, 'sine', 0.4); nz(t, d, 'lowpass', 400, 1, 0.1, v * 0.3, 0.3); },
    timp(t, v, d) { tone(t, d, 98, 92, 1.2, v * 0.7, 'sine', 0.4); tone(t, d, 147, 140, 0.8, v * 0.2, 'sine', 0.4); },
    snap(t, v, d) { nz(t, d, 'bandpass', 2200, 4, 0.05, v * 0.4, 0.4, 0.3); },
  };

  /* ---------------- SEQUENCER ---------------- */
  // pattern string parser: tokens separated by whitespace; '.' rest, '-' tie, '|' ignored, note "C#4" or drum code
  function P(str, opts = {}) {
    const st = opts.step || 1, out = []; let i = opts.at || 0, last = null;
    for (const tok of str.trim().split(/\s+/)) {
      if (tok === '|') continue;
      if (tok === '.') { last = null; i += st; continue; }
      if (tok === '-') { if (last) last.forEach(e => e[2] += st); i += st; continue; }
      const ev = [];
      for (let p of tok.split('+')) {
        let accent = 1; if (p.endsWith('!')) { accent = 1.3; p = p.slice(0, -1); } if (p.endsWith('_')) { accent = 0.55; p = p.slice(0, -1); }
        const m = n2m(p); const e = [i, m !== null ? m : p, st, (opts.vel ?? 0.8) * accent]; out.push(e); ev.push(e);
      }
      last = ev;
      i += st;
    }
    out.total = i;
    return out;
  }
  const rep = (s, n) => Array(n).fill(s).join(' ');

  const TRACKS = {};
  function T(name, def) { TRACKS[name] = def; }

  // ---------- TITLE: "Melbey's Theme" (D minor spy-jazz) ----------
  T('title', () => ({ bpm: 108, spb: 4, len: 16 * 8, swing: 0.16, parts: [
    { inst: 'bass', o: { cut: 700, vol: 0.5 }, ev: P(rep('D2 . . D2 . . D3 . C3 . . D2 . . A2 .', 2) + ' ' + rep('Bb1 . . Bb1 . . Bb2 . A1 . . A1 . . C#3 .', 1) + ' ' + rep('G1 . . G1 . . G2 . A1 . . A1 . . E2 .', 1) + ' ' + rep('D2 . . D2 . . D3 . C3 . . D2 . . A2 .', 2) + ' G1 . . G1 . . G2 . G1 . . G1 . . Bb2 . A1 . . A1 . . A2 . A1 . . E2 . C#2 . .') },
    { inst: 'brass', o: { pan: -0.1 }, ev: P('A4 - - - - - D5 - F5 - - - E5 - D5 - | C#5 - - - - - - - A4 - - - - - . . | Bb4 - - - - - D5 - G5 - - - F5 - E5 - | F5 - - - - - - - E5 - - - - - . . | D5 - - - F5 - A5 - - - G5 - F5 - E5 - | F5 - - - E5 - D5 - - - C#5 - D5 - E5 - | Bb4 - - - D5 - G5 - - - F5 - E5 - D5 - | C#5 - - - - - - - A4 - - - . . . .', { vel: 0.85 }) },
    { inst: 'epiano', o: { pan: 0.25, vol: 0.18 }, ev: P(rep('. . . . D4+F4+A4+C5 . . . . . . . . . D4+F4+A4 .', 2) + ' . . . . Bb3+D4+F4+A4 . . . . . . . . . Bb3+D4+F4 . . . . . G3+Bb3+D4+F4 . . . . . . . . . A3+C#4+G4 . ' + rep('. . . . D4+F4+A4+C5 . . . . . . . . . D4+F4+A4 .', 2) + ' . . . . G3+Bb3+D4+F4 . . . . . . . . . . . . . . . A3+C#4+E4+G4 . . . . . . . . . . .') },
    { inst: 'drum', ev: P(rep('ride . . ride_ ride . . ride_ ride . . ride_ ride . . ride_', 8)) },
    { inst: 'drum', ev: P(rep('k . . . br . . . k . . k br . . .', 7) + ' k . . . br . . . k . s_ s_ s s s! .') },
    { inst: 'drum', ev: P(rep('. . . . h . . . . . . . h . . .', 8), { vel: 0.6 }) },
    { inst: 'pad', o: { vol: 0.06, cut: 900 }, ev: P('D3+A3 - - - - - - - - - - - - - - - ' + rep('-', 16) + ' Bb2+F3 ' + rep('-', 15) + ' G2+D3 ' + rep('-', 7) + ' A2+E3 ' + rep('-', 7) + ' D3+A3 ' + rep('-', 31) + ' G2+D3 ' + rep('-', 15) + ' A2+E3 ' + rep('-', 15)) },
  ]}));

  // ---------- HQ / BRIEFING (sneaky pizzicato) ----------
  T('brief', () => ({ bpm: 96, spb: 4, len: 16 * 4, swing: 0.1, parts: [
    { inst: 'pluck', o: { bright: 0.35, vol: 0.7, ring: 0.3, cut: 2500 }, ev: P('D3 . . . F3 . . . A3 . G#3 . A3 . . . | D3 . . . F3 . . . A3 . Bb3 . A3 . . . | G3 . . . Bb3 . . . D4 . C#4 . D4 . . . | A2 . . . C#3 . . . E3 . G3 . F3 . E3 .') },
    { inst: 'bell', o: { vol: 0.12, decay: 1.6 }, ev: P('. . . . . . . . . . . . D6 . . . | . . . . . . . . . . . . F6 . . . | . . . . . . . . . . . . Bb5 . . . | . . . . . . . . . . . . A5 . C#6 .') },
    { inst: 'drum', ev: P(rep('wood . . . wood_ . . . wood . . . wood_ . . .', 4), { vel: 0.5 }) },
    { inst: 'drum', ev: P(rep('k . . . . . . . . . k . . . . .', 4), { vel: 0.6 }) },
    { inst: 'pad', o: { vol: 0.07, cut: 700 }, ev: P('D3+F3+A3 ' + rep('-', 31) + ' G2+Bb2+D3 ' + rep('-', 15) + ' A2+C#3+E3 ' + rep('-', 15)) },
  ]}));

  // ---------- EGYPT (Hijaz on D, maqsum rhythm, ney + oud) ----------
  T('egypt', () => ({ bpm: 100, spb: 2, len: 8 * 8, parts: [
    { inst: 'flute', o: { vol: 0.42 }, ev: P('D5 - Eb5 F#5 - G5 F#5 Eb5 | D5 - - - - . C5 D5 | Eb5 - F#5 G5 - A5 Bb5 A5 | G5 - F#5 - Eb5 - D5 - | A5 - Bb5 A5 G5 F#5 G5 A5 | F#5 - Eb5 - D5 - - . | C5 D5 Eb5 F#5 G5 F#5 Eb5 D5 | D5 - - - - - . .') },
    { inst: 'pluck', o: { bright: 0.45, vol: 0.75, body: 300, ring: 0.6, pan: -0.25 }, ev: P(rep('D3 . A3 . D3 Eb3 F#3 .', 3) + ' G3 . F#3 . Eb3 . D3 . ' + rep('D3 . A3 . D3 Eb3 F#3 .', 2) + ' C3 . G3 . C3 D3 Eb3 . D3 . A2 . D3 . . .') },
    { inst: 'pluck', o: { bright: 0.8, vol: 0.35, ring: 0.4, pan: 0.35, dly: 0.2 }, ev: P('. . . . . . . . | D6 Eb6 F#6 G6 A6 G6 F#6 Eb6 | . . . . . . . . | . . . . G5 A5 Bb5 A5 | . . . . . . . . | D6 C6 Bb5 A5 G5 F#5 Eb5 D5 | . . . . . . . . | . . . . . . . .') },
    { inst: 'drum', ev: P(rep('dum tek . tek dum . tek ka', 8)) },
    { inst: 'drum', ev: P('zill ' + rep('.', 31) + ' zill ' + rep('.', 31), { vel: 0.7 }) },
    { inst: 'drum', ev: P(rep('. shk shk shk . shk shk shk', 8), { vel: 0.4 }) },
    { inst: 'pad', o: { vol: 0.06, cut: 800, wave: 'triangle' }, ev: P('D3+A3 ' + rep('-', 63)) },
  ]}));

  // ---------- CHINA (G pentatonic, guzheng + dizi) ----------
  T('china', () => ({ bpm: 88, spb: 4, len: 16 * 8, parts: [
    { inst: 'flute', o: { vol: 0.4, bend: 1 }, ev: P('E5 - - - D5 - E5 - G5 - - - A5 - G5 - | E5 - - - - - - - D5 - - - B4 - - - | A4 - - - B4 - D5 - E5 - - - D5 - B4 - | A4 - - - - - - - - - - - . . . . | G5 - - - A5 - G5 - E5 - - - D5 - E5 - | D5 - - - B4 - A4 - B4 - - - D5 - - - | E5 - - - G5 - A5 - B5 - - - A5 - G5 - | E5 - - - - - - - - - - - . . . .') },
    { inst: 'pluck', o: { bright: 0.75, vol: 0.45, ring: 1.6, pan: 0.3, dly: 0.15 }, ev: P(rep('G3 D4 G4 B4 D5 B4 G4 D4 E3 B3 E4 G4 B4 G4 E4 B3', 2) + ' ' + rep('A3 E4 A4 B4 E5 B4 A4 E4 D3 A3 D4 G4 A4 G4 D4 A3', 1) + ' ' + rep('E3 B3 E4 G4 B4 G4 E4 B3', 2) + ' ' + rep('G3 D4 G4 B4 D5 B4 G4 D4 E3 B3 E4 G4 B4 G4 E4 B3', 1) + ' ' + 'C4 G4 C5 E5 G5 E5 C5 G4 D4 A4 D5 E5 A5 E5 D5 A4 ' + rep('G3 D4 G4 B4 D5 B4 G4 D4', 2) + ' ' + rep('E3 B3 E4 G4 B4 G4 E4 B3', 2), { vel: 0.6 }) },
    { inst: 'pluck', o: { bright: 0.5, vol: 0.7, ring: 1.5, pan: -0.2 }, ev: P(rep('G2 . . . . . . . E2 . . . . . . .', 2) + ' A2 . . . . . . . D2 . . . . . . . E2 . . . . . . . E2 . . . . . . . ' + rep('G2 . . . . . . . E2 . . . . . . .', 1) + ' C3 . . . . . . . D3 . . . . . . . G2 . . . . . . . . . . . . . . . E2 . . . . . . . . . . . . . . .') },
    { inst: 'drum', ev: P(rep('wood . . . . . wood_ . wood . . . . . . .', 8), { vel: 0.5 }) },
    { inst: 'drum', ev: P('gong ' + rep('.', 63) + ' taiko . . . . . . . taiko . . . . . . . ' + rep('.', 32) + ' taiko . . . taiko . . . taiko! . . . . . . .', { vel: 0.6 }) },
    { inst: 'pad', o: { vol: 0.05, cut: 1000 }, ev: P('G3+D4 ' + rep('-', 63) + ' E3+B3 ' + rep('-', 63)) },
  ]}));

  // ---------- INDIA (D lydian / Yaman-ish, tanpura + sitar + tabla) ----------
  T('india', () => ({ bpm: 92, spb: 2, len: 8 * 8, parts: [
    { inst: 'pluck', o: { bright: 0.9, vol: 0.55, ring: 0.9, body: 1800, pan: 0.15, dly: 0.12 }, ev: P('A4 - B4 C#5 D5 - C#5 B4 | A4 - G#4 - F#4 - E4 - | F#4 G#4 A4 B4 C#5 - B4 A4 | B4 - - - - - . . | . . . . . . . . | . . . . . . . . | E4 F#4 G#4 A4 B4 C#5 D5 E5 | D5 - - - - - . .') },
    { inst: 'flute', o: { vol: 0.38, bend: 2 }, ev: P('. . . . . . . . | . . . . . . . . | . . . . . . . . | . . . . . . . . | D5 - E5 D5 C#5 - B4 C#5 | A4 - B4 G#4 A4 - F#4 - | . . . . . . . . | . . . . . . . .') },
    { inst: 'pluck', o: { bright: 0.35, vol: 0.5, ring: 2.5, pan: -0.3 }, ev: P(rep('A2 . D3 . D3 . D2 .', 8), { vel: 0.5 }) },
    { inst: 'drum', ev: P(rep('dha! na_ na_ dha dha na_ na_ dha dha! tin tin tin na ge na_ dha', 4), { vel: 0.7 }) },
    { inst: 'drum', ev: P(rep('. . . . . . . shk', 8), { vel: 0.35 }) },
    { inst: 'pad', o: { vol: 0.05, cut: 900 }, ev: P('D3+A3 ' + rep('-', 63)) },
  ]}));

  // ---------- GREECE (7/8 kalamatianos, bouzouki tremolo) ----------
  T('greece', () => {
    // melody written in 8ths (7 per bar) then doubled to 16ths w/ tremolo
    const mel = 'D5 - - F5 - E5 D5 | C#5 - - D5 - E5 - | F5 - - G5 - A5 G5 | F5 - - E5 - D5 - | A5 - - Bb5 - A5 G5 | F5 - - G5 - E5 F5 | D5 - - E5 - C#5 E5 | D5 - - - - . .';
    const tm = mel.replace(/\|/g, '').trim().split(/\s+/).map(n => n === '.' ? '. .' : n === '-' ? '- -' : `${n} ${n}_`).join(' ');
    return { bpm: 152, spb: 2, len: 14 * 8, parts: [
      { inst: 'pluck', o: { bright: 0.95, vol: 0.5, ring: 0.35, body: 2200, pan: 0.15, dly: 0.08 }, ev: P(tm, { vel: 0.75 }) },
      { inst: 'pluck', o: { bright: 0.5, vol: 0.65, ring: 0.4, pan: -0.25 }, ev: P(
        rep('D3 . . . . . A3+D4+F4 . . . A3+D4+F4 . . .', 1) + ' ' + rep('A2 . . . . . A3+C#4+E4 . . . A3+C#4+E4 . . .', 1) + ' ' +
        rep('D3 . . . . . A3+D4+F4 . . . A3+D4+F4 . . .', 2) + ' ' + rep('G2 . . . . . G3+Bb3+D4 . . . G3+Bb3+D4 . . .', 1) + ' ' + rep('D3 . . . . . A3+D4+F4 . . . A3+D4+F4 . . .', 1) + ' ' +
        rep('A2 . . . . . A3+C#4+E4 . . . A3+C#4+E4 . . .', 1) + ' ' + rep('D3 . . . . . A3+D4+F4 . . . . . . .', 1)) },
      { inst: 'drum', ev: P(rep('frame . . . . . tamb . . . tamb . . .', 8)) },
      { inst: 'drum', ev: P(rep('. . tamb_ . . . . . tamb_ . . . tamb_ .', 8), { vel: 0.5 }) },
      { inst: 'pad', o: { vol: 0.045, cut: 1100 }, ev: P('D3+A3 ' + rep('-', 111)) },
    ]};
  });

  // ---------- MIDDLE EAST (D phrygian/Bayati flavor, oud + qanun + darbuka baladi) ----------
  T('mideast', () => ({ bpm: 96, spb: 2, len: 8 * 8, parts: [
    { inst: 'pluck', o: { bright: 0.55, vol: 0.7, ring: 0.7, body: 400, pan: -0.15 }, ev: P('D4 - Eb4 - F4 - G4 F4 | Eb4 - D4 - - - . . | F4 G4 A4 - Bb4 A4 G4 F4 | G4 - - - F4 Eb4 D4 - | A4 - Bb4 A4 G4 - F4 G4 | A4 - G4 F4 Eb4 - F4 - | D4 Eb4 F4 G4 A4 G4 F4 Eb4 | D4 - - - - - . .') },
    { inst: 'flute', o: { vol: 0.33, bend: 1 }, ev: P('D5 - Eb5 - F5 - G5 F5 | Eb5 - D5 - - - . . | . . . . . . . . | . . . . . . . . | A5 - Bb5 A5 G5 - F5 G5 | A5 - G5 F5 Eb5 - F5 - | . . . . . . . . | D5 - - - - - . .') },
    { inst: 'pluck', o: { bright: 0.85, vol: 0.28, ring: 0.3, pan: 0.35, dly: 0.12 }, ev: P(rep('. . . . . . . . ', 2) + ' D5 F5 A5 D6 A5 F5 D5 A4 ' + rep('. . . . . . . . ', 1) + rep('. . . . . . . . ', 2) + ' D6 C6 Bb5 A5 G5 F5 Eb5 D5 ' + ' . . . . . . . .') },
    { inst: 'drum', ev: P(rep('dum dum . tek dum . tek ka', 8)) },
    { inst: 'drum', ev: P(rep('. ka_ ka_ . . ka_ . ka_', 8), { vel: 0.5 }) },
    { inst: 'drum', ev: P(rep('tamb_ . . . tamb . . .', 8), { vel: 0.5 }) },
    { inst: 'bass', o: { cut: 500, vol: 0.35, wave: 'triangle' }, ev: P(rep('D2 . . . D2 . . . ', 3) + ' G2 . . . F2 . Eb2 . ' + rep('D2 . . . D2 . . . ', 2) + ' C2 . . . C2 . Eb2 . D2 . . . . . . .') },
  ]}));

  // ---------- U.S.A. (big-city swing in F) ----------
  T('usa', () => ({ bpm: 126, spb: 4, len: 16 * 8, swing: 0.17, parts: [
    { inst: 'brass', o: { pan: -0.1, vol: 0.3 }, ev: P('C5 - - - A4 - C5 - D5 - - - C5 - A4 - | F5 - - - - - - - D5 - - - C5 - - - | Bb4 - - - D5 - F5 - G5 - - - F5 - D5 - | F5 - - - - - - - - - - - . . . . | A5 - - - G5 - F5 - D5 - - - F5 - G5 - | A5 - - - - - - - G5 - - - F5 - D5 - | C5 - D5 - F5 - - - G5 - - - Ab5 - A5 - | F5 - - - - - - - . . . . F4! . . .') },
    { inst: 'bass', o: { cut: 800, vol: 0.45, wave: 'triangle' }, ev: P('F2 - - - A2 - - - C3 - - - D3 - - - | F2 - - - A2 - - - C3 - - - A2 - - - | Bb1 - - - D2 - - - F2 - - - Ab2 - - - | F2 - - - A2 - - - C3 - - - E2 - - - | D2 - - - F#2 - - - A2 - - - C3 - - - | G2 - - - Bb2 - - - C3 - - - E2 - - - | G2 - - - Bb2 - - - C2 - - - E2 - - - | F2 - - - C2 - - - F2 - - - E2 - - -') },
    { inst: 'epiano', o: { pan: 0.25, vol: 0.16 }, ev: P(rep('. . . . A3+D4+F4 . . A3+D4+F4 . . . . . . . .', 2) + ' . . . . Ab3+D4+F4 . . Ab3+D4+F4 . . . . . . . . . . . . A3+C4+F4 . . A3+C4+F4 . . . . . . . . . . . . F#3+C4+E4 . . F#3+C4+E4 . . . . . . . . . . . . Bb3+D4+F4 . . E3+Bb3+D4 . . . . . . . . . . . . Bb3+D4+F4 . . Bb3+C4+E4 . . . . . . . . . . . . A3+C4+F4 . . . . . . . . . . .') },
    { inst: 'drum', ev: P(rep('ride . . ride_ ride . . ride_ ride . . ride_ ride . . ride_', 8)) },
    { inst: 'drum', ev: P(rep('k . . . s . . k_ . . k . s . . .', 7) + ' k . . . s . . . k . s s s! . crash .') },
    { inst: 'drum', ev: P(rep('. . . . h . . . . . . . h . . .', 8), { vel: 0.6 }) },
  ]}));

  // ---------- TRAVEL (driving pulse) ----------
  T('travel', () => ({ bpm: 128, spb: 4, len: 16 * 4, parts: [
    { inst: 'bass', o: { cut: 1200, vol: 0.38 }, ev: P(rep('D2 D2 D3 D2 D2 D3 D2 D2', 2) + ' ' + rep('Bb1 Bb1 Bb2 Bb1 Bb1 Bb2 Bb1 Bb1', 2) + ' ' + rep('G1 G1 G2 G1 G1 G2 G1 G1', 2) + ' ' + rep('A1 A1 A2 A1 A1 A2 A1 A1', 2), { vel: 0.7 }) },
    { inst: 'bell', o: { vol: 0.1, decay: 0.5, pan: 0.3, dly: 0.3 }, ev: P(rep('D5 A5 F5 A5', 4) + ' ' + rep('D5 Bb5 F5 Bb5', 4) + ' ' + rep('D5 G5 Bb5 G5', 4) + ' ' + rep('C#5 A5 E5 A5', 4), { vel: 0.6 }) },
    { inst: 'strings', o: { vol: 0.16 }, ev: P('A4 ' + rep('-', 15) + ' F4 ' + rep('-', 15) + ' G4 ' + rep('-', 15) + ' E4 ' + rep('-', 15)) },
    { inst: 'drum', ev: P(rep('k . . . k . . . k . . . k . . .', 4)) },
    { inst: 'drum', ev: P(rep('. . h . . . h . . . h . . . h h', 4)) },
    { inst: 'drum', ev: P(rep('. . . . cl . . . . . . . cl . . .', 3) + ' . . . . cl . . . s_ s_ s s s s s! s!') },
  ]}));

  // ---------- CRIME COMPUTER ----------
  T('computer', () => ({ bpm: 112, spb: 4, len: 16 * 4, parts: [
    { inst: 'lead', o: { waves: ['square'], cut: 2200, vol: 0.12, rel: 0.05, dly: 0.35, pan: 0.2, vib: 0 }, ev: P(rep('A4 C5 E5 A5 E5 C5 A4 E4', 2) + ' ' + rep('F4 A4 C5 F5 C5 A4 F4 C4', 2) + ' ' + rep('D4 F4 A4 D5 A4 F4 D4 A3', 2) + ' ' + rep('E4 G#4 B4 E5 B4 G#4 E4 B3', 2), { vel: 0.6 }) },
    { inst: 'pad', o: { vol: 0.06, cut: 900 }, ev: P('A2+E3 ' + rep('-', 15) + ' F2+C3 ' + rep('-', 15) + ' D2+A2 ' + rep('-', 15) + ' E2+B2 ' + rep('-', 15)) },
    { inst: 'drum', ev: P(rep('k . . . . . . . k . k . . . . .', 4), { vel: 0.6 }) },
    { inst: 'drum', ev: P(rep('. . h_ . h . h_ . . . h_ . h . h_ h_', 4), { vel: 0.6 }) },
  ]}));

  // ---------- CHASE (final city) ----------
  T('chase', () => ({ bpm: 150, spb: 4, len: 16 * 4, parts: [
    { inst: 'stab', ev: P(rep('D4+F4+A4 . . D4+F4+A4 . . D4+F4+A4 . . . D4+F4+A4 . Eb4+G4+Bb4 . . .', 2) + ' ' + rep('C4+Eb4+G4 . . C4+Eb4+G4 . . C4+Eb4+G4 . . . C#4+E4+A4 . C#4+E4+A4 . . .', 2), { vel: 0.75 }) },
    { inst: 'bass', o: { cut: 1000, vol: 0.42 }, ev: P(rep('D2 D2 D2 D2 D2 D2 D2 D2 D2 D2 D2 D2 Eb2 Eb2 Eb2 Eb2', 2) + ' ' + rep('C2 C2 C2 C2 C2 C2 C2 C2 A1 A1 A1 A1 A1 A1 A1 A1', 2), { vel: 0.6 }) },
    { inst: 'strings', o: { vol: 0.18 }, ev: P('D5 ' + rep('-', 7) + ' F5 ' + rep('-', 7) + ' A5 ' + rep('-', 7) + ' G5 - - - Bb5 - - - A5 ' + rep('-', 15) + ' G5 ' + rep('-', 7) + ' E5 - - - C#5 - - -') },
    { inst: 'drum', ev: P(rep('taiko . . k . . k . taiko . . k . k . .', 4)) },
    { inst: 'drum', ev: P(rep('h h h_ h h h_ h h', 8), { vel: 0.5 }) },
    { inst: 'drum', ev: P(rep('. . . . s . . . . . . . s . . .', 3) + ' . . . . s . . . s s s s s! s! s! s!') },
  ]}));

  // ---------- HALL OF FAME (smooth) ----------
  T('fame', () => ({ bpm: 92, spb: 4, len: 16 * 4, swing: 0.15, parts: [
    { inst: 'epiano', o: { vol: 0.2 }, ev: P('F3+A3+C4+E4 . . . . . F3+A3+C4+E4 . . . . . . . . . | D3+F3+A3+C4 . . . . . D3+F3+A3+C4 . . . . . . . . . | G3+Bb3+D4+F4 . . . . . G3+Bb3+D4+F4 . . . . . . . . . | C3+E3+G3+Bb3 . . . . . C3+E3+G3+Bb3 . . . . . . . . .') },
    { inst: 'bell', o: { vol: 0.13, decay: 1.4, dly: 0.35 }, ev: P('C6 - - - A5 - - - G5 - - - E5 - - - | F5 - - - A5 - - - C6 - - - D6 - - - | Bb5 - - - A5 - - - G5 - - - F5 - - - | E5 - - - G5 - - - C5 - - - - - - -') },
    { inst: 'bass', o: { cut: 600, vol: 0.4, wave: 'triangle' }, ev: P('F2 - - - - - - - C3 - - - A2 - - - | D2 - - - - - - - A2 - - - F2 - - - | G2 - - - - - - - D3 - - - Bb2 - - - | C2 - - - - - - - G2 - - - E2 - - -') },
    { inst: 'drum', ev: P(rep('k . . . snap . . k_ . . k . snap . . .', 4), { vel: 0.6 }) },
    { inst: 'drum', ev: P(rep('h_ . h . h_ . h . h_ . h . h_ . h h_', 4), { vel: 0.5 }) },
  ]}));

  // one-shot jingles
  T('victory', () => ({ bpm: 132, spb: 4, len: 16 * 4, once: true, parts: [
    { inst: 'brass', o: { vol: 0.34 }, ev: P('Bb4+D5+F5 - - - . . Bb4+D5+F5 . C5+E5+G5 - - - . . C5+E5+G5 . | F5+A5+C6! ' + rep('-', 15) + ' | D5 . F5 . A5 . C6 - - - A5 . C6 . D6 - | F6 ' + rep('-', 15)) },
    { inst: 'bass', o: { vol: 0.5 }, ev: P('Bb1 - - - . . Bb1 . C2 - - - . . C2 . | F2 ' + rep('-', 15) + ' | D2 - - - F2 - - - Bb1 - - - C2 - - - | F1 ' + rep('-', 15)) },
    { inst: 'drum', ev: P('timp . . . . . timp . timp . . . . . timp . | crash . . . k . . . k . . . k . . . | s . s . s . s . s s s s s s s s | crash! . . . . . . . . . . . . . . .') },
    { inst: 'bell', o: { vol: 0.12 }, ev: P(rep('.', 16) + ' F6 A6 C7 A6 F6 A6 C7 F7 ' + rep('.', 24) + ' C7 A6 F6 C6') },
  ]}));
  T('lose', () => ({ bpm: 72, spb: 2, len: 8 * 4, once: true, parts: [
    { inst: 'strings', o: { vol: 0.24 }, ev: P('A4 - - - G4 - F4 - | E4 - - - D4 - - - | F4 - - - E4 - D4 - | C#4 - - - D4 - - -') },
    { inst: 'pad', o: { vol: 0.08 }, ev: P('D3+F3+A3 ' + rep('-', 7) + ' Bb2+D3+F3 ' + rep('-', 7) + ' G2+Bb2+D3 ' + rep('-', 7) + ' A2+C#3+E3 - - - D3+F3+A3 - - -') },
    { inst: 'pluck', o: { bright: 0.3, vol: 0.5 }, ev: P('D3 . A3 . D4 . A3 . Bb2 . F3 . Bb3 . F3 . G2 . D3 . G3 . D3 . A2 . E3 . D3 . . .') },
  ]}));

  /* ---------- player ---------- */
  let cur = null, curName = null, timer = null;
  function play(name, fade = 1.2) {
    if (!ctx) return;
    if (name === curName && cur) return;
    stopMusic(fade);
    if (!name || !TRACKS[name]) { curName = null; return; }
    const tr = TRACKS[name]();
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, ctx.currentTime); g.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.6); g.connect(musicBus);
    // bucket events by step
    const byStep = new Map();
    tr.parts.forEach(p => p.ev.forEach(e => { const k = e[0] % tr.len; if (!byStep.has(k)) byStep.set(k, []); byStep.get(k).push([p, e]); }));
    const st = { tr, g, step: 0, next: ctx.currentTime + 0.08, byStep, name, done: false };
    cur = st; curName = name;
    const secPerStep = 60 / tr.bpm / tr.spb;
    timer = setInterval(() => {
      if (!ctx || st !== cur) return;
      while (st.next < ctx.currentTime + 0.15) {
        const k = st.step % tr.len;
        if (tr.once && st.step >= tr.len) { st.done = true; break; }
        const sw = (tr.swing && (st.step % 2 === 1)) ? tr.swing * secPerStep * 2 : 0;
        const evs = byStep.get(k);
        if (evs) for (const [p, e] of evs) {
          try { INST[p.inst](st.next + sw, e[1], e[2] * secPerStep, e[3], p.o || {}, g); } catch (err) { }
        }
        st.step++; st.next += secPerStep;
      }
    }, 25);
  }
  function stopMusic(fade = 1) {
    if (timer) { clearInterval(timer); timer = null; }
    if (cur && ctx) { const g = cur.g; const t = ctx.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0.0001, t + fade); setTimeout(() => { try { g.disconnect(); } catch (e) { } }, fade * 1000 + 3000); }
    cur = null; curName = null;
  }

  /* ---------------- SOUND EFFECTS ---------------- */
  const now = () => ctx.currentTime;
  const fx = {
    click() { tone(now(), sfxBus, 1400, 900, 0.06, 0.25, 'sine', 0.05); },
    hover() { tone(now(), sfxBus, 2400, 2300, 0.03, 0.06, 'sine', 0.05); },
    type() { const t = now(); nz(t, sfxBus, 'bandpass', 2500 + Math.random() * 1500, 4, 0.025, 0.12, 0.02); tone(t, sfxBus, 180 + Math.random() * 60, 120, 0.03, 0.06, 'square', 0); },
    ding() { const t = now(); tone(t, sfxBus, 1760, 1760, 0.6, 0.12, 'sine', 0.3); },
    correct() { const t = now(); [72, 76, 79, 84].forEach((m, i) => INST.bell(t + i * 0.07, m, 0.3, 0.9, { vol: 0.28, decay: 0.9, ratio: 2, index: 1.5 }, sfxBus)); fx.sparkle(0.6); },
    wrong() { const t = now(); INST.lead(t, 52, 0.16, 0.8, { waves: ['square'], cut: 900, vol: 0.2, vib: 0, rev: 0.1, dly: 0 }, sfxBus); INST.lead(t + 0.18, 47, 0.35, 0.8, { waves: ['square'], cut: 700, vol: 0.2, vib: 0.02, rev: 0.1, dly: 0, glide: 0.3, from: 49 }, sfxBus); },
    whoosh(d = 1) { const t = now(); const g = out(sfxBus, 1, 0.3), s = noiseSrc(), f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
      f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(3500, t + d * 0.6); f.frequency.exponentialRampToValueAtTime(600, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + d * 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); s.start(t); s.stop(t + d + 0.1); },
    jet(d = 4) { const t = now(); const g = out(sfxBus, 1, 0.2), s = noiseSrc(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 2;
      f.frequency.setValueAtTime(200, t); f.frequency.exponentialRampToValueAtTime(1400, t + d * 0.3); f.frequency.exponentialRampToValueAtTime(300, t + d);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.35, t + d * 0.25); g.gain.linearRampToValueAtTime(0.25, t + d * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); s.start(t); s.stop(t + d + 0.1);
      const o = ctx.createOscillator(), og = out(sfxBus, 1, 0.2); o.type = 'sawtooth'; o.frequency.setValueAtTime(80, t); o.frequency.exponentialRampToValueAtTime(160, t + d * 0.4); const lf = ctx.createBiquadFilter(); lf.type = 'lowpass'; lf.frequency.value = 300;
      og.gain.setValueAtTime(0.0001, t); og.gain.linearRampToValueAtTime(0.08, t + d * 0.3); og.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(lf); lf.connect(og); o.start(t); o.stop(t + d + 0.1); },
    stamp() { const t = now(); DRUM.k(t, 1.2, sfxBus); nz(t, sfxBus, 'lowpass', 2000, 1, 0.15, 0.6, 0.2); tone(t, sfxBus, 90, 50, 0.3, 0.6, 'sine', 0.3); },
    sting() { const t = now(); [50, 53, 56, 62].forEach(m => INST.strings(t, m, 0.9, 1, { vol: 0.12, att: 0.01 }, sfxBus)); DRUM.timp(t, 1, sfxBus); nz(t, sfxBus, 'highpass', 3000, 0.5, 1.2, 0.12, 0.6, 0, 0.6); },
    sparkle(n = 1) { const t = now(); for (let i = 0; i < 6 * n; i++) INST.bell(t + Math.random() * 0.6, 90 + Math.floor(Math.random() * 14), 0.1, 0.5, { vol: 0.05, decay: 0.5, ratio: 5.1, index: 1 }, sfxBus); },
    siren(d = 3) { const t = now(); const o = ctx.createOscillator(), g = out(sfxBus, 1, 0.4); o.type = 'sawtooth'; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1800;
      for (let i = 0; i < d * 2; i++) { o.frequency.setValueAtTime(i % 2 ? 660 : 880, t + i * 0.5); }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.07, t + 0.3); g.gain.setValueAtTime(0.07, t + d - 0.5); g.gain.linearRampToValueAtTime(0.0001, t + d); o.connect(f); f.connect(g); o.start(t); o.stop(t + d + 0.1); },
    cuffs() { const t = now(); [0, 0.12, 0.2].forEach((dt, i) => [3100, 4570, 6230].forEach(f => tone(t + dt, sfxBus, f * (1 + i * 0.03), f, 0.25, 0.05, 'sine', 0.3))); nz(t + 0.2, sfxBus, 'highpass', 5000, 1, 0.05, 0.3); },
    tick() { DRUM.wood(now(), 0.6, sfxBus); },
    ring() { const t = now(); for (let r = 0; r < 2; r++) { const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g = out(sfxBus, 1, 0.1), am = ctx.createOscillator(), ag = ctx.createGain(); o1.frequency.value = 440; o2.frequency.value = 480; am.frequency.value = 20; ag.gain.value = 0.5; am.connect(ag); ag.connect(g.gain);
      g.gain.setValueAtTime(0.06, t + r * 1.2); g.gain.setValueAtTime(0, t + r * 1.2 + 0.8); o1.connect(g); o2.connect(g); [o1, o2, am].forEach(o => { o.start(t + r * 1.2); o.stop(t + r * 1.2 + 0.8); }); } },
    page() { const t = now(); nz(t, sfxBus, 'bandpass', 3000, 0.8, 0.18, 0.18, 0.1, 0, 0.05); },
    boing() { const t = now(); const o = ctx.createOscillator(), g = out(sfxBus, 1, 0.2); o.type = 'sine'; o.frequency.setValueAtTime(200, t); o.frequency.exponentialRampToValueAtTime(700, t + 0.08); o.frequency.exponentialRampToValueAtTime(150, t + 0.5);
      const v = ctx.createOscillator(), vg = ctx.createGain(); v.frequency.value = 18; vg.gain.value = 40; v.connect(vg); vg.connect(o.frequency); g.gain.setValueAtTime(0.25, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6); o.connect(g); o.start(t); v.start(t); o.stop(t + 0.7); v.stop(t + 0.7); },
    poof() { const t = now(); nz(t, sfxBus, 'lowpass', 1500, 0.7, 0.6, 0.5, 0.5, 0, 0.02); fx.sparkle(0.5); },
    sleep() { const t = now(); [79, 76, 72, 67].forEach((m, i) => INST.bell(t + i * 0.25, m, 0.5, 0.7, { vol: 0.15, decay: 1.5, ratio: 1, index: 0.8 }, sfxBus)); },
    beep() { tone(now(), sfxBus, 1800, 1800, 0.08, 0.1, 'square', 0.05); },
    compute() { const t = now(); for (let i = 0; i < 14; i++) tone(t + i * 0.06, sfxBus, 600 + Math.random() * 1600, 500, 0.05, 0.06, 'square', 0.05); },
    alarm() { const t = now(); for (let i = 0; i < 4; i++) INST.lead(t + i * 0.25, i % 2 ? 76 : 81, 0.2, 0.7, { waves: ['square'], vol: 0.12, cut: 3000, vib: 0, dly: 0 }, sfxBus); },
    land() { const t = now(); DRUM.k(t, 0.6, sfxBus); nz(t, sfxBus, 'lowpass', 600, 1, 0.5, 0.2, 0.2); },
    gem() { const t = now(); [84, 88, 91, 96, 100].forEach((m, i) => INST.bell(t + i * 0.09, m, 0.4, 0.8, { vol: 0.16, decay: 1.8, ratio: 3.01, index: 1.2 }, sfxBus)); fx.sparkle(1.4); },
    promo() { const t = now(); [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => INST.brass(t + i * 0.09, m, 0.5, 0.6, { vol: 0.18 }, sfxBus)); },
  };

  function playSfx(name, ...a) { if (!ctx || S.muted) return; try { fx[name] && fx[name](...a); } catch (e) { } }

  /* ---------------- SPEECH (Chief) ---------------- */
  let voice = null;
  function pickVoice() {
    if (!('speechSynthesis' in window)) return null;
    const vs = speechSynthesis.getVoices(); if (!vs.length) return null;
    const pref = ['Google UK English Male', 'Daniel', 'Microsoft Guy', 'Microsoft David', 'Alex', 'Google US English'];
    for (const p of pref) { const v = vs.find(v => v.name.includes(p)); if (v) return v; }
    return vs.find(v => /^en/i.test(v.lang)) || vs[0];
  }
  function say(text) {
    if (!S.voice || S.muted || !('speechSynthesis' in window)) return;
    try { speechSynthesis.cancel(); voice = voice || pickVoice(); const u = new SpeechSynthesisUtterance(text); if (voice) u.voice = voice; u.rate = 1.02; u.pitch = 0.85; u.volume = Math.min(1, S.master * 1.1); speechSynthesis.speak(u); } catch (e) { }
  }
  function hush() { try { 'speechSynthesis' in window && speechSynthesis.cancel(); } catch (e) { } }

  function setVol(k, v) { S[k] = v; save(); if (!ctx) return; if (k === 'master') master.gain.value = S.muted ? 0 : v; if (k === 'music') musicBus.gain.value = v; if (k === 'sfx') sfxBus.gain.value = v; }
  function toggleMute() { S.muted = !S.muted; save(); if (ctx) master.gain.setTargetAtTime(S.muted ? 0 : S.master, ctx.currentTime, 0.05); if (S.muted) hush(); return S.muted; }
  function setVoice(on) { S.voice = on; save(); if (!on) hush(); }

  function setMuffle(f){ if(ctx&&musicLP) musicLP.frequency.setTargetAtTime(f, ctx.currentTime, 0.4); }
  const _ext = { T, P, rep, INST, DRUM, tone, nz, out, fx, get ctx(){return ctx;}, get sfxBus(){return sfxBus;}, get now(){return ctx?ctx.currentTime:0;}, n2m };
  return { setMuffle, _ext, init, play, stopMusic, sfx: playSfx, say, hush, setVol, toggleMute, setVoice, S, get current() { return curName; }, get ready() { return !!ctx; } };
})();
