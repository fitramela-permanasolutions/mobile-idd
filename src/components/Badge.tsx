import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface BadgeProps {
  label: string;
  color?: string;
  variant?: 'solid' | 'subtle';
}

export const Badge: React.FC<BadgeProps> = React.memo(
  ({ label, color = '#2563eb', variant = 'subtle' }) => {
    const isSubtle = variant === 'subtle';

    return (
      <View
        style={[
          styles.badge,
          {
            backgroundColor: isSubtle ? `${color}15` : color,
            borderColor: isSubtle ? `${color}30` : 'transparent',
          },
        ]}
      >
        <Text
          style={[
            styles.text,
            {
              color: isSubtle ? color : '#ffffff',
            },
          ]}
        >
          {label}
        </Text>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
});
