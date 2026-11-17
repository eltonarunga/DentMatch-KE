// Client-side session & read-through cache helper for DentMatch KE.
// All mutations go through ApiService (/api/*); localStorage only mirrors session state.

import { AuthUser, Dentist, Offer } from './types';

export type { Dentist, Offer } from './types';

const SESSION_TOKEN_KEY = 'dm_auth_token';
const SESSION_USER_KEY = 'dm_auth_user';
const USER_ROLE_KEY = 'dm_user_role';
const USER_PHONE_KEY = 'dm_user_phone';

export const SessionStore = {
  getToken(): string | null {
    try {
      return localStorage.getItem(SESSION_TOKEN_KEY);
    } catch {
      return null;
    }
  },

  getUser(): AuthUser | null {
    try {
      const raw = localStorage.getItem(SESSION_USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  },

  setSession(token: string, user: AuthUser): void {
    try {
      localStorage.setItem(SESSION_TOKEN_KEY, token);
      localStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
      localStorage.setItem(USER_ROLE_KEY, user.role);
      localStorage.setItem(USER_PHONE_KEY, user.phone);
    } catch (err) {
      console.error('Failed to persist session:', err);
    }
  },

  updateUser(user: AuthUser): void {
    try {
      localStorage.setItem(SESSION_USER_KEY, JSON.stringify(user));
      localStorage.setItem(USER_ROLE_KEY, user.role);
      localStorage.setItem(USER_PHONE_KEY, user.phone);
    } catch (err) {
      console.error('Failed to update cached session user:', err);
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(SESSION_TOKEN_KEY);
      localStorage.removeItem(SESSION_USER_KEY);
      localStorage.removeItem(USER_ROLE_KEY);
      localStorage.removeItem(USER_PHONE_KEY);
    } catch (err) {
      console.error('Failed to clear session:', err);
    }
  }
};
