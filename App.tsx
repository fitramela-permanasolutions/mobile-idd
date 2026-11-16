import React, { useEffect, useState, useCallback } from 'react';
import { View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SplashScreen from 'expo-splash-screen';
import { RootNavigator } from './src/navigation/RootNavigator';
import { useAuthStore } from './src/store/useAuthStore';
import { usePlatformStore } from './src/store/usePlatformStore';
import { LoadingScreen } from './src/components/LoadingScreen';

// Keep native splash screen visible until cached settings and auth state are hydrated
SplashScreen.preventAutoHideAsync().catch(() => {});

export default function App() {
  const { isLoading: isAuthLoading, loadStoredAuth } = useAuthStore();
  const { hydrateCachedSettings, fetchPlatformSettings } = usePlatformStore();
  const [appIsReady, setAppIsReady] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function prepareApp() {
      try {
        await Promise.all([hydrateCachedSettings(), loadStoredAuth()]);
        // Refresh remote settings in the background without blocking initial transition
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
          <NavigationContainer>
            <RootNavigator />
          </NavigationContainer>
        )}
      </View>
    </SafeAreaProvider>
  );
}
