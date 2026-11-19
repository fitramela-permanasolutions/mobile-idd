import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types/index';
import { api } from '../api/client';
import { getFriendlyErrorMessage } from '../utils/errorHandler';
import { getDeviceMetadata } from '../utils/deviceSecurity';

interface AuthState {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;
  login: (email: string, pass: string) => Promise<boolean>;
  googleLogin: (payload: { accessToken?: string; idToken?: string }) => Promise<boolean>;
  logout: () => Promise<void>;
  forceLogoutLocal: () => Promise<void>;
  loadStoredAuth: () => Promise<void>;
  setError: (msg: string | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,
  isLoading: true,
  error: null,

  setError: (msg) => set({ error: msg }),
  clearError: () => set({ error: null }),

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const deviceInfo = await getDeviceMetadata();
      const response: any = await api.login({ email, password, deviceInfo });
      const { token, user } = response.data;

      await AsyncStorage.setItem('auth_token', token);
      await AsyncStorage.setItem('auth_user', JSON.stringify(user));

      set({
        token,
        user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (err: any) {
      set({
        error: getFriendlyErrorMessage(
          err,
          'Email atau kata sandi salah. Silakan periksa kembali.'
        ),
        isLoading: false,
      });
      return false;
    }
  },

  googleLogin: async (payload) => {
    set({ isLoading: true, error: null });
    try {
      const deviceInfo = await getDeviceMetadata();
      const response: any = await api.googleLogin({ ...payload, deviceInfo });
      const { token, user } = response.data;

      await AsyncStorage.setItem('auth_token', token);
      await AsyncStorage.setItem('auth_user', JSON.stringify(user));

      set({
        token,
        user,
        isAuthenticated: true,
        isLoading: false,
        error: null,
      });
      return true;
    } catch (err: any) {
      set({
        error: getFriendlyErrorMessage(
          err,
          'Gagal masuk menggunakan akun Google. Pastikan email terdaftar di sistem.'
        ),
        isLoading: false,
      });
      return false;
    }
  },

  forceLogoutLocal: async () => {
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('auth_user');
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: 'Sesi Anda telah berakhir atau dihentikan oleh Admin. Silakan login kembali.',
    });
  },

  logout: async () => {
    try {
      await api.logout();
    } catch {
      // Ignore network errors on logout
    }
    await AsyncStorage.removeItem('auth_token');
    await AsyncStorage.removeItem('auth_user');
    set({
      user: null,
      token: null,
      isAuthenticated: false,
      error: null,
    });
  },

  loadStoredAuth: async () => {
    set({ isLoading: true });
    try {
      const token = await AsyncStorage.getItem('auth_token');
      const userJson = await AsyncStorage.getItem('auth_user');

      if (token && userJson) {
        const user = JSON.parse(userJson);
        set({
          token,
          user,
          isAuthenticated: true,
          isLoading: false,
        });

        // Background profile refresh
        api.getMe().then((res: any) => {
          if (res?.data) {
            set({ user: res.data });
            AsyncStorage.setItem('auth_user', JSON.stringify(res.data));
          }
        }).catch(() => {});
      } else {
        set({
          token: null,
          user: null,
          isAuthenticated: false,
          isLoading: false,
        });
      }
    } catch {
      set({
        token: null,
        user: null,
        isAuthenticated: false,
        isLoading: false,
      });
    }
  },
}));
