import React from 'react';
import { Navigate } from 'react-router-dom';
import { useStore } from '../store/useStore';

export default function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { session } = useStore();

  if (!session) {
    return <Navigate to="/auth" replace />;
  }

  return <>{children}</>;
}
