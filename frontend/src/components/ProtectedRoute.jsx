import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { LoadingBlock } from './ui.jsx';

export const homeFor = (user) => (user.role === 'ADMIN' ? '/admin' : '/');

/** Sends visitors to /login, and users to their own home when they try a page for the other role (FR-02). */
export default function ProtectedRoute({ role, children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock label="Signing you in..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to={homeFor(user)} replace />;
  return children;
}

export function PublicOnly({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <LoadingBlock />;
  if (user) return <Navigate to={homeFor(user)} replace />;
  return children;
}
