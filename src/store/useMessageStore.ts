import { create } from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';
import { ChatDisplayMode, DirectConversation, NotificationItem } from '../types/index';
import { showLocalSystemNotification } from '../utils/systemNotifications';
import { playNotificationSound } from '../utils/sound';

const DISPLAY_MODE_STORAGE_KEY = 'personal_chat_display_mode_v1';

interface MessageState {
  conversations: DirectConversation[];
  totalUnread: number;
  isLoading: boolean;
  isBackendAvailable: boolean;
  activeThreadId: number | null;
  chatDisplayMode: ChatDisplayMode;
  hasHydratedMode: boolean;
  lastKnownMaxTimestamp: number;
  hasInitialized: boolean;
  hydrateDisplayMode: () => Promise<void>;
  setChatDisplayMode: (mode: ChatDisplayMode) => Promise<void>;
  setActiveThreadId: (threadId: number | null) => void;
  fetchConversations: (silent?: boolean) => Promise<void>;
  markThreadReadLocal: (threadId: number) => void;
  handleIncomingPusherDirectMessage: (data: any) => void;
  reset: () => void;
}

export const useMessageStore = create<MessageState>((set, get) => ({
  conversations: [],
  totalUnread: 0,
  isLoading: false,
  isBackendAvailable: true,
  activeThreadId: null,
  chatDisplayMode: 'bubble',
  hasHydratedMode: false,
  lastKnownMaxTimestamp: 0,
  hasInitialized: false,

  hydrateDisplayMode: async () => {
    try {
      const saved = await AsyncStorage.getItem(DISPLAY_MODE_STORAGE_KEY);
      if (saved === 'tab' || saved === 'bubble') {
        set({ chatDisplayMode: saved, hasHydratedMode: true });
        return;
      }
    } catch {
      // ignore storage error
    }
    set({ hasHydratedMode: true });
  },

  setChatDisplayMode: async (mode: ChatDisplayMode) => {
    set({ chatDisplayMode: mode });
    try {
      await AsyncStorage.setItem(DISPLAY_MODE_STORAGE_KEY, mode);
    } catch {
      // ignore storage error
    }
  },

  setActiveThreadId: (threadId: number | null) => {
    set({ activeThreadId: threadId });
  },

  fetchConversations: async (silent = true) => {
    if (!get().isBackendAvailable) return;
    if (!silent) set({ isLoading: true });
    try {
      const res: any = await api.getDirectConversations(40);
      if (res?.data) {
        const list: DirectConversation[] = Array.isArray(res.data.conversations)
          ? res.data.conversations
          : [];
        const totalUnread = Number(res.data.total_unread || 0);
        const maxTs = list.reduce((acc, c) => {
          const ts = c.last_message_at ? new Date(c.last_message_at).getTime() : 0;
          return ts > acc ? ts : acc;
        }, 0);

        const { hasInitialized, lastKnownMaxTimestamp, activeThreadId } = get();
        if (hasInitialized && maxTs > lastKnownMaxTimestamp) {
          const newlyUnread = list.filter((c) => {
            const ts = c.last_message_at ? new Date(c.last_message_at).getTime() : 0;
            return (
              c.unread_count > 0 &&
              ts > lastKnownMaxTimestamp &&
              c.thread_id !== activeThreadId
            );
          });
          if (newlyUnread.length > 0) {
            playNotificationSound().catch(() => {});
            newlyUnread.slice(0, 2).forEach((conv) => {
              const notif: NotificationItem = {
                id: Date.now() + conv.thread_id,
                event: 'direct_message',
                description: conv.last_message || 'Pesan baru masuk',
                created_at: conv.last_message_at || new Date().toISOString(),
                is_read: false,
                project_id: null,
                task_id: null,
                creator: {
                  id: conv.other_user.id,
                  name: conv.other_user.name,
                  avatar: conv.other_user.avatar || null,
                },
              };
              showLocalSystemNotification(notif, {
                thread_id: conv.thread_id,
                other_user_id: conv.other_user.id,
                other_user_name: conv.other_user.name,
                other_user_avatar: conv.other_user.avatar || null,
                type: 'direct_message',
              }).catch(() => {});
            });
          }
        }

        set({
          conversations: list,
          totalUnread,
          isLoading: false,
          isBackendAvailable: true,
          lastKnownMaxTimestamp: Math.max(lastKnownMaxTimestamp, maxTs),
          hasInitialized: true,
        });
        return;
      }
    } catch (err: any) {
      const status = err?.response?.status || err?.status;
      // Graceful segregation: if backend does not have /messages yet (404/501), disable silently without throwing
      if (status === 404 || status === 501) {
        set({
          isBackendAvailable: false,
          conversations: [],
          totalUnread: 0,
          isLoading: false,
        });
        return;
      }
    }
    set({ isLoading: false });
  },

  markThreadReadLocal: (threadId: number) => {
    const prev = get().conversations;
    let delta = 0;
    const next = prev.map((c) => {
      if (c.thread_id === threadId && c.unread_count > 0) {
        delta += c.unread_count;
        return { ...c, unread_count: 0 };
      }
      return c;
    });
    set({
      conversations: next,
      totalUnread: Math.max(0, get().totalUnread - delta),
    });
  },

  handleIncomingPusherDirectMessage: (data: any) => {
    if (!get().isBackendAvailable) return;
    const incomingThreadId = Number(data?.thread_id || 0);
    if (incomingThreadId && incomingThreadId === get().activeThreadId) {
      // Active thread handles its own live refresh
      get().fetchConversations(true).catch(() => {});
      return;
    }
    playNotificationSound().catch(() => {});
    get().fetchConversations(true).catch(() => {});
  },

  reset: () => {
    set({
      conversations: [],
      totalUnread: 0,
      isLoading: false,
      isBackendAvailable: true,
      activeThreadId: null,
      lastKnownMaxTimestamp: 0,
      hasInitialized: false,
    });
  },
}));
