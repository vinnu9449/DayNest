import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../lib/dataService';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { DEFAULT_WIDGETS } from '../lib/constants';

const AuthContext = createContext(null);
const GUEST_PREFS_KEY = 'daynest_guest_prefs_v1';

function readGuestPrefs() {
  try {
    const raw = window.localStorage.getItem(GUEST_PREFS_KEY);
    return raw ? JSON.parse(raw) : { theme: 'cozy', color_mode: 'light', accent_color: null, show_stickers: true };
  } catch {
    return { theme: 'cozy', color_mode: 'light', accent_color: null, show_stickers: true };
  }
}

function applyThemeAttributes({ theme = 'cozy', color_mode = 'light', accent_color = null }) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-mode', color_mode);
  if (accent_color) {
    root.style.setProperty('--accent', accent_color);
    root.style.setProperty('--accent-hover', accent_color);
    root.style.setProperty('--accent-soft', `${accent_color}22`);
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-hover');
    root.style.removeProperty('--accent-soft');
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      color_mode === 'dark' ? '#191522' : theme === 'minimal' ? '#F1F5F9' : theme === 'neutral' ? '#F4EFE7' : '#FBF6F9'
    );
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [guestPrefs, setGuestPrefs] = useState(readGuestPrefs);
  const [loading, setLoading] = useState(true);

  // Keep DOM theme attributes synchronized with active user (or guest prefs on login pages)
  const effectivePrefs = profile || guestPrefs;
  useEffect(() => {
    applyThemeAttributes(effectivePrefs);
  }, [effectivePrefs.theme, effectivePrefs.color_mode, effectivePrefs.accent_color]);

  // Hydrate initial session
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const sessionData = await authService.getSession();
        if (active && sessionData) {
          setUser(sessionData.user);
          setProfile(sessionData.profile);
        }
      } catch (err) {
        console.error('Failed to restore session:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    init();

    let subscription = null;
    if (isSupabaseConfigured && supabase) {
      const { data } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (!active) return;
        if (event === 'SIGNED_OUT' || !session?.user) {
          setUser(null);
          setProfile(null);
          return;
        }
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
          try {
            const prof = await authService.fetchOrCreateSupabaseProfile(session.user);
            if (active) {
              setUser(session.user);
              setProfile(prof);
            }
          } catch (e) {
            console.error('Profile sync error:', e);
          }
        }
      });
      subscription = data.subscription;
    }

    return () => {
      active = false;
      subscription?.unsubscribe?.();
    };
  }, []);

  const register = useCallback(async (payload) => {
    const result = await authService.register(payload);
    if (!result.needsEmailVerification && result.user && result.profile) {
      setUser(result.user);
      setProfile(result.profile);
    }
    return result;
  }, []);

  const login = useCallback(async (payload) => {
    const result = await authService.login(payload);
    setUser(result.user);
    setProfile(result.profile);
    return result;
  }, []);

  const loginWithGoogle = useCallback(async () => {
    await authService.loginWithGoogle();
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
    setProfile(null);
  }, []);

  const updateProfile = useCallback(
    async (patch) => {
      if (!user?.id) {
        const nextGuest = { ...guestPrefs, ...patch };
        setGuestPrefs(nextGuest);
        try {
          window.localStorage.setItem(GUEST_PREFS_KEY, JSON.stringify(nextGuest));
        } catch {
          // ignore storage errors
        }
        return nextGuest;
      }
      const updated = await authService.updateProfile(user.id, patch);
      setProfile(updated);
      return updated;
    },
    [user?.id, guestPrefs]
  );

  const toggleColorMode = useCallback(() => {
    const current = effectivePrefs.color_mode || 'light';
    return updateProfile({ color_mode: current === 'dark' ? 'light' : 'dark' });
  }, [effectivePrefs.color_mode, updateProfile]);

  const resendVerification = useCallback(async () => {
    if (!user) return null;
    const res = await authService.resendVerificationEmail(user.email, user.id);
    if (res?.verifiedLocally && res?.profile) {
      setProfile(res.profile);
      setUser((prev) => (prev ? { ...prev, email_confirmed_at: new Date().toISOString() } : prev));
    }
    return res;
  }, [user]);

  const value = {
    user,
    profile,
    loading,
    authMode: authService.mode,
    isAuthenticated: Boolean(user),
    theme: effectivePrefs.theme || 'cozy',
    colorMode: effectivePrefs.color_mode || 'light',
    accentColor: effectivePrefs.accent_color || null,
    showStickers: effectivePrefs.show_stickers !== false,
    dashboardWidgets: { ...DEFAULT_WIDGETS, ...(effectivePrefs.dashboard_widgets || {}) },
    register,
    login,
    loginWithGoogle,
    logout,
    updateProfile,
    toggleColorMode,
    resendVerification,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
