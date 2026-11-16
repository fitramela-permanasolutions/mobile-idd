import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Audio } from 'expo-av';
import * as Haptics from 'expo-haptics';
import { useNotificationStore } from '../store/useNotificationStore';

const NOTIF_SOUND = require('../../assets/notification.mp3');
import { usePlatformStore } from '../store/usePlatformStore';
import { NotificationItem } from '../types/index';

interface NotificationToastProps {
  onPressNotification: (item: NotificationItem) => void;
}

export const NotificationToast: React.FC<NotificationToastProps> = React.memo(
  ({ onPressNotification }) => {
    const insets = useSafeAreaInsets();
    const { latestToast, dismissToast, markAsRead } = useNotificationStore();
    const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';

    const translateY = useRef(new Animated.Value(-140)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      if (!latestToast) return;

      // Play notification sound + haptic pulse on new incoming notification
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      let soundObj: Audio.Sound | null = null;
      Audio.Sound.createAsync(NOTIF_SOUND, { shouldPlay: true })
        .then(({ sound }) => {
          soundObj = sound;
          sound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded && status.didJustFinish) {
              sound.unloadAsync().catch(() => {});
            }
          });
        })
        .catch(() => {});

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          friction: 7,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 220,
          useNativeDriver: true,
        }),
      ]).start();

      const timer = setTimeout(() => {
        Animated.parallel([
          Animated.timing(translateY, {
            toValue: -140,
            duration: 220,
            useNativeDriver: true,
          }),
          Animated.timing(opacity, {
            toValue: 0,
            duration: 200,
            useNativeDriver: true,
          }),
        ]).start(() => dismissToast());
      }, 4500);

      return () => {
        clearTimeout(timer);
        if (soundObj) {
          soundObj.unloadAsync().catch(() => {});
        }
      };
    }, [latestToast, translateY, opacity, dismissToast]);

    if (!latestToast) return null;

    return (
      <Animated.View
        style={[
          styles.container,
          {
            top: Math.max(insets.top, 12) + 6,
            opacity,
            transform: [{ translateY }],
          },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.9}
          style={[styles.card, { borderLeftColor: primaryColor }]}
          onPress={() => {
            const item = latestToast;
            markAsRead(item.id);
            dismissToast();
            onPressNotification(item);
          }}
        >
          <View style={[styles.iconWrap, { backgroundColor: `${primaryColor}18` }]}>
            <Ionicons name="notifications" size={20} color={primaryColor} />
          </View>
          <View style={styles.textWrap}>
            <Text style={styles.title} numberOfLines={1}>
              Notifikasi Baru • {latestToast.creator?.name || 'Sistem'}
            </Text>
            <Text style={styles.body} numberOfLines={2}>
              {latestToast.description}
            </Text>
          </View>
          <TouchableOpacity
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            onPress={dismissToast}
          >
            <Ionicons name="close" size={18} color="#64748b" />
          </TouchableOpacity>
        </TouchableOpacity>
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 14,
    right: 14,
    zIndex: 9999,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 12,
    borderLeftWidth: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 10,
    gap: 10,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 2,
  },
  body: {
    fontSize: 12,
    color: '#475569',
    lineHeight: 16,
  },
});
