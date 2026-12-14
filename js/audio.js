/**
 * RHYTHM DUEL — Audio Engine Module
 * Handles Web Audio API synthwave background music, optional external audio fallback, and SFX.
 */
window.RhythmDuel = window.RhythmDuel || {};
(function (RD) {
  'use strict';

  const AUDIO_STORAGE_KEY = 'rhythm_duel_audio_v1';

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

  function playTone(freq, endFreq, duration, type, volumeLevel, delaySec) {
    const ctx = ensureContext();
    if (!ctx || audioState.muted) return;

    const start = ctx.currentTime + (delaySec || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, start + duration);
    }

    gain.gain.setValueAtTime(volumeLevel, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + duration);

    osc.connect(gain);
    gain.connect(audioState.sfxGain);
    osc.start(start);
    osc.stop(start + duration + 0.015);
  }

  function playHit(judgment) {
    if (judgment === 'perfect') {
      playTone(880, 1174.66, 0.11, 'triangle', 0.24, 0);
      playTone(1318.5, 1318.5, 0.13, 'sine', 0.18, 0.015);
    } else if (judgment === 'good') {
      playTone(587.33, 659.25, 0.09, 'sine', 0.2, 0);
    } else {
      playTone(165, 92, 0.16, 'sawtooth', 0.18, 0);
    }
  }

  function playCountdownTick(isGo) {
    if (isGo) {
      playTone(783.99, 1046.5, 0.22, 'triangle', 0.28, 0);
    } else {
      playTone(523.25, 523.25, 0.1, 'sine', 0.2, 0);
    }
  }

  function playResultsFanfare() {
    playTone(523.25, 523.25, 0.14, 'triangle', 0.2, 0);
    playTone(659.25, 659.25, 0.14, 'triangle', 0.2, 0.11);
    playTone(783.99, 1046.5, 0.28, 'triangle', 0.24, 0.22);
  }

  function savePreferences() {
    try {
      window.localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({
        muted: audioState.muted,
        volume: audioState.volume
      }));
    } catch (_err) {
      // Ignore storage quota or private mode restrictions.
    }
  }

  function loadPreferences() {
    try {
      const raw = window.localStorage.getItem(AUDIO_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (typeof parsed.muted === 'boolean') audioState.muted = parsed.muted;
      if (typeof parsed.volume === 'number') {
        audioState.volume = Math.min(1, Math.max(0, parsed.volume));
      }
    } catch (_err) {
      // Ignore malformed stored settings.
    }
  }

  function setVolume(percentOrRatio) {
    const num = Number(percentOrRatio);
    const ratio = num > 1 ? num / 100 : num;
    audioState.volume = Math.min(1, Math.max(0, Number.isFinite(ratio) ? ratio : 0.7));
    if (audioState.volume > 0 && audioState.muted) {
      audioState.muted = false;
    }
    applyMasterGain();
    savePreferences();
    return getSettings();
  }

  function toggleMute() {
    audioState.muted = !audioState.muted;
    applyMasterGain();
    savePreferences();
    return getSettings();
  }

  function getSettings() {
    return {
      muted: audioState.muted,
      volume: audioState.volume,
      volumePercent: Math.round(audioState.volume * 100)
    };
  }

  loadPreferences();

  RD.audio = {
    unlock: ensureContext,
    startMusic,
    pauseMusic,
    resumeMusic,
    stopMusic,
    playHit,
    playCountdownTick,
    playResultsFanfare,
    setVolume,
    toggleMute,
    getSettings
  };
})(window.RhythmDuel = window.RhythmDuel || {});
