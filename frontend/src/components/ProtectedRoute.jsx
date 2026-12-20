import { Navigate } from 'react-router-dom';
import { tokenStore } from '../api/client';

export default function ProtectedRoute({ children }) {
  return tokenStore.get() ? children : <Navigate to="/staff/login" replace />;
}
