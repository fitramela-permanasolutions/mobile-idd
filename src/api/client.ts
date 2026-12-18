import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { getFriendlyErrorMessage, isDebugMode } from '../utils/errorHandler';

export const DEFAULT_SERVER_URL = 'https://mobileserver.indodefence.net/api/v1';
const CUSTOM_URL_STORAGE_KEY = 'custom_api_url_v2';

/**
 * Normalize user-entered backend URL or domain:
 * - Trims whitespace and trailing slashes
 * - Prepends http:// for local/private hosts or https:// for domains if scheme missing
 * - Appends /api/v1 if /api/v* is not present
 */
export function normalizeApiBaseUrl(rawUrl: string): string {
  let clean = (rawUrl || '').trim().replace(/\/+$/, '');
  if (!clean) return DEFAULT_SERVER_URL;

  if (!/^https?:\/\//i.test(clean)) {
    const isLocalOrIp =
      /^(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(clean);
    clean = `${isLocalOrIp ? 'http' : 'https'}://${clean}`;
  }

  if (!/\/api\/v\d+$/i.test(clean) && !/\/api\/v\d+\//i.test(clean)) {
    clean = `${clean}/api/v1`;
  }

  return clean.replace(/\/+$/, '');
}

/**
 * Automatically determine the default backend API base URL:
 * 1. Reads EXPO_PUBLIC_API_URL from .env / EAS build env
 * 2. Checks app.json expo.extra.apiUrl
 * 3. Fallbacks to https://mobileserver.indodefence.net/api/v1
 */
export function getDefaultBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim()) {
    return normalizeApiBaseUrl(envUrl);
  }

  const extraUrl = (Constants.expoConfig?.extra as any)?.apiUrl;
  if (extraUrl && typeof extraUrl === 'string' && extraUrl.trim()) {
    return normalizeApiBaseUrl(extraUrl);
  }

  return DEFAULT_SERVER_URL;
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
  const customUrl = await AsyncStorage.getItem(CUSTOM_URL_STORAGE_KEY);
  return customUrl || apiClient.defaults.baseURL || getDefaultBaseUrl();
}

// Load custom API URL if user configured it in Settings
export async function updateBaseUrl(newUrl: string): Promise<string> {
  const normalized = normalizeApiBaseUrl(newUrl);
  apiClient.defaults.baseURL = normalized;
  await AsyncStorage.setItem(CUSTOM_URL_STORAGE_KEY, normalized);
  return normalized;
}

// Reset API URL back to default (.env / app.json / DEFAULT_SERVER_URL)
export async function resetBaseUrl(): Promise<string> {
  await AsyncStorage.removeItem(CUSTOM_URL_STORAGE_KEY);
  const defaultUrl = getDefaultBaseUrl();
  apiClient.defaults.baseURL = defaultUrl;
  return defaultUrl;
}

// Request Interceptor: Attach JWT Token & Optional Debug Logger
apiClient.interceptors.request.use(
  async (config) => {
    try {
      const customUrl = await AsyncStorage.getItem(CUSTOM_URL_STORAGE_KEY);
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

    if (isDebugMode()) {
      console.log(`🔍 [MOBILE REQ] [${config.method?.toUpperCase()}] ${config.baseURL}${config.url}`, config.data || '');
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Format errors & handle 401 & Optional Debug Logger
apiClient.interceptors.response.use(
  (response) => {
    if (isDebugMode()) {
      console.log(`📦 [MOBILE RES] [${response.config.method?.toUpperCase()}] ${response.config.url}:`, response.data);
    }
    return response.data;
  },
  async (error) => {
    if (isDebugMode()) {
      console.log(`❌ [MOBILE ERR] [${error.config?.method?.toUpperCase()}] ${error.config?.url}:`, error.response?.data || error.message);
    }
    if (error.response?.status === 401) {
      await AsyncStorage.removeItem('auth_token');
      await AsyncStorage.removeItem('auth_user');
    }
    const message = getFriendlyErrorMessage(error);
    return Promise.reject(new Error(message));
  }
);

// API Service Methods
export const api = {
  // Auth & Mobile Session Management
  login: (data: { email: string; password: string; deviceInfo?: Record<string, any> }) =>
    apiClient.post('/auth/login', data),
  googleLogin: (data: { accessToken?: string; idToken?: string; deviceInfo?: Record<string, any> }) =>
    apiClient.post('/auth/google', data),
  getMe: () => apiClient.get('/auth/me'),
  logout: () => apiClient.post('/auth/logout'),
  changePassword: (data: any) => apiClient.post('/auth/change-password', data),
  getSessions: () => apiClient.get('/auth/sessions'),
  revokeSession: (sessionId: number | string) => apiClient.delete(`/auth/sessions/${sessionId}`),

  // Attendance
  getAttendanceStatus: () => apiClient.get('/attendance/status'),
  clockIn: (data: { latitude?: number; longitude?: number; address?: string; note?: string; selfieUrl?: string }) =>
    apiClient.post('/attendance/clock-in', data),
  clockOut: (data: { latitude?: number; longitude?: number; address?: string; note?: string }) =>
    apiClient.post('/attendance/clock-out', data),
  getAttendanceHistory: (params?: { page?: number; limit?: number; startDate?: string; endDate?: string }) =>
    apiClient.get('/attendance/history', { params }),

  // Projects, Isolated Comments, Files & Realtime Group Chat
  getProjects: (params?: { status?: string; onlyMyProjects?: boolean }) =>
    apiClient.get('/projects', { params }),
  getProjectById: (id: number) => apiClient.get(`/projects/${id}`),
  getProjectComments: (id: number) => apiClient.get(`/projects/${id}/comments`),
  addProjectComment: (id: number, description: string, formData?: FormData) =>
    formData
      ? apiClient.post(`/projects/${id}/comments`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          transformRequest: (d) => d,
          timeout: 60000,
        })
      : apiClient.post(`/projects/${id}/comments`, { description }),
  editProjectComment: (projectId: number, commentId: number, description: string) =>
    apiClient.put(`/projects/${projectId}/comments/${commentId}`, { description }),
  getProjectFiles: (id: number) => apiClient.get(`/projects/${id}/files`),
  uploadProjectFile: (id: number, formData: FormData) =>
    apiClient.post(`/projects/${id}/files`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (d) => d,
      timeout: 60000,
    }),
  editProjectFile: (projectId: number, fileId: number, description: string) =>
    apiClient.put(`/projects/${projectId}/files/${fileId}`, { description }),
  deleteProjectFile: (projectId: number, fileId: number) =>
    apiClient.delete(`/projects/${projectId}/files/${fileId}`),
  deleteProjectComment: (projectId: number, commentId: number) =>
    apiClient.delete(`/projects/${projectId}/comments/${commentId}`),
  getProjectChat: (id: number) => apiClient.get(`/projects/${id}/chat`),
  sendProjectChat: (id: number, message: string, formData?: FormData) =>
    formData
      ? apiClient.post(`/projects/${id}/chat`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          transformRequest: (d) => d,
          timeout: 60000,
        })
      : apiClient.post(`/projects/${id}/chat`, { message }),
  editProjectChat: (projectId: number, messageId: number, message: string) =>
    apiClient.put(`/projects/${projectId}/chat/${messageId}`, { message }),
  deleteProjectChat: (projectId: number, messageId: number) =>
    apiClient.delete(`/projects/${projectId}/chat/${messageId}`),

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
  updateTask: (id: number, data: { title?: string; description?: string; deadline?: string | null }) =>
    apiClient.put(`/tasks/${id}`, data),
  deleteTask: (id: number) => apiClient.delete(`/tasks/${id}`),
  updateTaskStatus: (id: number, statusId: number) => apiClient.patch(`/tasks/${id}/status`, { statusId }),
  addTaskChecklist: (id: number, title: string) => apiClient.post(`/tasks/${id}/checklists`, { title }),
  toggleTaskChecklist: (checklistId: number) => apiClient.patch(`/tasks/checklists/${checklistId}/toggle`),
  editTaskChecklist: (checklistId: number, title: string) =>
    apiClient.put(`/tasks/checklists/${checklistId}`, { title }),
  deleteTaskChecklist: (checklistId: number) =>
    apiClient.delete(`/tasks/checklists/${checklistId}`),
  addTaskComment: (id: number, description: string, formData?: FormData) =>
    formData
      ? apiClient.post(`/tasks/${id}/comments`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          transformRequest: (d) => d,
          timeout: 60000,
        })
      : apiClient.post(`/tasks/${id}/comments`, { description }),
  editTaskComment: (taskId: number, commentId: number, description: string) =>
    apiClient.put(`/tasks/${taskId}/comments/${commentId}`, { description }),
  deleteTaskComment: (taskId: number, commentId: number) =>
    apiClient.delete(`/tasks/${taskId}/comments/${commentId}`),

  // Notifications
  getNotifications: (params?: { page?: number; limit?: number }) => apiClient.get('/notifications', { params }),
  markNotificationRead: (id: number) => apiClient.patch(`/notifications/${id}/read`),
  markAllNotificationsRead: () => apiClient.post('/notifications/mark-all-read'),

  // Files, Folders & Categories (PAAS App_folders & Google Drive)
  getFolders: (params?: { parentId?: number; context?: string; contextId?: number }) =>
    apiClient.get('/files/folders', { params }),
  createFolder: (data: {
    title: string;
    parentId?: number;
    parent_id?: number;
    context?: string;
    contextId?: number;
    projectId?: number;
    project_id?: number;
  }) =>
    apiClient.post('/files/folders', {
      ...data,
      parent_id: data.parent_id ?? data.parentId ?? 0,
      parentId: data.parentId ?? data.parent_id ?? 0,
      project_id: data.project_id ?? data.projectId ?? data.contextId,
    }),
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
      transformRequest: (data) => data,
      timeout: 60000,
    }),
  moveFile: (id: number, data: { folderId?: number | null; categoryId?: number | null }) =>
    apiClient.patch(`/files/${id}/move`, data),
  deleteFile: (id: number, type: 'project' | 'general') =>
    apiClient.delete(`/files/${id}`, { params: { type } }),
  checkFileDownload: (id: number, type: 'project' | 'general') =>
    apiClient.get(`/files/${id}/download`, { params: { type, check: 1 } }),

  // Google Workspace Integrations (Drive, Docs, Sheets, Meet, Calendar, OAuth2)
  getGoogleStatus: () => apiClient.get('/google/status'),
  getGoogleOAuthUrl: (
    service: 'drive' | 'docs' | 'sheets' | 'meet' | 'calendar',
    appRedirectUri?: string
  ) =>
    apiClient.get('/google/oauth/url', {
      params: appRedirectUri ? { service, app_redirect_uri: appRedirectUri } : { service },
    }),
  getGoogleDocs: () => apiClient.get('/google/docs'),
  createGoogleDoc: (data: { title: string; description?: string; clientId?: number; google_document_id?: string }) =>
    apiClient.post('/google/docs', data),
  updateGoogleDoc: (id: number, data: { title?: string; description?: string; google_document_id?: string }) =>
    apiClient.patch(`/google/docs/${id}`, data),
  getGoogleSheets: () => apiClient.get('/google/sheets'),
  createGoogleSheet: (data: { title: string; description?: string; clientId?: number; google_spreadsheet_id?: string }) =>
    apiClient.post('/google/sheets', data),
  updateGoogleSheet: (id: number, data: { title?: string; description?: string; google_spreadsheet_id?: string }) =>
    apiClient.patch(`/google/sheets/${id}`, data),
  getGoogleMeets: () => apiClient.get('/google/meets'),
  createGoogleMeet: (data: { title: string; description?: string; startTime: string; clientId?: number }) =>
    apiClient.post('/google/meets', data),

  // Workspace Modules (Announcements, Banners, Leaves, Events, Notes, Todos, Tickets)
  getBannersAndAnnouncements: () => apiClient.get('/workspace/announcements'),
  getLeaveTypes: () => apiClient.get('/workspace/leave-types'),
  getLeaves: (onlyMine?: boolean) => apiClient.get('/workspace/leaves', { params: { onlyMine } }),
  createLeave: (data: {
    leaveTypeId: number;
    startDate: string;
    endDate: string;
    reason: string;
  }) =>
    apiClient.post('/workspace/leaves', {
      leave_type_id: data.leaveTypeId,
      leaveTypeId: data.leaveTypeId,
      start_date: data.startDate,
      startDate: data.startDate,
      end_date: data.endDate,
      endDate: data.endDate,
      reason: data.reason,
    }),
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
  }) =>
    apiClient.post('/workspace/events', {
      title: data.title,
      description: data.description,
      start_date: data.startDate,
      startDate: data.startDate,
      end_date: data.endDate || data.startDate,
      endDate: data.endDate || data.startDate,
      start_time: data.startTime,
      end_time: data.endTime,
      location: data.location,
      color: data.color,
    }),
  getNotes: (projectId?: number) => apiClient.get('/workspace/notes', { params: { projectId } }),
  createNote: (data: { title: string; description?: string; projectId?: number; isPublic?: boolean }) =>
    apiClient.post('/workspace/notes', {
      title: data.title,
      description: data.description,
      project_id: data.projectId,
      is_public: data.isPublic,
    }),
  deleteNote: (id: number) => apiClient.delete(`/workspace/notes/${id}`),
  getTodos: () => apiClient.get('/workspace/todos'),
  createTodo: (data: { title: string; description?: string; startDate?: string }) =>
    apiClient.post('/workspace/todos', {
      title: data.title,
      description: data.description,
      start_date: data.startDate,
    }),
  toggleTodo: (id: number) => apiClient.patch(`/workspace/todos/${id}/toggle`),
  getDashboardSummary: () => apiClient.get('/workspace/dashboard-summary'),
  getTicketOptions: () => apiClient.get('/workspace/ticket-options'),
  getTicketTypes: () => apiClient.get('/workspace/ticket-types'),
  getTickets: (status?: string) =>
    apiClient.get('/workspace/tickets', { params: status ? { status } : undefined }),
  getTicketById: (id: number) => apiClient.get(`/workspace/tickets/${id}`),
  createTicket: (data: {
    title: string;
    description: string;
    ticketTypeId: number;
    clientId?: number;
    projectId?: number;
    assignedTo?: number;
    labels?: string;
  }) =>
    apiClient.post('/workspace/tickets', {
      title: data.title,
      description: data.description,
      ticket_type_id: data.ticketTypeId,
      ticketTypeId: data.ticketTypeId,
      client_id: data.clientId || 0,
      project_id: data.projectId || 0,
      assigned_to: data.assignedTo || 0,
      labels: data.labels || '',
    }),
  replyTicket: (id: number, description: string, isNote = false) =>
    apiClient.post(`/workspace/tickets/${id}/reply`, { description, is_note: isNote }),
  updateTicketStatus: (id: number, status: 'new' | 'open' | 'client_replied' | 'closed') =>
    apiClient.patch(`/workspace/tickets/${id}/status`, { status }),

  // Platform Settings & Admin Secrets
  getPlatformSettings: () => apiClient.get('/settings/platform'),
  getAdminSecrets: () => apiClient.get('/settings/admin-secrets'),
  updatePlatformSettings: (data: Record<string, any>) => apiClient.put('/settings/platform', data),
  updateUploadDocPath: (upload_doc_path: string) =>
    apiClient.put('/settings/upload-path', { upload_doc_path }),
  uploadLogo: (formData: FormData) =>
    apiClient.post('/settings/upload-logo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (data) => data,
      timeout: 60000,
    }),
  uploadSigninBackground: (formData: FormData) =>
    apiClient.post('/settings/upload-background', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (data) => data,
      timeout: 60000,
    }),

  // Personal Direct Messages (1-on-1 synced with PAAS permana_messages)
  getDirectConversations: (limit = 40) =>
    apiClient.get('/messages', { params: { limit } }),
  getDirectUnreadCount: () => apiClient.get('/messages/unread-count'),
  getDirectRecipients: (search?: string) =>
    apiClient.get('/messages/recipients', { params: search ? { search } : undefined }),
  getDirectOnlineUsers: () => apiClient.get('/messages/online-users'),
  getDirectThread: (threadId: number, limit = 80) =>
    apiClient.get(`/messages/${threadId}`, { params: { limit } }),
  sendDirectMessage: (formData: FormData) =>
    apiClient.post('/messages', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (data) => data,
      timeout: 60000,
    }),
  replyDirectMessage: (threadId: number, formData: FormData) =>
    apiClient.post(`/messages/${threadId}/reply`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      transformRequest: (data) => data,
      timeout: 60000,
    }),
  markDirectThreadRead: (threadId: number) =>
    apiClient.patch(`/messages/${threadId}/read`),

  // ===== IDD / NAPINDO Executive Dashboard, Agenda Decisions, Progress % & User/Role Management =====
  getExecutiveDashboard: () => apiClient.get('/idd/executive-dashboard'),
  getAgendaDecisions: (limit = 30) =>
    apiClient.get('/idd/agenda-decisions', { params: { limit } }),
  createAgendaDecision: (payload: {
    agenda_date: string;
    title: string;
    agenda_summary?: string;
    decision_text: string;
    client_id?: number;
    project_id?: number;
    status?: 'open' | 'in_progress' | 'decided' | 'completed';
  }) => apiClient.post('/idd/agenda-decisions', payload),
  deleteAgendaDecision: (id: number) =>
    apiClient.delete(`/idd/agenda-decisions/${id}`),
  updateTaskProgress: (taskId: number, progress_percent: number) =>
    apiClient.patch(`/idd/tasks/${taskId}/progress`, { progress_percent }),
  getIddRoles: () => apiClient.get('/idd/roles'),
  createIddRole: (title: string) => apiClient.post('/idd/roles', { title }),
  getIddUsers: (search?: string) =>
    apiClient.get('/idd/users', { params: search ? { search } : undefined }),
  createIddUser: (payload: {
    first_name: string;
    last_name?: string;
    email: string;
    password: string;
    role_id: number;
    client_id?: number;
    job_title?: string;
  }) => apiClient.post('/idd/users', payload),
  updateIddUserRole: (
    userId: number,
    payload: { role_id: number; client_id?: number; job_title?: string }
  ) => apiClient.patch(`/idd/users/${userId}/role`, payload),
  getKabagVisibility: () => apiClient.get('/idd/kabag-visibility'),
  addKabagVisibility: (viewer_user_id: number, target_project_id: number) =>
    apiClient.post('/idd/kabag-visibility', { viewer_user_id, target_project_id }),
  removeKabagVisibility: (id: number) =>
    apiClient.delete(`/idd/kabag-visibility/${id}`),

  // Clients / Bidang (with is_assigned priority & can_edit RBAC)
  getClients: () => apiClient.get('/clients'),
  getClientById: (id: number) => apiClient.get(`/clients/${id}`),
};

export default api;
