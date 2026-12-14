/**
 * RHYTHM DUEL — Scoring & Judgment Module
 * Handles hit timing windows, Perfect/Good/Miss scoring, combos, and accuracy stats.
 */
window.RhythmDuel = window.RhythmDuel || {};
(function (RD) {
  'use strict';

  const POINTS = {
    perfect: 100,
    good: 50,
    miss: 0
  };

  const playerStats = {
    1: createEmptyStats(),
    2: createEmptyStats()
  };

  function createEmptyStats() {
    return {
      score: 0,
      perfect: 0,
      good: 0,
      miss: 0,
      totalJudged: 0,
      combo: 0,
      maxCombo: 0
    };
  }

  function resetAll() {
    playerStats[1] = createEmptyStats();
    playerStats[2] = createEmptyStats();
  }

  function evaluateTiming(deltaSec, windows) {
    if (deltaSec <= windows.perfectWindow) return 'perfect';
    if (deltaSec <= windows.goodWindow) return 'good';
    return 'miss';
  }

  function recordJudgment(player, judgment) {
    const stats = playerStats[player] || createEmptyStats();
    const key = POINTS[judgment] !== undefined ? judgment : 'miss';

    stats[key] += 1;
    stats.totalJudged += 1;
    stats.score += POINTS[key];

    if (key === 'miss') {
      stats.combo = 0;
    } else {
      stats.combo += 1;
      if (stats.combo > stats.maxCombo) {
        stats.maxCombo = stats.combo;
      }
    }

    playerStats[player] = stats;

    return {
      judgment: key,
      pointsAwarded: POINTS[key],
      stats: { ...stats }
    };
  }

  function calculateAccuracy(stats) {
    if (!stats || stats.totalJudged === 0) return 100;
    const weighted = (stats.perfect * 100) + (stats.good * 50);
    const maxPossible = stats.totalJudged * 100;
    return Number(((weighted / maxPossible) * 100).toFixed(1));
  }

  function getRank(accuracy) {
    if (accuracy >= 95) return 'S';
    if (accuracy >= 85) return 'A';
    if (accuracy >= 70) return 'B';
    if (accuracy >= 55) return 'C';
    return 'D';
  }

  function getStats(player) {
    const stats = playerStats[player] || createEmptyStats();
    const accuracy = calculateAccuracy(stats);
    return {
      ...stats,
      accuracy,
      rank: getRank(accuracy)
    };
  }

  function getDuelStanding(p1Name, p2Name) {
    const p1 = getStats(1);
    const p2 = getStats(2);
    const diff = p1.score - p2.score;

    if (diff > 0) {
      return { leader: 1, margin: diff, label: `${p1Name || 'P1'} LEADS +${diff}` };
    }
    if (diff < 0) {
      return { leader: 2, margin: Math.abs(diff), label: `${p2Name || 'P2'} LEADS +${Math.abs(diff)}` };
    }
    if (p1.accuracy > p2.accuracy) {
      return { leader: 1, margin: 0, label: `${p1Name || 'P1'} EDGE (ACC)` };
    }
    if (p2.accuracy > p1.accuracy) {
      return { leader: 2, margin: 0, label: `${p2Name || 'P2'} EDGE (ACC)` };
    }
    return { leader: 0, margin: 0, label: 'TIED' };
  }

  RD.scoring = {
    POINTS,
    resetAll,
    evaluateTiming,
    recordJudgment,
    calculateAccuracy,
    getRank,
    getStats,
    getDuelStanding
  };
})(window.RhythmDuel = window.RhythmDuel || {});
