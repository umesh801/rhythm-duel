/**
 * RHYTHM DUEL — Application Controller
 * Coordinates navigation, modals, player setup, game lifecycle, and results view.
 */
(function (RD) {
  'use strict';

  const VIEW_IDS = {
    landing: 'landing-view',
    setup: 'setup-view',
    game: 'game-view',
    results: 'results-view',
    leaderboard: 'leaderboard-view'
  };

  const state = {
    currentView: 'landing',
    isMenuOpen: false,
    setup: {
      mode: 'solo',
      player1Name: 'Player 1',
      player2Name: 'Player 2',
      difficulty: 'medium',
      duration: 60
    }
  };

  function getElements() {
    return {
      nav: document.getElementById('main-nav'),
      menuToggleBtn: document.getElementById('menu-toggle-btn'),
      openInstructionsBtn: document.getElementById('open-instructions-btn'),
      heroGuideBtn: document.getElementById('hero-guide-btn'),
      instructionsModal: document.getElementById('instructions-modal'),
      navButtons: document.querySelectorAll('.nav-btn[data-nav]')
    };
  }

  function closeMobileMenu() {
    const { nav, menuToggleBtn } = getElements();
    state.isMenuOpen = false;
    if (nav) nav.classList.remove('is-open');
    if (menuToggleBtn) menuToggleBtn.setAttribute('aria-expanded', 'false');
  }

  function toggleMobileMenu() {
    const { nav, menuToggleBtn } = getElements();
    if (!nav || !menuToggleBtn) return;
    state.isMenuOpen = !state.isMenuOpen;
    nav.classList.toggle('is-open', state.isMenuOpen);
    menuToggleBtn.setAttribute('aria-expanded', String(state.isMenuOpen));
  }

  function navigateTo(viewKey) {
    const targetId = VIEW_IDS[viewKey];
    if (!targetId) return;

    if (state.currentView === 'game' && viewKey !== 'game' && RD.game && typeof RD.game.stopMatch === 'function') {
      RD.game.stopMatch();
    }

    Object.entries(VIEW_IDS).forEach(([key, id]) => {
      const section = document.getElementById(id);
      if (!section) return;
      const isTarget = key === viewKey;
      section.hidden = !isTarget;
      section.classList.toggle('is-active', isTarget);
    });

    document.querySelectorAll('.nav-btn[data-nav]').forEach((btn) => {
      btn.classList.toggle('is-active', btn.dataset.nav === viewKey);
    });

    document.body.classList.toggle('is-playing', viewKey === 'game');
    state.currentView = viewKey;
    closeMobileMenu();

    if (viewKey === 'leaderboard' && RD.leaderboard && typeof RD.leaderboard.render === 'function') {
      RD.leaderboard.render();
    }

    if (viewKey === 'landing' && RD.leaderboard && typeof RD.leaderboard.renderLandingPreview === 'function') {
      RD.leaderboard.renderLandingPreview();
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = false;
    closeMobileMenu();
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (!modal) return;
    modal.hidden = true;
  }

  function bindNavigationEvents() {
    const { menuToggleBtn, openInstructionsBtn, heroGuideBtn } = getElements();

    document.addEventListener('click', (event) => {
      const navTrigger = event.target.closest('[data-nav]');
      if (navTrigger) {
        event.preventDefault();
        navigateTo(navTrigger.dataset.nav);
        return;
      }

      const closeTrigger = event.target.closest('[data-close-modal]');
      if (closeTrigger) {
        closeModal(closeTrigger.dataset.closeModal);
      }
    });

    if (menuToggleBtn) {
      menuToggleBtn.addEventListener('click', toggleMobileMenu);
    }

    if (openInstructionsBtn) {
      openInstructionsBtn.addEventListener('click', () => openModal('instructions-modal'));
    }

    if (heroGuideBtn) {
      heroGuideBtn.addEventListener('click', () => openModal('instructions-modal'));
    }

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeModal('instructions-modal');
        closeMobileMenu();
      }
    });
  }

  function sanitizePlayerName(rawName, fallback) {
    const cleaned = String(rawName || '').trim().slice(0, 16);
    return cleaned || fallback;
  }

  function updateMatchupPreview() {
    const p1 = state.setup.player1Name;
    const p2 = state.setup.player2Name;
    const preview = document.getElementById('matchup-preview');
    if (!preview) return;
    preview.textContent = state.setup.mode === 'duel'
      ? `${p1} VS ${p2}`
      : `${p1} • Solo Practice`;
  }

  function selectMode(mode) {
    if (mode !== 'solo' && mode !== 'duel') return;
    state.setup.mode = mode;

    document.querySelectorAll('.choice-card[data-mode]').forEach((card) => {
      const isSelected = card.dataset.mode === mode;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-pressed', String(isSelected));
    });

    const badge = document.getElementById('selected-mode-badge');
    if (badge) {
      badge.textContent = mode === 'duel' ? 'TWO-PLAYER DUEL' : 'SOLO PRACTICE';
    }

    const p2Group = document.getElementById('player2-input-group');
    if (p2Group) {
      p2Group.hidden = mode !== 'duel';
    }

    updateMatchupPreview();
  }

  const DIFFICULTY_META = {
    easy: 'EASY • 104 BPM',
    medium: 'MEDIUM • 124 BPM',
    hard: 'HARD • 144 BPM'
  };

  function selectDifficulty(difficulty) {
    if (!DIFFICULTY_META[difficulty]) return;
    state.setup.difficulty = difficulty;

    document.querySelectorAll('.choice-card[data-difficulty]').forEach((card) => {
      const isSelected = card.dataset.difficulty === difficulty;
      card.classList.toggle('is-selected', isSelected);
      card.setAttribute('aria-pressed', String(isSelected));
    });

    const badge = document.getElementById('selected-difficulty-badge');
    if (badge) {
      badge.textContent = DIFFICULTY_META[difficulty];
    }
  }

  function selectDuration(seconds) {
    const parsed = Number(seconds);
    if (![30, 60, 90, 120].includes(parsed)) return;
    state.setup.duration = parsed;

    document.querySelectorAll('.pill-btn[data-duration]').forEach((btn) => {
      const isSelected = Number(btn.dataset.duration) === parsed;
      btn.classList.toggle('is-selected', isSelected);
      btn.setAttribute('aria-pressed', String(isSelected));
    });

    const label = document.getElementById('selected-duration-label');
    if (label) {
      label.textContent = `${parsed} Seconds`;
    }
  }

  function startConfiguredMatch() {
    const p1Input = document.getElementById('player1-name');
    const p2Input = document.getElementById('player2-name');
    state.setup.player1Name = sanitizePlayerName(p1Input ? p1Input.value : state.setup.player1Name, 'Player 1');
    state.setup.player2Name = sanitizePlayerName(p2Input ? p2Input.value : state.setup.player2Name, 'Player 2');

    navigateTo('game');
    if (RD.game && typeof RD.game.startMatch === 'function') {
      RD.game.startMatch({ ...state.setup });
    }
  }

  function bindSetupEvents() {
    document.querySelectorAll('.choice-card[data-mode]').forEach((card) => {
      card.addEventListener('click', () => selectMode(card.dataset.mode));
    });

    document.querySelectorAll('.choice-card[data-difficulty]').forEach((card) => {
      card.addEventListener('click', () => selectDifficulty(card.dataset.difficulty));
    });

    document.querySelectorAll('.pill-btn[data-duration]').forEach((btn) => {
      btn.addEventListener('click', () => selectDuration(btn.dataset.duration));
    });

    const p1Input = document.getElementById('player1-name');
    const p2Input = document.getElementById('player2-name');

    if (p1Input) {
      p1Input.addEventListener('input', () => {
        state.setup.player1Name = sanitizePlayerName(p1Input.value, 'Player 1');
        updateMatchupPreview();
      });
    }

    if (p2Input) {
      p2Input.addEventListener('input', () => {
        state.setup.player2Name = sanitizePlayerName(p2Input.value, 'Player 2');
        updateMatchupPreview();
      });
    }

    const setupForm = document.getElementById('setup-form');
    if (setupForm) {
      setupForm.addEventListener('submit', (event) => {
        event.preventDefault();
        startConfiguredMatch();
      });
    }
  }

  function syncAudioUi() {
    if (!RD.audio || typeof RD.audio.getSettings !== 'function') return;
    const settings = RD.audio.getSettings();
    const muteBtn = document.getElementById('mute-toggle-btn');
    const slider = document.getElementById('volume-slider');

    if (muteBtn) {
      muteBtn.textContent = settings.muted ? 'Sound: OFF' : 'Sound: ON';
      muteBtn.setAttribute('aria-pressed', String(settings.muted));
      muteBtn.classList.toggle('is-muted', settings.muted);
    }

    if (slider) {
      slider.value = String(settings.muted ? 0 : settings.volumePercent);
    }
  }

  function bindAudioControls() {
    const muteBtn = document.getElementById('mute-toggle-btn');
    const slider = document.getElementById('volume-slider');

    if (muteBtn) {
      muteBtn.addEventListener('click', () => {
        if (RD.audio) {
          RD.audio.unlock();
          RD.audio.toggleMute();
          syncAudioUi();
        }
      });
    }

    if (slider) {
      slider.addEventListener('input', () => {
        if (RD.audio) {
          RD.audio.unlock();
          RD.audio.setVolume(Number(slider.value));
          syncAudioUi();
        }
      });
    }

    syncAudioUi();
  }

  function init() {
    bindNavigationEvents();
    bindSetupEvents();
    bindAudioControls();
    selectMode(state.setup.mode);
    selectDifficulty(state.setup.difficulty);
    selectDuration(state.setup.duration);
    navigateTo('landing');
  }

  RD.app = {
    init,
    navigateTo,
    openModal,
    closeModal,
    selectMode,
    selectDifficulty,
    selectDuration,
    startConfiguredMatch,
    getSetupConfig: () => ({ ...state.setup }),
    getState: () => ({ ...state })
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.RhythmDuel);
