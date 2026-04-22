import { create } from 'zustand';
import apiClient from '../api/apiClient';

// Align with CRA env and apiClient default
const API_BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

export const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  refreshToken: null,
  isAuthenticated: false,
  loading: false,
  error: null,
  locationVerified: false,  // Track if location has been verified this session

  // Initialize auth state from localStorage and fetch profile
  initialize: async () => {
    try {
      const accessToken = localStorage.getItem('accessToken');
      const refreshToken = localStorage.getItem('refreshToken');
      if (!accessToken || !refreshToken) {
        set({ isAuthenticated: false, user: null, accessToken: null, refreshToken: null });
        return;
        
      }
      // Prime store and api client headers
      set({ accessToken, refreshToken });
      // apiClient interceptor already reads from localStorage; ensure token is present
      // Validate token by fetching profile
      const res = await apiClient.get('/users/profile');
      set({ user: res.data, isAuthenticated: true });
    } catch (e) {
      // On failure, clear everything
      localStorage.removeItem('accessToken');
      localStorage.removeItem('refreshToken');
      set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false });
    }
  },

  register: async (payload) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Registration failed');

      if (data.pendingVerification) {
        set({ loading: false });
        return { pendingVerification: true, email: data.email, emailPreviewUrl: data.emailPreviewUrl };
      }

      // Fallback path if backend ever returns tokens on registration
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      set({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken, isAuthenticated: true, loading: false });
      return { success: true };
    } catch (e) {
      set({ error: e.message, loading: false });
      return { error: e.message };
    }
  },

  login: async (payload) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (res.status === 403 && data.requiresVerification) {
        set({ loading: false });
        return { requiresVerification: true, email: data.email, emailPreviewUrl: data.emailPreviewUrl };
      }

      if (!res.ok) throw new Error(data.error || 'Login failed');

      if (data.requiresTwoFactor) {
        set({ loading: false });
        return { requiresTwoFactor: true, otpToken: data.otpToken };
      }

      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      set({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken, isAuthenticated: true, loading: false });
      return { success: true };
    } catch (e) {
      set({ error: e.message, loading: false });
      return { error: e.message };
    }
  },

  verifyContact: async ({ email, otp }) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/verify-contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, otp }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      localStorage.setItem('accessToken', data.accessToken);
      localStorage.setItem('refreshToken', data.refreshToken);
      set({ user: data.user, accessToken: data.accessToken, refreshToken: data.refreshToken, isAuthenticated: true, loading: false });
      return { success: true };
    } catch (e) {
      set({ error: e.message, loading: false });
      return { error: e.message };
    }
  },

  resendVerification: async ({ email }) => {
    set({ loading: true, error: null });
    try {
      const res = await fetch(`${API_BASE}/auth/resend-verification`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Resend failed');
      set({ loading: false });
      return { success: true, emailPreviewUrl: data.emailPreviewUrl };
    } catch (e) {
      set({ error: e.message, loading: false });
      return { error: e.message };
    }
  },

  logout: async () => {
    try {
      // Best-effort call to backend; ignore errors
      await apiClient.post('/auth/logout');
    } catch (_) {}
    localStorage.removeItem('accessToken');
    localStorage.removeItem('refreshToken');
    set({ user: null, accessToken: null, refreshToken: null, isAuthenticated: false, locationVerified: false });
  },

  setLocationVerified: (verified) => {
    set({ locationVerified: verified });
  },

  updateUser: (updatedUserData) => {
    set((state) => ({
      user: { ...state.user, ...updatedUserData },
    }));
  },
}));
