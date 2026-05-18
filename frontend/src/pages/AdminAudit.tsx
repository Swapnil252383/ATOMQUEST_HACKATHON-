import { useEffect, useState } from 'react';
import { api, type AuditLog } from '../api';

export default function AdminAudit() {
  const [logs, setLogs] = useState<AuditLog[]>([]);

  useEffect(() => {
    api.auditLogs().then(setLogs);
  }, []);

  return (
    <>
      <header className="page-header">
        <h1>Audit Trail</h1>
        <p>All changes to goals after lock date — who, what, and when.</p>
      </header>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>When</th>
              <th>User</th>
              <th>Entity</th>
              <th>Action</th>
              <th>Field</th>
              <th>Change</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.created_at).toLocaleString()}</td>
                <td>{l.user_name}</td>
                <td>{l.entity_type} #{l.id}</td>
                <td>{l.action}</td>
                <td>{l.field_name ?? '—'}</td>
                <td style={{ fontSize: '0.8rem' }}>
                  {l.old_value && <span style={{ color: 'var(--danger)' }}>{l.old_value}</span>}
                  {l.old_value && l.new_value && ' → '}
                  {l.new_value && <span style={{ color: 'var(--success)' }}>{l.new_value}</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
