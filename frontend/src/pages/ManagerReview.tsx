import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api, type Goal, type GoalSheet } from '../api';

export default function ManagerReview() {
  const { employeeId } = useParams();
  const [sheet, setSheet] = useState<GoalSheet | null>(null);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [comment, setComment] = useState('');
  const [quarter, setQuarter] = useState('q1');
  const [returnReason, setReturnReason] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    api.employeeSheet(Number(employeeId), undefined, quarter).then((d) => {
      setSheet(d.sheet);
      setGoals(d.goals);
    });
  };

  useEffect(load, [employeeId, quarter]);

  const updateGoal = (i: number, patch: Partial<Goal>) => {
    setGoals((prev) => prev.map((g, idx) => (idx === i ? { ...g, ...patch } : g)));
  };

  const approve = async () => {
    if (!sheet) return;
    try {
      await api.approveSheet(sheet.id, goals);
      setMsg('Approved and locked');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  };

  const returnForRework = async () => {
    if (!sheet || !returnReason.trim()) return;
    try {
      await api.returnSheet(sheet.id, returnReason);
      setMsg('Returned to employee');
      load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  };

  const addCheckIn = async () => {
    if (!sheet || !comment.trim()) return;
    try {
      await api.checkIn(sheet.id, quarter, comment);
      setMsg('Check-in comment saved');
      setComment('');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed');
    }
  };

  if (!sheet) return <p>Loading…</p>;

  return (
    <>
      <header className="page-header">
        <h1>{sheet.employee_name ?? 'Employee'} — Review</h1>
        <p>Status: <span className={`badge badge-${sheet.status}`}>{sheet.status}</span></p>
      </header>

      {err && <div className="alert alert-error">{err}</div>}
      {msg && <div className="alert alert-success">{msg}</div>}

      <div className="toolbar">
        <select value={quarter} onChange={(e) => setQuarter(e.target.value)}>
          {['q1', 'q2', 'q3', 'q4'].map((q) => (
            <option key={q} value={q}>{q.toUpperCase()} view</option>
          ))}
        </select>
      </div>

      {goals.map((g, i) => (
        <div key={g.id} className="goal-card">
          <strong>{g.title}</strong>
          <div className="form-row" style={{ marginTop: '0.75rem' }}>
            <div>
              <label>Target</label>
              <input
                type="number"
                value={g.target ?? ''}
                disabled={g.is_shared || sheet.status === 'approved'}
                onChange={(e) => updateGoal(i, { target: Number(e.target.value) })}
              />
            </div>
            <div>
              <label>Weightage %</label>
              <input
                type="number"
                value={g.weightage}
                onChange={(e) => updateGoal(i, { weightage: Number(e.target.value) })}
              />
            </div>
            {g.latestUpdate && (
              <div>
                <label>Actual / Score</label>
                <input disabled value={`${g.latestUpdate.actual_achievement ?? '—'} / ${g.latestUpdate.progress_score?.toFixed(0) ?? '—'}%`} />
              </div>
            )}
          </div>
        </div>
      ))}

      {sheet.status === 'submitted' && (
        <div className="card">
          <h3>Approval actions</h3>
          <div className="toolbar">
            <button type="button" className="btn btn-primary" onClick={approve}>Approve & lock</button>
          </div>
          <div style={{ marginTop: '1rem' }}>
            <label>Return reason</label>
            <textarea value={returnReason} onChange={(e) => setReturnReason(e.target.value)} rows={2} />
            <button type="button" className="btn btn-danger btn-sm" style={{ marginTop: '0.5rem' }} onClick={returnForRework}>
              Return for rework
            </button>
          </div>
        </div>
      )}

      {sheet.status === 'approved' && (
        <div className="card">
          <h3>Manager check-in comment</h3>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} placeholder="Document discussion…" />
          <button type="button" className="btn btn-primary btn-sm" style={{ marginTop: '0.5rem' }} onClick={addCheckIn}>
            Save check-in
          </button>
        </div>
      )}
    </>
  );
}
