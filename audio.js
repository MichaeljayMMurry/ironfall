// Heavy realistic multi-layered Web Audio Foley synthesizer (no kiddy sine blips!).
window.IronfallAudio = (() => {
  let ctx = null, masterGain = null, comp = null;
  let engineOsc = null, engineSub = null, engineGain = null, windGain = null;
  let brownNoise = null, whiteNoise = null;
  let muted = false, initialized = false;

  function makeNoiseBuffer(sampleRate, type) {
    const len = sampleRate * 2;
    const buf = ctx.createBuffer(1, len, sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (type === 'brown') {
        last = (last + 0.028 * w) / 1.028;
        data[i] = last * 3.2;
      } else {
        data[i] = w;
      }
    }
    return buf;
  }

  function init() {
    if (initialized) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();

      // Master bus compressor for punchy gritty military audio
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 6;
      comp.attack.value = 0.004;
      comp.release.value = 0.16;

      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.62;
      comp.connect(masterGain);
      masterGain.connect(ctx.destination);

      whiteNoise = makeNoiseBuffer(ctx.sampleRate, 'white');
      brownNoise = makeNoiseBuffer(ctx.sampleRate, 'brown');

      // Deep overcast highland wind bed
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = brownNoise;
      wSrc.loop = true;
      const wFilt = ctx.createBiquadFilter();
      wFilt.type = 'bandpass'; wFilt.frequency.value = 210; wFilt.Q.value = 0.65;
      windGain = ctx.createGain(); windGain.gain.value = 0.12;
      wSrc.connect(wFilt); wFilt.connect(windGain); windGain.connect(comp); wSrc.start();

      // Heavy diesel turbine idle rumble
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 34;
      engineSub = ctx.createOscillator();
      engineSub.type = 'triangle'; engineSub.frequency.value = 17;
      const eFilt = ctx.createBiquadFilter();
      eFilt.type = 'lowpass'; eFilt.frequency.value = 88;
      engineGain = ctx.createGain(); engineGain.gain.value = 0.09;
      engineOsc.connect(eFilt); engineSub.connect(eFilt); eFilt.connect(engineGain); engineGain.connect(comp);
      engineOsc.start(); engineSub.start();

      initialized = true;
    } catch (_) {}
  }

  function setMuted(v) {
    muted = !!v;
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(muted ? 0 : 0.62, ctx.currentTime, 0.04);
  }

  function updateEngine(speedRatio = 0, isInGame = false) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const f = 32 + speedRatio * 28;
    engineOsc.frequency.setTargetAtTime(f, now, 0.14);
    engineSub.frequency.setTargetAtTime(f * 0.5, now, 0.14);
    engineGain.gain.setTargetAtTime(isInGame ? 0.10 + speedRatio * 0.09 : 0.055, now, 0.12);
    windGain.gain.setTargetAtTime(isInGame ? 0.16 : 0.06, now, 0.25);
  }

  function playNoiseBurst(buf, filterType, freqStart, freqEnd, Q, gainVal, dur) {
    const now = ctx.currentTime;
    const s = ctx.createBufferSource(); s.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = filterType;
    f.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) f.frequency.exponentialRampToValueAtTime(Math.max(25, freqEnd), now + dur);
    f.Q.value = Q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    s.connect(f); f.connect(g); g.connect(comp);
    s.start(now, Math.random() * 0.8);
    s.stop(now + dur + 0.02);
  }

  // Heavy layered mech stomp: sub-bass ground shock + gravel crunch + hydraulic ankle clank
  function playFootstep(weight = 1.0) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(68 / Math.sqrt(weight), now);
    sub.frequency.exponentialRampToValueAtTime(19, now + 0.24 * weight);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.55 * Math.min(1.25, weight), now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.28 * weight);
    sub.connect(sg); sg.connect(comp); sub.start(now); sub.stop(now + 0.32 * weight);

    playNoiseBurst(brownNoise, 'lowpass', 320, 90, 0.9, 0.42 * weight, 0.22 * weight);
    playNoiseBurst(whiteNoise, 'bandpass', 920, 420, 2.2, 0.09, 0.07);
    // Hydraulic bleed hiss
    setTimeout(() => {
      if (ctx && !muted) playNoiseBurst(whiteNoise, 'highpass', 1800, 2600, 0.8, 0.035, 0.09);
    }, 65);
  }

  // Gritty layered real-world weapon Foley
  function playWeaponFire(type = 'autocannon') {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;

    if (type === 'cannon') {
      // 120mm tank cannon boom + crack
      const sub = ctx.createOscillator();
      sub.type = 'sine'; sub.frequency.setValueAtTime(135, now); sub.frequency.exponentialRampToValueAtTime(22, now + 0.42);
      const sg = ctx.createGain(); sg.gain.setValueAtTime(0.75, now); sg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
      sub.connect(sg); sg.connect(comp); sub.start(now); sub.stop(now + 0.5);
      playNoiseBurst(brownNoise, 'lowpass', 1200, 120, 0.6, 0.65, 0.48);
      playNoiseBurst(whiteNoise, 'highpass', 1400, 420, 0.7, 0.32, 0.09);
    } else if (type === 'rail') {
      // Supersonic whip crack + electromagnetic discharge thump
      playNoiseBurst(whiteNoise, 'highpass', 2600, 650, 0.9, 0.42, 0.14);
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth'; osc.frequency.setValueAtTime(280, now); osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.32, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.30);
      osc.connect(g); g.connect(comp); osc.start(now); osc.stop(now + 0.32);
      playNoiseBurst(brownNoise, 'lowpass', 480, 90, 0.8, 0.38, 0.25);
    } else if (type === 'rotary') {
      // Tight mechanical gatling bark
      playNoiseBurst(whiteNoise, 'bandpass', 1100 + Math.random() * 220, 380, 1.3, 0.26, 0.055);
      const punch = ctx.createOscillator();
      punch.type = 'triangle'; punch.frequency.setValueAtTime(145, now); punch.frequency.exponentialRampToValueAtTime(42, now + 0.048);
      const pg = ctx.createGain(); pg.gain.setValueAtTime(0.28, now); pg.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      punch.connect(pg); pg.connect(comp); punch.start(now); punch.stop(now + 0.06);
    } else {
      // Heavy 30mm autocannon mechanical thump + crisp crack
      playNoiseBurst(brownNoise, 'lowpass', 950, 160, 0.7, 0.48, 0.22);
      playNoiseBurst(whiteNoise, 'bandpass', 1800, 520, 0.9, 0.28, 0.08);
      const thump = ctx.createOscillator();
      thump.type = 'sine'; thump.frequency.setValueAtTime(125, now); thump.frequency.exponentialRampToValueAtTime(28, now + 0.16);
      const tg = ctx.createGain(); tg.gain.setValueAtTime(0.45, now); tg.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      thump.connect(tg); tg.connect(comp); thump.start(now); thump.stop(now + 0.2);
    }
  }

  function playMissileLaunch() {
    if (!initialized || !ctx || muted) return;
    playNoiseBurst(whiteNoise, 'bandpass', 520, 1850, 1.4, 0.34, 0.48);
    playNoiseBurst(brownNoise, 'lowpass', 420, 140, 0.8, 0.36, 0.38);
  }

  function playExplosion(scale = 1.0) {
    if (!initialized || !ctx || muted) return;
    const now = ctx.currentTime;
    const dur = 0.65 * Math.min(1.8, scale);
    const sub = ctx.createOscillator();
    sub.type = 'sine'; sub.frequency.setValueAtTime(84, now); sub.frequency.exponentialRampToValueAtTime(18, now + dur);
    const sg = ctx.createGain(); sg.gain.setValueAtTime(0.62, now); sg.gain.exponentialRampToValueAtTime(0.001, now + dur);
    sub.connect(sg); sg.connect(comp); sub.start(now); sub.stop(now + dur + 0.05);
    playNoiseBurst(brownNoise, 'lowpass', 780, 75, 0.6, 0.68, dur);
    playNoiseBurst(whiteNoise, 'highpass', 900, 260, 0.8, 0.26, 0.16);
  }

  function playImpactClang() {
    if (!initialized || !ctx || muted) return;
    playNoiseBurst(whiteNoise, 'bandpass', 1950 + Math.random() * 480, 620, 4.5, 0.22, 0.12);
    playNoiseBurst(brownNoise, 'lowpass', 360, 120, 1.0, 0.24, 0.09);
  }

  function playUIClick() {
    if (!initialized || !ctx || muted) return;
    // Heavy steel toggle switch clack
    playNoiseBurst(whiteNoise, 'bandpass', 1400, 450, 2.5, 0.14, 0.038);
  }

  return {
    init, setMuted, isMuted: () => muted,
    updateEngine, playFootstep, playWeaponFire, playMissileLaunch, playExplosion, playImpactClang, playUIClick
  };
})();
