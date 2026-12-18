import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, getCurrentBaseUrl } from '../api/client';

export interface ThemePaletteItem {
  code: string;
  hex: string;
  name: string;
}

export interface PlatformModules {
  attendance: boolean;
  leave: boolean;
  event: boolean;
  todo: boolean;
  note: boolean;
  announcement: boolean;
  file_manager: boolean;
  project_timesheet: boolean;
  ticket: boolean;
  timeline: boolean;
  message: boolean;
  expense: boolean;
  invoice: boolean;
}

export interface PlatformSettings {
  app_title: string;
  web_app_url: string;
  show_web_portal_url: boolean;
  prevent_screenshot: boolean;
  cloudflare_enabled: boolean;
  cloudflare_turnstile_site_key: string;
  allow_rooted_device: boolean;
  mobile_session_timeout_hours: number;
  project_terminology: 'project' | 'department' | 'bidang';
  enable_push_notification: boolean;
  enable_chat_via_pusher: boolean;
  pusher_key: string;
  pusher_cluster: string;
  max_upload_size: number;
  show_todo: boolean;
  show_kanban: boolean;
  show_attendance: boolean;
  enable_google_login: boolean;
  enable_personal_chat: boolean;
  enable_voice_note: boolean;
  enable_biometric_login: boolean;
  google_oauth_client_id: string;
  footer_copyright_text: string;
  default_theme_color: string;
  pwa_theme_color: string;
  primary_color: string;
  site_logo_url: string | null;
  favicon_url: string | null;
  signin_background_url: string | null;
  show_background_image_in_signin_page: boolean;
  show_logo_in_signin_page: boolean;
  show_theme_color_changer: boolean;
  upload_doc_path: string;
  timezone: string;
  date_format: string;
  time_format: string;
  currency_symbol: string;
  accepted_file_formats: string;
  google_drive_enabled: boolean;
  google_docs_enabled: boolean;
  google_sheets_enabled: boolean;
  google_meet_enabled: boolean;
  google_calendar_enabled: boolean;
  modules: PlatformModules;
  active_plugins: string[];
  auto_attendance: {
    auto_clock_in_on_signin: boolean;
    auto_clock_out_on_signout: boolean;
  };
  show_in_kanban: string[];
  show_the_status_checkbox_in_tasks_list: boolean;
  show_time_with_task_start_date_and_deadline: boolean;
  project_tab_order: string[];
  rows_per_page: number;
  theme_palette: ThemePaletteItem[];
}

interface PlatformState {
  settings: PlatformSettings;
  isLoading: boolean;
  isHydrated: boolean;
  hydrateCachedSettings: () => Promise<void>;
  fetchPlatformSettings: () => Promise<void>;
  updateThemeColor: (colorCode: string, hexColor: string) => Promise<void>;
  setPlatformSettings: (nextSettings: Partial<PlatformSettings>) => Promise<void>;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  app_title: 'Indodefence ( IDD )',
  web_app_url: 'https://indodefence.net',
  show_web_portal_url: true,
  prevent_screenshot: false,
  cloudflare_enabled: false,
  cloudflare_turnstile_site_key: '',
  allow_rooted_device: true,
  mobile_session_timeout_hours: 168,
  project_terminology: 'project',
  enable_push_notification: false,
  enable_chat_via_pusher: true,
  pusher_key: '',
  pusher_cluster: 'ap1',
  max_upload_size: 25,
  show_todo: true,
  show_kanban: true,
  show_attendance: true,
  enable_google_login: true,
  enable_personal_chat: false,
  enable_voice_note: false,
  enable_biometric_login: false,
  google_oauth_client_id: '',
  footer_copyright_text: 'Medianusa Permana',
  default_theme_color: 'F2F2F2',
  pwa_theme_color: '#00628d',
  primary_color: '#00628d',
  site_logo_url: 'https://drive.google.com/thumbnail?id=1O7yS9oWdNZbgUv1w71nRfiNJy4_Kl7Xh&sz=s700',
  favicon_url: 'https://drive.google.com/thumbnail?id=1wDk0fq2aHwd5ZAqkJ13yKMzYjVDgoC_e&sz=s700',
  signin_background_url: 'https://drive.google.com/thumbnail?id=1aj_eQLg66h8iZnUIeAZ8ygJPypOV98El&sz=s0',
  show_background_image_in_signin_page: true,
  show_logo_in_signin_page: true,
  show_theme_color_changer: true,
  upload_doc_path: '../paas/files',
  timezone: 'Asia/Jakarta',
  date_format: 'd-m-Y',
  time_format: '24_hours',
  currency_symbol: 'Rp. ',
  accepted_file_formats: 'jpg,jpeg,png,pdf,doc,docx,xlsx,zip',
  google_drive_enabled: true,
  google_docs_enabled: true,
  google_sheets_enabled: true,
  google_meet_enabled: true,
  google_calendar_enabled: true,
  modules: {
    attendance: true,
    leave: true,
    event: true,
    todo: true,
    note: true,
    announcement: true,
    file_manager: true,
    project_timesheet: true,
    ticket: true,
    timeline: true,
    message: false,
    expense: false,
    invoice: false,
  },
  active_plugins: [
    'Google_Docs_Integration',
    'Google_Sheets_Integration',
    'Google_Meet_Integration',
    'Auto_Attendance',
    'Banner_Manager',
  ],
  auto_attendance: {
    auto_clock_in_on_signin: false,
    auto_clock_out_on_signout: false,
  },
  show_in_kanban: ['start_date', 'deadline'],
  show_the_status_checkbox_in_tasks_list: true,
  show_time_with_task_start_date_and_deadline: true,
  project_tab_order: ['overview', 'tasks_list', 'tasks_kanban', 'milestones', 'files', 'notes', 'timesheets'],
  rows_per_page: 25,
  theme_palette: [
    { code: 'F2F2F2', hex: '#00628d', name: 'Default (Indodefence Blue)' },
    { code: '1d2632', hex: '#1d2632', name: 'Dark Slate' },
    { code: '2471a3', hex: '#2471a3', name: 'Ocean Blue' },
    { code: '2e86c1', hex: '#2e86c1', name: 'Sky Blue' },
    { code: '5d78ff', hex: '#5d78ff', name: 'Royal Indigo' },
    { code: '17a589', hex: '#17a589', name: 'Emerald Teal' },
    { code: '4a9d27', hex: '#4a9d27', name: 'Forest Green' },
    { code: '83c340', hex: '#83c340', name: 'Fresh Lime Green' },
    { code: 'd68910', hex: '#d68910', name: 'Amber Gold' },
    { code: 'e67e22', hex: '#e67e22', name: 'Sunset Orange' },
    { code: 'f1c40f', hex: '#f1c40f', name: 'Golden Yellow' },
    { code: 'a93226', hex: '#a93226', name: 'Crimson Red' },
    { code: 'e74c3c', hex: '#e74c3c', name: 'Coral Red' },
    { code: 'd83672', hex: '#d83672', name: 'Magenta Rose' },
    { code: '884ea0', hex: '#884ea0', name: 'Amethyst Purple' },
    { code: '2e4053', hex: '#2e4053', name: 'Midnight Navy' },
    { code: '5f6a6a', hex: '#5f6a6a', name: 'Cool Graphite' },
    { code: '839192', hex: '#839192', name: 'Silver Slate' },
  ],
};

const STORAGE_KEY = 'platform_settings_cache';

async function normalizeMediaUrls(
  raw: Partial<PlatformSettings>
): Promise<Partial<PlatformSettings>> {
  const baseApi = await getCurrentBaseUrl();
  const serverRoot = baseApi.replace(/\/api\/v\d+\/?$/i, '');

  const resolveUrl = (url: string | null | undefined): string | null | undefined => {
    if (!url || typeof url !== 'string') return url;
    if (/^https?:\/\//i.test(url)) {
      // Defense-in-depth for iOS ATS: upgrade http:// to https:// when serverRoot uses https://
      if (serverRoot.startsWith('https://') && url.startsWith('http://')) {
        const rootHost = serverRoot.replace(/^https:\/\//i, '').split('/')[0];
        if (rootHost && url.startsWith(`http://${rootHost}/`)) {
          return url.replace(/^http:\/\//i, 'https://');
        }
      }
      return url;
    }
    const cleanPath = url.startsWith('/') ? url : `/${url}`;
    return `${serverRoot}${cleanPath}`;
  };

  return {
    ...raw,
    site_logo_url: resolveUrl(raw.site_logo_url) ?? null,
    favicon_url: resolveUrl(raw.favicon_url) ?? null,
    signin_background_url: resolveUrl(raw.signin_background_url) ?? null,
  };
}

export function getProjectLabels(settings?: Partial<PlatformSettings> | null) {
  const mode = settings?.project_terminology;
  if (mode === 'bidang') {
    // Opsi 1 (Struktur Resmi IDD / NAPINDO):
    // Client = Bidang (Kabid 1-9), Project = Bagian (Kabag), Task = Tugas (%)
    return {
      clientSingular: 'Bidang',
      clientPlural: 'Bidang',
      singular: 'Bagian',
      plural: 'Bagian',
      lower: 'bagian',
      taskSingular: 'Tugas',
      taskPlural: 'Tugas',
      taskLower: 'tugas',
    };
  }
  const isDept = mode === 'department';
  return {
    clientSingular: 'Client',
    clientPlural: 'Clients',
    singular: isDept ? 'Departemen' : 'Project',
    plural: isDept ? 'Departemen' : 'Projects',
    lower: isDept ? 'departemen' : 'project',
    taskSingular: 'Tugas',
    taskPlural: 'Tugas',
    taskLower: 'tugas',
  };
}

export const usePlatformStore = create<PlatformState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoading: false,
  isHydrated: false,

  hydrateCachedSettings: async () => {
    try {
      const cached = await AsyncStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        const normalized = await normalizeMediaUrls(parsed);
        set({ settings: { ...DEFAULT_SETTINGS, ...normalized }, isHydrated: true });
        return;
      }
    } catch {
      // ignore cache parse errors
    }
    set({ isHydrated: true });
  },

  fetchPlatformSettings: async () => {
    set({ isLoading: true });
    try {
      if (!get().isHydrated) {
        await get().hydrateCachedSettings();
      }

      const res: any = await api.getPlatformSettings();
      if (res?.data) {
        const normalized = await normalizeMediaUrls(res.data);
        const merged = {
          ...DEFAULT_SETTINGS,
          ...normalized,
          // Strictly require explicit true from backend so older backends keep Personal Chat, Voice Note & Biometric safely hidden
          enable_personal_chat: res.data.enable_personal_chat === true,
          enable_voice_note: res.data.enable_voice_note === true,
          enable_biometric_login: res.data.enable_biometric_login === true,
        };
        set({ settings: merged, isLoading: false, isHydrated: true });
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        return;
      }
    } catch {
      // Keep cached/default settings if offline
    }
    set({ isLoading: false, isHydrated: true });
  },

  updateThemeColor: async (colorCode: string, hexColor: string) => {
    const current = get().settings;
    const optimistic: PlatformSettings = {
      ...current,
      default_theme_color: colorCode,
      primary_color: hexColor,
    };
    set({ settings: optimistic });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(optimistic));

    try {
      const res: any = await api.updatePlatformSettings({
        default_theme_color: colorCode,
        pwa_theme_color: hexColor,
      });
      if (res?.data) {
        const updated = { ...DEFAULT_SETTINGS, ...res.data };
        set({ settings: updated });
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      }
    } catch {
      // Optimistic local state remains active
    }
  },

  setPlatformSettings: async (nextSettings: Partial<PlatformSettings>) => {
    const normalized = await normalizeMediaUrls(nextSettings);
    const updated = { ...get().settings, ...normalized };
    set({ settings: updated });
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  },
}));
