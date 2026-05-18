import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, '..', 'data', 'atomquest.db');

import fs from 'fs';
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('employee', 'manager', 'admin')),
    manager_id INTEGER REFERENCES users(id),
    department TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS cycles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    year INTEGER NOT NULL,
    name TEXT NOT NULL,
    phase TEXT NOT NULL CHECK(phase IN ('goal_setting', 'q1', 'q2', 'q3', 'q4')),
    window_start TEXT NOT NULL,
    window_end TEXT NOT NULL,
    is_active INTEGER DEFAULT 1,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS thrust_areas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goal_sheets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    employee_id INTEGER NOT NULL REFERENCES users(id),
    cycle_year INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft'
      CHECK(status IN ('draft', 'submitted', 'returned', 'approved')),
    submitted_at TEXT,
    approved_at TEXT,
    approved_by INTEGER REFERENCES users(id),
    return_reason TEXT,
    unlocked_at TEXT,
    unlocked_by INTEGER REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now')),
    UNIQUE(employee_id, cycle_year)
  );

  CREATE TABLE IF NOT EXISTS shared_goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT,
    thrust_area_id INTEGER REFERENCES thrust_areas(id),
    uom TEXT NOT NULL,
    uom_direction TEXT,
    target REAL,
    deadline TEXT,
    created_by INTEGER NOT NULL REFERENCES users(id),
    primary_owner_id INTEGER NOT NULL REFERENCES users(id),
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS goals (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_sheet_id INTEGER NOT NULL REFERENCES goal_sheets(id) ON DELETE CASCADE,
    thrust_area_id INTEGER REFERENCES thrust_areas(id),
    title TEXT NOT NULL,
    description TEXT,
    uom TEXT NOT NULL CHECK(uom IN ('numeric', 'percent', 'timeline', 'zero')),
    uom_direction TEXT CHECK(uom_direction IN ('min', 'max')),
    target REAL,
    deadline TEXT,
    weightage REAL NOT NULL,
    is_shared INTEGER DEFAULT 0,
    shared_goal_id INTEGER REFERENCES shared_goals(id),
    sort_order INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS quarterly_updates (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    quarter TEXT NOT NULL CHECK(quarter IN ('q1', 'q2', 'q3', 'q4')),
    actual_achievement REAL,
    completion_date TEXT,
    progress_status TEXT NOT NULL DEFAULT 'not_started'
      CHECK(progress_status IN ('not_started', 'on_track', 'completed')),
    progress_score REAL,
    updated_by INTEGER REFERENCES users(id),
    updated_at TEXT DEFAULT (datetime('now')),
    UNIQUE(goal_id, quarter)
  );

  CREATE TABLE IF NOT EXISTS check_ins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    goal_sheet_id INTEGER NOT NULL REFERENCES goal_sheets(id),
    quarter TEXT NOT NULL,
    manager_id INTEGER NOT NULL REFERENCES users(id),
    comment TEXT NOT NULL,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    entity_type TEXT NOT NULL,
    entity_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL REFERENCES users(id),
    action TEXT NOT NULL,
    field_name TEXT,
    old_value TEXT,
    new_value TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS escalations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    rule_type TEXT NOT NULL,
    user_id INTEGER REFERENCES users(id),
    goal_sheet_id INTEGER REFERENCES goal_sheets(id),
    message TEXT NOT NULL,
    level INTEGER DEFAULT 1,
    resolved INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

export default db;
