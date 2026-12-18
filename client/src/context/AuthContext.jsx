import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('ms_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setUser(res.data.user))
      .catch(() => {
        localStorage.removeItem('ms_token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('ms_token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(username, email, password) {
    const { data } = await api.post('/auth/register', { username, email, password });
    localStorage.setItem('ms_token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function loginAsGuest(username) {
    const { data } = await api.post('/auth/guest', { username });
    localStorage.setItem('ms_token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function linkWhatsApp(whatsappNumber) {
    const { data } = await api.put('/auth/whatsapp', { whatsappNumber });
    setUser(data.user);
    return data.user;
  }

  function logout() {
    localStorage.removeItem('ms_token');
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, login, register, loginAsGuest, linkWhatsApp, logout, setUser }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
