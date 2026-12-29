// import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
// import { api, tokenStore } from '../services/api.js';

// const AuthCtx = createContext(null);

// export function AuthProvider({ children }) {
//   const [user, setUser] = useState(null);
//   const [loading, setLoading] = useState(!!tokenStore.get());

//   useEffect(() => {
//     if (!tokenStore.get()) return;
//     api.me().then(setUser).catch(() => tokenStore.clear()).finally(() => setLoading(false));
//   }, []);

//   // Fired by the API client when the server answers 401 for a stored token.
//   useEffect(() => {
//     const onExpired = () => { tokenStore.clear(); setUser(null); };
//     window.addEventListener('auth:expired', onExpired);
//     return () => window.removeEventListener('auth:expired', onExpired);
//   }, []);

//   const startSession = (res) => {
//     tokenStore.set(res.data.token);
//     setUser(res.data.user);
//     return res.data.user;
//   };

//   const login = useCallback(async (email, password) => startSession(await api.login({ email, password })), []);
//   const register = useCallback(async (form) => startSession(await api.register(form)), []);
//   const logout = useCallback(() => { tokenStore.clear(); setUser(null); }, []);

//   const value = useMemo(() => ({ user, loading, login, register, logout }), [user, loading, login, register, logout]);
//   return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
// }

// export const useAuth = () => useContext(AuthCtx);


import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState
} from 'react';

import { api, tokenStore } from '../services/api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!tokenStore.get());

  // Restore the existing login session.
  useEffect(() => {
    if (!tokenStore.get()) return;

    api.me()
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  // Handle expired authentication sessions.
  useEffect(() => {
    const onExpired = () => {
      tokenStore.clear();
      setUser(null);
    };

    window.addEventListener('auth:expired', onExpired);

    return () => {
      window.removeEventListener('auth:expired', onExpired);
    };
  }, []);

  // Start a login or registration session.
  const startSession = useCallback((res) => {
    tokenStore.set(res.data.token);
    setUser(res.data.user);

    return res.data.user;
  }, []);

  // Login.
  const login = useCallback(async (email, password) => {
    const res = await api.login({ email, password });
    return startSession(res);
  }, [startSession]);

  // Registration.
  const register = useCallback(async (form) => {
    const res = await api.register(form);
    return startSession(res);
  }, [startSession]);

  // Logout.
  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Update the logged-in user's information after profile editing.
  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser);
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      updateUser
    }),
    [user, loading, login, register, logout, updateUser]
  );

  return (
    <AuthCtx.Provider value={value}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);