import React, { useEffect, useState, useCallback } from 'react';
import { View, AppState, Alert } from 'react-native';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import * as ScreenCapture from 'expo-screen-capture';
import * as Haptics from 'expo-haptics';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useAuthStore } from './src/store/useAuthStore';
import { usePlatformStore } from './src/store/usePlatformStore';
import { useNotificationStore } from './src/store/useNotificationStore';
import { LoadingScreen } from './src/components/LoadingScreen';
import { NotificationToast } from './src/components/NotificationToast';
import {
  initSystemNotifications,
  subscribeNotificationResponse,
} from './src/utils/systemNotifications';
import { NotificationItem, RootStackParamList } from './src/types/index';

// Keep native splash screen visible until cached settings and auth state are hydrated
SplashScreen.preventAutoHideAsync().catch(() => {});

const navigationRef = createNavigationContainerRef<RootStackParamList>();

export default function App() {
  const { isLoading: isAuthLoading, isAuthenticated, loadStoredAuth } = useAuthStore();
  const { hydrateCachedSettings, fetchPlatformSettings, settings } = usePlatformStore();
  const { fetchNotifications, reset: resetNotifications } = useNotificationStore();
  const [appIsReady, setAppIsReady] = useState(false);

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
        await Promise.all([hydrateCachedSettings(), loadStoredAuth()]);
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
      return;
    }

    initSystemNotifications().catch(() => {});

    const unsubscribeResponse = subscribeNotificationResponse((data) => {
      if (!navigationRef.isReady()) return;
      if (data?.task_id) {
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
    const interval = setInterval(() => {
      fetchNotifications(true);
    }, 12000);

    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchNotifications(true);
      }
    });

    return () => {
      clearInterval(interval);
      subscription.remove();
      unsubscribeResponse();
    };
  }, [isAuthenticated, fetchNotifications, resetNotifications]);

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

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <View style={{ flex: 1 }} onLayout={onLayoutRootView}>
        {!appIsReady || isAuthLoading ? (
          <LoadingScreen message="Menyiapkan ruang kerja..." />
        ) : (
          <NavigationContainer ref={navigationRef}>
            <RootNavigator />
            {isAuthenticated && (
              <NotificationToast onPressNotification={handlePressToast} />
            )}
          </NavigationContainer>
        )}
      </View>
    </SafeAreaProvider>
  );
}
