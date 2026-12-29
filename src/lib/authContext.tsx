import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  getFirebaseAuth,
  isFirebaseConfigured,
  logOutFirebase,
  signInWithGoogle,
} from './firebase';
import { ApiService } from './api';
import type { AuthUser, UserRole } from './types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  user: AuthUser | null;
  loading: boolean;
  error: string;
  signIn: () => Promise<AuthUser | null>;
  registerRole: (params: { role: UserRole; phone?: string; name?: string }) => Promise<AuthUser>;
  refreshUser: () => Promise<AuthUser | null>;
  logout: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<AuthUser | null>>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const syncUser = useCallback(async (fbUser: FirebaseUser | null): Promise<AuthUser | null> => {
    if (!fbUser) {
      setUser(null);
      return null;
    }
    try {
      const profile = await ApiService.getCurrentUser();
      setUser(profile);
      setError('');
      return profile;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify account.');
      setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isFirebaseConfigured()) {
      setError('Sign-in is unavailable until Firebase environment variables are configured.');
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(getFirebaseAuth(), async (fbUser) => {
      setFirebaseUser(fbUser);
      await syncUser(fbUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, [syncUser]);

  const signIn = useCallback(async (): Promise<AuthUser | null> => {
    setError('');
    if (!isFirebaseConfigured()) {
      throw new Error('Sign-in is unavailable until Firebase environment variables are configured.');
    }
    const credential = await signInWithGoogle();
    setFirebaseUser(credential.user);
    return syncUser(credential.user);
  }, [syncUser]);

  const registerRole = useCallback(
    async (params: { role: UserRole; phone?: string; name?: string }): Promise<AuthUser> => {
      setError('');
      const res = await ApiService.registerAccount(params);
      setUser(res.user);
      return res.user;
    },
    []
  );

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!isFirebaseConfigured()) return null;
    return syncUser(getFirebaseAuth().currentUser);
  }, [syncUser]);

  const logout = useCallback(async (): Promise<void> => {
    if (isFirebaseConfigured()) {
      await logOutFirebase();
    }
    setFirebaseUser(null);
    setUser(null);
    setError('');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        user,
        loading,
        error,
        signIn,
        registerRole,
        refreshUser,
        logout,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
