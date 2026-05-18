const SCHEDULE = [
  { phase: 'goal_setting', month: 5, label: 'Goal Setting', quarters: null },
  { phase: 'q1', month: 7, label: 'Q1 Check-in', quarters: ['q1'] },
  { phase: 'q2', month: 10, label: 'Q2 Check-in', quarters: ['q2'] },
  { phase: 'q3', month: 1, label: 'Q3 Check-in', quarters: ['q3'] },
  { phase: 'q4', month: 3, label: 'Q4 / Annual', quarters: ['q4'] },
];

export function getCycleWindows(year) {
  return SCHEDULE.map((s) => {
    let y = year;
    if (s.month === 1) y = year + 1;
    if (s.phase === 'q4') {
      return {
        ...s,
        window_start: `${y}-03-01`,
        window_end: `${y}-04-30`,
      };
    }
    const endMonth = s.month === 5 ? 6 : s.month + 1;
    const endYear = endMonth > 12 ? y + 1 : y;
    const em = endMonth > 12 ? endMonth - 12 : endMonth;
    return {
      ...s,
      window_start: `${y}-${String(s.month).padStart(2, '0')}-01`,
      window_end: `${endYear}-${String(em).padStart(2, '0')}-${s.month === 5 ? '30' : '28'}`,
    };
  });
}

export function getCurrentPhase(date = new Date()) {
  const year = date.getMonth() >= 4 ? date.getFullYear() : date.getFullYear() - 1;
  const windows = getCycleWindows(year);
  const today = date.toISOString().slice(0, 10);

  for (const w of windows) {
    if (today >= w.window_start && today <= w.window_end) {
      return { ...w, cycleYear: year };
    }
  }

  const next = windows.find((w) => today < w.window_start);
  return {
    phase: 'closed',
    label: 'Outside active window',
    cycleYear: year,
    nextWindow: next,
    windows,
  };
}

export function isWindowOpen(phase, date = new Date()) {
  const current = getCurrentPhase(date);
  if (current.phase === phase) return true;
  return false;
}

export function getAllowedQuarters(date = new Date()) {
  const current = getCurrentPhase(date);
  return current.quarters || [];
}
