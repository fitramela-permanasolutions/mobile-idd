export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  user_type: 'staff' | 'client' | 'lead';
  is_admin: boolean;
  job_title: string;
  role_title?: string;
  image?: string | null;
  phone?: string | null;
  address?: string | null;
  language?: string;
  created_at?: string;
}

export interface AttendanceStatus {
  isClockedIn: boolean;
  activeAttendance: {
    id: number;
    inTime: string;
    note?: string;
    elapsedMinutes: number;
    elapsedFormatted: string;
  } | null;
  lastAttendance?: {
    id: number;
    in_time: string;
    out_time?: string;
    note?: string;
  } | null;
}

export interface AttendanceItem {
  id: number;
  status: 'incomplete' | 'pending' | 'approved' | 'rejected' | 'deleted';
  in_time: string;
  out_time?: string | null;
  note?: string | null;
  durationMinutes?: number;
  durationFormatted?: string;
}

export interface Project {
  id: number;
  title: string;
  description?: string | null;
  project_type: string;
  start_date?: string | null;
  deadline?: string | null;
  status: 'open' | 'completed' | 'hold' | 'canceled';
  status_id: number;
  client_name: string;
  total_tasks: number;
  completed_tasks: number;
  progress: number;
  price?: number;
  members?: Array<{
    id: number;
    user_id: number;
    name: string;
    job_title?: string;
    avatar?: string | null;
  }>;
}

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  project_id: number;
  project_title: string;
  assigned_to: number;
  assigned_to_name: string;
  assigned_to_avatar?: string | null;
  deadline?: string | null;
  start_date?: string | null;
  points: number;
  status: 'to_do' | 'in_progress' | 'done';
  status_id: number;
  status_title: string;
  status_color: string;
  priority_title: string;
  priority_color: string;
  labels?: string | null;
}

export interface TaskStatus {
  id: number;
  title: string;
  key_name: string;
  color: string;
  sort: number;
}

export interface NotificationItem {
  id: number;
  event: string;
  description: string;
  created_at: string;
  is_read: boolean;
  project_id?: number | null;
  project_title?: string | null;
  task_id?: number | null;
  task_title?: string | null;
  creator: {
    id: number;
    name: string;
    avatar?: string | null;
  };
}

export interface DocumentFile {
  id: number;
  file_name: string;
  original_name: string;
  file_id?: string | null;
  service_type?: 'google' | 'local';
  is_image?: boolean;
  preview_url?: string | null;
  download_url?: string | null;
  description?: string | null;
  file_size: number;
  file_size_formatted: string;
  created_at: string;
  project_id?: number | null;
  project_title?: string | null;
  uploaded_by_name: string;
  type: 'project' | 'general';
}

// Navigation Param Lists
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  ProjectDetail: { projectId: number; title: string };
  TaskDetail: { taskId: number };
  AttendanceHistory: undefined;
  Notifications: undefined;
  Profile: undefined;
};

export type BottomTabParamList = {
  Dashboard: undefined;
  ClockIn: undefined;
  Projects: undefined;
  Tasks: undefined;
  Files: undefined;
  Settings: undefined;
};
