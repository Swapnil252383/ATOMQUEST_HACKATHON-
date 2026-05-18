import { useEffect, useState } from 'react';
import { api, type AdminDashboard as Dash } from '../api';

export default function AdminDashboard() {
  const [dash, setDash] = useState<Dash | null>(null);
  const year = new Date().getFullYear();

  useEffect(() => {
    api.adminDashboard(year).then(setDash);
  }, []);

  const download = async (format: 'csv' | 'xlsx') => {
    const res = await api.exportReport(year, format);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `achievement-report-${year}.${format}`;
    a.click();
  };

  const syncCycles = async () => {
    await api.syncCycles(year);
    alert('Cycle windows synced for ' + year);
  };

  return (
    <>
      <header className="page-header">
        <h1>Admin Dashboard</h1>
        <p>Completion rates, reports, and cycle management.</p>
      </header>

      {dash && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="value">{dash.employees}</div>
            <div className="label">Employees</div>
          </div>
          <div className="stat-card">
            <div className="value">{dash.goalSheetsApproved}</div>
            <div className="label">Approved sheets</div>
          </div>
          <div className="stat-card">
            <div className="value">{dash.completionRate}%</div>
            <div className="label">Approval rate</div>
          </div>
        </div>
      )}

      <div className="toolbar">
        <button type="button" className="btn btn-secondary" onClick={() => download('csv')}>Export CSV</button>
        <button type="button" className="btn btn-secondary" onClick={() => download('xlsx')}>Export Excel</button>
        <button type="button" className="btn btn-primary" onClick={syncCycles}>Sync cycle windows</button>
      </div>

      {dash && (
        <div className="card table-wrap">
          <h3>Employee completion</h3>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Sheet status</th>
                <th>Check-ins</th>
              </tr>
            </thead>
            <tbody>
              {dash.employeeStatus.map((e) => (
                <tr key={e.id}>
                  <td>{e.name}</td>
                  <td><span className={`badge badge-${e.status || 'draft'}`}>{e.status || 'none'}</span></td>
                  <td>{e.check_in_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
