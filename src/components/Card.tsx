import React from 'react';
import { View, StyleSheet, ViewStyle, StyleProp, TouchableOpacity } from 'react-native';
import * as Haptics from 'expo-haptics';

interface CardProps {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
}

export const Card: React.FC<CardProps> = React.memo(
  ({ children, style, onPress, onLongPress }) => {
    if (onPress || onLongPress) {
      return (
        <TouchableOpacity
          onPress={onPress}
          onLongPress={
            onLongPress
              ? () => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                  onLongPress();
                }
              : undefined
          }
          delayLongPress={320}
          activeOpacity={0.85}
          style={[styles.card, style]}
        >
          {children}
        </TouchableOpacity>
      );
    }

    return <View style={[styles.card, style]}>{children}</View>;
  }
);

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#f1f5f9',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
    marginBottom: 12,
  },
});
