import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { usePlatformStore } from '../store/usePlatformStore';
import { useMessageStore } from '../store/useMessageStore';

const BUBBLE_SIZE = 58;
const EDGE_MARGIN = 12;
const POS_STORAGE_KEY = 'floating_chat_bubble_pos_v1';

interface FloatingChatBubbleProps {
  visible: boolean;
  onPress: () => void;
}

export const FloatingChatBubble: React.FC<FloatingChatBubbleProps> = ({
  visible,
  onPress,
}) => {
  const primaryColor = usePlatformStore((s) => s.settings.primary_color || '#00628d');
  const totalUnread = useMessageStore((s) => s.totalUnread);
  const [isDragging, setIsDragging] = useState(false);

  const screen = Dimensions.get('window');
  const defaultX = screen.width - BUBBLE_SIZE - EDGE_MARGIN;
  const defaultY = Math.max(120, Math.min(screen.height - 200, screen.height * 0.65));

  const pan = useRef(new Animated.ValueXY({ x: defaultX, y: defaultY })).current;
  const currentPos = useRef({ x: defaultX, y: defaultY });
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const onPressRef = useRef(onPress);
  onPressRef.current = onPress;

  useEffect(() => {
    const id = pan.addListener((val) => {
      currentPos.current = val;
    });
    return () => {
      pan.removeListener(id);
    };
  }, [pan]);

  // Restore saved bubble position
  useEffect(() => {
    AsyncStorage.getItem(POS_STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
          const { width, height } = Dimensions.get('window');
          const clampedX =
            parsed.x < width / 2 ? EDGE_MARGIN : width - BUBBLE_SIZE - EDGE_MARGIN;
          const clampedY = Math.max(90, Math.min(height - 150, parsed.y));
          pan.setValue({ x: clampedX, y: clampedY });
        }
      })
      .catch(() => {});
  }, [pan]);

  // Subtle pulse when new unread message arrives
  useEffect(() => {
    if (totalUnread > 0 && visible) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.14, duration: 150, useNativeDriver: false }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 4, useNativeDriver: false }),
      ]).start();
    }
  }, [totalUnread, visible, scaleAnim]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        setIsDragging(true);
        pan.setOffset({
          x: currentPos.current.x,
          y: currentPos.current.y,
        });
        pan.setValue({ x: 0, y: 0 });
        Animated.spring(scaleAnim, {
          toValue: 1.08,
          useNativeDriver: false,
        }).start();
      },
      onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], {
        useNativeDriver: false,
      }),
      onPanResponderRelease: (_, gestureState) => {
        pan.flattenOffset();
        setIsDragging(false);
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: false,
        }).start();

        const isTap = Math.abs(gestureState.dx) < 8 && Math.abs(gestureState.dy) < 8;
        if (isTap) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
          onPressRef.current();
          return;
        }

        // Snap to nearest horizontal edge (AssistiveTouch style)
        const { width, height } = Dimensions.get('window');
        const centerX = currentPos.current.x + BUBBLE_SIZE / 2;
        const targetX =
          centerX < width / 2 ? EDGE_MARGIN : width - BUBBLE_SIZE - EDGE_MARGIN;
        const targetY = Math.max(90, Math.min(height - 150, currentPos.current.y));

        Animated.spring(pan, {
          toValue: { x: targetX, y: targetY },
          friction: 7,
          tension: 60,
          useNativeDriver: false,
        }).start();

        AsyncStorage.setItem(
          POS_STORAGE_KEY,
          JSON.stringify({ x: targetX, y: targetY })
        ).catch(() => {});
      },
    })
  ).current;

  if (!visible) return null;

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.container,
        {
          transform: [
            { translateX: pan.x },
            { translateY: pan.y },
            { scale: scaleAnim },
          ],
          opacity: isDragging ? 0.96 : 0.88,
        },
      ]}
      pointerEvents="box-none"
    >
      <View style={[styles.outerRing, { borderColor: `${primaryColor}55` }]}>
        <View style={[styles.innerCircle, { backgroundColor: primaryColor }]}>
          <Ionicons name="chatbubbles" size={24} color="#ffffff" />
        </View>
      </View>

      {totalUnread > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>
            {totalUnread > 99 ? '99+' : String(totalUnread)}
          </Text>
        </View>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    zIndex: 9999,
    elevation: 16,
  },
  outerRing: {
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    backgroundColor: 'rgba(15, 23, 42, 0.22)',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
  },
  innerCircle: {
    width: BUBBLE_SIZE - 12,
    height: BUBBLE_SIZE - 12,
    borderRadius: (BUBBLE_SIZE - 12) / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#ef4444',
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '800',
  },
});
