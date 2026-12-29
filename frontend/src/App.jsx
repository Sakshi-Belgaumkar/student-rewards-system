import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute, { PublicOnly } from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Activities from './pages/Activities.jsx';
import Wallet from './pages/Wallet.jsx';
import Rewards from './pages/Rewards.jsx';
import Profile from './pages/Profile.jsx';
import AdminDashboard from './pages/admin/AdminDashboard.jsx';
import Submissions from './pages/admin/Submissions.jsx';
import ManageActivities from './pages/admin/ManageActivities.jsx';
import ManageRewards from './pages/admin/ManageRewards.jsx';
import Students from './pages/admin/Students.jsx';
import Ledger from './pages/admin/Ledger.jsx';
import Alerts from './pages/admin/Alerts.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
      <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />

      <Route element={<ProtectedRoute role="STUDENT"><Layout /></ProtectedRoute>}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/activities" element={<Activities />} />
        <Route path="/wallet" element={<Wallet />} />
        <Route path="/rewards" element={<Rewards />} />
        <Route path="/profile" element={<Profile />} />
      </Route>

      <Route path="/admin" element={<ProtectedRoute role="ADMIN"><Layout /></ProtectedRoute>}>
        <Route index element={<AdminDashboard />} />
        <Route path="submissions" element={<Submissions />} />
        <Route path="activities" element={<ManageActivities />} />
        <Route path="rewards" element={<ManageRewards />} />
        <Route path="students" element={<Students />} />
        <Route path="ledger" element={<Ledger />} />
        <Route path="alerts" element={<Alerts />} />
        <Route path="profile" element={<Profile />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
