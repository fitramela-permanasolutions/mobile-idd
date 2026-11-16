import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  Animated,
  Easing,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePlatformStore } from '../store/usePlatformStore';

const FALLBACK_LOGO = require('../../assets/icon.png');

interface LoadingScreenProps {
  message?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = React.memo(
  ({ message = 'Memuat aplikasi...' }) => {
    const { settings } = usePlatformStore();
    const primaryColor = settings.primary_color || '#00628d';
    const [logoError, setLogoError] = useState(false);

    const fadeAnim = useRef(new Animated.Value(0)).current;
    const scaleAnim = useRef(new Animated.Value(0.92)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
      setLogoError(false);
    }, [settings.site_logo_url]);

    useEffect(() => {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(scaleAnim, {
          toValue: 1,
          friction: 7,
          tension: 60,
          useNativeDriver: true,
        }),
      ]).start();

      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.05,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 950,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: true,
          }),
        ])
      );
      pulseLoop.start();

      return () => {
        pulseLoop.stop();
      };
    }, [fadeAnim, scaleAnim, pulseAnim]);

    const logoSource =
      settings.site_logo_url && !logoError
        ? { uri: settings.site_logo_url }
        : FALLBACK_LOGO;

    return (
      <SafeAreaView style={styles.container} edges={['top', 'bottom', 'left', 'right']}>
        <Animated.View
          style={[
            styles.content,
            {
              opacity: fadeAnim,
              transform: [{ scale: Animated.multiply(scaleAnim, pulseAnim) }],
            },
          ]}
        >
          <View style={[styles.logoCard, { shadowColor: primaryColor }]}>
            <Image
              source={logoSource}
              style={styles.logoImage}
              resizeMode="contain"
              onError={() => setLogoError(true)}
            />
          </View>
        </Animated.View>

        <Animated.View style={[styles.footer, { opacity: fadeAnim }]}>
          <Text style={styles.appTitle}>{settings.app_title}</Text>
          <View style={styles.statusRow}>
            <ActivityIndicator size="small" color={primaryColor} />
            <Text style={styles.statusText}>{message}</Text>
          </View>
          {settings.footer_copyright_text ? (
            <Text style={styles.copyright}>{settings.footer_copyright_text}</Text>
          ) : null}
        </Animated.View>
      </SafeAreaView>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoCard: {
    width: 190,
    height: 110,
    borderRadius: 24,
    backgroundColor: '#ffffff',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 20,
    elevation: 6,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  footer: {
    marginTop: 28,
    alignItems: 'center',
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
  },
  statusText: {
    fontSize: 13,
    color: '#64748b',
    fontWeight: '600',
  },
  copyright: {
    marginTop: 18,
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
  },
});
