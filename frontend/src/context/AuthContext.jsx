import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  clearNotice as clearStoredNotice,
  login as authLogin,
  logout as authLogout,
  restoreSession,
  signup as authSignup,
} from '../services/authService';

const AuthContext = createContext(null);

/**
 * Local-session provider. The public context API is unchanged for the existing
 * pages (`receptionist`, `isAuthenticated`, `loading`, `login`, `signup`,
 * `logout`); `token` is kept only for compatibility and is always null.
 */
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    let active = true;

    try {
      const restored = restoreSession();
      if (active) {
        setAuth(
          restored.receptionist
            ? { receptionist: restored.receptionist, session: restored.session }
            : null,
        );
        setNotice(restored.notice || null);
      }
    } catch (error) {
      if (active) {
        setAuth(null);
        setNotice(
          error?.message
            || 'Saved data could not be read. Use recovery options before continuing.',
        );
      }
    } finally {
      if (active) {
        setLoading(false);
      }
    }

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (username, password) => {
    const result = await authLogin({ username, password });
    clearStoredNotice();
    setNotice(null);
    setAuth({ receptionist: result.receptionist, session: result.session });
    return result;
  }, []);

  const signup = useCallback(async (payload) => {
    const result = await authSignup(payload);
    clearStoredNotice();
    setNotice(null);
    setAuth({ receptionist: result.receptionist, session: result.session });
    return result;
  }, []);

  const logout = useCallback(() => {
    authLogout();
    setAuth(null);
    setNotice(null);
    clearStoredNotice();
  }, []);

  const dismissNotice = useCallback(() => {
    clearStoredNotice();
    setNotice(null);
  }, []);

  const value = useMemo(
    () => ({
      token: null,
      receptionist: auth?.receptionist ?? null,
      session: auth?.session ?? null,
      isAuthenticated: Boolean(auth?.receptionist),
      loading,
      notice,
      login,
      signup,
      logout,
      dismissNotice,
    }),
    [auth, loading, notice, login, signup, logout, dismissNotice],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
