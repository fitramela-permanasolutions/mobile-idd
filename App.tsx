import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, AppState, Alert } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import * as SplashScreen from 'expo-splash-screen';
import * as ScreenCapture from 'expo-screen-capture';
import * as Haptics from 'expo-haptics';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useAuthStore } from './src/store/useAuthStore';
import { usePlatformStore } from './src/store/usePlatformStore';
import { useNotificationStore } from './src/store/useNotificationStore';
import { useMessageStore } from './src/store/useMessageStore';
import { LoadingScreen } from './src/components/LoadingScreen';
import { NotificationToast } from './src/components/NotificationToast';
import { FloatingChatBubble } from './src/components/FloatingChatBubble';
import {
  initSystemNotifications,
  showLocalSystemNotification,
  subscribeNotificationResponse,
} from './src/utils/systemNotifications';
import { checkIsDeviceRooted } from './src/utils/deviceSecurity';
import { pusherClient } from './src/utils/pusherClient';
import { NotificationItem, RootStackParamList } from './src/types/index';

// Keep native splash screen visible until cached settings and auth state are hydrated
SplashScreen.preventAutoHideAsync().catch(() => {});

const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
  const {
    isLoading: isAuthLoading,
    isAuthenticated,
    user,
    loadStoredAuth,
    forceLogoutLocal,
  } = useAuthStore();
  const { hydrateCachedSettings, fetchPlatformSettings, settings } = usePlatformStore();
  const { fetchNotifications, reset: resetNotifications } = useNotificationStore();
  const {
    hydrateDisplayMode,
    fetchConversations,
    handleIncomingPusherDirectMessage,
    chatDisplayMode,
    isBackendAvailable,
    reset: resetMessages,
  } = useMessageStore();
  const [appIsReady, setAppIsReady] = useState(false);
  const [isRootedDevice, setIsRootedDevice] = useState(false);
  const [currentRouteName, setCurrentRouteName] = useState<string>('');

  // Enforce global anti-screenshot / screen-recording policy from Admin platform settings
  useEffect(() => {
    let screenshotSub: ScreenCapture.Subscription | null = null;
    if (settings.prevent_screenshot) {
      ScreenCapture.preventScreenCaptureAsync().catch(() => {});
      screenshotSub = ScreenCapture.addScreenshotListener(() => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
        Alert.alert(
          'Screenshot Tidak Diizinkan',
          'Kebijakan admin melarang tangkapan layar dan perekaman layar pada aplikasi ini.'
        );
      });
    } else {
      ScreenCapture.allowScreenCaptureAsync().catch(() => {});
    }
    return () => {
      screenshotSub?.remove();
    };
  }, [settings.prevent_screenshot]);

  useEffect(() => {
    let isMounted = true;

    async function prepareApp() {
      try {
        const [, , rooted] = await Promise.all([
          hydrateCachedSettings(),
          loadStoredAuth(),
          checkIsDeviceRooted(),
          hydrateDisplayMode(),
        ]);
        if (isMounted) setIsRootedDevice(rooted);
        fetchPlatformSettings().catch(() => {});
      } finally {
        if (isMounted) {
          setAppIsReady(true);
        }
      }
    }

    prepareApp();
    return () => {
      isMounted = false;
    };
  }, [hydrateCachedSettings, loadStoredAuth, fetchPlatformSettings]);

  // Real-time notification polling (every 12s + on AppState active) & OS notification tray integration
  useEffect(() => {
    if (!isAuthenticated) {
      resetNotifications();
      resetMessages();
      return;
    }

    initSystemNotifications().catch(() => {});

    const unsubscribeResponse = subscribeNotificationResponse((data) => {
      if (!navigationRef.isReady()) return;
      if (data?.thread_id) {
        navigationRef.navigate('DirectChat', {
          threadId: Number(data.thread_id),
          otherUserId: data.other_user_id ? Number(data.other_user_id) : undefined,
          otherUserName: String(data.other_user_name || 'Pesan'),
          otherUserAvatar: data.other_user_avatar || null,
        });
      } else if (data?.task_id) {
        navigationRef.navigate('TaskDetail', { taskId: Number(data.task_id) });
      } else if (data?.project_id) {
        navigationRef.navigate('ProjectDetail', {
          projectId: Number(data.project_id),
          title: data.project_title || 'Detail Project',
        });
      } else {
        navigationRef.navigate('Notifications');
      }
    });

    fetchNotifications(true);
    if (settings.enable_personal_chat === true) {
      fetchConversations(true).catch(() => {});
    }

    const interval = setInterval(async () => {
      // Detect if a 401 (Force Logout / Session Expired) cleared auth_token
      const storedToken = await AsyncStorage.getItem('auth_token');
      if (!storedToken) {
        forceLogoutLocal();
        return;
      }
      fetchNotifications(true);
      if (settings.enable_personal_chat === true) {
        fetchConversations(true).catch(() => {});
      }
    }, 12000);

    // Connect to Pusher Channels using the exact same credentials & channel format as paas web portal
    let unsubPusher: (() => void) | null = null;
    if (user?.id && settings.enable_push_notification && settings.pusher_key) {
      pusherClient.connect(settings.pusher_key, settings.pusher_cluster || 'ap1');
      unsubPusher = pusherClient.subscribe(
        `user_${user.id}_channel`,
        'rise-pusher-event',
        (data: any) => {
          const isDirectMsg = data?.type === 'direct_message' || Boolean(data?.thread_id);
          if (isDirectMsg && settings.enable_personal_chat === true) {
            handleIncomingPusherDirectMessage(data);
          }
          const fakeItem: NotificationItem = {
            id: Number(data?.notification_id || Date.now()),
            event: data?.type || 'pusher_event',
            description: String(data?.message || data?.title || 'Ada notifikasi baru'),
            created_at: new Date().toISOString(),
            is_read: false,
            project_id: data?.project_id ? Number(data.project_id) : null,
            task_id: data?.task_id ? Number(data.task_id) : null,
            creator: { id: 0, name: String(data?.title || 'PrimeTeam'), avatar: null },
          };
          showLocalSystemNotification(
            fakeItem,
            isDirectMsg
              ? {
                  thread_id: data?.thread_id ? Number(data.thread_id) : undefined,
                  other_user_id: data?.from_user_id ? Number(data.from_user_id) : undefined,
                  other_user_name: String(data?.title || 'Pesan').replace(/^Pesan Baru\s*•\s*/i, ''),
                  type: 'direct_message',
                }
              : undefined
          ).catch(() => {});
          fetchNotifications(true);
        }
      );
    }

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchNotifications(true);
        fetchPlatformSettings().catch(() => {});
        if (settings.enable_personal_chat === true) {
          fetchConversations(true).catch(() => {});
        }
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
      unsubscribeResponse();
      if (unsubPusher) unsubPusher();
    };
  }, [
    isAuthenticated,
    user?.id,
    settings.enable_push_notification,
    settings.enable_personal_chat,
    settings.pusher_key,
    settings.pusher_cluster,
    fetchNotifications,
    fetchConversations,
    handleIncomingPusherDirectMessage,
    fetchPlatformSettings,
    resetNotifications,
    resetMessages,
    forceLogoutLocal,
  ]);

  const handlePressToast = useCallback((item: NotificationItem) => {
    if (!navigationRef.isReady()) return;
    if (item.task_id) {
      navigationRef.navigate('TaskDetail', { taskId: item.task_id });
    } else if (item.project_id) {
      navigationRef.navigate('ProjectDetail', {
        projectId: item.project_id,
        title: item.project_title || 'Detail Project',
      });
    } else {
      navigationRef.navigate('Notifications');
    }
  }, []);

  const onLayoutRootView = useCallback(async () => {
    if (appIsReady) {
      await SplashScreen.hideAsync().catch(() => {});
    }
  }, [appIsReady]);

  const isBlockedRooted = isRootedDevice && settings.allow_rooted_device === false;

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
        {!appIsReady || isAuthLoading ? (
          <LoadingScreen message="Menyiapkan ruang kerja..." />
        ) : isBlockedRooted ? (
          <View style={appStyles.rootBlockContainer}>
            <View style={appStyles.rootBlockIconWrap}>
              <Ionicons name="shield-outline" size={56} color="#dc2626" />
            </View>
            <Text style={appStyles.rootBlockTitle}>Akses Keamanan Ditolak</Text>
            <Text style={appStyles.rootBlockBody}>
              Perangkat Anda terdeteksi dalam kondisi Root / Jailbreak. Sesuai kebijakan keamanan
              Admin, aplikasi tidak dapat dijalankan pada perangkat yang telah dimodifikasi.
            </Text>
          </View>
        ) : (
          <NavigationContainer
            ref={navigationRef}
            onReady={() => {
              const r = navigationRef.getCurrentRoute();
              if (r?.name) setCurrentRouteName(r.name);
            }}
            onStateChange={() => {
              const r = navigationRef.getCurrentRoute();
              if (r?.name) setCurrentRouteName(r.name);
            }}
          >
            <RootNavigator />
            {isAuthenticated && (
              <NotificationToast onPressNotification={handlePressToast} />
            )}
            <FloatingChatBubble
              visible={
                isAuthenticated &&
                settings.enable_personal_chat === true &&
                isBackendAvailable &&
                chatDisplayMode === 'bubble' &&
                currentRouteName !== 'MessagesList' &&
                currentRouteName !== 'DirectChat'
              }
              onPress={() => {
                if (navigationRef.isReady()) {
                  navigationRef.navigate('MessagesList');
                }
              }}
            />
          </NavigationContainer>
        )}
      </View>
    </SafeAreaProvider>
  );
}

const appStyles = StyleSheet.create({
  rootBlockContainer: {
    flex: 1,
    backgroundColor: '#fef2f2',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
  },
  rootBlockIconWrap: {
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: '#fee2e2',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 20,
  },
  rootBlockTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#991b1b',
    textAlign: 'center',
    marginBottom: 10,
  },
  rootBlockBody: {
    fontSize: 14,
    color: '#7f1d1d',
    textAlign: 'center',
    lineHeight: 22,
  },
});
