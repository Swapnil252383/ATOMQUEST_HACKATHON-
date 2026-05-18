const MAX_GOALS = 8;
const MIN_WEIGHT = 10;
const TOTAL_WEIGHT = 100;

export function validateGoals(goals, { allowPartial = false } = {}) {
  const errors = [];

  if (!goals || goals.length === 0) {
    if (!allowPartial) errors.push('At least one goal is required.');
    return errors;
  }

  if (goals.length > MAX_GOALS) {
    errors.push(`Maximum ${MAX_GOALS} goals allowed per employee.`);
  }

  for (const g of goals) {
    if (g.weightage < MIN_WEIGHT) {
      errors.push(`"${g.title}" must have at least ${MIN_WEIGHT}% weightage.`);
    }
    if (!g.title?.trim()) errors.push('Each goal must have a title.');
    if (!g.uom) errors.push(`"${g.title || 'Goal'}" must have a unit of measurement.`);
    if ((g.uom === 'numeric' || g.uom === 'percent') && !g.uom_direction) {
      errors.push(`"${g.title}" requires Min/Max direction for numeric/percent UoM.`);
    }
    if (g.uom !== 'zero' && g.uom !== 'timeline' && (g.target == null || g.target === '')) {
      errors.push(`"${g.title}" requires a target value.`);
    }
    if (g.uom === 'timeline' && !g.deadline) {
      errors.push(`"${g.title}" requires a deadline for Timeline UoM.`);
    }
  }

  const total = goals.reduce((s, g) => s + Number(g.weightage || 0), 0);
  if (!allowPartial && Math.abs(total - TOTAL_WEIGHT) > 0.01) {
    errors.push(`Total weightage must equal ${TOTAL_WEIGHT}% (current: ${total.toFixed(1)}%).`);
  }

  return errors;
}

export { MAX_GOALS, MIN_WEIGHT, TOTAL_WEIGHT };
