/**
 * RHYTHM DUEL — Scoring & Judgment Module
 * Handles hit timing windows, Perfect/Good/Miss scoring, combos, and accuracy stats.
 */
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

  RD.scoring = {
    POINTS,
    resetAll,
    evaluateTiming,
    recordJudgment,
    calculateAccuracy,
    getRank,
    getStats
  };
})(window.RhythmDuel);
