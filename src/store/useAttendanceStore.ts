import { create } from 'zustand';
import { AttendanceStatus } from '../types/index';
import { api } from '../api/client';

interface AttendanceState {
  isClockedIn: boolean;
  activeAttendance: AttendanceStatus['activeAttendance'];
  lastAttendance: AttendanceStatus['lastAttendance'];
  isLoading: boolean;
  error: string | null;
  checkStatus: () => Promise<void>;
  clockIn: (data: { latitude?: number; longitude?: number; address?: string; note?: string; selfieUrl?: string }) => Promise<boolean>;
  clockOut: (data: { latitude?: number; longitude?: number; address?: string; note?: string }) => Promise<boolean>;
  clearError: () => void;
}

export const useAttendanceStore = create<AttendanceState>((set, get) => ({
  isClockedIn: false,
  activeAttendance: null,
  lastAttendance: null,
  isLoading: false,
  error: null,

  clearError: () => set({ error: null }),

  checkStatus: async () => {
    set({ isLoading: true, error: null });
    try {
      const response: any = await api.getAttendanceStatus();
      const status: AttendanceStatus = response.data;
      set({
        isClockedIn: status.isClockedIn,
        activeAttendance: status.activeAttendance,
        lastAttendance: status.lastAttendance || null,
        isLoading: false,
      });
    } catch (err: any) {
      set({
        error: err.message || 'Failed to check attendance status',
        isLoading: false,
      });
    }
  },

  clockIn: async (data) => {
    set({ isLoading: true, error: null });
    try {
      await api.clockIn(data);
      await get().checkStatus();
      set({ isLoading: false });
      return true;
    } catch (err: any) {
      set({
        error: err.message || 'Clock-in failed',
        isLoading: false,
      });
      return false;
    }
  },

  clockOut: async (data) => {
    set({ isLoading: true, error: null });
    try {
      await api.clockOut(data);
      await get().checkStatus();
      set({ isLoading: false });
      return true;
    } catch (err: any) {
      set({
        error: err.message || 'Clock-out failed',
        isLoading: false,
      });
      return false;
    }
  },
}));
