// Âm thanh và nhạc xuân: tổng hợp hoàn toàn bằng WebAudio. Giai điệu soạn riêng cho game này.
const Sound = (() => {
  let ac, out, mus, rev, noise, rv, timer = 0, muted = false, musicOn = true, mood = 1;
  try { muted = localStorage.getItem('boica.mute') === '1'; musicOn = localStorage.getItem('boica.music') !== '0'; } catch {}
  const save = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch {} };
  const SCALE = [0, 2, 4, 7, 9];                            // ngũ cung
  const hz = n => 220 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);

  /* ================= NHẠC XUÂN =================
     [bậc ngũ cung, trường độ tính bằng móc đơn]; mỗi câu 4 ô nhịp 2/4 = 16 móc đơn */
  const A = [
    [[3, 2], [4, 1], [6, 1], [5, 2], [4, 2], [3, 1], [2, 1], [3, 1], [1, 1], [2, 4]],
    [[2, 1], [3, 1], [4, 2], [6, 2], [5, 1], [4, 1], [3, 1], [4, 1], [2, 1], [1, 1], [3, 4]],
    [[3, 2], [4, 1], [6, 1], [5, 2], [4, 2], [6, 1], [7, 1], [6, 1], [4, 1], [5, 4]],
    [[7, 2], [6, 1], [5, 1], [4, 2], [3, 1], [2, 1], [1, 1], [3, 1], [2, 1], [1, 1], [0, 4]]];
  const B = [
    [[8, 3], [7, 1], [6, 2], [7, 1], [8, 1], [9, 3], [8, 1], [7, 4]],
    [[6, 3], [5, 1], [7, 2], [6, 2], [5, 1], [6, 1], [4, 1], [3, 1], [4, 4]],
    [[8, 2], [9, 1], [8, 1], [7, 2], [6, 2], [5, 1], [7, 1], [6, 1], [5, 1], [6, 4]],
    [[4, 1], [5, 1], [6, 1], [7, 1], [8, 2], [6, 2], [7, 1], [5, 1], [4, 1], [6, 1], [5, 4]]];
  const BASS = { A: [0, 4, 1, 2, 2, 4, 1, 3, 0, 4, 4, 0, 0, 4, 1, 0], B: [3, 4, 4, 2, 4, 2, 0, 4, 3, 2, 0, 4, 4, 3, 2, 0] };   // một nốt mỗi ô nhịp
  const BPM = 124, E8 = 30 / BPM;                           // độ dài một móc đơn (giây)
  function compose() {
    const ev = []; let t = 0; const put = (at, type, n, len, vel) => ev.push({ t: at, type, n, len, vel });
    const drums = (t0, bars, full) => { for (let b = 0; b < bars; b++) { const o = t0 + b * 4; put(o, 'drum', 0, 1, .9); put(o + 2, 'drum', 1, 1, .45); if (full) { put(o + 3, 'drum', 1, 1, .35); put(o + 1, 'wood', 1, 1, .3); put(o + 3, 'wood', 0, 1, .42); if (b % 2) { put(o + 3.5, 'drum', 1, 1, .3); put(o + 2, 'cym', 0, 1, .22); } } if (b % 8 === 7) for (let k = 0; k < 4; k++) put(o + 2 + k * .5, 'drum', k % 2, 1, .4 + k * .12); } };
    const tune = (P, t0, type, up, vel) => { let o = t0; for (const ph of P) for (const [n, l] of ph) { put(o, type, n + up, l, vel * (o % 4 === 0 ? 1.12 : 1)); if (type === 'zither' && l === 4) for (let k = 1; k < 4; k++) put(o + 1.5 + k * .5, type, n + up + (k % 2 ? 2 : 0), 1, vel * .42); o += l; } };
    const bass = (k, t0) => BASS[k].forEach((n, b) => { put(t0 + b * 4, 'bass', n - 5, 2, .8); put(t0 + b * 4 + 2, 'bass', n - 5 + (b % 2 ? 0 : 3), 2, .5); });
    const arp = (k, t0) => BASS[k].forEach((n, b) => [0, 2, 3, 5].forEach((d, i) => put(t0 + b * 4 + i, 'zither', n + d, 1, .3)));
    const gliss = t0 => { for (let i = 0; i < 9; i++) put(t0 + i * .2, 'zither', i + 1, 1, .2 + i * .035); };
    drums(0, 4, false); gliss(14); t = 16;                                         // dạo đầu
    tune(A, t, 'zither', 5, 1); bass('A', t); drums(t, 16, false); gliss(t + 62); t += 64;
    tune(A, t, 'zither', 5, .85); tune(A, t, 'flute', 5, .5); bass('A', t); drums(t, 16, true); gliss(t + 62); t += 64;
    tune(B, t, 'flute', 5, .9); arp('B', t); bass('B', t); drums(t, 16, true); gliss(t + 62); t += 64;
    tune(A, t, 'zither', 5, 1); tune(A, t, 'flute', 0, .45); bass('A', t); drums(t, 16, true); t += 64;
    return { ev: ev.sort((a, b) => a.t - b.t), len: t };
  }
  const song = compose(); let i = 0, loopAt = 0;

  const strings = {};
  function string(c, n, soft) {                             // dây gảy Karplus–Strong, tính sẵn cho từng cao độ
    const key = n + (soft ? 'b' : ''); if (strings[key]) return strings[key];
    const sr = c.sampleRate, f = hz(n), len = Math.floor(sr * (soft ? 1.5 : 1.9)), b = c.createBuffer(1, len, sr), d = b.getChannelData(0), per = sr / f - .5, N = Math.floor(per), fr = per - N, buf = new Float32Array(N + 1); let lp = 0, s = n * 77 + 5;
    for (let k = 0; k <= N; k++) { s = (s * 16807) % 2147483647; const w = s / 1073741824 - 1; lp += (w - lp) * (soft ? .18 : .62); buf[k] = lp - (k > N * .13 ? .55 * buf[Math.floor(k - N * .13)] : 0); }
    const damp = Math.exp(-6.9 / (f * (soft ? 1.6 : 2.4))); let p = 0, prev = 0, pk = 0;
    for (let k = 0; k < len; k++) { const a = buf[p], q = buf[(p + 1) % (N + 1)], v = a * fr + q * (1 - fr); d[k] = v; buf[p] = damp * (.5 * v + .5 * prev); prev = v; p = (p + 1) % (N + 1); pk = Math.max(pk, Math.abs(v)); }
    for (let k = 0; k < len; k++) d[k] *= Math.min(1, k / 30) * Math.min(1, (len - k) / 2500) / pk; return strings[key] = b;
  }
  const VOICE = {
    zither(c, to, t, n, len, v) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = string(c, n); g.gain.value = v * .3; if (len >= 2) { s.playbackRate.setValueAtTime(.965, t); s.playbackRate.linearRampToValueAtTime(1, t + .07); for (let k = 0; k < 4; k++) s.playbackRate.linearRampToValueAtTime(k % 2 ? 1 : 1.011, t + .28 + k * .09); } s.connect(g).connect(to); s.start(t); },
    bass(c, to, t, n, len, v) { const s = c.createBufferSource(), g = c.createGain(); s.buffer = string(c, n, 1); g.gain.value = v * .42; s.connect(g).connect(to); s.start(t); },
    flute(c, to, t, n, len, v) {
      const f = hz(n), T = len * E8 * .96, g = c.createGain(), vib = c.createOscillator(), vg = c.createGain(); vib.frequency.value = 5.3; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(len > 1 ? f * .008 : 0, t + T * .7); vib.connect(vg);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .15, t + .045); g.gain.setValueAtTime(v * .15, t + Math.max(.05, T - .06)); g.gain.linearRampToValueAtTime(0, t + T + .04);
      for (const [m, a] of [[1, 1], [2, .28], [3, .1]]) { const o = c.createOscillator(), h = c.createGain(); o.frequency.setValueAtTime(f * m * (len > 1 ? .975 : .995), t); o.frequency.linearRampToValueAtTime(f * m, t + .06); vg.connect(o.frequency); h.gain.value = a; o.connect(h).connect(g); o.start(t); o.stop(t + T + .06); }
      const b = c.createBufferSource(), bp = c.createBiquadFilter(), bg = c.createGain(); b.buffer = noise; b.loop = true; bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 3; bg.gain.value = .16; b.connect(bp).connect(bg).connect(g); b.start(t); b.stop(t + T + .06); g.connect(to); vib.start(t); vib.stop(t + T + .06);
    },
    drum(c, to, t, n, len, v) { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(n ? 210 : 135, t); o.frequency.exponentialRampToValueAtTime(n ? 130 : 62, t + .09); g.gain.setValueAtTime(v * (n ? .26 : .5), t); g.gain.exponentialRampToValueAtTime(.001, t + (n ? .16 : .34)); o.connect(g).connect(to); o.start(t); o.stop(t + .36); burstN(c, to, t, n ? 1900 : 900, .03, v * .14); },
    wood(c, to, t, n, len, v) { const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.value = n ? 1050 : 820; g.gain.setValueAtTime(v * .28, t); g.gain.exponentialRampToValueAtTime(.001, t + .07); o.connect(g).connect(to); o.start(t); o.stop(t + .08); },
    cym(c, to, t, n, len, v) { burstN(c, to, t, 7200, .32, v * .4); },
  };
  function burstN(c, to, t, f, dur, v) { const s = c.createBufferSource(), q = c.createBiquadFilter(), g = c.createGain(); s.buffer = noise; q.type = 'bandpass'; q.frequency.value = f; q.Q.value = .8; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(q).connect(g).connect(to); s.start(t, Math.random() * .5); s.stop(t + dur + .01); }
  function graph(c) {                                       // bus nhạc có vang nhẹ
    const sr = c.sampleRate; if (!noise || noise.sampleRate !== sr) { noise = c.createBuffer(1, sr, sr); const d = noise.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1; }
    const ir = c.createBuffer(2, sr * 1.7 | 0, sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let l = 0; for (let k = 0; k < d.length; k++) { l += ((Math.random() * 2 - 1) - l) * .45; d[k] = l * Math.exp(-k / sr * 4.2); } }
    const o = c.createDynamicsCompressor(); o.threshold.value = -14; o.ratio.value = 4; const m = c.createGain(), r = c.createConvolver(), w = c.createGain(); r.buffer = ir; w.gain.value = .3; m.connect(o); m.connect(r).connect(w).connect(o); return { o, m };
  }
  const level = () => musicOn && timer ? .62 * mood : 0;
  function init() {
    if (ac) { ac.resume().catch(() => {}); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    out = ac.createGain(); out.gain.value = muted ? 0 : .6; out.connect(ac.destination); const g = graph(ac); g.o.connect(out); mus = g.m; mus.gain.value = level();
  }
  function tick() {
    if (!ac || ac.state !== 'running') return; const t0 = ac.currentTime;
    if (loopAt + song.ev[i].t * E8 < t0 - .1) loopAt = t0 + .06 - song.ev[i].t * E8;                 // bị trễ (chuyển tab): chơi tiếp từ chỗ đang dừng
    for (;;) { const e = song.ev[i], at = loopAt + e.t * E8; if (at > t0 + .7) break; if (musicOn && !muted) VOICE[e.type](ac, mus, Math.max(t0, at), e.n, e.len, e.vel); if (++i >= song.ev.length) { i = 0; loopAt += song.len * E8; } }
  }

  /* ================= TIẾNG ĐỘNG ================= */
  function tone(f, t, dur, vol, type = 'triangle', to) {
    const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02);
  }
  function hiss(f0, f1, dur, vol) {
    const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; f.type = 'bandpass'; f.Q.value = .9;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .4); s.stop(t + dur);
  }
  function river(k) {                                       // tiếng suối, to dần khi tới gần thác
    if (!ac || !timer) { if (rv) rv.gain.value = 0; return; }
    if (!rv) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 900; rv = ac.createGain(); rv.gain.value = 0; s.connect(f).connect(rv).connect(out); s.start(); }
    rv.gain.value += (.03 + k * k * .16 - rv.gain.value) * .05;
  }
  const on = f => (...a) => { if (ac && !muted) f(...a); };
  return {
    init, river, song, E8,
    get muted() { return muted; }, get musicOn() { return musicOn; }, get playing() { return !!timer; },
    toggle() { muted = !muted; if (out) out.gain.value = muted ? 0 : .6; save('boica.mute', muted); return muted; },
    toggleMusic() { musicOn = !musicOn; if (mus) mus.gain.setTargetAtTime(level(), ac.currentTime, .05); save('boica.music', musicOn); return musicOn; },
    mood(v) { mood = v; if (mus) mus.gain.setTargetAtTime(level(), ac.currentTime, .3); },
    play() { if (!timer) timer = setInterval(tick, 80); if (mus) mus.gain.setTargetAtTime(level(), ac.currentTime, .05); }, stop() { clearInterval(timer); timer = 0; if (mus) mus.gain.setTargetAtTime(0, ac.currentTime, .04); },
    restart() { i = 0; loopAt = ac ? ac.currentTime + .1 : 0; },
    async render(sec) { const c = new OfflineAudioContext(2, 44100 * sec | 0, 44100), g = graph(c); g.o.connect(c.destination); g.m.gain.value = .62; for (const e of song.ev) if (e.t * E8 < sec) VOICE[e.type](c, g.m, e.t * E8, e.n, e.len, e.vel); return c.startRendering(); },
    flap: on(() => hiss(500, 1500, .16, .3)),
    gate: on((n, perfect) => { const t = ac.currentTime; tone(hz(5 + n % 6), t, .5, .16); if (perfect) { tone(hz(8 + n % 6), t + .07, .5, .14); tone(hz(10 + n % 6), t + .14, .6, .11); } }),
    seed: on(n => tone(hz(12 + n % 5), ac.currentTime, .22, .09, 'sine')),
    heal: on(() => [5, 7, 9, 10].forEach((n, k) => tone(hz(n), ac.currentTime + k * .08, .5, .16))),
    hit: on(() => { tone(190, ac.currentTime, .3, .4, 'square', 55); hiss(900, 150, .35, .8); }),
    splash: on(() => hiss(1800, 250, .8, .9)),
    boom: on(crackle => { const v = .5 + Math.random() * .5; tone(95, ac.currentTime, .55, .3 * v, 'sine', 34); hiss(420, 90, .7, .34 * v); if (crackle) for (let k = 0; k < 14; k++) burstN(ac, out, ac.currentTime + .35 + Math.random() * 1.1, 3000 + Math.random() * 3500, .035, .07 * v); }),
  };
})();
