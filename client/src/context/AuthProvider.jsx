import { useCallback, useEffect, useMemo, useState } from 'react';
import { AUTH_EXPIRED_EVENT, TOKEN_STORAGE_KEY } from '../services/api';
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/authService';
import { AuthContext } from './AuthContext';

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY))
  );
  const [sessionNotice, setSessionNotice] = useState('');

  useEffect(() => {
    function handleAuthExpired(event) {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
      setToken(null);
      setUser(null);
      setLoading(false);
      setSessionNotice(
        event.detail?.message || 'Your session has expired. Please log in again.'
      );
    }

    window.addEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    return () => {
      window.removeEventListener(AUTH_EXPIRED_EVENT, handleAuthExpired);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      return undefined;
    }

    let isCancelled = false;

    fetchCurrentUser()
      .then((data) => {
        if (!isCancelled) {
          setUser(data.user);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          setToken(null);
          setUser(null);
          setLoading(false);
          if (err.status === 401) {
            setSessionNotice(
              err.message || 'Your session has expired. Please log in again.'
            );
          }
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [token]);

  const saveSession = useCallback((nextToken, nextUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    setToken(nextToken);
    setUser(nextUser);
    setLoading(false);
    setSessionNotice('');
  }, []);

  const login = useCallback(
    async (credentials) => {
      const data = await loginUser(credentials);
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const register = useCallback(
    async (payload) => {
      const data = await registerUser(payload);
      saveSession(data.token, data.user);
      return data.user;
    },
    [saveSession]
  );

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
    setSessionNotice('');
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice('');
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      isAuthenticated: Boolean(user && token),
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
    }),
    [
      user,
      token,
      loading,
      sessionNotice,
      clearSessionNotice,
      login,
      register,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
