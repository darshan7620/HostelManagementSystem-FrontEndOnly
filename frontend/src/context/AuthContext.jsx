import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { getMe, login as apiLogin, signup as apiSignup } from '../api/client';

const AuthContext = createContext(null);

const STORAGE_KEY = 'hostel_auth';

function loadStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadStoredAuth);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      const stored = loadStoredAuth();
      if (!stored?.token) {
        setLoading(false);
        return;
      }

      try {
        const res = await getMe();
        const updated = { ...stored, receptionist: res.data };
        setAuth(updated);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        setAuth(null);
        localStorage.removeItem(STORAGE_KEY);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, []);

  const login = async (username, password) => {
    const res = await apiLogin({ username, password });
    const data = { token: res.data.token, receptionist: res.data.receptionist };
    setAuth(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  };

  const signup = async (payload) => {
    const res = await apiSignup(payload);
    const data = { token: res.data.token, receptionist: res.data.receptionist };
    setAuth(data);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  };

  const logout = () => {
    setAuth(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  const value = useMemo(
    () => ({
      token: auth?.token,
      receptionist: auth?.receptionist,
      isAuthenticated: Boolean(auth?.token),
      loading,
      login,
      signup,
      logout,
    }),
    [auth, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
