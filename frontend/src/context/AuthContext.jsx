import { createContext, useContext, useEffect, useState } from 'react';
import {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
} from '../services/apiClient.js';
import {
  fetchCurrentUser,
  loginUser,
  registerUser,
} from '../services/authApi.js';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = window.localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() =>
    window.localStorage.getItem(TOKEN_STORAGE_KEY)
  );
  const [user, setUser] = useState(() => readStoredUser());
  const [initializing, setInitializing] = useState(() =>
    Boolean(window.localStorage.getItem(TOKEN_STORAGE_KEY))
  );

  useEffect(() => {
    let active = true;
    const storedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setInitializing(false);
      return;
    }

    fetchCurrentUser()
      .then((freshUser) => {
        if (!active) return;
        setUser(freshUser);
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(freshUser));
      })
      .catch(() => {
        if (!active) return;
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        window.localStorage.removeItem(USER_STORAGE_KEY);
        setToken(null);
        setUser(null);
      })
      .finally(() => {
        if (active) setInitializing(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const persistSession = (sessionData) => {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, sessionData.token);
    window.localStorage.setItem(
      USER_STORAGE_KEY,
      JSON.stringify(sessionData.user)
    );
    setToken(sessionData.token);
    setUser(sessionData.user);
    return sessionData.user;
  };

  const login = async (credentials) => {
    const result = await loginUser(credentials);
    return persistSession(result);
  };

  const register = async (details) => {
    const result = await registerUser(details);
    return persistSession(result);
  };

  const logout = () => {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    window.localStorage.removeItem(USER_STORAGE_KEY);
    setToken(null);
    setUser(null);
  };

  const updateUserProfile = (nextUser) => {
    if (!nextUser) return;
    window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isAdmin: user?.role === 'admin',
        initializing,
        login,
        register,
        logout,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
