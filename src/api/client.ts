import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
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
  getProjects: (params?: { status?: string; onlyMyProjects?: boolean }) =>
    apiClient.get('/projects', { params }),
  getProjectById: (id: number) => apiClient.get(`/projects/${id}`),

  // Tasks, Checklists & Comments
  getTaskStatuses: () => apiClient.get('/tasks/statuses'),
  getTaskPriorities: () => apiClient.get('/tasks/priorities'),
  getTasks: (params?: {
    projectId?: number;
    statusId?: number;
    assignedTo?: number;
    onlyMyTasks?: boolean;
    activeOnly?: boolean;
  }) => apiClient.get('/tasks', { params }),
  getTaskById: (id: number) => apiClient.get(`/tasks/${id}`),
  updateTaskStatus: (id: number, statusId: number) => apiClient.patch(`/tasks/${id}/status`, { statusId }),
  addTaskChecklist: (id: number, title: string) => apiClient.post(`/tasks/${id}/checklists`, { title }),
  toggleTaskChecklist: (checklistId: number) => apiClient.patch(`/tasks/checklists/${checklistId}/toggle`),
  addTaskComment: (id: number, description: string) => apiClient.post(`/tasks/${id}/comments`, { description }),

  // Notifications
  getNotifications: (params?: { page?: number; limit?: number }) => apiClient.get('/notifications', { params }),
  markNotificationRead: (id: number) => apiClient.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => apiClient.post('/notifications/mark-all-read'),

  // Files, Folders & Categories (PAAS App_folders & Google Drive)
  getFolders: (params?: { parentId?: number; context?: string; contextId?: number }) =>
    apiClient.get('/files/folders', { params }),
  createFolder: (data: { title: string; parentId?: number; context?: string; contextId?: number }) =>
    apiClient.post('/files/folders', data),
  toggleStarFolder: (folderId: number) => apiClient.post(`/files/folders/${folderId}/star`),
  deleteFolder: (folderId: number) => apiClient.delete(`/files/folders/${folderId}`),
  getFileCategories: () => apiClient.get('/files/categories'),
  getFiles: (params?: {
    projectId?: number;
    folderId?: number;
    categoryId?: number;
    page?: number;
    limit?: number;
  }) => apiClient.get('/files', { params }),
  uploadFile: (formData: FormData) =>
    apiClient.post('/files/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  moveFile: (id: number, data: { folderId?: number | null; categoryId?: number | null }) =>
    apiClient.patch(`/files/${id}/move`, data),
  deleteFile: (id: number, type: 'project' | 'general') =>
    apiClient.delete(`/files/${id}`, { params: { type } }),

  // Google Workspace Integrations (Drive, Docs, Sheets, Meet, Calendar, OAuth2)
  getGoogleStatus: () => apiClient.get('/google/status'),
  getGoogleOAuthUrl: (service: 'drive' | 'docs' | 'sheets' | 'meet' | 'calendar') =>
    apiClient.get('/google/oauth/url', { params: { service } }),
  getGoogleDocs: () => apiClient.get('/google/docs'),
  createGoogleDoc: (data: { title: string; description?: string; clientId?: number }) =>
    apiClient.post('/google/docs', data),
  getGoogleSheets: () => apiClient.get('/google/sheets'),
  createGoogleSheet: (data: { title: string; description?: string; clientId?: number }) =>
    apiClient.post('/google/sheets', data),
  getGoogleMeets: () => apiClient.get('/google/meets'),
  createGoogleMeet: (data: { title: string; description?: string; startTime: string; clientId?: number }) =>
    apiClient.post('/google/meets', data),

  // Workspace Modules (Announcements, Banners, Leaves, Events, Notes, Todos, Tickets)
  getBannersAndAnnouncements: () => apiClient.get('/workspace/announcements'),
  getLeaveTypes: () => apiClient.get('/workspace/leave-types'),
  getLeaves: (onlyMine?: boolean) => apiClient.get('/workspace/leaves', { params: { onlyMine } }),
  createLeave: (data: { leaveTypeId: number; startDate: string; endDate: string; reason: string }) =>
    apiClient.post('/workspace/leaves', data),
  getEvents: () => apiClient.get('/workspace/events'),
  createEvent: (data: {
    title: string;
    description?: string;
    startDate: string;
    endDate?: string;
    startTime?: string;
    endTime?: string;
    location?: string;
    color?: string;
  }) => apiClient.post('/workspace/events', data),
  getNotes: (projectId?: number) => apiClient.get('/workspace/notes', { params: { projectId } }),
  createNote: (data: { title: string; description?: string; projectId?: number; isPublic?: boolean }) =>
    apiClient.post('/workspace/notes', data),
  deleteNote: (id: number) => apiClient.delete(`/workspace/notes/${id}`),
  getTodos: () => apiClient.get('/workspace/todos'),
  createTodo: (data: { title: string; description?: string; startDate?: string }) =>
    apiClient.post('/workspace/todos', data),
  toggleTodo: (id: number) => apiClient.patch(`/workspace/todos/${id}/toggle`),
  getTicketTypes: () => apiClient.get('/workspace/ticket-types'),
  getTickets: () => apiClient.get('/workspace/tickets'),
  getTicketById: (id: number) => apiClient.get(`/workspace/tickets/${id}`),
  createTicket: (data: { title: string; description: string; ticketTypeId: number }) =>
    apiClient.post('/workspace/tickets', data),

  // Platform Settings (Theme, Logo, App Title, Upload Doc Path, Background Login)
  getPlatformSettings: () => apiClient.get('/settings/platform'),
  updatePlatformSettings: (data: {
    default_theme_color?: string;
    pwa_theme_color?: string;
    app_title?: string;
    footer_copyright_text?: string;
    upload_doc_path?: string;
    show_logo_in_signin_page?: boolean;
    show_background_image_in_signin_page?: boolean;
  }) => apiClient.put('/settings/platform', data),
  updateUploadDocPath: (upload_doc_path: string) =>
    apiClient.put('/settings/upload-path', { upload_doc_path }),
  uploadLogo: (formData: FormData) =>
    apiClient.post('/settings/upload-logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadSigninBackground: (formData: FormData) =>
    apiClient.post('/settings/upload-background', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export default api;
