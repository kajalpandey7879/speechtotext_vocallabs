import { LoaderCircle } from "lucide-react";
import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../lib/AuthProvider";

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <main className="center-shell">
        <div className="loading-row">
          <LoaderCircle aria-hidden="true" className="spin" size={20} />
          <span>Loading session</span>
        </div>
      </main>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace />;
  }

  return <Outlet />;
}
