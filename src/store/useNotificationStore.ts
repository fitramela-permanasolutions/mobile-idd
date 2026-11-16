import { create } from 'zustand';
import { api } from '../api/client';
import { NotificationItem } from '../types/index';

interface NotificationState {
  notifications: NotificationItem[];
  unreadCount: number;
  isLoading: boolean;
  latestToast: NotificationItem | null;
  lastSeenId: number;
  hasInitialized: boolean;
  fetchNotifications: (silent?: boolean) => Promise<void>;
  markAsRead: (id: number) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissToast: () => void;
  reset: () => void;
}

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  unreadCount: 0,
  isLoading: false,
  latestToast: null,
  lastSeenId: 0,
  hasInitialized: false,

  fetchNotifications: async (silent = true) => {
    if (!silent) set({ isLoading: true });
    try {
      const response: any = await api.getNotifications({ limit: 50 });
      if (response?.data) {
        const list: NotificationItem[] = response.data.notifications || [];
        const unread = Number(response.data.unread_count || 0);
        const maxId = list.length > 0 ? Math.max(...list.map((n) => n.id)) : 0;

        const { hasInitialized, lastSeenId } = get();
        let nextToast = get().latestToast;

        if (hasInitialized && maxId > lastSeenId) {
          const newestUnread = list.find((n) => !n.is_read && n.id > lastSeenId);
          if (newestUnread) {
            nextToast = newestUnread;
          }
        }

        set({
          notifications: list,
          unreadCount: unread,
          lastSeenId: Math.max(lastSeenId, maxId),
          hasInitialized: true,
          latestToast: nextToast,
          isLoading: false,
        });
        return;
      }
    } catch {
      // keep existing state silently during background polling
    }
    set({ isLoading: false });
  },

  markAsRead: async (id: number) => {
    const prev = get().notifications;
    const target = prev.find((n) => n.id === id);
    const wasUnread = target && !target.is_read;

    set({
      notifications: prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
      unreadCount: wasUnread ? Math.max(0, get().unreadCount - 1) : get().unreadCount,
      latestToast: get().latestToast?.id === id ? null : get().latestToast,
    });

    try {
      await api.markNotificationRead(id);
    } catch {
      // ignore network failure
    }
  },

  markAllAsRead: async () => {
    set({
      notifications: get().notifications.map((n) => ({ ...n, is_read: true })),
      unreadCount: 0,
      latestToast: null,
    });

    try {
      await api.markAllNotificationsRead();
    } catch {
      // ignore
    }
  },

  dismissToast: () => set({ latestToast: null }),

  reset: () =>
    set({
      notifications: [],
      unreadCount: 0,
      isLoading: false,
      latestToast: null,
      lastSeenId: 0,
      hasInitialized: false,
    }),
}));
