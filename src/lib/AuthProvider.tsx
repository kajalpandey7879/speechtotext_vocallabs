import type { Session } from "@nhost/nhost-js/auth";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { hasNhostConfig, nhost } from "./nhost";

type AuthContextType = {
  user: Session["user"] | null;
  session: Session | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  hasNhostConfig: boolean;
  refreshSession: () => void;
  signOut: () => Promise<void>;
  nhost: typeof nhost;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(() => {
    const currentSession = nhost.getUserSession();
    setSession(currentSession);
  }, []);

  useEffect(() => {
    refreshSession();
    setIsLoading(false);

    const unsubscribe = nhost.sessionStorage.onChange((nextSession) => {
      setSession(nextSession);
    });

    return unsubscribe;
  }, [refreshSession]);

  const signOut = useCallback(async () => {
    await nhost.auth.signOut({all : false});
    refreshSession();
  }, [refreshSession]);

  const value = useMemo<AuthContextType>(
    () => ({
      user: session?.user ?? null,
      session,
      isAuthenticated: Boolean(session),
      isLoading,
      hasNhostConfig,
      refreshSession,
      signOut,
      nhost,
    }),
    [isLoading, refreshSession, session, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
