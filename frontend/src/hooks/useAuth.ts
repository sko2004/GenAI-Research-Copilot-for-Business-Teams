import { useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';

/**
 * Initialises the Supabase auth listener once on app startup.
 * Syncs the Supabase session into Zustand so all components share it.
 */
export function useAuth() {
  const { setSession } = useStore();

  useEffect(() => {
    // Get the current session immediately on mount.
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    // Subscribe to future auth state changes (login, logout, token refresh).
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);
}
