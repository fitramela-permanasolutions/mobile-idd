import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';

export interface ThemePaletteItem {
  code: string;
  hex: string;
  name: string;
}

export interface PlatformSettings {
  app_title: string;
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
  timezone: string;
  date_format: string;
  time_format: string;
  currency_symbol: string;
  accepted_file_formats: string;
  google_drive_enabled: boolean;
  theme_palette: ThemePaletteItem[];
}

interface PlatformState {
  settings: PlatformSettings;
  isLoading: boolean;
  fetchPlatformSettings: () => Promise<void>;
  updateThemeColor: (colorCode: string, hexColor: string) => Promise<void>;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  app_title: 'Indodefence ( IDD )',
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
  timezone: 'Asia/Jakarta',
  date_format: 'd-m-Y',
  time_format: '24_hours',
  currency_symbol: 'Rp. ',
  accepted_file_formats: 'jpg,jpeg,png,pdf,doc,docx,xlsx,zip',
  google_drive_enabled: true,
  theme_palette: [
    { code: 'F2F2F2', hex: '#00628d', name: 'Default (Indodefence Blue)' },
    { code: '2471a3', hex: '#2471a3', name: 'Ocean Blue' },
    { code: '2e86c1', hex: '#2e86c1', name: 'Sky Blue' },
    { code: '5d78ff', hex: '#5d78ff', name: 'Royal Indigo' },
    { code: '17a589', hex: '#17a589', name: 'Emerald Teal' },
    { code: '83c340', hex: '#83c340', name: 'Fresh Green' },
    { code: 'd68910', hex: '#d68910', name: 'Amber Gold' },
    { code: 'a93226', hex: '#a93226', name: 'Crimson Red' },
    { code: '884ea0', hex: '#884ea0', name: 'Amethyst Purple' },
    { code: '2e4053', hex: '#2e4053', name: 'Midnight Slate' },
  ],
};

const STORAGE_KEY = 'platform_settings_cache';

export const usePlatformStore = create<PlatformState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  isLoading: false,

  fetchPlatformSettings: async () => {
    set({ isLoading: true });
    try {
      // Load cached first if available
      const cached = await AsyncStorage.getItem(STORAGE_KEY);
      if (cached) {
        try {
          set({ settings: { ...DEFAULT_SETTINGS, ...JSON.parse(cached) } });
        } catch {
          // ignore
        }
      }

      const res: any = await api.getPlatformSettings();
      if (res?.data) {
        const merged = { ...DEFAULT_SETTINGS, ...res.data };
        set({ settings: merged, isLoading: false });
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
        return;
      }
    } catch {
      // Keep cached/default settings if offline
    }
    set({ isLoading: false });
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
}));
