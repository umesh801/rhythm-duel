/**
 * RHYTHM DUEL — Scoring & Judgment Module
 * Handles hit timing windows, Perfect/Good/Miss scoring, combos, and accuracy stats.
 */
(function (RD) {
  'use strict';

  function evaluateTiming(deltaSec, windows) {
    if (deltaSec <= windows.perfectWindow) return 'perfect';
    if (deltaSec <= windows.goodWindow) return 'good';
    return 'miss';
  }

  RD.scoring = {
    evaluateTiming
  };
})(window.RhythmDuel);
