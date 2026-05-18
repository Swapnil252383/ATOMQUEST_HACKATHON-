import { useEffect, useState } from 'react';
import { api, type User, type ThrustArea } from '../api';

export default function SharedGoals() {
  const [users, setUsers] = useState<User[]>([]);
  const [, setThrustAreas] = useState<ThrustArea[]>([]);
  const [list, setList] = useState<{ id: number; title: string; primary_owner_name: string }[]>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    thrust_area_id: '',
    uom: 'numeric',
    uom_direction: 'min',
    target: '',
    primary_owner_id: '',
    recipient_ids: [] as number[],
  });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    Promise.all([api.employees(), api.thrustAreas(), api.sharedGoals()]).then(([u, t, s]) => {
      setUsers(u);
      setThrustAreas(t);
      setList(s);
    });
  }, []);

  const toggleRecipient = (id: number) => {
    setForm((f) => ({
      ...f,
      recipient_ids: f.recipient_ids.includes(id) ? f.recipient_ids.filter((x) => x !== id) : [...f.recipient_ids, id],
    }));
  };

  const submit = async () => {
    await api.createSharedGoal({
      title: form.title,
      description: form.description,
      thrust_area_id: form.thrust_area_id ? Number(form.thrust_area_id) : undefined,
      uom: form.uom,
      uom_direction: form.uom_direction,
      target: Number(form.target),
      primary_owner_id: Number(form.primary_owner_id),
      recipient_ids: form.recipient_ids,
    });
    setMsg('Shared goal pushed to selected employees');
    setList(await api.sharedGoals());
  };

  return (
    <>
      <header className="page-header">
        <h1>Shared Goals</h1>
        <p>Push a departmental KPI to multiple employees. Recipients can adjust weightage only.</p>
      </header>

      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card">
        <h3>Create shared KPI</h3>
        <div className="form-row">
          <div>
            <label>Title</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </div>
          <div>
            <label>Target</label>
            <input type="number" value={form.target} onChange={(e) => setForm({ ...form, target: e.target.value })} />
          </div>
          <div>
            <label>Primary owner</label>
            <select value={form.primary_owner_id} onChange={(e) => setForm({ ...form, primary_owner_id: e.target.value })}>
              <option value="">Select…</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>{u.name}</option>
              ))}
            </select>
          </div>
        </div>
        <p style={{ margin: '1rem 0 0.5rem', fontSize: '0.85rem', color: 'var(--muted)' }}>Recipients</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
          {users.map((u) => (
            <label key={u.id} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={form.recipient_ids.includes(u.id)} onChange={() => toggleRecipient(u.id)} />
              {u.name}
            </label>
          ))}
        </div>
        <button type="button" className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={submit}>
          Push to employees
        </button>
      </div>

      <div className="card">
        <h3>Existing shared goals</h3>
        <ul style={{ listStyle: 'none' }}>
          {list.map((g) => (
            <li key={g.id} style={{ padding: '0.5rem 0', borderBottom: '1px solid var(--border)' }}>
              {g.title} — owner: {g.primary_owner_name}
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
