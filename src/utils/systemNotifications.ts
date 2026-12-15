import { Platform } from 'react-native';
import { NotificationItem } from '../types/index';

let handlerConfigured = false;

function getNotificationsModule(): typeof import('expo-notifications') | null {
  try {
    return require('expo-notifications') as typeof import('expo-notifications');
  } catch {
    return null;
  }
}

export function ensureNotificationHandler(): void {
  if (handlerConfigured) return;
  const Notifications = getNotificationsModule();
  if (!Notifications) return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Ignore if native notification handler is unavailable
  }
}

export async function initSystemNotifications(): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  ensureNotificationHandler();

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Notifikasi PrimeTeam',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#00628d',
        sound: 'default',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus !== 'granted') {
      await Notifications.requestPermissionsAsync();
    }
  } catch {
    // Ignore permission errors on unsupported environments
  }
}

export async function showLocalSystemNotification(
  item: NotificationItem,
  extraData?: Record<string, any>
): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;

  ensureNotificationHandler();

  try {
    const title = item.creator?.name
      ? `Notifikasi Baru • ${item.creator.name}`
      : 'Notifikasi Baru';
    const body =
      (item.description && item.description.replace(/<[^>]*>?/gm, '').trim()) ||
      item.task_title ||
      item.project_title ||
      'Ada pembaruan baru di PrimeTeam';

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: 'default',
        data: {
          notificationId: item.id,
          task_id: item.task_id || null,
          project_id: item.project_id || null,
          project_title: item.project_title || null,
          ...(extraData || {}),
        },
      },
      trigger: null,
    });
  } catch {
    // Ignore if local notification scheduling fails
  }
}

export async function updateSystemBadge(count: number): Promise<void> {
  const Notifications = getNotificationsModule();
  if (!Notifications) return;
  try {
    await Notifications.setBadgeCountAsync(Math.max(0, count));
  } catch {
    // Ignore badge errors
  }
}

export function subscribeNotificationResponse(
  onPressData: (data: Record<string, any>) => void
): () => void {
  const Notifications = getNotificationsModule();
  if (!Notifications) return () => {};
  try {
    const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response?.notification?.request?.content?.data || {};
      onPressData(data as Record<string, any>);
    });
    return () => {
      subscription.remove();
    };
  } catch {
    return () => {};
  }
}
