import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import client, { clearCsrfToken, dataOf, fetchCsrfToken } from '../api/client';

const AuthContext = createContext({
  user: null, loading: true, login: async () => {}, register: async () => {},
  logout: async () => {}, refresh: async () => {}, setUser: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await client.get('/auth/me');
      const me = dataOf(res);
      setUser(me?.user || me || null);
      return me?.user || me || null;
    } catch {
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    (async () => {
      await fetchCsrfToken();
      await refresh();
      setLoading(false);
    })();
  }, [refresh]);

  const login = useCallback(async (email, password) => {
    await fetchCsrfToken();
    const res = await client.post('/auth/login', { email, password });
    const payload = dataOf(res);
    const loggedIn = payload?.user || payload;
    if (loggedIn?.id) { setUser(loggedIn); return loggedIn; }
    return refresh();
  }, [refresh]);

  const register = useCallback(async (name, email, password) => {
    await fetchCsrfToken();
    const res = await client.post('/auth/register', { name, email, password });
    const payload = dataOf(res);
    const created = payload?.user || payload;
    if (created?.id) { setUser(created); return created; }
    return refresh();
  }, [refresh]);

  const logout = useCallback(async () => {
    try { await client.post('/auth/logout'); } catch { /* session may already be gone */ }
    setUser(null);
    clearCsrfToken();
    fetchCsrfToken(true);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refresh, setUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
