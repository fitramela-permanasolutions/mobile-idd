import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Default to standard local IP (10.0.2.2 for Android emulator, localhost for iOS simulator/web)
const DEFAULT_BASE_URL = Platform.OS === 'android' ? 'http://10.0.2.2:5000/api/v1' : 'http://localhost:5000/api/v1';

export const apiClient = axios.create({
  baseURL: DEFAULT_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

// Load custom API URL if user configured it in Settings
export async function updateBaseUrl(newUrl: string) {
  apiClient.defaults.baseURL = newUrl;
  await AsyncStorage.setItem('custom_api_url', newUrl);
}

// Request Interceptor: Attach JWT Token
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
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Format errors & handle 401
apiClient.interceptors.response.use(
  (response) => response.data,
  async (error) => {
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
};

export default api;
