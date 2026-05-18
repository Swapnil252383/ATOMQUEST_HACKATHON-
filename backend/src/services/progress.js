export function computeProgressScore(goal, update) {
  const { uom, uom_direction, target, deadline } = goal;
  const actual = update?.actual_achievement;
  const completionDate = update?.completion_date;

  if (uom === 'zero') {
    const val = actual ?? 0;
    return val === 0 ? 100 : 0;
  }

  if (uom === 'timeline') {
    if (!deadline || !completionDate) return null;
    const deadlineMs = new Date(deadline).getTime();
    const completionMs = new Date(completionDate).getTime();
    if (completionMs <= deadlineMs) return 100;
    const overdue = completionMs - deadlineMs;
    const window = deadlineMs - new Date(goal.created_at || deadline).getTime();
    if (window <= 0) return 0;
    return Math.max(0, Math.min(100, 100 * (1 - overdue / window)));
  }

  if (actual == null || target == null || target === 0) return null;

  if (uom === 'numeric' || uom === 'percent') {
    if (uom_direction === 'max') {
      if (actual === 0) return 0;
      return Math.min(100, (target / actual) * 100);
    }
    return Math.min(100, (actual / target) * 100);
  }

  return null;
}
