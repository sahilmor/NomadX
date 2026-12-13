import { useAuth } from '@/contexts/AuthContext';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import LoadingSpinner from './LoadingSpinner';

// Where to go after signing in. localStorage, not router state, because the
// round trip can leave the tab (Google OAuth, email confirmation link) and
// every sign-in path lands back on a protected page (/dashboard).
const RETURN_KEY = 'nomadx:returnTo';

const ProtectedRoute = () => {
  const { user, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner text="Loading profile..." />;
  }

  if (!user) {
    localStorage.setItem(RETURN_KEY, location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }

  // Cleared only once we've arrived, so a repeated render can't drop it.
  const returnTo = localStorage.getItem(RETURN_KEY);
  if (returnTo) {
    if (returnTo !== location.pathname + location.search) {
      return <Navigate to={returnTo} replace />;
    }
    localStorage.removeItem(RETURN_KEY);
  }

  return <Outlet />;
};

export default ProtectedRoute;
