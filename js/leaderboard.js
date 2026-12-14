/**
 * RHYTHM DUEL — Leaderboard & LocalStorage Persistence Module
 * Handles saving, sorting, filtering, and rendering high-score entries.
 */
window.RhythmDuel = window.RhythmDuel || {};
(function (RD) {
  'use strict';

  const STORAGE_KEY = 'rhythm_duel_leaderboard_v1';
  const MAX_ENTRIES = 30;

  let activeFilter = 'all';

  function loadEntries() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function saveEntries(entries) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch (_err) {
      // Ignore storage quota or private mode errors.
    }
  }

  function sortEntries(entries) {
    return entries.slice().sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy !== a.accuracy) return b.accuracy - a.accuracy;
      return (b.maxCombo || 0) - (a.maxCombo || 0);
    });
  }

  function createEntry(playerName, stats, summary) {
    return {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: String(playerName || 'Player').slice(0, 16),
      mode: summary.mode || 'solo',
      difficulty: summary.difficulty || 'medium',
      duration: Number(summary.duration) || 60,
      score: stats.score || 0,
      accuracy: stats.accuracy || 0,
      maxCombo: stats.maxCombo || 0,
      rank: stats.rank || 'D',
      createdAt: new Date().toISOString()
    };
  }

  function recordMatch(summary) {
    if (!summary) return;
    const entries = loadEntries();

    if (summary.p1Stats) {
      entries.push(createEntry(summary.player1Name, summary.p1Stats, summary));
    }
    if (summary.mode === 'duel' && summary.p2Stats) {
      entries.push(createEntry(summary.player2Name, summary.p2Stats, summary));
    }

    const sorted = sortEntries(entries).slice(0, MAX_ENTRIES);
    saveEntries(sorted);
    renderLandingPreview();
    render();
  }

  function filterEntries(entries, filter) {
    if (filter === 'solo' || filter === 'duel') {
      return entries.filter((item) => item.mode === filter);
    }
    if (filter === 'easy' || filter === 'medium' || filter === 'hard') {
      return entries.filter((item) => item.difficulty === filter);
    }
    return entries;
  }

  function buildLeaderboardRow(entry, rankPosition) {
    const row = document.createElement('div');
    const topClass = rankPosition <= 3 ? ` lb-row--top-${rankPosition}` : '';
    row.className = `lb-row${topClass}`;

    const posEl = document.createElement('span');
    posEl.className = 'lb-pos';
    posEl.textContent = `#${rankPosition}`;

    const nameEl = document.createElement('span');
    nameEl.className = 'lb-player';
    nameEl.textContent = entry.name;

    const metaEl = document.createElement('div');
    metaEl.className = 'lb-meta';
    const modeTag = document.createElement('span');
    modeTag.className = `badge ${entry.mode === 'duel' ? 'badge--pink' : ''}`;
    modeTag.textContent = entry.mode === 'duel' ? 'DUEL' : 'SOLO';
    const diffTag = document.createElement('span');
    diffTag.className = 'badge badge--purple';
    diffTag.textContent = String(entry.difficulty).toUpperCase();
    metaEl.append(modeTag, diffTag);

    const scoreEl = document.createElement('span');
    scoreEl.className = 'lb-score';
    scoreEl.textContent = `${Number(entry.score).toLocaleString()} pts`;

    const accEl = document.createElement('span');
    accEl.className = 'lb-acc';
    accEl.textContent = `${Number(entry.accuracy).toFixed(1)}% • ${entry.maxCombo}x`;

    const gradeEl = document.createElement('span');
    gradeEl.className = 'lb-grade';
    gradeEl.textContent = entry.rank || 'A';

    row.append(posEl, nameEl, metaEl, scoreEl, accEl, gradeEl);
    return row;
  }

  function render() {
    const container = document.getElementById('leaderboard-container');
    if (!container) return;

    const entries = filterEntries(sortEntries(loadEntries()), activeFilter);
    container.innerHTML = '';

    if (entries.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state-text';
      empty.textContent = 'No scores match this filter yet. Jump into a match to set a record!';
      container.appendChild(empty);
      return;
    }

    const header = document.createElement('div');
    header.className = 'lb-row lb-row--header';
    ['Rank', 'Player', 'Mode & Tier', 'Score', 'Accuracy & Streak', 'Grade'].forEach((heading) => {
      const cell = document.createElement('span');
      cell.textContent = heading;
      header.appendChild(cell);
    });
    container.appendChild(header);

    entries.forEach((entry, index) => {
      container.appendChild(buildLeaderboardRow(entry, index + 1));
    });
  }

  function renderLandingPreview() {
    const container = document.getElementById('landing-highscore-list');
    if (!container) return;

    const topEntries = sortEntries(loadEntries()).slice(0, 5);
    container.innerHTML = '';

    if (topEntries.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state-text';
      empty.textContent = 'No matches recorded yet. Play a round to claim the #1 neon crown!';
      container.appendChild(empty);
      return;
    }

    topEntries.forEach((entry, index) => {
      container.appendChild(buildLeaderboardRow(entry, index + 1));
    });
  }

  function clearAll() {
    saveEntries([]);
    renderLandingPreview();
    render();
  }

  function bindEvents() {
    const filterGroup = document.getElementById('leaderboard-filters');
    if (filterGroup) {
      filterGroup.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-filter]');
        if (!btn) return;
        activeFilter = btn.dataset.filter;
        filterGroup.querySelectorAll('[data-filter]').forEach((item) => {
          item.classList.toggle('is-selected', item.dataset.filter === activeFilter);
        });
        render();
      });
    }

    const clearBtn = document.getElementById('clear-leaderboard-btn');
    if (clearBtn) {
      clearBtn.addEventListener('click', clearAll);
    }
  }

  function init() {
    bindEvents();
    renderLandingPreview();
    render();
  }

  RD.leaderboard = {
    init,
    recordMatch,
    render,
    renderLandingPreview,
    clearAll,
    getEntries: () => sortEntries(loadEntries())
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window.RhythmDuel = window.RhythmDuel || {});
