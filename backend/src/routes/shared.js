import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';
import { logAudit } from '../services/audit.js';
import { getCurrentPhase } from '../services/cycles.js';

const router = Router();
router.use(authMiddleware);

router.post('/', requireRole('manager', 'admin'), (req, res) => {
  const {
    title,
    description,
    thrust_area_id,
    uom,
    uom_direction,
    target,
    deadline,
    primary_owner_id,
    recipient_ids,
  } = req.body;

  if (!title || !uom || !primary_owner_id || !recipient_ids?.length) {
    return res.status(400).json({ error: 'title, uom, primary_owner_id, and recipient_ids are required' });
  }

  const year = getCurrentPhase().cycleYear;
  const result = db
    .prepare(
      `INSERT INTO shared_goals (title, description, thrust_area_id, uom, uom_direction, target, deadline, created_by, primary_owner_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(title, description, thrust_area_id, uom, uom_direction, target, deadline, req.user.id, primary_owner_id);

  const sharedId = result.lastInsertRowid;
  const insertGoal = db.prepare(`
    INSERT INTO goals (goal_sheet_id, thrust_area_id, title, description, uom, uom_direction, target, deadline, weightage, is_shared, shared_goal_id, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 10, 1, ?, 99)
  `);

  for (const empId of recipient_ids) {
    let sheet = db.prepare('SELECT id FROM goal_sheets WHERE employee_id = ? AND cycle_year = ?').get(empId, year);
    if (!sheet) {
      const r = db.prepare('INSERT INTO goal_sheets (employee_id, cycle_year, status) VALUES (?, ?, ?)').run(empId, year, 'draft');
      sheet = { id: r.lastInsertRowid };
    }
    insertGoal.run(sheet.id, thrust_area_id, title, description, uom, uom_direction, target, deadline, sharedId);
  }

  logAudit({
    entityType: 'shared_goal',
    entityId: sharedId,
    userId: req.user.id,
    action: 'create',
    newValue: JSON.stringify({ title, recipient_ids }),
  });

  res.json({ id: sharedId, message: `Shared goal pushed to ${recipient_ids.length} employees` });
});

router.get('/', requireRole('manager', 'admin'), (req, res) => {
  const goals = db
    .prepare(
      `SELECT sg.*, u.name as created_by_name, p.name as primary_owner_name, t.name as thrust_area_name
       FROM shared_goals sg
       JOIN users u ON sg.created_by = u.id
       JOIN users p ON sg.primary_owner_id = p.id
       LEFT JOIN thrust_areas t ON sg.thrust_area_id = t.id
       ORDER BY sg.created_at DESC`
    )
    .all();
  res.json(goals);
});

export default router;
