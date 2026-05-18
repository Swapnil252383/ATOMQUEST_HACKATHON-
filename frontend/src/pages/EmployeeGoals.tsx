import { useEffect, useState } from 'react';
import { api, type Goal, type ThrustArea, type GoalSheet } from '../api';

const emptyGoal = (): Goal => ({
  title: '',
  description: '',
  uom: 'numeric',
  uom_direction: 'min',
  target: null,
  weightage: 10,
});

export default function EmployeeGoals() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [sheet, setSheet] = useState<GoalSheet | null>(null);
  const [thrustAreas, setThrustAreas] = useState<ThrustArea[]>([]);
  const [canEdit, setCanEdit] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    Promise.all([api.mySheet(), api.thrustAreas()])
      .then(([data, areas]) => {
        setSheet(data.sheet);
        setGoals(data.goals.length ? data.goals : [emptyGoal()]);
        setCanEdit(!!data.canEdit);
        setThrustAreas(areas);
      })
      .catch((e) => setErr(e.message));
  };

  useEffect(load, []);

  const totalWeight = goals.reduce((s, g) => s + Number(g.weightage || 0), 0);
  const weightValid = Math.abs(totalWeight - 100) < 0.01;

  const updateGoal = (i: number, patch: Partial<Goal>) => {
    setGoals((prev) => prev.map((g, idx) => (idx === i ? { ...g, ...patch } : g)));
  };

  const addGoal = () => {
    if (goals.length >= 8) {
      setErr('Maximum 8 goals allowed');
      return;
    }
    setGoals([...goals, emptyGoal()]);
  };

  const removeGoal = (i: number) => {
    const g = goals[i];
    if (g.is_shared) return;
    setGoals(goals.filter((_, idx) => idx !== i));
  };

  const save = async (draft = false) => {
    setErr('');
    setMsg('');
    try {
      const data = await api.saveGoals(goals, sheet?.cycle_year, draft);
      setSheet(data.sheet);
      setGoals(data.goals);
      setMsg(draft ? 'Draft saved' : 'Goals saved');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const submit = async () => {
    await save();
    try {
      await api.submitSheet(sheet?.cycle_year);
      setMsg('Submitted for manager approval');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Submit failed');
    }
  };

  const statusBadge = (s: string) => `badge badge-${s}`;

  return (
    <>
      <header className="page-header">
        <h1>My Goal Sheet</h1>
        <p>Create goals aligned to thrust areas. Total weightage must equal 100%.</p>
      </header>

      {sheet && (
        <div className="toolbar">
          <span className={statusBadge(sheet.status)}>{sheet.status}</span>
          {sheet.return_reason && <span className="alert alert-error" style={{ margin: 0 }}>Returned: {sheet.return_reason}</span>}
        </div>
      )}

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>Total weightage: <strong>{totalWeight.toFixed(1)}%</strong> / 100%</span>
          {canEdit && goals.length < 8 && (
            <button type="button" className="btn btn-secondary btn-sm" onClick={addGoal}>+ Add goal</button>
          )}
        </div>
        <div className="weight-bar">
          <div className={`weight-fill ${weightValid ? '' : 'invalid'}`} style={{ width: `${Math.min(totalWeight, 100)}%` }} />
        </div>
      </div>

      {goals.map((g, i) => (
        <div key={g.id ?? i} className={`goal-card ${g.is_shared ? 'shared' : ''}`}>
          <div className="goal-card-header">
            <strong>{g.is_shared ? 'Shared KPI' : `Goal ${i + 1}`}</strong>
            {canEdit && !g.is_shared && (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => removeGoal(i)}>Remove</button>
            )}
          </div>
          <div className="form-row">
            <div>
              <label>Thrust area</label>
              <select
                value={g.thrust_area_id ?? ''}
                disabled={!canEdit || g.is_shared}
                onChange={(e) => updateGoal(i, { thrust_area_id: Number(e.target.value) })}
              >
                <option value="">Select…</option>
                {thrustAreas.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label>Goal title</label>
              <input value={g.title} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { title: e.target.value })} />
            </div>
            <div>
              <label>UoM</label>
              <select value={g.uom} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { uom: e.target.value as Goal['uom'] })}>
                <option value="numeric">Numeric</option>
                <option value="percent">%</option>
                <option value="timeline">Timeline</option>
                <option value="zero">Zero-based</option>
              </select>
            </div>
            {(g.uom === 'numeric' || g.uom === 'percent') && (
              <div>
                <label>Direction</label>
                <select value={g.uom_direction ?? 'min'} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { uom_direction: e.target.value as 'min' | 'max' })}>
                  <option value="min">Min (higher is better)</option>
                  <option value="max">Max (lower is better)</option>
                </select>
              </div>
            )}
            {g.uom !== 'zero' && g.uom !== 'timeline' && (
              <div>
                <label>Target</label>
                <input type="number" value={g.target ?? ''} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { target: Number(e.target.value) })} />
              </div>
            )}
            {g.uom === 'timeline' && (
              <div>
                <label>Deadline</label>
                <input type="date" value={g.deadline ?? ''} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { deadline: e.target.value })} />
              </div>
            )}
            <div>
              <label>Weightage %</label>
              <input type="number" min={10} max={100} value={g.weightage} disabled={!canEdit} onChange={(e) => updateGoal(i, { weightage: Number(e.target.value) })} />
            </div>
          </div>
          <div>
            <label>Description</label>
            <textarea rows={2} value={g.description ?? ''} disabled={!canEdit || g.is_shared} onChange={(e) => updateGoal(i, { description: e.target.value })} />
          </div>
        </div>
      ))}

      {canEdit && (
        <div className="toolbar">
          <button type="button" className="btn btn-secondary" onClick={() => save(true)}>Save draft</button>
          <button type="button" className="btn btn-secondary" onClick={() => save()}>Save</button>
          <button type="button" className="btn btn-primary" onClick={submit} disabled={!weightValid}>
            Submit for approval
          </button>
        </div>
      )}
    </>
  );
}
