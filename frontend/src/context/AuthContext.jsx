import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { ApiError, onSessionExpired } from '../services/apiClient.js';
import { authApi } from '../services/authApi.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState('loading');
  const [sessionMessage, setSessionMessage] = useState('');
  const [sessionError, setSessionError] = useState('');
  useEffect(
    () =>
      onSessionExpired(() => {
        setUser(null);
        if (user) setSessionMessage('Your session has expired. Please sign in again.');
      }),
    [user],
  );

  const reload = useCallback(async () => {
    setStatus('loading');
    setSessionError('');
    try {
      const response = await authApi.currentUser();
      setUser(response.user || null);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) {
        setSessionError(
          'Your session could not be checked. Please retry when the service is available.',
        );
        throw error;
      }
      setUser(null);
    } finally {
      setStatus('ready');
    }
  }, []);

  useEffect(() => {
    reload().catch(() => setStatus('ready'));
  }, [reload]);

  const login = useCallback(async (credentials, signal) => {
    const response = await authApi.login(credentials, signal);
    setUser(response.user);
    setSessionMessage('');
    setSessionError('');
    return response.user;
  }, []);

  const logout = useCallback(async () => {
    await authApi.logout();
    setUser(null);
  }, []);

  const passwordChanged = useCallback(() => {
    setUser(null);
    setSessionMessage('Password changed. Please sign in again.');
  }, []);

  const value = useMemo(
    () => ({ user, status, login, logout, reload, sessionMessage, sessionError, passwordChanged }),
    [user, status, login, logout, reload, sessionMessage, sessionError, passwordChanged],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
