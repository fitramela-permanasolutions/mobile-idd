import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Alert,
  Image,
} from 'react-native';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { getCurrentBaseUrl, updateBaseUrl } from '../../api/client';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuthStore();
  const { settings, updateThemeColor, fetchPlatformSettings } = usePlatformStore();

  const primaryColor = settings.primary_color || '#00628d';

  const [apiUrl, setApiUrl] = useState('');
  const [showApiInput, setShowApiInput] = useState(false);

  useEffect(() => {
    getCurrentBaseUrl().then((url) => setApiUrl(url));
  }, []);

  const handleSaveApiUrl = async () => {
    if (!apiUrl.trim()) return;
    await updateBaseUrl(apiUrl.trim());
    await fetchPlatformSettings();
    Alert.alert('Sukses', 'Alamat server API berhasil diperbarui.');
    setShowApiInput(false);
  };

  const handleSelectColor = async (code: string, hex: string, name: string) => {
    await updateThemeColor(code, hex);
    Alert.alert('Tema Diperbarui', `Warna tema aplikasi diubah ke ${name} (${hex}) dan disimpan ke database.`);
  };

  const handleLogout = () => {
    Alert.alert(
      'Konfirmasi Logout',
      `Apakah Anda yakin ingin keluar dari aplikasi ${settings.app_title}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Keluar',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Pengaturan" subtitle={`Preferensi ${settings.app_title}`} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* User Card */}
        <Card style={styles.profileCard} onPress={() => navigation.navigate('Profile')}>
          <View style={styles.profileRow}>
            {user?.image ? (
              <Image source={{ uri: user.image }} style={styles.avatarImage} />
            ) : (
              <View style={[styles.avatar, { backgroundColor: primaryColor }]}>
                <Text style={styles.avatarText}>
                  {user?.first_name ? user.first_name.charAt(0).toUpperCase() : 'U'}
                </Text>
              </View>
            )}
            <View style={styles.profileInfo}>
              <Text style={styles.name}>
                {user?.first_name} {user?.last_name}
              </Text>
              <Text style={[styles.jobTitle, { color: primaryColor }]}>
                {user?.job_title || (user?.is_admin ? 'Administrator' : 'Staff Member')}
              </Text>
              <Text style={styles.email}>{user?.email}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </View>
        </Card>

        {/* Section: Platform Theme & Branding from DB */}
        <Text style={styles.sectionHeader}>Tampilan & Tema Platform (Database)</Text>
        <Card style={styles.brandingCard}>
          <View style={styles.brandRow}>
            {settings.site_logo_url ? (
              <Image
                source={{ uri: settings.site_logo_url }}
                style={styles.brandLogo}
                resizeMode="contain"
              />
            ) : (
              <View style={[styles.brandFallback, { backgroundColor: primaryColor }]}>
                <Ionicons name="layers" size={22} color="#ffffff" />
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.brandTitle}>{settings.app_title}</Text>
              <Text style={styles.brandSub}>{settings.footer_copyright_text}</Text>
            </View>
          </View>

          {settings.show_theme_color_changer && (
            <View style={styles.paletteSection}>
              <Text style={styles.paletteLabel}>
                Warna Tema Aplikasi (Sinkron dengan DB `permana_settings`):
              </Text>
              <View style={styles.paletteGrid}>
                {settings.theme_palette.map((item) => {
                  const isSelected =
                    settings.primary_color.toLowerCase() === item.hex.toLowerCase() ||
                    settings.default_theme_color.toLowerCase() === item.code.toLowerCase();

                  return (
                    <TouchableOpacity
                      key={item.code}
                      style={[
                        styles.colorCircle,
                        { backgroundColor: item.hex },
                        isSelected && styles.colorCircleSelected,
                      ]}
                      onPress={() => handleSelectColor(item.code, item.hex, item.name)}
                    >
                      {isSelected && <Ionicons name="checkmark" size={16} color="#ffffff" />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}
        </Card>

        {/* Section: General Settings */}
        <Text style={styles.sectionHeader}>Koneksi & Integrasi</Text>
        <Card style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowApiInput(!showApiInput)}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="server-outline" size={20} color={primaryColor} />
              <Text style={styles.menuLabel}>Konfigurasi Server API</Text>
            </View>
            <Ionicons
              name={showApiInput ? 'chevron-up' : 'chevron-down'}
              size={18}
              color="#94a3b8"
            />
          </TouchableOpacity>

          {showApiInput && (
            <View style={styles.apiInputContainer}>
              <Input
                label="Base URL Backend API"
                value={apiUrl}
                onChangeText={setApiUrl}
                placeholder="http://192.168.77.175:5000/api/v1"
                autoCapitalize="none"
              />
              <Button
                title="Simpan URL Server"
                onPress={handleSaveApiUrl}
                size="small"
                style={{ alignSelf: 'flex-start' }}
              />
            </View>
          )}

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="logo-google" size={20} color="#059669" />
              <Text style={styles.menuLabel}>Integrasi Google Drive</Text>
            </View>
            <Text style={[styles.menuValue, { color: '#059669', fontWeight: '700' }]}>
              {settings.google_drive_enabled ? 'Aktif (Terhubung)' : 'Lokal'}
            </Text>
          </View>

          <View style={styles.divider} />

          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('Profile')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="lock-closed-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Ubah Kata Sandi</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
          </TouchableOpacity>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="time-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Zona Waktu Sistem</Text>
            </View>
            <Text style={styles.menuValue}>{settings.timezone}</Text>
          </View>
        </Card>

        {/* Section: App Info */}
        <Text style={styles.sectionHeader}>Tentang Aplikasi</Text>
        <Card style={styles.menuCard}>
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="information-circle-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Nama Platform</Text>
            </View>
            <Text style={styles.menuValue}>{settings.app_title}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Database Terhubung</Text>
            </View>
            <Text style={styles.menuValue}>MySQL (CI4 PaaS)</Text>
          </View>
        </Card>

        {/* Logout Button */}
        <Button
          title="Keluar dari Akun"
          variant="outline"
          onPress={handleLogout}
          icon={<Ionicons name="log-out-outline" size={20} color="#ef4444" />}
          textStyle={{ color: '#ef4444' }}
          style={styles.logoutBtn}
        />
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  scrollContent: {
    padding: 20,
  },
  profileCard: {
    padding: 16,
    marginBottom: 20,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#00628d',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  avatarImage: {
    width: 52,
    height: 52,
    borderRadius: 26,
    marginRight: 14,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '800',
  },
  profileInfo: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  jobTitle: {
    fontSize: 13,
    color: '#00628d',
    fontWeight: '600',
    marginTop: 2,
  },
  email: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  brandingCard: {
    padding: 16,
    marginBottom: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandLogo: {
    width: 100,
    height: 38,
    marginRight: 14,
  },
  brandFallback: {
    width: 44,
    height: 44,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  brandSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  paletteSection: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  paletteLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 10,
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  colorCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
  },
  colorCircleSelected: {
    borderWidth: 3,
    borderColor: '#0f172a',
  },
  menuCard: {
    padding: 0,
    marginBottom: 20,
    overflow: 'hidden',
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
    marginLeft: 12,
  },
  menuValue: {
    fontSize: 13,
    color: '#64748b',
  },
  divider: {
    height: 1,
    backgroundColor: '#f1f5f9',
    marginHorizontal: 16,
  },
  apiInputContainer: {
    paddingHorizontal: 16,
    paddingBottom: 16,
    backgroundColor: '#f8fafc',
  },
  logoutBtn: {
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    marginTop: 8,
    marginBottom: 32,
  },
});
