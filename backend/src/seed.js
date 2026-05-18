import bcrypt from 'bcryptjs';
import db from './db.js';
import { getCycleWindows } from './services/cycles.js';

const hash = (p) => bcrypt.hashSync(p, 10);

console.log('Seeding database...');

db.exec('DELETE FROM audit_logs; DELETE FROM check_ins; DELETE FROM quarterly_updates; DELETE FROM goals; DELETE FROM goal_sheets; DELETE FROM shared_goals; DELETE FROM escalations; DELETE FROM cycles; DELETE FROM users; DELETE FROM thrust_areas;');

const thrustAreas = [
  'Revenue Growth',
  'Operational Excellence',
  'Customer Experience',
  'Innovation',
  'People & Culture',
  'Risk & Compliance',
];

const insertThrust = db.prepare('INSERT INTO thrust_areas (name) VALUES (?)');
for (const t of thrustAreas) insertThrust.run(t);

const insertUser = db.prepare(
  'INSERT INTO users (email, password_hash, name, role, manager_id, department) VALUES (?, ?, ?, ?, ?, ?)'
);

const adminId = insertUser.run('admin@atomquest.com', hash('admin123'), 'Priya Sharma', 'admin', null, 'HR').lastInsertRowid;
const managerId = insertUser.run('manager@atomquest.com', hash('manager123'), 'Raj Patel', 'manager', null, 'Sales').lastInsertRowid;
const emp1 = insertUser.run('employee@atomquest.com', hash('employee123'), 'Amit Kumar', 'employee', managerId, 'Sales').lastInsertRowid;
const emp2 = insertUser.run('anita@atomquest.com', hash('employee123'), 'Anita Desai', 'employee', managerId, 'Sales').lastInsertRowid;
insertUser.run('hr@atomquest.com', hash('admin123'), 'Neha Gupta', 'admin', null, 'HR');

const year = new Date().getFullYear();
const windows = getCycleWindows(year);
const insertCycle = db.prepare(
  'INSERT INTO cycles (year, name, phase, window_start, window_end, is_active) VALUES (?, ?, ?, ?, ?, 1)'
);
for (const w of windows) {
  insertCycle.run(year, w.label, w.phase, w.window_start, w.window_end);
}

console.log('Seed complete.');
console.log('\nDemo credentials:');
console.log('  Employee: employee@atomquest.com / employee123');
console.log('  Manager:  manager@atomquest.com / manager123');
console.log('  Admin:    admin@atomquest.com / admin123');
console.log('  (Also: anita@atomquest.com / employee123, hr@atomquest.com / admin123)');

process.exit(0);
