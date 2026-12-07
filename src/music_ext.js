/* Har-Bur Archaeologist — extra tracks & SFX, built on the shared C.L.U.E. sound engine */
(() => {
  const X = SFX._ext, T = X.T, P = X.P, rep = X.rep;
  const bar = (c, n = 16) => c + ' ' + rep('-', n - 1);
  const arp = (notes, n = 4) => rep(notes.join(' '), n);
  // ---------- TITLE: heroic expedition theme (D minor) ----------
  T('harbur', () => ({ bpm: 100, spb: 4, len: 16 * 8, parts: [
    { inst: 'brass', o: { vol: 0.24, pan: -0.05 }, ev: P('D5 - - - - - A4 - D5 - E5 - F5 - - - | G5 - F5 - E5 - D5 - F5 - - - - - . . | A5 - - - G5 - F5 - C5 - - - F5 - G5 - | E5 - - - - - - - . . . . . . . . | D5 - - - - - A4 - D5 - E5 - F5 - - - | G5 - A5 - Bb5 - A5 - G5 - - - F5 - G5 - | A5 - - - D6 - C6 - Bb5 - A5 - G5 - - - | A5 - - - - - - - E5 - C#5 - A4 - - -') },
    { inst: 'flute', o: { vol: 0.16, bend: 1 }, ev: P(rep('.', 64) + ' D6 - - - - - A5 - D6 - E6 - F6 - - - | G6 - F6 - E6 - D6 - F6 - - - - - . . | ' + rep('.', 32)) },
    { inst: 'strings', o: { vol: 0.15 }, ev: P([ 'D4+F4+A4', 'D4+F4+Bb4', 'C4+F4+A4', 'C4+E4+G4', 'D4+F4+A4', 'D4+G4+Bb4', 'D4+G4+Bb4', 'C#4+E4+A4' ].map(c => bar(c)).join(' ')) },
    { inst: 'pluck', o: { bright: 0.7, vol: 0.32, ring: 0.4, pan: 0.3, dly: 0.18 }, ev: P([ ['D4','A4','D5','F5'], ['Bb3','F4','Bb4','D5'], ['F3','C4','F4','A4'], ['C4','G4','C5','E5'], ['D4','A4','D5','F5'], ['Bb3','F4','Bb4','D5'], ['G3','D4','G4','Bb4'], ['A3','E4','A4','C#5'] ].map(a => arp(a)).join(' '), { vel: 0.6 }) },
    { inst: 'bass', o: { cut: 700, vol: 0.42, wave: 'triangle' }, ev: P(['D2','Bb1','F2','C2','D2','Bb1','G1','A1'].map(n => `${n} - - - . . ${n} - ${n} - - - . . ${n} .`).join(' ')) },
    { inst: 'drum', ev: P(rep('taiko . . . k . . k taiko . k . s . . .', 7) + ' taiko . taiko . s . s s s! s! s! s! crash . . .') },
    { inst: 'drum', ev: P(rep('h_ . h . h_ . h . h_ . h . h_ . h h_', 8), { vel: 0.45 }) },
  ]}));
  // ---------- MAP / LEVEL SELECT: warm traveling theme (F major) ----------
  T('map', () => ({ bpm: 92, spb: 4, len: 16 * 4, swing: 0.1, parts: [
    { inst: 'pluck', o: { bright: 0.55, vol: 0.55, ring: 0.7, pan: -0.2 }, ev: P('F4 - A4 - C5 - A4 - G4 - - - E4 - G4 - | D4 - F4 - A4 - F4 - E4 - - - C4 - - - | Bb3 - D4 - F4 - Bb4 - A4 - G4 - F4 - E4 - | F4 - - - C5 - - - F5 - - - . . . .') },
    { inst: 'bell', o: { vol: 0.09, decay: 1.2, dly: 0.3 }, ev: P('. . . . F6 . . . . . . . C6 . . . | . . . . D6 . . . . . . . A5 . . . | . . . . Bb5 . . . . . . . G5 . . . | . . . . A5 . . . C6 . . . F6 . . .') },
    { inst: 'pad', o: { vol: 0.06, cut: 1100 }, ev: P(bar('F3+A3+C4') + ' ' + bar('D3+F3+A3') + ' ' + bar('Bb2+D3+F3') + ' ' + bar('C3+E3+G3')) },
    { inst: 'bass', o: { cut: 600, vol: 0.36, wave: 'triangle' }, ev: P('F2 - - - . . C2 - F2 - - - . . A2 - | D2 - - - . . A1 - D2 - - - . . F2 - | Bb1 - - - . . F2 - Bb1 - - - . . D2 - | C2 - - - . . G2 - C2 - - - E2 - G2 -') },
    { inst: 'drum', ev: P(rep('frame . . shk . . frame_ . . shk frame . shk . . .', 4), { vel: 0.5 }) },
  ]}));
  // ---------- MUSEUM HALLS: one calm theme per civilization ----------
  function museumTrack(o) { return () => ({ bpm: 66, spb: 2, len: 8 * 8, parts: [
    { inst: 'pad', o: { vol: 0.075, cut: 1300 }, ev: P(o.chords.map(c => bar(c, 16)).join(' ')) },
    { inst: o.lead || 'bell', o: o.leadO || { vol: 0.12, decay: 2.2, dly: 0.4 }, ev: P(o.mel) },
    { inst: 'pluck', o: { bright: 0.5, vol: 0.28, ring: 1.2, pan: 0.3, dly: 0.25 }, ev: P(o.arp, { vel: 0.5 }) },
    { inst: 'bass', o: { cut: 400, vol: 0.25, wave: 'sine' }, ev: P(o.bass) },
    ...(o.perc ? [{ inst: 'drum', ev: P(o.perc, { vel: 0.35 }) }] : []),
  ]}); }
  T('mus_meso', museumTrack({ chords: ['D3+F3+A3', 'Eb3+G3+Bb3', 'C3+Eb3+G3', 'D3+F3+A3'],
    mel: 'A5 - - - G5 - F5 - | Eb5 - - - - - . . | F5 - G5 - A5 - - - | D5 - - - - - . . | Bb5 - - - A5 - G5 - | G5 - F5 - Eb5 - - - | F5 - Eb5 - D5 - - - | D5 - - - - - . .',
    arp: rep('D4 A4 D5 A4 ', 4) + rep('Eb4 Bb4 Eb5 Bb4 ', 4) + rep('C4 G4 C5 G4 ', 4) + rep('D4 A4 D5 A4 ', 4),
    bass: rep('D2 - - - - - - - ', 4) + rep('Eb2 - - - - - - - ', 4) + rep('C2 - - - - - - - ', 4) + rep('D2 - - - - - - - ', 4), perc: rep('frame . . . . . . . ', 8) }));
  T('mus_egypt', museumTrack({ chords: ['D3+F#3+A3', 'G3+Bb3+D4', 'Eb3+G3+Bb3', 'D3+F#3+A3'], lead: 'flute', leadO: { vol: 0.2, bend: 1 },
    mel: 'D5 - Eb5 - F#5 - - - | G5 - F#5 - Eb5 - D5 - | . . . . . . . . | Bb5 - A5 - G5 - - - | A5 - Bb5 - A5 - G5 - | F#5 - - - Eb5 - - - | D5 - Eb5 - F#5 - Eb5 - | D5 - - - - - . .',
    arp: rep('D4 F#4 A4 F#4 ', 4) + rep('G3 Bb3 D4 Bb3 ', 4) + rep('Eb4 G4 Bb4 G4 ', 4) + rep('D4 F#4 A4 F#4 ', 4),
    bass: rep('D2 - - - - - - - ', 4) + rep('G1 - - - - - - - ', 4) + rep('Eb2 - - - - - - - ', 4) + rep('D2 - - - - - - - ', 4), perc: rep('dum . . tek . . . . ', 8) }));
  T('mus_india', museumTrack({ chords: ['D3+A3+D4', 'D3+A3+D4', 'D3+A3+D4', 'D3+A3+D4'], lead: 'flute', leadO: { vol: 0.19, bend: 1 },
    mel: 'A5 - - - B5 - A5 - | G#5 - - - F#5 - - - | E5 - F#5 - G#5 - A5 - | F#5 - - - - - . . | C#6 - - - B5 - A5 - | G#5 - A5 - B5 - - - | A5 - G#5 - F#5 - E5 - | D5 - - - - - . .',
    arp: rep('D4 A4 D5 A4 ', 16), bass: rep('D2 - - - - - - - ', 16), perc: rep('na . . tin . . ge . ', 8) }));
  T('mus_china', museumTrack({ chords: ['G3+B3+D4', 'E3+G3+B3', 'C3+E3+G3', 'D3+G3+A3'],
    mel: 'D6 - - - B5 - A5 - | G5 - - - E5 - - - | A5 - B5 - D6 - - - | B5 - - - - - . . | E6 - - - D6 - B5 - | A5 - G5 - E5 - - - | G5 - A5 - B5 - A5 - | G5 - - - - - . .',
    arp: rep('G4 D5 B4 D5 ', 4) + rep('E4 B4 G4 B4 ', 4) + rep('C4 G4 E4 G4 ', 4) + rep('D4 A4 G4 A4 ', 4),
    bass: rep('G2 - - - - - - - ', 4) + rep('E2 - - - - - - - ', 4) + rep('C2 - - - - - - - ', 4) + rep('D2 - - - - - - - ', 4), perc: rep('wood . . . . . wood . ', 8) }));
  T('mus_greece', museumTrack({ chords: ['D3+F3+A3', 'C3+E3+G3', 'G2+B2+D3', 'D3+F3+A3'], lead: 'pluck', leadO: { bright: 0.75, vol: 0.5, ring: 1.4, pan: -0.2, dly: 0.2 },
    mel: 'A4 - D5 - E5 - F5 - | E5 - - - C5 - - - | D5 - E5 - B4 - G4 - | A4 - - - - - . . | F5 - - - E5 - D5 - | C5 - D5 - E5 - - - | D5 - C5 - B4 - G4 - | A4 - - - D5 - - -',
    arp: rep('D4 F4 A4 F4 ', 4) + rep('C4 E4 G4 E4 ', 4) + rep('G3 B3 D4 B3 ', 4) + rep('D4 F4 A4 F4 ', 4),
    bass: rep('D2 - - - - - - - ', 4) + rep('C2 - - - - - - - ', 4) + rep('G1 - - - - - - - ', 4) + rep('D2 - - - - - - - ', 4) }));
  // ---------- DEED CEREMONY: triumphant (C major) ----------
  T('deed', () => ({ bpm: 108, spb: 4, len: 16 * 8, parts: [
    { inst: 'brass', o: { vol: 0.26 }, ev: P('C5 - - - G4 - C5 - E5 - - - G5 - - - | A5 - G5 - F5 - E5 - D5 - - - - - . . | F5 - - - E5 - D5 - C5 - - - E5 - G5 - | G5 - - - - - - - . . . . . . . . | C6 - - - B5 - A5 - G5 - - - E5 - G5 - | A5 - - - G5 - F5 - E5 - - - D5 - E5 - | F5 - - - A5 - G5 - F5 - E5 - D5 - - - | C5 - - - - - - - - - - - . . . .') },
    { inst: 'strings', o: { vol: 0.16 }, ev: P(['C4+E4+G4', 'F4+A4+C5', 'D4+F4+A4', 'G3+B3+D4', 'C4+E4+G4', 'F4+A4+C5', 'D4+F4+B4', 'C4+E4+G4'].map(c => bar(c)).join(' ')) },
    { inst: 'bell', o: { vol: 0.08, decay: 1.6, dly: 0.3 }, ev: P(rep('C6 . G6 . E6 . G6 . ', 16), { vel: 0.5 }) },
    { inst: 'bass', o: { cut: 700, vol: 0.4, wave: 'triangle' }, ev: P(['C2','F2','D2','G1','C2','F2','G1','C2'].map(n => `${n} - - - ${n} - - - ${n} - - - ${n} - - -`).join(' ')) },
    { inst: 'drum', ev: P(rep('timp . . . s . . . timp . timp . s . . .', 7) + ' timp . timp . s s s s s! s! s! s! crash . . .') },
  ]}));
  // ---------- GOLDEN KEY: magical (E major) ----------
  T('key', () => ({ bpm: 80, spb: 4, len: 16 * 4, parts: [
    { inst: 'bell', o: { vol: 0.14, decay: 2.5, dly: 0.45 }, ev: P('E6 . B5 . G#5 . B5 . E6 . F#6 . G#6 . . . | A6 . G#6 . F#6 . E6 . C#6 . . . B5 . . . | E6 . B5 . G#5 . B5 . E6 . F#6 . G#6 . B6 . | A6 . . . G#6 . . . F#6 . . . E6 . . .') },
    { inst: 'strings', o: { vol: 0.17 }, ev: P(bar('E4+G#4+B4') + ' ' + bar('A3+C#4+E4') + ' ' + bar('C#4+E4+G#4') + ' ' + bar('B3+D#4+F#4')) },
    { inst: 'pad', o: { vol: 0.07, cut: 1800 }, ev: P(bar('E3+B3') + ' ' + bar('A2+E3') + ' ' + bar('C#3+G#3') + ' ' + bar('B2+F#3')) },
    { inst: 'drum', ev: P('gong ' + rep('.', 63), { vel: 0.6 }) },
  ]}));
  // ---------- HALL OF ALL MUSEUMS ----------
  T('world', () => ({ bpm: 76, spb: 2, len: 8 * 8, parts: [
    { inst: 'epiano', o: { vol: 0.18 }, ev: P(['C3+G3+E4', 'A2+E3+C4', 'F2+C3+A3', 'G2+D3+B3'].map(c => c + ' ' + rep('-', 15)).join(' ')) },
    { inst: 'bell', o: { vol: 0.11, decay: 2, dly: 0.4 }, ev: P('G5 - E5 - C6 - - - | B5 - G5 - E5 - - - | A5 - C6 - E6 - - - | D6 - - - - - . . | F5 - A5 - C6 - - - | E6 - D6 - C6 - - - | B5 - D6 - G6 - - - | F6 - E6 - D6 - - -') },
    { inst: 'bass', o: { cut: 500, vol: 0.3, wave: 'sine' }, ev: P(rep('C2 - - - - - - - ', 4) + rep('A1 - - - - - - - ', 4) + rep('F1 - - - - - - - ', 4) + rep('G1 - - - - - - - ', 4)) },
  ]}));

  /* ----------------------- SFX ----------------------- */
  const f = X.fx; const tone = X.tone, nz = X.nz;
  const B = () => X.sfxBus, N = () => X.now;
  f.pick = () => { const t = N(); tone(t, B(), 2400, 1800, 0.12, 0.13, 'square', 0.25, (Math.random() - .5) * .4); tone(t, B(), 3700, 3300, 0.08, 0.06, 'sine', 0.3); nz(t, B(), 'bandpass', 1800, 2, 0.07, 0.3, 0.2); tone(t, B(), 140, 60, 0.12, 0.3, 'sine', 0.05); };
  f.shovel = () => { const t = N(); nz(t, B(), 'lowpass', 900 + Math.random() * 300, 0.8, 0.16, 0.45, 0.08, 0, 0.01); nz(t + 0.03, B(), 'bandpass', 2600, 1.2, 0.07, 0.18, 0.05); tone(t, B(), 120, 70, 0.1, 0.25, 'sine', 0.02); };
  f.trowel = () => { const t = N(); nz(t, B(), 'bandpass', 3800 + Math.random() * 900, 4, 0.12, 0.16, 0.1, 0, 0.02); nz(t + .05, B(), 'bandpass', 5200, 5, 0.08, 0.1, 0.1); };
  f.brush = () => { const t = N(); nz(t, B(), 'highpass', 5000 + Math.random() * 2000, 0.8, 0.22, 0.09, 0.15, (Math.random() - .5) * .6, 0.08); };
  f.crumble = () => { const t = N(); for (let i = 0; i < 5; i++) nz(t + i * 0.025, B(), 'lowpass', 700 + i * 200, 1, 0.08, 0.18, 0.1, (Math.random() - .5) * .5); };
  f.rockbreak = () => { const t = N(); X.DRUM.k(t, 0.7, B()); for (let i = 0; i < 6; i++) nz(t + i * 0.02, B(), 'bandpass', 1200 + i * 500, 2, 0.1, 0.22, 0.2); };
  f.crack = () => { const t = N(); nz(t, B(), 'highpass', 2500, 0.5, 0.05, 0.6, 0.4); tone(t, B(), 900, 120, 0.25, 0.25, 'sawtooth', 0.4); tone(t + 0.05, B(), 70, 40, 1.2, 0.5, 'sine', 0.6); nz(t + 0.08, B(), 'lowpass', 500, 1, 1.1, 0.35, 0.6, 0, 0.1); [415, 392, 349].forEach((h, i) => X.INST.lead(t + 0.25 + i * 0.16, X.n2m(['G#4', 'G4', 'F4'][i]), 0.3, 0.6, { waves: ['triangle'], vol: 0.1, cut: 1600, vib: 0, dly: 0.2 }, B())); };
  f.hint = () => { const t = N(); X.INST.bell(t, 96, 0.3, 0.4, { vol: 0.05, decay: 0.8, ratio: 3.5, index: 0.6 }, B()); };
  f.clunk = () => { const t = N(); tone(t, B(), 600, 500, 0.08, 0.15, 'triangle', 0.2); tone(t, B(), 1450, 1400, 0.12, 0.06, 'sine', 0.3); };
  f.expose = () => { const t = N(); [76, 83, 88].forEach((m, i) => X.INST.bell(t + i * 0.07, m, 0.4, 0.6, { vol: 0.12, decay: 1.4, ratio: 2.01, index: 1 }, B())); };
  f.collect = () => { const t = N(); [72, 76, 79, 84, 88, 91, 96].forEach((m, i) => X.INST.bell(t + i * 0.07, m, 0.5, 0.8, { vol: 0.13, decay: 2, ratio: 3.01, index: 1.1 }, B())); X.INST.strings(t, X.n2m('C4'), 1.6, 0.5, { vol: 0.12 }, B()); X.INST.strings(t, X.n2m('G4'), 1.6, 0.5, { vol: 0.1 }, B()); f.sparkle(1.6); };
  f.survey = () => { const t = N(); for (let i = 0; i < 3; i++) { tone(t + i * 0.42, B(), 1320, 1300, 0.9, 0.12 / (i + 1), 'sine', 0.6); tone(t + i * 0.42, B(), 2640, 2600, 0.4, 0.03 / (i + 1), 'sine', 0.5); } };
  f.step = () => { const t = N(); nz(t, B(), 'lowpass', 500 + Math.random() * 400, 1, 0.05, 0.08, 0.02, (Math.random() - .5) * .3); };
  f.jump = () => { const t = N(); nz(t, B(), 'bandpass', 1200, 1, 0.08, 0.1, 0.05); tone(t, B(), 300, 520, 0.1, 0.05, 'sine', 0.1); };
  f.thud = () => { const t = N(); tone(t, B(), 110, 50, 0.18, 0.3, 'sine', 0.05); nz(t, B(), 'lowpass', 400, 1, 0.12, 0.2, 0.05); };
  f.unlock = () => { const t = N(); tone(t, B(), 300, 280, 0.08, 0.25, 'square', 0.2); tone(t + 0.06, B(), 900, 880, 0.06, 0.15, 'square', 0.2); [79, 83, 86, 91, 95, 98].forEach((m, i) => X.INST.bell(t + 0.15 + i * 0.06, m, 0.4, 0.7, { vol: 0.13, decay: 1.6, ratio: 3.01, index: 1 }, B())); f.sparkle(1.2); };
  f.deny = () => { const t = N(); tone(t, B(), 220, 160, 0.25, 0.18, 'sawtooth', 0.2); tone(t + 0.12, B(), 180, 120, 0.3, 0.16, 'sawtooth', 0.2); };
  f.bury = () => { const t = N(); nz(t, B(), 'bandpass', 700, 0.7, 1.4, 0.35, 0.5, 0, 0.3); nz(t + 0.3, B(), 'lowpass', 300, 1, 1.2, 0.3, 0.5, 0, 0.2); };
  f.place = () => { const t = N(); X.DRUM.timp(t, 0.5, B()); [60, 67, 72, 76, 79].forEach((m, i) => X.INST.brass(t + i * 0.08, m, 0.6, 0.6, { vol: 0.16 }, B())); f.sparkle(1); };
  f.save = () => { const t = N(); [84, 91].forEach((m, i) => X.INST.bell(t + i * 0.1, m, 0.3, 0.6, { vol: 0.1, decay: 1, ratio: 2, index: 0.6 }, B())); };
  f.unroll = () => { const t = N(); nz(t, B(), 'bandpass', 2500, 0.6, 0.9, 0.25, 0.3, 0, 0.3); };
  /* proximity: a one-shot soft chime on entering range, then a low heartbeat that grows with closeness */
  f.nearEnter = () => { const t = N(); [69, 76].forEach((m, i) => X.INST.bell(t + i * 0.11, m, 0.45, 0.55, { vol: 0.09, decay: 1.1, ratio: 2.4, index: 0.7 }, B())); tone(t, B(), 420, 380, 0.35, 0.06, 'sine', 0.2); };
  f.nearPulse = (inten = 0.6) => { const t = N(), v = 0.07 + 0.12 * inten; tone(t, B(), 72, 48, 0.18, v, 'sine', 0.05); tone(t + 0.07, B(), 58, 40, 0.22, v * 0.7, 'sine', 0.05); nz(t, B(), 'lowpass', 180, 1, 0.12, v * 0.8, 0.06); };
})();
