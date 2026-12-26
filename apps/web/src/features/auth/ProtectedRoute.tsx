import React from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth-context';

export function ProtectedRoute() {
  const { isBootstrapping, accessToken, user } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="w-full max-w-md space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    );
  }

  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
