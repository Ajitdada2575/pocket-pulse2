export function significance(event, previous) {
  const remaining = 120 - event.legalBalls;
  const needed = event.target === null ? null : event.target - (previous?.innings === event.innings ? previous.score : 0);
  const late = event.over >= 16;
  const tight = needed !== null && remaining < 24 && needed > 0 && needed <= (remaining + 1) * (event.over === 19 ? 3 : 2.4);
  let score = event.wicket ? 82 : event.runs === 6 ? 75 : event.runs === 4 ? 58 : event.runs > 0 ? 10 : 2;
  if (event.milestone) score = Math.max(score, event.milestone === 100 ? 96 : 85);
  if (late) score += 5;
  if (event.wicket && event.wickets >= 6) score += 8;
  if (tight) score += event.over === 19 ? (event.runs === 1 ? 52 : 18) : 9;
  if (tight && (previous?.requiredRate ?? 0) >= 10) score += 4;
  if (event.target !== null && event.score >= event.target) return 100;
  return Math.min(100, score);
}
