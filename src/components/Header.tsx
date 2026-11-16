import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { usePlatformStore } from '../store/usePlatformStore';

const FALLBACK_LOGO = require('../../assets/icon.png');

interface HeaderProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  rightAction?: {
    icon: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
    badgeCount?: number;
  };
}

export const Header: React.FC<HeaderProps> = React.memo(
  ({ title, subtitle, showBack, rightAction }) => {
    const navigation = useNavigation();
    const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';
    const siteLogoUrl = usePlatformStore((s) => s.settings.site_logo_url);
    const [logoError, setLogoError] = useState(false);

    useEffect(() => {
      setLogoError(false);
    }, [siteLogoUrl]);

    const logoSource = siteLogoUrl && !logoError ? { uri: siteLogoUrl } : FALLBACK_LOGO;

    return (
      <View style={[styles.container, { borderBottomColor: `${primaryColor}22` }]}>
        <View style={styles.left}>
          {showBack ? (
            <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
              <Ionicons name="arrow-back" size={24} color={primaryColor} />
            </TouchableOpacity>
          ) : (
            <View style={[styles.logoBadge, { borderColor: `${primaryColor}22` }]}>
              <Image
                source={logoSource}
                style={styles.logoImg}
                resizeMode="contain"
                onError={() => setLogoError(true)}
              />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={[styles.subtitle, { color: primaryColor }]} numberOfLines={1}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>

        {rightAction && (
          <TouchableOpacity
            onPress={rightAction.onPress}
            style={[styles.rightButton, { backgroundColor: `${primaryColor}12` }]}
          >
            <Ionicons name={rightAction.icon} size={22} color={primaryColor} />
            {Boolean(rightAction.badgeCount && rightAction.badgeCount > 0) && (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>
                  {rightAction.badgeCount! > 99 ? '99+' : rightAction.badgeCount}
                </Text>
              </View>
            )}
          </TouchableOpacity>
        )}
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1.5,
    borderBottomColor: '#f1f5f9',
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 4,
    marginRight: 10,
  },
  logoImg: {
    width: '100%',
    height: '100%',
  },
  backButton: {
    marginRight: 12,
    padding: 4,
  },
  title: {
    fontSize: 19,
    fontWeight: '800',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 2,
  },
  rightButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#ef4444',
    borderRadius: 9,
    minWidth: 18,
    height: 18,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
});
