import { Router } from 'express';
import db from '../db.js';
import { authMiddleware, requireRole } from '../middleware/auth.js';
import { getCycleWindows } from '../services/cycles.js';
import * as XLSX from 'xlsx';

const router = Router();
router.use(authMiddleware);
router.use(requireRole('admin'));

router.get('/dashboard', (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const employees = db.prepare("SELECT COUNT(*) as c FROM users WHERE role = 'employee'").get().c;
  const submitted = db
    .prepare("SELECT COUNT(*) as c FROM goal_sheets WHERE cycle_year = ? AND status IN ('submitted','approved')")
    .get(year).c;
  const approved = db.prepare("SELECT COUNT(*) as c FROM goal_sheets WHERE cycle_year = ? AND status = 'approved'").get(year).c;

  const checkInStats = db
    .prepare(
      `SELECT u.id, u.name, gs.id as sheet_id, gs.status,
        (SELECT COUNT(*) FROM check_ins WHERE goal_sheet_id = gs.id) as check_in_count
       FROM users u
       LEFT JOIN goal_sheets gs ON gs.employee_id = u.id AND gs.cycle_year = ?
       WHERE u.role = 'employee'`
    )
    .all(year);

  res.json({
    year,
    employees,
    goalSheetsSubmitted: submitted,
    goalSheetsApproved: approved,
    completionRate: employees ? Math.round((approved / employees) * 100) : 0,
    employeeStatus: checkInStats,
  });
});

router.get('/audit-logs', (req, res) => {
  const logs = db
    .prepare(
      `SELECT a.*, u.name as user_name, u.email
       FROM audit_logs a
       JOIN users u ON a.user_id = u.id
       ORDER BY a.created_at DESC
       LIMIT 500`
    )
    .all();
  res.json(logs);
});

router.post('/cycles/sync', (req, res) => {
  const year = Number(req.body.year) || new Date().getFullYear();
  const windows = getCycleWindows(year);
  db.prepare('DELETE FROM cycles WHERE year = ?').run(year);
  const insert = db.prepare(
    'INSERT INTO cycles (year, name, phase, window_start, window_end, is_active) VALUES (?, ?, ?, ?, ?, 1)'
  );
  for (const w of windows) insert.run(year, w.label, w.phase, w.window_start, w.window_end);
  res.json({ message: 'Cycles synced', windows });
});

router.get('/cycles', (req, res) => {
  res.json(db.prepare('SELECT * FROM cycles ORDER BY year DESC, window_start').all());
});

router.get('/report/achievement', (req, res) => {
  const year = Number(req.query.year) || new Date().getFullYear();
  const format = req.query.format || 'json';

  const rows = db
    .prepare(
      `SELECT
        u.name as employee_name,
        u.email,
        u.department,
        g.title as goal_title,
        t.name as thrust_area,
        g.uom,
        g.target as planned_target,
        qu.quarter,
        qu.actual_achievement,
        qu.progress_status,
        qu.progress_score,
        g.weightage
       FROM users u
       JOIN goal_sheets gs ON gs.employee_id = u.id AND gs.cycle_year = ?
       JOIN goals g ON g.goal_sheet_id = gs.id
       LEFT JOIN thrust_areas t ON g.thrust_area_id = t.id
       LEFT JOIN quarterly_updates qu ON qu.goal_id = g.id
       WHERE u.role = 'employee'
       ORDER BY u.name, g.title, qu.quarter`
    )
    .all(year);

  if (format === 'csv' || format === 'xlsx') {
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Achievement Report');
    const buf = XLSX.write(wb, { type: 'buffer', bookType: format === 'xlsx' ? 'xlsx' : 'csv' });
    res.setHeader('Content-Disposition', `attachment; filename=achievement-report-${year}.${format === 'xlsx' ? 'xlsx' : 'csv'}`);
    res.setHeader('Content-Type', format === 'xlsx' ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'text/csv');
    return res.send(buf);
  }

  res.json(rows);
});

router.get('/users', (req, res) => {
  res.json(
    db.prepare('SELECT id, email, name, role, department, manager_id FROM users ORDER BY role, name').all()
  );
});

export default router;
