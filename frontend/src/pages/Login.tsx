import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const DEMOS = [
  { email: 'employee@atomquest.com', password: 'employee123', label: 'Employee — Amit Kumar' },
  { email: 'manager@atomquest.com', password: 'manager123', label: 'Manager — Raj Patel' },
  { email: 'admin@atomquest.com', password: 'admin123', label: 'Admin — Priya Sharma' },
];

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login, user } = useAuth();
  const navigate = useNavigate();

  if (user) {
    navigate('/');
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const quickLogin = async (d: (typeof DEMOS)[0]) => {
    setEmail(d.email);
    setPassword(d.password);
    setError('');
    setLoading(true);
    try {
      await login(d.email, d.password);
      navigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Goal Portal</h1>
        <p style={{ color: 'var(--muted)', marginBottom: '1.5rem' }}>AtomQuest Hackathon 1.0</p>
        {error && <div className="alert alert-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-row" style={{ gridTemplateColumns: '1fr' }}>
            <div>
              <label>Email</label>
              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div>
              <label>Password</label>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
          </div>
          <button type="submit" className="btn btn-primary" style={{ width: '100%', marginTop: '0.5rem' }} disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <div className="demo-accounts">
          <strong>Quick demo login</strong>
          {DEMOS.map((d) => (
            <button key={d.email} type="button" onClick={() => quickLogin(d)}>
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
