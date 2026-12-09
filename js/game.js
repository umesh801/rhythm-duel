/**
 * RHYTHM DUEL — Core Gameplay Loop & Note Engine
 * Handles note generation, falling lane animation, keyboard input, and duel state.
 */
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

  const gameState = {
    initialized: false,
    status: 'idle', // idle | countdown | playing | paused | finished
    mode: 'solo',
    difficulty: 'medium',
    duration: 60,
    player1Name: 'Player 1',
    player2Name: 'Player 2',
    pressedKeys: new Set()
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

  function handleKeyDown(event) {
    if (!isGameViewActive()) return;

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

  function onLanePress(_player, _lane) {
    // Hit detection will attach here in upcoming milestone.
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

  function startMatch(config) {
    init();
    clearPressedStates();
    configureArenaView(config || {});
    gameState.status = 'playing';
  }

  function togglePause() {
    if (gameState.status === 'playing') {
      gameState.status = 'paused';
      const pauseOverlay = document.getElementById('pause-overlay');
      if (pauseOverlay) pauseOverlay.hidden = false;
    } else if (gameState.status === 'paused') {
      gameState.status = 'playing';
      const pauseOverlay = document.getElementById('pause-overlay');
      if (pauseOverlay) pauseOverlay.hidden = true;
    }
  }

  function stopMatch() {
    gameState.status = 'idle';
    clearPressedStates();
    const pauseOverlay = document.getElementById('pause-overlay');
    const countdownOverlay = document.getElementById('countdown-overlay');
    if (pauseOverlay) pauseOverlay.hidden = true;
    if (countdownOverlay) countdownOverlay.hidden = true;
  }

  function bindControlEvents() {
    if (gameState.initialized) return;
    gameState.initialized = true;

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', clearPressedStates);

    const pauseBtn = document.getElementById('pause-game-btn');
    const resumeBtn = document.getElementById('resume-game-btn');
    const quitBtn = document.getElementById('quit-game-btn');
    const exitBtn = document.getElementById('exit-game-btn');

    if (pauseBtn) pauseBtn.addEventListener('click', togglePause);
    if (resumeBtn) resumeBtn.addEventListener('click', togglePause);

    const exitToSetup = () => {
      stopMatch();
      if (RD.app && typeof RD.app.navigateTo === 'function') {
        RD.app.navigateTo('setup');
      }
    };

    if (quitBtn) quitBtn.addEventListener('click', exitToSetup);
    if (exitBtn) exitBtn.addEventListener('click', exitToSetup);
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

  document.addEventListener('DOMContentLoaded', init);
})(window.RhythmDuel);
