import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Login from './pages/Login';
import Layout from './components/Layout';
import EmployeeGoals from './pages/EmployeeGoals';
import EmployeeCheckIn from './pages/EmployeeCheckIn';
import ManagerTeam from './pages/ManagerTeam';
import ManagerReview from './pages/ManagerReview';
import SharedGoals from './pages/SharedGoals';
import AdminDashboard from './pages/AdminDashboard';
import AdminAudit from './pages/AdminAudit';

function PrivateRoute({ children, roles }: { children: React.ReactNode; roles?: string[] }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="main">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function HomeRedirect() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" />;
  if (user.role === 'employee') return <Navigate to="/goals" />;
  if (user.role === 'manager') return <Navigate to="/team" />;
  return <Navigate to="/admin" />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <PrivateRoute>
                <Layout />
              </PrivateRoute>
            }
          >
            <Route index element={<HomeRedirect />} />
            <Route path="goals" element={<PrivateRoute roles={['employee']}><EmployeeGoals /></PrivateRoute>} />
            <Route path="check-in" element={<PrivateRoute roles={['employee']}><EmployeeCheckIn /></PrivateRoute>} />
            <Route path="team" element={<PrivateRoute roles={['manager', 'admin']}><ManagerTeam /></PrivateRoute>} />
            <Route path="review/:employeeId" element={<PrivateRoute roles={['manager', 'admin']}><ManagerReview /></PrivateRoute>} />
            <Route path="shared-goals" element={<PrivateRoute roles={['manager', 'admin']}><SharedGoals /></PrivateRoute>} />
            <Route path="admin" element={<PrivateRoute roles={['admin']}><AdminDashboard /></PrivateRoute>} />
            <Route path="audit" element={<PrivateRoute roles={['admin']}><AdminAudit /></PrivateRoute>} />
          </Route>
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
