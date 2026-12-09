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
  }

  function bindSetupEvents() {
    document.querySelectorAll('.choice-card[data-mode]').forEach((card) => {
      card.addEventListener('click', () => selectMode(card.dataset.mode));
    });
  }

  function init() {
    bindNavigationEvents();
    bindSetupEvents();
    selectMode(state.setup.mode);
    navigateTo('landing');
  }

  RD.app = {
    init,
    navigateTo,
    openModal,
    closeModal,
    selectMode,
    getSetupConfig: () => ({ ...state.setup }),
    getState: () => ({ ...state })
  };

  document.addEventListener('DOMContentLoaded', init);
})(window.RhythmDuel);
