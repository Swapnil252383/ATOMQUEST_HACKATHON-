import { useEffect, useState } from 'react';
import { api, type Goal, type CycleStatus } from '../api';

const QUARTERS = ['q1', 'q2', 'q3', 'q4'] as const;

export default function EmployeeCheckIn() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [cycle, setCycle] = useState<CycleStatus | null>(null);
  const [quarter, setQuarter] = useState<string>('q1');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    Promise.all([api.mySheet(undefined, quarter), api.cycleStatus()]).then(([data, c]) => {
      setGoals(data.goals);
      setCycle(c);
      if (c.phase?.startsWith('q')) setQuarter(c.phase);
    });
  }, [quarter]);

  const saveAchievement = async (goal: Goal, fields: { actual_achievement?: number; completion_date?: string; progress_status: string }) => {
    if (!goal.id) return;
    setErr('');
    try {
      const { progress_score } = await api.updateAchievement(goal.id, { quarter, ...fields });
      setMsg(`Updated — progress score: ${progress_score?.toFixed(1) ?? 'N/A'}%`);
      const data = await api.mySheet(undefined, quarter);
      setGoals(data.goals);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Update failed');
    }
  };

  return (
    <>
      <header className="page-header">
        <h1>Quarterly Check-in</h1>
        <p>Log actual achievement and status for each approved goal.</p>
      </header>

      <div className="toolbar">
        <label>Quarter </label>
        <select value={quarter} onChange={(e) => setQuarter(e.target.value)}>
          {QUARTERS.map((q) => (
            <option key={q} value={q}>{q.toUpperCase()}</option>
          ))}
        </select>
        {cycle && <span style={{ color: 'var(--muted)' }}>Active: {cycle.label}</span>}
      </div>

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      {goals.length === 0 && <div className="alert alert-info">No approved goals yet. Complete goal setting first.</div>}

      {goals.map((g) => {
        const u = g.quarterlyUpdates?.find((x) => x.quarter === quarter);
        return (
          <GoalCheckInRow key={g.id} goal={g} update={u} onSave={(f) => saveAchievement(g, f)} />
        );
      })}
    </>
  );
}

function GoalCheckInRow({
  goal,
  update,
  onSave,
}: {
  goal: Goal;
  update?: { actual_achievement?: number; completion_date?: string; progress_status: string };
  onSave: (f: { actual_achievement?: number; completion_date?: string; progress_status: string }) => void;
}) {
  const [actual, setActual] = useState(update?.actual_achievement ?? '');
  const [date, setDate] = useState(update?.completion_date ?? '');
  const [status, setStatus] = useState(update?.progress_status ?? 'not_started');

  return (
    <div className="goal-card">
      <strong>{goal.title}</strong>
      <p style={{ color: 'var(--muted)', fontSize: '0.85rem' }}>
        Target: {goal.uom === 'timeline' ? goal.deadline : goal.target} · {goal.uom} · {goal.weightage}%
      </p>
      <div className="form-row">
        {goal.uom === 'timeline' ? (
          <div>
            <label>Completion date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        ) : (
          <div>
            <label>Actual achievement</label>
            <input type="number" value={actual} onChange={(e) => setActual(e.target.value)} />
          </div>
        )}
        <div>
          <label>Status</label>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="not_started">Not Started</option>
            <option value="on_track">On Track</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>
      <button
        type="button"
        className="btn btn-primary btn-sm"
        style={{ marginTop: '0.5rem' }}
        onClick={() =>
          onSave({
            actual_achievement: actual === '' ? undefined : Number(actual),
            completion_date: date || undefined,
            progress_status: status,
          })
        }
      >
        Save update
      </button>
    </div>
  );
}
