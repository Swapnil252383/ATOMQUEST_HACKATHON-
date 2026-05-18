import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';
import { validateGoals } from '../services/validation.js';
import { getCurrentPhase, isWindowOpen } from '../services/cycles.js';
import { logAudit, logGoalChanges } from '../services/audit.js';
import { computeProgressScore } from '../services/progress.js';

const router = Router();
router.use(authMiddleware);

function getOrCreateSheet(employeeId, cycleYear) {
  let sheet = db
    .prepare('SELECT * FROM goal_sheets WHERE employee_id = ? AND cycle_year = ?')
    .get(employeeId, cycleYear);
  if (!sheet) {
    const r = db
      .prepare('INSERT INTO goal_sheets (employee_id, cycle_year, status) VALUES (?, ?, ?)')
      .run(employeeId, cycleYear, 'draft');
    sheet = db.prepare('SELECT * FROM goal_sheets WHERE id = ?').get(r.lastInsertRowid);
  }
  return sheet;
}

function canEditGoals(sheet) {
  if (!sheet) return false;
  if (sheet.unlocked_at) return true;
  return ['draft', 'returned'].includes(sheet.status);
}

function fetchGoalsWithUpdates(sheetId, quarter = null) {
  const goals = db
    .prepare(
      `SELECT g.*, t.name as thrust_area_name
       FROM goals g
       LEFT JOIN thrust_areas t ON g.thrust_area_id = t.id
       WHERE g.goal_sheet_id = ?
       ORDER BY g.sort_order, g.id`
    )
    .all(sheetId);

  return goals.map((g) => {
    const updates = db
      .prepare('SELECT * FROM quarterly_updates WHERE goal_id = ? ORDER BY quarter')
      .all(g.id);
    const latest = quarter
      ? updates.find((u) => u.quarter === quarter)
      : updates[updates.length - 1];
    return { ...g, is_shared: !!g.is_shared, quarterlyUpdates: updates, latestUpdate: latest };
  });
}

router.get('/thrust-areas', (req, res) => {
  res.json(db.prepare('SELECT * FROM thrust_areas ORDER BY name').all());
});

router.get('/cycle-status', (req, res) => {
  const status = getCurrentPhase();
  const cycles = db.prepare('SELECT * FROM cycles WHERE year = ? ORDER BY window_start').all(status.cycleYear);
  res.json({ ...status, cycles, demoMode: process.env.DEMO_MODE === 'true' });
});

router.get('/my-sheet', (req, res) => {
  const year = Number(req.query.year) || getCurrentPhase().cycleYear;
  const sheet = getOrCreateSheet(req.user.id, year);
  const goals = fetchGoalsWithUpdates(sheet.id, req.query.quarter);
  res.json({ sheet, goals, canEdit: canEditGoals(sheet) && (isWindowOpen('goal_setting') || process.env.DEMO_MODE === 'true') });
});

router.get('/sheet/:employeeId', requireRole('manager', 'admin'), (req, res) => {
  const employeeId = Number(req.params.employeeId);
  if (req.user.role === 'manager') {
    const emp = db.prepare('SELECT manager_id FROM users WHERE id = ?').get(employeeId);
    if (!emp || emp.manager_id !== req.user.id) {
      return res.status(403).json({ error: 'Not your team member' });
    }
  }
  const year = Number(req.query.year) || getCurrentPhase().cycleYear;
  const sheet = db
    .prepare('SELECT gs.*, u.name as employee_name, u.email, u.department FROM goal_sheets gs JOIN users u ON gs.employee_id = u.id WHERE gs.employee_id = ? AND gs.cycle_year = ?')
    .get(employeeId, year);
  if (!sheet) return res.json({ sheet: null, goals: [] });
  const goals = fetchGoalsWithUpdates(sheet.id, req.query.quarter);
  res.json({ sheet, goals });
});

router.put('/my-sheet/goals', requireRole('employee'), (req, res) => {
  const year = Number(req.body.cycleYear) || getCurrentPhase().cycleYear;
  if (!isWindowOpen('goal_setting') && process.env.DEMO_MODE !== 'true') {
    return res.status(403).json({ error: 'Goal setting window is not open (opens 1 May)' });
  }
  const sheet = getOrCreateSheet(req.user.id, year);
  if (!canEditGoals(sheet)) {
    return res.status(403).json({ error: 'Goals are locked. Contact Admin to unlock.' });
  }

  const goals = req.body.goals || [];
  const errors = validateGoals(goals, { allowPartial: req.body.draft });
  if (errors.length) return res.status(400).json({ error: errors.join(' '), errors });

  const existing = db.prepare('SELECT * FROM goals WHERE goal_sheet_id = ?').all(sheet.id);
  const before = [...existing];

  db.prepare('DELETE FROM goals WHERE goal_sheet_id = ? AND is_shared = 0').run(sheet.id);

  const insert = db.prepare(`
    INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom, uom_direction, target, deadline, weightage, is_shared, shared_goal_id, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  goals.forEach((g, i) => {
    if (g.is_shared && g.id) {
      const shared = db.prepare('SELECT * FROM goals WHERE id = ? AND goal_sheet_id = ?').get(g.id, sheet.id);
      if (shared) {
        db.prepare('UPDATE goals SET weightage = ? WHERE id = ?').run(g.weightage, g.id);
        return;
      }
    }
    if (g.is_shared) return;
    insert.run(
      sheet.id,
      g.thrust_area_id || null,
      g.title,
      g.description || null,
      g.uom,
      g.uom_direction || null,
      g.target ?? null,
      g.deadline || null,
      g.weightage,
      g.is_shared ? 1 : 0,
      g.shared_goal_id || null,
      i
    );
  });

  const sharedGoals = existing.filter((g) => g.is_shared);
  for (const sg of sharedGoals) {
    const updated = goals.find((g) => g.id === sg.id);
    if (updated) {
      db.prepare('UPDATE goals SET weightage = ? WHERE id = ?').run(updated.weightage, sg.id);
    }
  }

  const after = db.prepare('SELECT * FROM goals WHERE goal_sheet_id = ?').all(sheet.id);
  if (sheet.approved_at || sheet.status === 'approved') {
    logGoalChanges(sheet.id, req.user.id, before, after);
  }

  res.json({ sheet, goals: fetchGoalsWithUpdates(sheet.id) });
});

router.post('/my-sheet/submit', requireRole('employee'), (req, res) => {
  const year = Number(req.body.cycleYear) || getCurrentPhase().cycleYear;
  const sheet = getOrCreateSheet(req.user.id, year);
  if (!canEditGoals(sheet)) {
    return res.status(403).json({ error: 'Cannot submit locked goals' });
  }
  const goals = db.prepare('SELECT * FROM goals WHERE goal_sheet_id = ?').all(sheet.id);
  const errors = validateGoals(goals);
  if (errors.length) return res.status(400).json({ error: errors.join(' '), errors });

  db.prepare("UPDATE goal_sheets SET status = 'submitted', submitted_at = datetime('now'), return_reason = NULL WHERE id = ?").run(sheet.id);
  logAudit({ entityType: 'goal_sheet', entityId: sheet.id, userId: req.user.id, action: 'submit' });
  res.json({ message: 'Goal sheet submitted for manager approval' });
});

router.post('/sheet/:id/approve', requireRole('manager', 'admin'), (req, res) => {
  const sheet = db.prepare('SELECT * FROM goal_sheets WHERE id = ?').get(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  if (req.user.role === 'manager' && sheet.status !== 'submitted') {
    return res.status(400).json({ error: 'Sheet must be in submitted status' });
  }

  if (req.body.goals) {
    const errors = validateGoals(req.body.goals);
    if (errors.length) return res.status(400).json({ error: errors.join(' ') });
    const before = db.prepare('SELECT * FROM goals WHERE goal_sheet_id = ?').all(sheet.id);
    for (const g of req.body.goals) {
      db.prepare('UPDATE goals SET target = ?, weightage = ?, title = COALESCE(?, title) WHERE id = ? AND goal_sheet_id = ?').run(
        g.target,
        g.weightage,
        g.is_shared ? null : g.title,
        g.id,
        sheet.id
      );
    }
    const after = db.prepare('SELECT * FROM goals WHERE goal_sheet_id = ?').all(sheet.id);
    logGoalChanges(sheet.id, req.user.id, before, after, 'manager_edit');
  }

  db.prepare("UPDATE goal_sheets SET status = 'approved', approved_at = datetime('now'), approved_by = ? WHERE id = ?").run(req.user.id, sheet.id);
  logAudit({ entityType: 'goal_sheet', entityId: sheet.id, userId: req.user.id, action: 'approve' });
  res.json({ message: 'Goals approved and locked' });
});

router.post('/sheet/:id/return', requireRole('manager', 'admin'), (req, res) => {
  const { reason } = req.body;
  if (!reason?.trim()) return res.status(400).json({ error: 'Return reason is required' });
  db.prepare("UPDATE goal_sheets SET status = 'returned', return_reason = ? WHERE id = ?").run(reason, req.params.id);
  logAudit({ entityType: 'goal_sheet', entityId: Number(req.params.id), userId: req.user.id, action: 'return', newValue: reason });
  res.json({ message: 'Returned to employee for rework' });
});

router.post('/sheet/:id/unlock', requireRole('admin'), (req, res) => {
  db.prepare("UPDATE goal_sheets SET unlocked_at = datetime('now'), unlocked_by = ?, status = 'returned' WHERE id = ?").run(req.user.id, req.params.id);
  logAudit({ entityType: 'goal_sheet', entityId: Number(req.params.id), userId: req.user.id, action: 'unlock' });
  res.json({ message: 'Goal sheet unlocked for editing' });
});

router.put('/goal/:goalId/achievement', requireRole('employee', 'manager', 'admin'), (req, res) => {
  const { quarter, actual_achievement, completion_date, progress_status } = req.body;
  const allowed = ['q1', 'q2', 'q3', 'q4'];
  if (!allowed.includes(quarter)) return res.status(400).json({ error: 'Invalid quarter' });

  const phaseMap = { q1: 'q1', q2: 'q2', q3: 'q3', q4: 'q4' };
  if (!isWindowOpen(phaseMap[quarter]) && process.env.DEMO_MODE !== 'true') {
    return res.status(403).json({ error: `${quarter.toUpperCase()} check-in window is not open` });
  }

  const goal = db
    .prepare(
      `SELECT g.*, gs.employee_id, gs.status as sheet_status
       FROM goals g JOIN goal_sheets gs ON g.goal_sheet_id = gs.id WHERE g.id = ?`
    )
    .get(req.params.goalId);

  if (!goal) return res.status(404).json({ error: 'Goal not found' });
  if (goal.sheet_status !== 'approved') {
    return res.status(403).json({ error: 'Goals must be approved before check-ins' });
  }

  if (req.user.role === 'employee' && goal.employee_id !== req.user.id) {
    return res.status(403).json({ error: 'Not your goal' });
  }

  if (goal.is_shared && goal.shared_goal_id) {
    const sg = db.prepare('SELECT primary_owner_id FROM shared_goals WHERE id = ?').get(goal.shared_goal_id);
    if (sg && req.user.id !== sg.primary_owner_id) {
      return res.status(403).json({ error: 'Only the primary owner can update shared goal achievement' });
    }
  }

  const update = { actual_achievement, completion_date, progress_status: progress_status || 'on_track' };
  const score = computeProgressScore(goal, update);

  const existing = db.prepare('SELECT * FROM quarterly_updates WHERE goal_id = ? AND quarter = ?').get(goal.id, quarter);
  if (existing) {
    db.prepare(`
      UPDATE quarterly_updates SET actual_achievement = ?, completion_date = ?, progress_status = ?, progress_score = ?, updated_by = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(actual_achievement, completion_date, progress_status, score, req.user.id, existing.id);
  } else {
    db.prepare(`
      INSERT INTO quarterly_updates (goal_id, quarter, actual_achievement, completion_date, progress_status, progress_score, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(goal.id, quarter, actual_achievement, completion_date, progress_status, score, req.user.id);
  }

  if (goal.is_shared && goal.shared_goal_id) {
    const linked = db.prepare('SELECT id FROM goals WHERE shared_goal_id = ?').all(goal.shared_goal_id);
    for (const lg of linked) {
      if (lg.id === goal.id) continue;
      const ex = db.prepare('SELECT * FROM quarterly_updates WHERE goal_id = ? AND quarter = ?').get(lg.id, quarter);
      if (ex) {
        db.prepare('UPDATE quarterly_updates SET actual_achievement = ?, completion_date = ?, progress_status = ?, progress_score = ?, updated_by = ? WHERE id = ?')
          .run(actual_achievement, completion_date, progress_status, score, req.user.id, ex.id);
      } else {
        db.prepare('INSERT INTO quarterly_updates (goal_id, quarter, actual_achievement, completion_date, progress_status, progress_score, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
          .run(lg.id, quarter, actual_achievement, completion_date, progress_status, score, req.user.id);
      }
    }
  }

  res.json({ progress_score: score });
});

router.post('/check-in', requireRole('manager', 'admin'), (req, res) => {
  const { goal_sheet_id, quarter, comment } = req.body;
  if (!comment?.trim()) return res.status(400).json({ error: 'Check-in comment is required' });
  db.prepare('INSERT INTO check_ins (goal_sheet_id, quarter, manager_id, comment) VALUES (?, ?, ?, ?)').run(
    goal_sheet_id,
    quarter,
    req.user.id,
    comment
  );
  res.json({ message: 'Check-in recorded' });
});

router.get('/employees', requireRole('manager', 'admin'), (req, res) => {
  let employees;
  if (req.user.role === 'manager') {
    employees = db.prepare("SELECT id, name, email, department FROM users WHERE manager_id = ? AND role = 'employee'").all(req.user.id);
  } else {
    employees = db.prepare("SELECT id, name, email, department FROM users WHERE role = 'employee'").all();
  }
  res.json(employees);
});

router.get('/team', requireRole('manager', 'admin'), (req, res) => {
  const year = Number(req.query.year) || getCurrentPhase().cycleYear;
  let team;
  if (req.user.role === 'manager') {
    team = db.prepare('SELECT id, name, email, department FROM users WHERE manager_id = ?').all(req.user.id);
  } else {
    team = db.prepare("SELECT id, name, email, department FROM users WHERE role = 'employee'").all();
  }

  const result = team.map((emp) => {
    const sheet = db.prepare('SELECT * FROM goal_sheets WHERE employee_id = ? AND cycle_year = ?').get(emp.id, year);
    const checkIns = sheet
      ? db.prepare('SELECT quarter, created_at FROM check_ins WHERE goal_sheet_id = ?').all(sheet.id)
      : [];
    return { ...emp, sheet: sheet || { status: 'none' }, checkIns };
  });
  res.json(result);
});

export default router;
