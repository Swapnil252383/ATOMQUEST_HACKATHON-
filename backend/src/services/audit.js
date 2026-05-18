import db from '../db.js';

export function logAudit({ entityType, entityId, userId, action, fieldName, oldValue, newValue }) {
  db.prepare(`
    INSERT INTO audit_logs (entity_type, entity_id, user_id, action, field_name, old_value, new_value)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    entityType,
    entityId,
    userId,
    action,
    fieldName ?? null,
    oldValue != null ? String(oldValue) : null,
    newValue != null ? String(newValue) : null
  );
}

export function logGoalChanges(goalSheetId, userId, goalsBefore, goalsAfter, action = 'update') {
  const beforeMap = new Map((goalsBefore || []).map((g) => [g.id, g]));
  for (const g of goalsAfter || []) {
    const prev = beforeMap.get(g.id);
    if (!prev) {
      logAudit({
        entityType: 'goal',
        entityId: g.id,
        userId,
        action: 'create',
        newValue: JSON.stringify(g),
      });
      continue;
    }
    for (const field of ['title', 'target', 'weightage', 'description']) {
      if (String(prev[field] ?? '') !== String(g[field] ?? '')) {
        logAudit({
          entityType: 'goal',
          entityId: g.id,
          userId,
          action,
          fieldName: field,
          oldValue: prev[field],
          newValue: g[field],
        });
      }
    }
  }
}
