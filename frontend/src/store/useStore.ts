import { create } from 'zustand';
import { Session } from '@supabase/supabase-js';

interface AppState {
  session: Session | null;
  setSession: (session: Session | null) => void;
}

export const useStore = create<AppState>((set) => ({
  session: null,
  setSession: (session) => set({ session }),
}));
