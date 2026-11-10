import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Automatically determine the backend API base URL:
 * 1. Checks Expo Metro host IP (so physical phones running Expo Go auto-connect to PC)
 * 2. Fallbacks to LAN Wi-Fi IP (192.168.77.175:5000)
 */
export function getDefaultBaseUrl(): string {
  try {
    const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest?.debuggerHost;
    if (hostUri) {
      const hostIp = hostUri.split(':')[0];
      if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
        return `http://${hostIp}:5000/api/v1`;
      }
    }
  } catch {
    // ignore
  }

  return 'http://192.168.77.175:5000/api/v1';
}

export const apiClient = axios.create({
  baseURL: getDefaultBaseUrl(),
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Helper to get active URL
export async function getCurrentBaseUrl(): Promise<string> {
  const customUrl = await AsyncStorage.getItem('custom_api_url');
  return customUrl || apiClient.defaults.baseURL || getDefaultBaseUrl();
}

// Load custom API URL if user configured it in Settings
export async function updateBaseUrl(newUrl: string) {
  apiClient.defaults.baseURL = newUrl;
  await AsyncStorage.setItem('custom_api_url', newUrl);
}

// Request Interceptor: Attach JWT Token & Optional Debug Logger
apiClient.interceptors.request.use(
  async (config) => {
    try {
      const customUrl = await AsyncStorage.getItem('custom_api_url');
      if (customUrl && config.baseURL !== customUrl) {
        config.baseURL = customUrl;
      }

      const token = await AsyncStorage.getItem('auth_token');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Continue without token if error reading storage
    }

    if (process.env.EXPO_PUBLIC_DEBUG === '1') {
      console.log(`🔍 [MOBILE REQ] [${config.method?.toUpperCase()}] ${config.baseURL}${config.url}`, config.data || '');
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Format errors & handle 401 & Optional Debug Logger
apiClient.interceptors.response.use(
  (response) => {
    if (process.env.EXPO_PUBLIC_DEBUG === '1') {
      console.log(`📦 [MOBILE RES] [${response.config.method?.toUpperCase()}] ${response.config.url}:`, response.data);
    }
    return response.data;
  },
  async (error) => {
    if (process.env.EXPO_PUBLIC_DEBUG === '1') {
      console.log(`❌ [MOBILE ERR] [${error.config?.method?.toUpperCase()}] ${error.config?.url}:`, error.response?.data || error.message);
    }
    if (error.response?.status === 401) {
      // Clear token on unauthorized
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('auth_user');
    }
    const message = error.response?.data?.message || error.message || 'Network error occurred';
    return Promise.reject(new Error(message));
  }
);

// API Service Methods
export const api = {
  // Auth
  login: (data: { email: string; password: string }) => apiClient.post('/auth/login', data),
  getMe: () => apiClient.get('/auth/me'),
  logout: () => apiClient.post('/auth/logout'),
  changePassword: (data: any) => apiClient.post('/auth/change-password', data),

  // Attendance
  getAttendanceStatus: () => apiClient.get('/attendance/status'),
  clockIn: (data: { latitude?: number; longitude?: number; address?: string; note?: string; selfieUrl?: string }) =>
    apiClient.post('/attendance/clock-in', data),
  clockOut: (data: { latitude?: number; longitude?: number; address?: string; note?: string }) =>
    apiClient.post('/attendance/clock-out', data),
  getAttendanceHistory: (params?: { page?: number; limit?: number; startDate?: string; endDate?: string }) =>
    apiClient.get('/attendance/history', { params }),

  // Projects
  getProjects: (params?: { status?: string }) => apiClient.get('/projects', { params }),
  getProjectById: (id: number) => apiClient.get(`/projects/${id}`),

  // Tasks
  getTaskStatuses: () => apiClient.get('/tasks/statuses'),
  getTasks: (params?: { projectId?: number; statusId?: number; assignedTo?: number; onlyMyTasks?: boolean }) =>
    apiClient.get('/tasks', { params }),
  getTaskById: (id: number) => apiClient.get(`/tasks/${id}`),
  updateTaskStatus: (id: number, statusId: number) => apiClient.patch(`/tasks/${id}/status`, { statusId }),

  // Notifications
  getNotifications: (params?: { page?: number; limit?: number }) => apiClient.get('/notifications', { params }),
  markNotificationRead: (id: number) => apiClient.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => apiClient.post('/notifications/mark-all-read'),

  // Files
  getFiles: (params?: { projectId?: number; page?: number; limit?: number }) => apiClient.get('/files', { params }),
  uploadFile: (formData: FormData) =>
    apiClient.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Platform Settings (Theme, Logo, App Title, Google Drive status)
  getPlatformSettings: () => apiClient.get('/settings/platform'),
  updatePlatformSettings: (data: { default_theme_color?: string; pwa_theme_color?: string; app_title?: string }) =>
    apiClient.put('/settings/platform', data),
};

export default api;
