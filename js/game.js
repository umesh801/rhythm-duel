/**
 * RHYTHM DUEL — Core Gameplay Loop & Note Engine
 * Handles note generation, falling lane animation, keyboard input, and duel state.
 */
window.RhythmDuel = window.RhythmDuel || {};
(function (RD) {
  'use strict';

  const KEY_BINDINGS = {
    KeyA: { player: 1, lane: 0 },
    KeyS: { player: 1, lane: 1 },
    KeyD: { player: 1, lane: 2 },
    KeyF: { player: 1, lane: 3 },
    KeyJ: { player: 2, lane: 0 },
    KeyK: { player: 2, lane: 1 },
    KeyL: { player: 2, lane: 2 },
    Semicolon: { player: 2, lane: 3 }
  };

  const PREVENT_SCROLL_KEYS = new Set([
    'Space',
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight'
  ]);

  const DIFFICULTY_CONFIG = {
    easy: {
      bpm: 104,
      fallTime: 1.85,
      stepBeats: 1.0,
      chordChance: 0,
      doubleStepChance: 0.15,
      perfectWindow: 0.085,
      goodWindow: 0.165,
      missWindow: 0.23
    },
    medium: {
      bpm: 124,
      fallTime: 1.45,
      stepBeats: 0.5,
      chordChance: 0.14,
      doubleStepChance: 0.35,
      perfectWindow: 0.068,
      goodWindow: 0.14,
      missWindow: 0.2
    },
    hard: {
      bpm: 144,
      fallTime: 1.15,
      stepBeats: 0.5,
      chordChance: 0.26,
      doubleStepChance: 0.65,
      perfectWindow: 0.052,
      goodWindow: 0.115,
      missWindow: 0.175
    }
  };

  const LANE_MOTIFS = [
    [0, 1, 2, 3, 2, 1, 0, 2],
    [0, 2, 1, 3, 0, 2, 3, 1],
    [3, 2, 1, 0, 1, 2, 3, 1],
    [0, 0, 2, 1, 3, 3, 1, 2]
  ];

  const gameState = {
    initialized: false,
    status: 'idle', // idle | countdown | playing | paused | finished
    mode: 'solo',
    difficulty: 'medium',
    duration: 60,
    player1Name: 'Player 1',
    player2Name: 'Player 2',
    pressedKeys: new Set(),
    elapsedTime: 0,
    lastFrameTime: 0,
    rafId: null,
    countdownTimers: [],
    lastConfig: null,
    notes: [],
    noteIdCounter: 0
  };

  function getReceptorEl(player, lane) {
    const containerId = player === 1 ? 'p1-lanes' : 'p2-lanes';
    const container = document.getElementById(containerId);
    if (!container) return null;
    return container.querySelector(`.lane[data-lane="${lane}"] .receptor`);
  }

  function setReceptorPressed(player, lane, isPressed) {
    const receptor = getReceptorEl(player, lane);
    if (receptor) {
      receptor.classList.toggle('is-pressed', isPressed);
    }
  }

  function clearPressedStates() {
    gameState.pressedKeys.clear();
    document.querySelectorAll('.receptor.is-pressed').forEach((el) => {
      el.classList.remove('is-pressed');
    });
  }

  function isGameViewActive() {
    const gameView = document.getElementById('game-view');
    return Boolean(gameView && !gameView.hidden);
  }

  function resolveBinding(event) {
    if (KEY_BINDINGS[event.code]) return KEY_BINDINGS[event.code];
    const k = String(event.key || '').toLowerCase();
    if (k === 'a') return KEY_BINDINGS.KeyA;
    if (k === 's') return KEY_BINDINGS.KeyS;
    if (k === 'd') return KEY_BINDINGS.KeyD;
    if (k === 'f') return KEY_BINDINGS.KeyF;
    if (k === 'j') return KEY_BINDINGS.KeyJ;
    if (k === 'k') return KEY_BINDINGS.KeyK;
    if (k === 'l') return KEY_BINDINGS.KeyL;
    if (k === ';') return KEY_BINDINGS.Semicolon;
    return null;
  }

  function isInstructionsOpen() {
    const modal = document.getElementById('instructions-modal');
    return Boolean(modal && !modal.hidden);
  }

  function handleKeyDown(event) {
    if (!isGameViewActive() || isInstructionsOpen()) return;

    if (PREVENT_SCROLL_KEYS.has(event.code)) {
      event.preventDefault();
    }

    if (event.repeat) return;

    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (gameState.status === 'playing' || gameState.status === 'paused') {
        event.preventDefault();
        togglePause();
      }
      return;
    }

    const binding = resolveBinding(event);
    if (!binding) return;
    if (binding.player === 2 && gameState.mode !== 'duel') return;

    event.preventDefault();
    const keyToken = `${binding.player}-${binding.lane}`;
    if (gameState.pressedKeys.has(keyToken)) return;

    gameState.pressedKeys.add(keyToken);
    setReceptorPressed(binding.player, binding.lane, true);

    if (gameState.status === 'playing' && typeof onLanePress === 'function') {
      onLanePress(binding.player, binding.lane);
    }
  }

  function handleKeyUp(event) {
    const binding = resolveBinding(event);
    if (!binding) return;
    const keyToken = `${binding.player}-${binding.lane}`;
    gameState.pressedKeys.delete(keyToken);
    setReceptorPressed(binding.player, binding.lane, false);
  }

  function removeNoteElement(note) {
    if (note.el && note.el.parentNode) {
      note.el.parentNode.removeChild(note.el);
      note.el = null;
    }
  }

  function findHitCandidate(player, lane, maxWindow) {
    let bestNote = null;
    let bestDelta = Infinity;

    for (let i = 0; i < gameState.notes.length; i += 1) {
      const note = gameState.notes[i];
      if (note.judged || note.player !== player || note.lane !== lane) continue;

      const delta = Math.abs(gameState.elapsedTime - note.hitTime);
      if (delta <= maxWindow && delta < bestDelta) {
        bestDelta = delta;
        bestNote = note;
      }

      if (note.hitTime - gameState.elapsedTime > maxWindow) {
        break;
      }
    }

    return bestNote ? { note: bestNote, deltaSec: bestDelta } : null;
  }

  function triggerHitBurst(player, lane, judgment) {
    if (judgment === 'miss') return;
    const receptor = getReceptorEl(player, lane);
    if (!receptor) return;

    const cls = judgment === 'perfect' ? 'is-hit-perfect' : 'is-hit-good';
    receptor.classList.remove('is-hit-perfect', 'is-hit-good');
    void receptor.offsetWidth;
    receptor.classList.add(cls);
    window.setTimeout(() => {
      receptor.classList.remove(cls);
    }, 260);
  }

  function showJudgmentPopup(player, judgment, combo) {
    const layer = document.getElementById(player === 1 ? 'p1-judgment' : 'p2-judgment');
    if (!layer) return;

    const labels = {
      perfect: 'PERFECT!',
      good: 'GOOD',
      miss: 'MISS'
    };

    const suffix = judgment !== 'miss' && combo >= 2 ? ` • ${combo}x` : '';

    layer.innerHTML = '';
    const popup = document.createElement('div');
    popup.className = `judgment-popup judgment-popup--${judgment}`;
    popup.textContent = `${labels[judgment] || 'MISS'}${suffix}`;
    layer.appendChild(popup);
  }

  function syncDuelStanding() {
    const leadBadge = document.getElementById('hud-lead-badge');
    const p1Board = document.getElementById('p1-board');
    const p2Board = document.getElementById('p2-board');

    if (gameState.mode !== 'duel') {
      if (p1Board) p1Board.classList.remove('is-leading');
      if (p2Board) p2Board.classList.remove('is-leading');
      return;
    }

    if (!RD.scoring || typeof RD.scoring.getDuelStanding !== 'function') return;
    const standing = RD.scoring.getDuelStanding(gameState.player1Name, gameState.player2Name);

    if (leadBadge) {
      leadBadge.textContent = standing.label;
    }
    if (p1Board) p1Board.classList.toggle('is-leading', standing.leader === 1);
    if (p2Board) p2Board.classList.toggle('is-leading', standing.leader === 2);
  }

  function syncPlayerHud(player) {
    if (!RD.scoring || typeof RD.scoring.getStats !== 'function') return;
    const stats = RD.scoring.getStats(player);

    const scoreEl = document.getElementById(player === 1 ? 'hud-p1-score' : 'hud-p2-score');
    const comboEl = document.getElementById(player === 1 ? 'hud-p1-combo' : 'hud-p2-combo');
    const accEl = document.getElementById(player === 1 ? 'hud-p1-accuracy' : 'hud-p2-accuracy');
    const countsEl = document.getElementById(player === 1 ? 'board-p1-counts' : 'board-p2-counts');

    if (scoreEl) scoreEl.textContent = stats.score.toLocaleString();
    if (comboEl) {
      comboEl.textContent = `${stats.combo}x`;
      comboEl.classList.toggle('is-hot-combo', stats.combo >= 10 && stats.combo < 25);
      comboEl.classList.toggle('is-blazing-combo', stats.combo >= 25);
    }
    if (accEl) {
      accEl.textContent = `${stats.accuracy.toFixed(1)}%`;
    }
    if (countsEl) {
      countsEl.textContent = `P: ${stats.perfect} • G: ${stats.good} • M: ${stats.miss}`;
    }

    syncDuelStanding();
  }

  function handleNoteJudgment(player, lane, deltaSec) {
    const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    const judgment = RD.scoring && typeof RD.scoring.evaluateTiming === 'function'
      ? RD.scoring.evaluateTiming(deltaSec, cfg)
      : 'good';

    let combo = 0;
    if (RD.scoring && typeof RD.scoring.recordJudgment === 'function') {
      const outcome = RD.scoring.recordJudgment(player, judgment);
      combo = outcome.stats.combo;
      syncPlayerHud(player);
    }

    if (RD.audio && typeof RD.audio.playHit === 'function') {
      RD.audio.playHit(judgment);
    }

    triggerHitBurst(player, lane, judgment);
    showJudgmentPopup(player, judgment, combo);
  }

  function handleNoteMissed(player, _lane) {
    if (RD.scoring && typeof RD.scoring.recordJudgment === 'function') {
      RD.scoring.recordJudgment(player, 'miss');
      syncPlayerHud(player);
    }
    if (RD.audio && typeof RD.audio.playHit === 'function') {
      RD.audio.playHit('miss');
    }
    showJudgmentPopup(player, 'miss', 0);
  }

  function onLanePress(player, lane) {
    const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    const match = findHitCandidate(player, lane, cfg.missWindow);
    if (!match) return;

    match.note.judged = true;
    removeNoteElement(match.note);
    handleNoteJudgment(player, lane, match.deltaSec);
  }

  function configureArenaView(config) {
    gameState.mode = config.mode || 'solo';
    gameState.difficulty = config.difficulty || 'medium';
    gameState.duration = Number(config.duration) || 60;
    gameState.player1Name = config.player1Name || 'Player 1';
    gameState.player2Name = config.player2Name || 'Player 2';

    const arena = document.getElementById('game-arena');
    const p2Board = document.getElementById('p2-board');
    const hudP2 = document.getElementById('hud-p2');
    const leadBadge = document.getElementById('hud-lead-badge');

    const isDuel = gameState.mode === 'duel';
    if (arena) {
      arena.classList.toggle('is-duel', isDuel);
      arena.classList.toggle('is-solo', !isDuel);
    }
    if (p2Board) p2Board.hidden = !isDuel;
    if (hudP2) hudP2.hidden = !isDuel;
    if (leadBadge) leadBadge.hidden = !isDuel;

    const p1NameEl = document.getElementById('hud-p1-name');
    const p2NameEl = document.getElementById('hud-p2-name');
    const p1TagEl = document.getElementById('board-p1-tag');
    const p2TagEl = document.getElementById('board-p2-tag');
    const diffBadge = document.getElementById('hud-difficulty-badge');

    if (p1NameEl) p1NameEl.textContent = gameState.player1Name;
    if (p2NameEl) p2NameEl.textContent = gameState.player2Name;
    if (p1TagEl) p1TagEl.textContent = gameState.player1Name;
    if (p2TagEl) p2TagEl.textContent = gameState.player2Name;
    if (diffBadge) diffBadge.textContent = gameState.difficulty.toUpperCase();
  }

  function getLaneTrackEl(player, lane) {
    const containerId = player === 1 ? 'p1-lanes' : 'p2-lanes';
    const container = document.getElementById(containerId);
    if (!container) return null;
    return container.querySelector(`.lane[data-lane="${lane}"] .note-track`);
  }

  function clearAllNoteElements() {
    document.querySelectorAll('.note-track').forEach((track) => {
      track.innerHTML = '';
    });
    document.querySelectorAll('.judgment-layer').forEach((layer) => {
      layer.innerHTML = '';
    });
    gameState.notes = [];
  }

  function createNoteElement(note) {
    const track = getLaneTrackEl(note.player, note.lane);
    if (!track) return null;
    const el = document.createElement('div');
    el.className = `note note--lane-${note.lane}`;
    el.dataset.noteId = String(note.id);
    track.appendChild(el);
    return el;
  }

  function getHighwayGeometry(player) {
    const highway = document.getElementById(player === 1 ? 'p1-highway' : 'p2-highway');
    const height = highway ? highway.clientHeight : 460;
    const hitLineY = Math.max(120, height - 44);
    const noteHeight = 22;
    return { height, hitLineY, noteHeight };
  }

  function updateNotes(dt) {
    const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    const fallTime = cfg.fallTime;
    const geo1 = getHighwayGeometry(1);
    const geo2 = gameState.mode === 'duel' ? getHighwayGeometry(2) : geo1;

    for (let i = gameState.notes.length - 1; i >= 0; i -= 1) {
      const note = gameState.notes[i];
      if (note.judged) continue;

      const timeUntilHit = note.hitTime - gameState.elapsedTime;
      if (timeUntilHit > fallTime) continue;

      const geo = note.player === 1 ? geo1 : geo2;
      const progress = 1 - (timeUntilHit / fallTime);
      const targetCenterY = geo.hitLineY - (geo.noteHeight / 2);
      const y = -geo.noteHeight + progress * (targetCenterY + geo.noteHeight);

      if (!note.el) {
        note.el = createNoteElement(note);
      }

      if (note.el) {
        note.el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      }

      if (gameState.elapsedTime - note.hitTime > cfg.missWindow) {
        note.judged = true;
        removeNoteElement(note);
        handleNoteMissed(note.player, note.lane);
      }
    }

    void dt;
  }

  function formatClock(totalSeconds) {
    const clamped = Math.max(0, Math.ceil(totalSeconds));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function updateMatchClock() {
    const remaining = Math.max(0, gameState.duration - gameState.elapsedTime);
    const progressRatio = Math.min(1, Math.max(0, gameState.elapsedTime / gameState.duration));
    const progressPct = progressRatio * 100;

    const timerEl = document.getElementById('hud-timer');
    const progressEl = document.getElementById('hud-progress-fill');
    const diffBadge = document.getElementById('hud-difficulty-badge');
    const arena = document.getElementById('game-arena');

    const phase = getPhaseForProgress(progressRatio);
    if (diffBadge) {
      diffBadge.textContent = `${gameState.difficulty.toUpperCase()} • ${phase}`;
    }
    if (arena) {
      arena.classList.toggle('is-overdrive', phase === 'OVERDRIVE');
    }

    if (timerEl) {
      timerEl.textContent = formatClock(remaining);
      timerEl.classList.toggle('is-ending', remaining > 0 && remaining <= 10);
    }

    if (progressEl) {
      progressEl.style.width = `${progressPct.toFixed(2)}%`;
    }
  }

  function finishMatch() {
    if (gameState.status === 'finished') return;
    gameState.status = 'finished';
    stopLoop();
    clearCountdownTimers();
    clearPressedStates();
    clearAllNoteElements();

    const timerEl = document.getElementById('hud-timer');
    const progressEl = document.getElementById('hud-progress-fill');
    if (timerEl) {
      timerEl.textContent = '00:00';
      timerEl.classList.remove('is-ending');
    }
    if (progressEl) {
      progressEl.style.width = '100%';
    }

    const summary = {
      mode: gameState.mode,
      difficulty: gameState.difficulty,
      duration: gameState.duration,
      player1Name: gameState.player1Name,
      player2Name: gameState.player2Name,
      p1Stats: RD.scoring ? RD.scoring.getStats(1) : null,
      p2Stats: gameState.mode === 'duel' && RD.scoring ? RD.scoring.getStats(2) : null
    };

    if (RD.audio && typeof RD.audio.stopMusic === 'function') {
      RD.audio.stopMusic();
    }

    if (RD.app && typeof RD.app.showResults === 'function') {
      RD.app.showResults(summary);
    }
  }

  function animationLoop(timestamp) {
    if (gameState.status !== 'playing') {
      gameState.rafId = null;
      return;
    }

    if (!gameState.lastFrameTime) {
      gameState.lastFrameTime = timestamp;
    }

    const dt = Math.min(0.05, (timestamp - gameState.lastFrameTime) / 1000);
    gameState.lastFrameTime = timestamp;
    gameState.elapsedTime += dt;

    updateMatchClock();
    updateNotes(dt);

    if (gameState.elapsedTime >= gameState.duration) {
      finishMatch();
      return;
    }

    gameState.rafId = window.requestAnimationFrame(animationLoop);
  }

  function startLoop() {
    stopLoop();
    gameState.lastFrameTime = 0;
    gameState.rafId = window.requestAnimationFrame(animationLoop);
  }

  function stopLoop() {
    if (gameState.rafId !== null) {
      window.cancelAnimationFrame(gameState.rafId);
      gameState.rafId = null;
    }
  }

  function createSeededRng(seed) {
    let state = (seed >>> 0) || 1;
    return function nextRandom() {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
  }

  function getPhaseForProgress(progress) {
    if (progress >= 0.75) return 'OVERDRIVE';
    if (progress >= 0.4) return 'SURGE';
    return 'GROOVE';
  }

  function generateBeatChart() {
    const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
    const beatSec = 60 / cfg.bpm;
    const stepSec = beatSec * cfg.stepBeats;
    const leadIn = cfg.fallTime;
    const endLimit = Math.max(leadIn + 2, gameState.duration - 0.9);
    const playableSpan = Math.max(1, endLimit - leadIn);
    const rng = createSeededRng(Math.floor(gameState.duration * 97 + cfg.bpm * 13));

    const chartEvents = [];
    let currentTime = leadIn;
    let stepIndex = 0;

    while (currentTime <= endLimit) {
      const progress = Math.min(1, Math.max(0, (currentTime - leadIn) / playableSpan));
      const phaseBoost = progress >= 0.75 ? 0.22 : (progress >= 0.4 ? 0.1 : 0);
      const motif = LANE_MOTIFS[Math.floor(stepIndex / 8) % LANE_MOTIFS.length];
      const baseLane = motif[stepIndex % motif.length];
      const isDownbeat = stepIndex % 2 === 0;
      const shouldSpawn = isDownbeat || rng() < (0.5 + cfg.doubleStepChance * 0.42 + phaseBoost);

      if (shouldSpawn) {
        const lane = rng() < 0.25 ? Math.floor(rng() * 4) : baseLane;
        chartEvents.push({ lane, hitTime: currentTime });

        const effectiveChordChance = cfg.chordChance + (progress >= 0.75 ? 0.12 : 0);
        if (cfg.chordChance > 0 && isDownbeat && rng() < effectiveChordChance) {
          const secondLane = (lane + 1 + Math.floor(rng() * 3)) % 4;
          chartEvents.push({ lane: secondLane, hitTime: currentTime });
        }
      }

      currentTime += stepSec;
      stepIndex += 1;
    }

    const players = gameState.mode === 'duel' ? [1, 2] : [1];
    const notes = [];
    players.forEach((player) => {
      chartEvents.forEach((evt) => {
        notes.push({
          id: ++gameState.noteIdCounter,
          player,
          lane: evt.lane,
          hitTime: evt.hitTime,
          judged: false,
          el: null
        });
      });
    });

    notes.sort((a, b) => a.hitTime - b.hitTime);
    gameState.notes = notes;
  }

  function clearCountdownTimers() {
    gameState.countdownTimers.forEach((timerId) => window.clearTimeout(timerId));
    gameState.countdownTimers = [];
  }

  function runCountdown(onComplete) {
    clearCountdownTimers();
    const overlay = document.getElementById('countdown-overlay');
    const textEl = document.getElementById('countdown-text');
    const finalWord = gameState.mode === 'duel' ? 'DUEL!' : 'PLAY!';
    const steps = ['3', '2', '1', finalWord];

    if (!overlay || !textEl) {
      onComplete();
      return;
    }

    gameState.status = 'countdown';
    overlay.hidden = false;

    steps.forEach((label, index) => {
      const id = window.setTimeout(() => {
        if (gameState.status !== 'countdown') return;
        textEl.textContent = label;
        textEl.classList.remove('is-tick');
        void textEl.offsetWidth;
        textEl.classList.add('is-tick');

        if (RD.audio && typeof RD.audio.playCountdownTick === 'function') {
          RD.audio.playCountdownTick(index === steps.length - 1);
        }

        if (index === steps.length - 1) {
          const finishId = window.setTimeout(() => {
            if (gameState.status !== 'countdown') return;
            overlay.hidden = true;
            onComplete();
          }, 420);
          gameState.countdownTimers.push(finishId);
        }
      }, index * 560);
      gameState.countdownTimers.push(id);
    });
  }

  function blurActiveButton() {
    if (document.activeElement && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
  }

  function startMatch(config) {
    init();
    blurActiveButton();
    stopLoop();
    clearCountdownTimers();
    clearPressedStates();
    clearAllNoteElements();
    const resolvedConfig = { ...(config || {}) };
    gameState.lastConfig = resolvedConfig;
    configureArenaView(resolvedConfig);
    if (RD.scoring && typeof RD.scoring.resetAll === 'function') {
      RD.scoring.resetAll();
    }
    syncPlayerHud(1);
    syncPlayerHud(2);
    gameState.elapsedTime = 0;
    gameState.noteIdCounter = 0;
    updateMatchClock();
    generateBeatChart();

    const pauseBtn = document.getElementById('pause-game-btn');
    if (pauseBtn) pauseBtn.textContent = 'Pause';

    if (RD.audio && typeof RD.audio.unlock === 'function') {
      RD.audio.unlock();
    }

    runCountdown(() => {
      gameState.status = 'playing';
      const cfg = DIFFICULTY_CONFIG[gameState.difficulty] || DIFFICULTY_CONFIG.medium;
      if (RD.audio && typeof RD.audio.startMusic === 'function') {
        RD.audio.startMusic(cfg.bpm);
      }
      startLoop();
    });
  }

  function togglePause() {
    const pauseOverlay = document.getElementById('pause-overlay');
    const pauseBtn = document.getElementById('pause-game-btn');

    if (gameState.status === 'playing') {
      gameState.status = 'paused';
      stopLoop();
      clearPressedStates();
      if (RD.audio && typeof RD.audio.pauseMusic === 'function') {
        RD.audio.pauseMusic();
      }
      if (pauseOverlay) pauseOverlay.hidden = false;
      if (pauseBtn) pauseBtn.textContent = 'Resume';
    } else if (gameState.status === 'paused') {
      gameState.status = 'playing';
      blurActiveButton();
      if (pauseOverlay) pauseOverlay.hidden = true;
      if (pauseBtn) pauseBtn.textContent = 'Pause';
      if (RD.audio && typeof RD.audio.resumeMusic === 'function') {
        RD.audio.resumeMusic();
      }
      startLoop();
    }
  }

  function restartMatch() {
    if (gameState.lastConfig) {
      const pauseOverlay = document.getElementById('pause-overlay');
      if (pauseOverlay) pauseOverlay.hidden = true;
      startMatch(gameState.lastConfig);
    }
  }

  function stopMatch() {
    gameState.status = 'idle';
    clearCountdownTimers();
    stopLoop();
    clearPressedStates();
    clearAllNoteElements();
    if (RD.audio && typeof RD.audio.stopMusic === 'function') {
      RD.audio.stopMusic();
    }
    const pauseOverlay = document.getElementById('pause-overlay');
    const countdownOverlay = document.getElementById('countdown-overlay');
    const pauseBtn = document.getElementById('pause-game-btn');
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (countdownOverlay) countdownOverlay.hidden = true;
    if (pauseBtn) pauseBtn.textContent = 'Pause';
  }

  function bindControlEvents() {
    if (gameState.initialized) return;
    gameState.initialized = true;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearPressedStates);

    const pauseBtn = document.getElementById('pause-game-btn');
    const resumeBtn = document.getElementById('resume-game-btn');
    const restartBtn = document.getElementById('restart-game-btn');
    const quitBtn = document.getElementById('quit-game-btn');
    const exitBtn = document.getElementById('exit-game-btn');

    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
    if (resumeBtn) resumeBtn.addEventListener('click', togglePause);
    if (restartBtn) restartBtn.addEventListener('click', restartMatch);

    const exitToSetup = () => {
      stopMatch();
      if (RD.app && typeof RD.app.navigateTo === 'function') {
        RD.app.navigateTo('setup');
      }
    };

    if (quitBtn) quitBtn.addEventListener('click', exitToSetup);
    if (exitBtn) exitBtn.addEventListener('click', exitToSetup);

    document.querySelectorAll('.lane').forEach((laneEl) => {
      const player = Number(laneEl.dataset.player);
      const lane = Number(laneEl.dataset.lane);

      laneEl.addEventListener('pointerdown', (event) => {
        if (!isGameViewActive()) return;
        if (player === 2 && gameState.mode !== 'duel') return;
        event.preventDefault();
        setReceptorPressed(player, lane, true);
        if (gameState.status === 'playing') {
          onLanePress(player, lane);
        }
      });

      const releaseLane = () => setReceptorPressed(player, lane, false);
      laneEl.addEventListener('pointerup', releaseLane);
      laneEl.addEventListener('pointerleave', releaseLane);
      laneEl.addEventListener('pointercancel', releaseLane);
    });
  }

  function init() {
    bindControlEvents();
  }

  RD.game = {
    init,
    startMatch,
    stopMatch,
    togglePause,
    getState: () => ({ ...gameState })
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.RhythmDuel = window.RhythmDuel || {});
