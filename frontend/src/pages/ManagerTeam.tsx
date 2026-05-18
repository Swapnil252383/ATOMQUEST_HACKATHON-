import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, type TeamMember } from '../api';

export default function ManagerTeam() {
  const [team, setTeam] = useState<TeamMember[]>([]);

  useEffect(() => {
    api.team().then(setTeam).catch(console.error);
  }, []);

  return (
    <>
      <header className="page-header">
        <h1>Team Dashboard</h1>
        <p>Review goal sheets and quarterly check-in completion.</p>
      </header>

      <div className="card table-wrap">
        <table>
          <thead>
            <tr>
              <th>Employee</th>
              <th>Department</th>
              <th>Goal sheet</th>
              <th>Check-ins</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {team.map((m) => (
              <tr key={m.id}>
                <td>{m.name}</td>
                <td>{m.department ?? '—'}</td>
                <td>
                  <span className={`badge badge-${m.sheet?.status === 'none' ? 'draft' : m.sheet.status}`}>
                    {m.sheet?.status ?? 'none'}
                  </span>
                </td>
                <td>{m.checkIns?.length ?? 0}</td>
                <td>
                  <Link to={`/review/${m.id}`} className="btn btn-secondary btn-sm">
                    Review
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
