export interface User {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  user_type: 'staff' | 'client' | 'lead';
  is_admin: boolean;
  role_id?: number;
  role_title?: string;
  role?: string;
  client_id?: number;
  job_title: string;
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

export interface ProjectMilestone {
  id: number;
  title: string;
  description?: string | null;
  due_date: string;
}

export interface ProjectNote {
  id: number;
  title: string;
  description?: string | null;
  created_at: string;
  labels?: string | null;
  author_name: string;
}

export interface ProjectFolder {
  id: number;
  title: string;
  parent_id: number;
  created_at: string;
}

export interface ProjectTimesheet {
  id: number;
  start_time: string;
  end_time: string;
  hours: number;
  note?: string | null;
  status: string;
  task_id?: number | null;
  task_title?: string | null;
  user_name: string;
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
  status_title?: string;
  client_id?: number;
  client_name: string;
  created_by?: number;
  total_tasks: number;
  completed_tasks: number;
  progress: number;
  is_assigned?: boolean;
  can_edit?: boolean;
  price?: number;
  members?: Array<{
    id: number;
    user_id: number;
    name: string;
    job_title?: string;
    avatar?: string | null;
  }>;
  milestones?: ProjectMilestone[];
  notes?: ProjectNote[];
  folders?: ProjectFolder[];
  timesheets?: ProjectTimesheet[];
}

export interface ChecklistItem {
  id: number;
  title: string;
  is_checked: boolean;
  sort: number;
}

export interface TaskComment {
  id: number;
  description: string;
  created_at: string;
  created_by: number;
  author_name: string;
  author_avatar?: string | null;
  files?: string | null;
}

export interface Task {
  id: number;
  title: string;
  description?: string | null;
  project_id: number;
  project_title: string;
  milestone_id?: number | null;
  milestone_title?: string | null;
  assigned_to: number;
  assigned_to_name: string;
  assigned_to_avatar?: string | null;
  collaborators?: string | null;
  deadline?: string | null;
  start_date?: string | null;
  points: number;
  progress_percent?: number;
  status: 'to_do' | 'in_progress' | 'done';
  status_id: number;
  status_title: string;
  status_color: string;
  priority_id?: number;
  priority_title: string;
  priority_color: string;
  priority_icon?: string;
  labels?: string | null;
  checklists?: ChecklistItem[];
  checklist_completed?: number;
  checklist_total?: number;
  comments?: TaskComment[];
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

export interface FolderItem {
  id: number;
  title: string;
  folder_id: string;
  parent_id: number;
  context: 'file_manager' | 'client' | 'project';
  context_id: number;
  created_by: number;
  creator_name: string;
  created_at: string;
  is_starred: boolean;
  subfolder_count: number;
  file_count: number;
}

export interface FileCategory {
  id: number;
  name: string;
  type: string;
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
  folder_id?: number | null;
  folder_title?: string | null;
  category_id?: number | null;
  category_name?: string | null;
  uploaded_by_name: string;
  type: 'project' | 'general';
}

export interface GoogleDocItem {
  id: number;
  title: string;
  description?: string | null;
  google_doc_id?: string | null;
  url?: string | null;
  open_url?: string | null;
  embed_url?: string | null;
  created_by: number;
  creator_name: string;
  client_id: number;
  project_id?: number;
}

export interface GoogleSheetItem {
  id: number;
  title: string;
  description?: string | null;
  google_sheet_id?: string | null;
  url?: string | null;
  open_url?: string | null;
  embed_url?: string | null;
  created_by: number;
  creator_name: string;
  client_id: number;
  project_id?: number;
}

export interface GoogleMeetItem {
  id: number;
  title: string;
  description?: string | null;
  start_time: string;
  join_url: string;
  created_by: number;
  creator_name: string;
  client_id: number;
}

export interface LeaveItem {
  id: number;
  leave_type_id: number;
  leave_type_title: string;
  leave_type_color: string;
  start_date: string;
  end_date: string;
  total_days: number;
  total_hours: number;
  status: 'pending' | 'approved' | 'rejected' | 'canceled';
  reason: string;
  applicant_id: number;
  applicant_name: string;
  created_at: string;
}

export interface CalendarEvent {
  id: number;
  title: string;
  description: string;
  start_date: string;
  end_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  location?: string | null;
  color: string;
  type: string;
  creator_name: string;
}

export interface NoteItem {
  id: number;
  title: string;
  description: string;
  created_at: string;
  project_id: number;
  is_public: boolean;
}

export interface TodoItem {
  id: number;
  title: string;
  description: string;
  status: 'to_do' | 'done';
  start_date?: string | null;
  created_at: string;
}

export interface TicketItem {
  id: number;
  title: string;
  status: 'new' | 'open' | 'client_replied' | 'closed';
  created_at: string;
  last_activity_at: string;
  ticket_type_id: number;
  ticket_type_title: string;
  client_id?: number;
  client_name: string;
  project_id?: number;
  project_title?: string | null;
  assigned_to?: number;
  assigned_to_name: string;
}

export type ChatDisplayMode = 'bubble' | 'tab';

export interface DirectMessageAttachment {
  file_name: string;
  original_name: string;
  file_size: number;
  file_id?: string | null;
  service_type?: 'google' | 'local';
  is_image: boolean;
  is_audio?: boolean;
  url: string;
  thumbnail_url: string;
  download_url: string;
}

export interface DirectRecipient {
  id: number;
  name: string;
  email?: string;
  job_title?: string;
  user_type?: string;
  avatar?: string | null;
  is_online?: boolean;
  last_online?: string | null;
}

export interface DirectConversation {
  thread_id: number;
  subject: string;
  last_message: string;
  last_message_at: string | null;
  last_from_user_id: number;
  unread_count: number;
  has_attachments: boolean;
  other_user: DirectRecipient;
}

export interface DirectMessageItem {
  id: number;
  thread_id: number;
  from_user_id: number;
  to_user_id: number;
  sender_name: string;
  sender_avatar?: string | null;
  subject?: string;
  message: string;
  status: 'unread' | 'read';
  is_mine: boolean;
  attachments: DirectMessageAttachment[];
  created_at: string | null;
}

// IDD / NAPINDO Executive Dashboard, Agenda Decisions & User/Role Management
export interface IddKpiCardItem {
  id: number;
  period_year: number;
  title: string;
  value_display: string;
  subtitle: string;
}

export interface IddTargetIndicatorItem {
  id: number;
  indicator_name: string;
  baseline_year: number;
  baseline_value: string;
  target_year: number;
  target_value: string;
  actual_value: string;
}

export interface AgendaDecisionItem {
  id: number;
  agenda_date: string | null;
  title: string;
  agenda_summary?: string;
  decision_text: string;
  urgency_level?: '24_hours' | '7_days' | 'escalation';
  pic_label?: string | null;
  due_date?: string | null;
  client_id: number;
  bidang_name: string | null;
  project_id?: number;
  status: 'open' | 'in_progress' | 'decided' | 'completed';
  created_by: number;
  creator_name: string;
  created_at: string | null;
}

export interface BidangSummaryItem {
  id: number;
  name: string;
  owner_name?: string | null;
  total_bagian: number;
  total_tasks: number;
  completed_tasks: number;
  in_progress_tasks?: number;
  overdue_tasks?: number;
  done_percent?: number;
  in_progress_percent?: number;
  overdue_percent?: number;
  progress_percent: number;
  is_own_bidang: boolean;
  bagian_list: Array<{
    id: number;
    title: string;
    total_tasks: number;
    completed_tasks: number;
    progress_percent: number;
  }>;
}

export interface ExecutiveDashboardData {
  role_category: string;
  can_drill_down: boolean;
  can_manage_agenda: boolean;
  baseline_year?: number;
  target_year?: number;
  kpi_cards?: IddKpiCardItem[];
  target_indicators?: IddTargetIndicatorItem[];
  highest_overdue_bidang?: { name: string; overdue_percent: number } | null;
  overall: {
    total_bidang: number;
    total_bagian: number;
    total_tasks: number;
    completed_tasks: number;
    progress_percent: number;
  };
  bidang_summary: BidangSummaryItem[];
  agenda_decisions: AgendaDecisionItem[];
}

export interface IddRoleItem {
  id: number;
  title: string;
  user_count: number;
}

export interface IddUserItem {
  id: number;
  first_name: string;
  last_name: string;
  name: string;
  email: string;
  user_type: string;
  is_admin: boolean;
  role_id: number;
  role_title: string;
  client_id: number;
  job_title: string;
  status: string;
  avatar: string | null;
}

export interface KabagVisibilityItem {
  id: number;
  viewer_user_id: number;
  viewer_name: string;
  target_project_id: number;
  target_project_title: string;
  can_edit?: boolean;
}

export interface ClientItem {
  id: number;
  name: string;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  website?: string | null;
  owner_id: number;
  owner_name?: string | null;
  owner_avatar?: string | null;
  total_projects: number;
  open_projects?: number;
  total_tasks: number;
  completed_tasks: number;
  progress: number;
  is_assigned: boolean;
  can_edit: boolean;
}

export interface ClientDetail extends ClientItem {
  projects: Array<{
    id: number;
    title: string;
    status: string;
    status_title: string;
    start_date?: string | null;
    deadline?: string | null;
    total_tasks: number;
    completed_tasks: number;
    progress: number;
    is_assigned: boolean;
    can_edit: boolean;
  }>;
}

// Navigation Param Lists
export type RootStackParamList = {
  Auth: undefined;
  Main: undefined;
  ClientDetail: { clientId: number; title: string };
  ProjectDetail: { projectId: number; title: string };
  TaskDetail: { taskId: number };
  AttendanceHistory: undefined;
  Notifications: undefined;
  Profile: undefined;
  WorkspaceHub: { initialTab?: 'google' | 'leaves' | 'events' | 'notes' | 'tickets' } | undefined;
  MessagesList: undefined;
  DirectChat: {
    threadId?: number;
    otherUserId?: number;
    otherUserName: string;
    otherUserAvatar?: string | null;
    otherUserOnline?: boolean;
  };
  UserRoleManagement: undefined;
};

export type BottomTabParamList = {
  Dashboard: undefined;
  ClockIn: undefined;
  Clients: undefined;
  Projects: undefined;
  Tasks: undefined;
  Messages: undefined;
  Files: undefined;
  Settings: undefined;
};
