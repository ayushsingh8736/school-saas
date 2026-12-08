import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => tokenStore.getUser());
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const onLogout = () => setUser(null);
    window.addEventListener('saas:logout', onLogout);
    return () => window.removeEventListener('saas:logout', onLogout);
  }, []);

  async function login(identifier, password) {
    const { data } = await api.post('/auth/login', { identifier, password });
    tokenStore.setSession(data);
    setUser(data.user);
    return data.user;
  }

  async function logout() {
    const refreshToken = tokenStore.getRefresh();
    try {
      if (refreshToken) await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore network errors on logout
    }
    tokenStore.clear();
    setUser(null);
  }

  async function changePassword(currentPassword, newPassword) {
    const { data } = await api.post('/auth/change-password', { currentPassword, newPassword });
    tokenStore.setSession(data);
    setUser(data.user);
    return data.user;
  }

  async function refreshMe() {
    setLoading(true);
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      tokenStore.setSession({ user: data.user });
      return data.user;
    } finally {
      setLoading(false);
    }
  }

  const value = useMemo(
    () => ({ user, loading, login, logout, changePassword, refreshMe, setUser }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export const isPlatformAdmin = (user) => user?.role === 'PLATFORM_ADMIN';
export const isSchoolAdmin = (user) => user?.role === 'SCHOOL_ADMIN';
export const isTeacher = (user) => user?.role === 'TEACHER';
export const isStudent = (user) => user?.role === 'STUDENT';
export const roleHome = (user) => {
  if (!user) return '/login';
  if (user.mustChangePassword) return '/change-password';
  if (isPlatformAdmin(user)) return '/platform/schools';
  if (isTeacher(user)) return '/teacher';
  if (isStudent(user)) return '/student';
  return '/school';
};
