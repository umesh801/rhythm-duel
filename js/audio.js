/**
 * RHYTHM DUEL — Audio Engine Module
 * Handles Web Audio API synthwave background music, optional external audio fallback, and SFX.
 */
(function (RD) {
  'use strict';

  const BASS_PROGRESSION = [
    110.0, 110.0, 110.0, 130.81, // A2
    87.31, 87.31, 87.31, 98.0,   // F2
    130.81, 130.81, 130.81, 146.83, // C3
    98.0, 98.0, 110.0, 123.47    // G2
  ];

  const ARP_PROGRESSION = [
    440.0, 523.25, 659.25, 523.25,
    349.23, 440.0, 523.25, 440.0,
    523.25, 659.25, 783.99, 659.25,
    392.0, 493.88, 587.33, 493.88
  ];

  const audioState = {
    ctx: null,
    masterGain: null,
    musicGain: null,
    sfxGain: null,
    noiseBuffer: null,
    muted: false,
    volume: 0.7,
    isMusicPlaying: false,
    isPaused: false,
    bpm: 124,
    stepIndex: 0,
    nextNoteTime: 0,
    schedulerId: null,
    externalTrack: null,
    usingExternal: false
  };

  function ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioState.ctx) {
      audioState.ctx = new AudioCtx();
      audioState.masterGain = audioState.ctx.createGain();
      audioState.musicGain = audioState.ctx.createGain();
      audioState.sfxGain = audioState.ctx.createGain();

      audioState.musicGain.gain.value = 0.48;
      audioState.sfxGain.gain.value = 0.85;

      audioState.musicGain.connect(audioState.masterGain);
      audioState.sfxGain.connect(audioState.masterGain);
      audioState.masterGain.connect(audioState.ctx.destination);
      applyMasterGain();
    }

    if (audioState.ctx.state === 'suspended') {
      audioState.ctx.resume().catch(() => {});
    }

    return audioState.ctx;
  }

  function applyMasterGain() {
    if (!audioState.masterGain || !audioState.ctx) return;
    const target = audioState.muted ? 0 : audioState.volume;
    audioState.masterGain.gain.setTargetAtTime(target, audioState.ctx.currentTime, 0.015);
  }

  function getNoiseBuffer(ctx) {
    if (audioState.noiseBuffer) return audioState.noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 0.2);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) {
      data[i] = Math.random() * 2 - 1;
    }
    audioState.noiseBuffer = buffer;
    return buffer;
  }

  function triggerKick(ctx, time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.11);

    gain.gain.setValueAtTime(0.85, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.connect(gain);
    gain.connect(audioState.musicGain);
    osc.start(time);
    osc.stop(time + 0.17);
  }

  function triggerHiHat(ctx, time, accent) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 7200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.14 : 0.07, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioState.musicGain);
    src.start(time);
    src.stop(time + 0.05);
  }

  function triggerSnare(ctx, time) {
    const src = ctx.createBufferSource();
    src.buffer = getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.28, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(audioState.musicGain);
    src.start(time);
    src.stop(time + 0.14);
  }

  function triggerBass(ctx, time, freq, duration) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.exponentialRampToValueAtTime(190, time + duration);

    gain.gain.setValueAtTime(0.26, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(audioState.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  function triggerArp(ctx, time, freq, duration) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.11, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(audioState.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.01);
  }

  function scheduleStep(step, time, eighthSec) {
    const ctx = audioState.ctx;
    if (!ctx) return;

    const beatPos = step % 16;
    if (beatPos % 2 === 0) {
      triggerKick(ctx, time);
    }
    if (beatPos % 4 === 2) {
      triggerSnare(ctx, time);
    }
    triggerHiHat(ctx, time, beatPos % 2 === 1);

    const bassFreq = BASS_PROGRESSION[beatPos];
    triggerBass(ctx, time, bassFreq, eighthSec * 0.88);

    const arpFreq = ARP_PROGRESSION[beatPos];
    triggerArp(ctx, time, arpFreq, eighthSec * 0.72);
  }

  function schedulerTick() {
    if (!audioState.isMusicPlaying || audioState.isPaused || !audioState.ctx) return;

    const eighthSec = (60 / audioState.bpm) / 2;
    const lookAhead = 0.14;

    while (audioState.nextNoteTime < audioState.ctx.currentTime + lookAhead) {
      scheduleStep(audioState.stepIndex, audioState.nextNoteTime, eighthSec);
      audioState.nextNoteTime += eighthSec;
      audioState.stepIndex += 1;
    }
  }

  function startMusic(bpm) {
    stopMusic();
    const ctx = ensureContext();
    if (!ctx) return;

    audioState.bpm = Number(bpm) || 124;
    audioState.isMusicPlaying = true;
    audioState.isPaused = false;
    audioState.stepIndex = 0;
    audioState.nextNoteTime = ctx.currentTime + 0.04;

    audioState.schedulerId = window.setInterval(schedulerTick, 25);
  }

  function pauseMusic() {
    audioState.isPaused = true;
    if (audioState.externalTrack && !audioState.externalTrack.paused) {
      audioState.externalTrack.pause();
    }
  }

  function resumeMusic() {
    if (!audioState.isMusicPlaying || !audioState.ctx) return;
    audioState.isPaused = false;
    audioState.nextNoteTime = audioState.ctx.currentTime + 0.03;
    if (audioState.externalTrack && audioState.usingExternal) {
      audioState.externalTrack.play().catch(() => {});
    }
  }

  function stopMusic() {
    audioState.isMusicPlaying = false;
    audioState.isPaused = false;
    if (audioState.schedulerId !== null) {
      window.clearInterval(audioState.schedulerId);
      audioState.schedulerId = null;
    }
    if (audioState.externalTrack) {
      audioState.externalTrack.pause();
      audioState.externalTrack.currentTime = 0;
    }
  }

  RD.audio = {
    unlock: ensureContext,
    startMusic,
    pauseMusic,
    resumeMusic,
    stopMusic
  };
})(window.RhythmDuel);
