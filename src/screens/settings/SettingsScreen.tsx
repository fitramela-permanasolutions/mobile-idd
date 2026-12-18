import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Switch,
  KeyboardAvoidingView,
  Platform,
  Linking,
  Modal,
  ActivityIndicator,
  StatusBar as RNStatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFriendlyErrorMessage } from '../../utils/errorHandler';
import * as ImagePicker from 'expo-image-picker';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { useMessageStore } from '../../store/useMessageStore';
import {
  api,
  getCurrentBaseUrl,
  updateBaseUrl,
  resetBaseUrl,
  normalizeApiBaseUrl,
  getDefaultBaseUrl,
} from '../../api/client';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { isAdminOrSuperAdmin, getUserRoleLabel } from '../../utils/rbac';
import {
  BiometricCapabilities,
  getBiometricCapabilities,
  hasSavedBiometricCredentials,
  clearBiometricCredentials,
} from '../../utils/biometricAuth';

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuthStore();
  const { settings, updateThemeColor, fetchPlatformSettings, setPlatformSettings } =
    usePlatformStore();
  const { chatDisplayMode, setChatDisplayMode, isBackendAvailable } = useMessageStore();
  const [biometricCaps, setBiometricCaps] = useState<BiometricCapabilities | null>(null);
  const [hasBiometricCreds, setHasBiometricCreds] = useState(false);

  useEffect(() => {
    Promise.all([getBiometricCapabilities(), hasSavedBiometricCredentials()])
      .then(([caps, saved]) => {
        setBiometricCaps(caps);
        setHasBiometricCreds(saved);
      })
      .catch(() => {});
  }, []);

  const isAdmin = isAdminOrSuperAdmin(user);
  const roleLabel = getUserRoleLabel(user);
  const insets = useSafeAreaInsets();
  const primaryColor = settings.primary_color || '#00628d';

  // Admin technical settings states
  const [apiUrl, setApiUrl] = useState('');
  const [showApiInput, setShowApiInput] = useState(false);
  const [isTestingApi, setIsTestingApi] = useState(false);
  const [testApiStatus, setTestApiStatus] = useState<string | null>(null);

  const [uploadDocPath, setUploadDocPath] = useState(settings.upload_doc_path || '../paas/files');
  const [isSavingPath, setIsSavingPath] = useState(false);

  const [webAppUrl, setWebAppUrl] = useState(settings.web_app_url || 'https://indodefence.net');
  const [isSavingWebUrl, setIsSavingWebUrl] = useState(false);

  const [appTitleInput, setAppTitleInput] = useState(settings.app_title || '');
  const [footerTextInput, setFooterTextInput] = useState(settings.footer_copyright_text || '');
  const [isSavingBranding, setIsSavingBranding] = useState(false);

  const [isUploadingLogo, setIsUploadingLogo] = useState(false);
  const [isUploadingBg, setIsUploadingBg] = useState(false);

  // New Admin Security, Session, Cloudflare, Modular & Pusher states
  const [cfProxySecret, setCfProxySecret] = useState('');
  const [cfTurnstileSiteKey, setCfTurnstileSiteKey] = useState(
    settings.cloudflare_turnstile_site_key || ''
  );
  const [isSavingCf, setIsSavingCf] = useState(false);

  const [sessionTimeoutHours, setSessionTimeoutHours] = useState(
    String(settings.mobile_session_timeout_hours || 168)
  );
  const [maxUploadMb, setMaxUploadMb] = useState(String(settings.max_upload_size || 25));
  const [isSavingSessionAndUpload, setIsSavingSessionAndUpload] = useState(false);

  const [pusherAppId, setPusherAppId] = useState('');
  const [pusherKey, setPusherKey] = useState(settings.pusher_key || '');
  const [pusherSecret, setPusherSecret] = useState('');
  const [pusherCluster, setPusherCluster] = useState(settings.pusher_cluster || 'ap1');
  const [googleClientId, setGoogleClientId] = useState(settings.google_oauth_client_id || '');
  const [googleClientSecret, setGoogleClientSecret] = useState('');
  const [isSavingPusher, setIsSavingPusher] = useState(false);

  // Active Device Sessions Modal (Admin)
  const [showSessionsModal, setShowSessionsModal] = useState(false);
  const [sessions, setSessions] = useState<any[]>([]);
  const [isLoadingSessions, setIsLoadingSessions] = useState(false);
  const [revokingId, setRevokingId] = useState<number | null>(null);

  useEffect(() => {
    if (isAdmin) {
      getCurrentBaseUrl().then((url) => setApiUrl(url));
      api
        .getAdminSecrets()
        .then((res: any) => {
          if (res?.data) {
            setCfProxySecret(res.data.cloudflare_proxy_secret || '');
            setCfTurnstileSiteKey(res.data.cloudflare_turnstile_site_key || '');
            setPusherAppId(res.data.pusher_app_id || '');
            setPusherKey(res.data.pusher_key || '');
            setPusherSecret(res.data.pusher_secret || '');
            setPusherCluster(res.data.pusher_cluster || 'ap1');
            setGoogleClientId(res.data.google_oauth_client_id || '');
            setGoogleClientSecret(res.data.google_oauth_client_secret || '');
          }
        })
        .catch(() => {});
    }
  }, [isAdmin]);

  useEffect(() => {
    setUploadDocPath(settings.upload_doc_path || '../paas/files');
    setWebAppUrl(settings.web_app_url || 'https://indodefence.net');
    setAppTitleInput(settings.app_title || '');
    setFooterTextInput(settings.footer_copyright_text || '');
    setSessionTimeoutHours(String(settings.mobile_session_timeout_hours || 168));
    setMaxUploadMb(String(settings.max_upload_size || 25));
  }, [
    settings.upload_doc_path,
    settings.web_app_url,
    settings.app_title,
    settings.footer_copyright_text,
    settings.mobile_session_timeout_hours,
    settings.max_upload_size,
  ]);

  const handleQuickSettingToggle = async (
    payload: Record<string, any>,
    successTitle: string,
    successMsg: string
  ) => {
    try {
      const res: any = await api.updatePlatformSettings(payload);
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await setPlatformSettings(payload);
      }
      Alert.alert(successTitle, successMsg);
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat menyimpan pengaturan.'));
    }
  };

  const handleSaveCloudflareConfig = async () => {
    setIsSavingCf(true);
    try {
      const res: any = await api.updatePlatformSettings({
        cloudflare_proxy_secret: cfProxySecret.trim(),
        cloudflare_turnstile_site_key: cfTurnstileSiteKey.trim(),
      });
      if (res?.data) await setPlatformSettings(res.data);
      Alert.alert('Sukses', 'Konfigurasi Proteksi Cloudflare berhasil disimpan.');
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menyimpan konfigurasi Cloudflare.'));
    } finally {
      setIsSavingCf(false);
    }
  };

  const handleSaveSessionAndUpload = async () => {
    const hours = Math.max(1, parseInt(sessionTimeoutHours, 10) || 168);
    const mb = Math.max(1, parseInt(maxUploadMb, 10) || 25);
    setIsSavingSessionAndUpload(true);
    try {
      const res: any = await api.updatePlatformSettings({
        mobile_session_timeout_hours: hours,
        max_upload_size: mb,
      });
      if (res?.data) await setPlatformSettings(res.data);
      Alert.alert(
        'Sukses',
        `Durasi session mobile diatur ke ${hours} jam dan batas upload maksimal ${mb} MB.`
      );
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menyimpan pengaturan.'));
    } finally {
      setIsSavingSessionAndUpload(false);
    }
  };

  const handleSavePusherAndGoogle = async () => {
    setIsSavingPusher(true);
    try {
      const res: any = await api.updatePlatformSettings({
        pusher_app_id: pusherAppId.trim(),
        pusher_key: pusherKey.trim(),
        pusher_secret: pusherSecret.trim(),
        pusher_cluster: pusherCluster.trim() || 'ap1',
        google_oauth_client_id: googleClientId.trim(),
        google_oauth_client_secret: googleClientSecret.trim(),
      });
      if (res?.data) await setPlatformSettings(res.data);
      Alert.alert('Sukses', 'Kredensial Pusher & Google Sign-In berhasil disimpan.');
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menyimpan kredensial.'));
    } finally {
      setIsSavingPusher(false);
    }
  };

  const loadActiveSessions = async () => {
    setIsLoadingSessions(true);
    try {
      const res: any = await api.getSessions();
      if (res?.data) setSessions(res.data);
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat memuat daftar sesi aktif.'));
    } finally {
      setIsLoadingSessions(false);
    }
  };

  const handleOpenSessionsModal = () => {
    setShowSessionsModal(true);
    loadActiveSessions();
  };

  const handleRevokeSession = (sessionItem: any) => {
    Alert.alert(
      'Putus Sesi Perangkat',
      `Paksa logout ${sessionItem.user_name} pada perangkat ${sessionItem.device_brand} ${sessionItem.device_model} (${sessionItem.ip_address})?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Force Logout',
          style: 'destructive',
          onPress: async () => {
            setRevokingId(sessionItem.id);
            try {
              await api.revokeSession(sessionItem.id);
              setSessions((prev) => prev.filter((s) => s.id !== sessionItem.id));
            } catch (err: any) {
              Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal memutus sesi perangkat.'));
            } finally {
              setRevokingId(null);
            }
          },
        },
      ]
    );
  };

  const handleTestApiConnection = async () => {
    if (!apiUrl.trim()) return;
    const normalized = normalizeApiBaseUrl(apiUrl);
    setApiUrl(normalized);
    setIsTestingApi(true);
    setTestApiStatus(null);
    try {
      const baseUrl = normalized.replace(/\/api\/v1\/?$/, '');
      const res = await fetch(`${baseUrl}/health`, { method: 'GET' });
      if (res.ok) {
        setTestApiStatus('✅ Berhasil terhubung ke Server API!');
      } else {
        setTestApiStatus(`⚠️ Server merespon status HTTP ${res.status}`);
      }
    } catch (err: any) {
      setTestApiStatus(
        `❌ ${getFriendlyErrorMessage(err, 'Gagal terhubung ke server. Periksa koneksi Anda.')}`
      );
    } finally {
      setIsTestingApi(false);
    }
  };

  const handleSaveApiUrl = async () => {
    if (!apiUrl.trim()) return;
    const normalized = await updateBaseUrl(apiUrl.trim());
    setApiUrl(normalized);
    await fetchPlatformSettings();
    Alert.alert('Sukses', `Alamat server API berhasil diperbarui ke:\n${normalized}`);
    setShowApiInput(false);
    setTestApiStatus(null);
  };

  const handleResetApiUrl = async () => {
    const defaultUrl = await resetBaseUrl();
    setApiUrl(defaultUrl);
    setTestApiStatus(null);
    await fetchPlatformSettings();
    Alert.alert('Reset Berhasil', `URL Server dikembalikan ke default (.env):\n${defaultUrl}`);
  };

  const handleSelectColor = async (code: string, hex: string, name: string) => {
    await updateThemeColor(code, hex);
    Alert.alert(
      'Tema Diperbarui',
      `Warna tema aplikasi diubah ke ${name} (${hex}) dan disimpan ke database (permana_settings).`
    );
  };

  const handleSaveBrandingText = async () => {
    if (!appTitleInput.trim()) {
      Alert.alert('Perhatian', 'Judul aplikasi wajib diisi.');
      return;
    }
    setIsSavingBranding(true);
    try {
      const res: any = await api.updatePlatformSettings({
        app_title: appTitleInput.trim(),
        footer_copyright_text: footerTextInput.trim(),
      });
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await fetchPlatformSettings();
      }
      Alert.alert('Sukses', 'Identitas aplikasi berhasil disimpan ke permana_settings.');
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal memperbarui pengaturan platform.');
    } finally {
      setIsSavingBranding(false);
    }
  };

  const handleSaveWebAppUrl = async () => {
    if (!webAppUrl.trim()) {
      Alert.alert('Perhatian', 'URL Web Utama PrimeTeam tidak boleh kosong.');
      return;
    }
    setIsSavingWebUrl(true);
    try {
      const res: any = await api.updatePlatformSettings({ web_app_url: webAppUrl.trim() });
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await fetchPlatformSettings();
      }
      Alert.alert(
        'Sukses',
        `URL Web Utama PrimeTeam berhasil disimpan ke database:\n${res?.data?.web_app_url || webAppUrl.trim()}`
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal menyimpan URL Web Utama.');
    } finally {
      setIsSavingWebUrl(false);
    }
  };

  const handleSaveUploadDocPath = async () => {
    if (!uploadDocPath.trim()) {
      Alert.alert('Perhatian', 'Path direktori penyimpanan dokumen tidak boleh kosong.');
      return;
    }
    setIsSavingPath(true);
    try {
      const res: any = await api.updateUploadDocPath(uploadDocPath.trim());
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await fetchPlatformSettings();
      }
      Alert.alert(
        'Sukses',
        `Path penyimpanan upload dokumen berhasil disimpan ke database:\n${uploadDocPath.trim()}`
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal menyimpan path upload dokumen.');
    } finally {
      setIsSavingPath(false);
    }
  };

  const handlePickAndUploadImage = async (target: 'logo' | 'background') => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin Diperlukan', 'Izinkan akses galeri foto untuk memilih gambar.');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.9,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const asset = result.assets[0];
      const fileName =
        asset.fileName ||
        `${target}-${Date.now()}.${asset.uri.split('.').pop()?.toLowerCase() || 'png'}`;
      const mimeType = asset.mimeType || 'image/png';

      const formData = new FormData();
      formData.append('file', {
        uri: asset.uri,
        name: fileName,
        type: mimeType,
      } as any);

      if (target === 'logo') {
        setIsUploadingLogo(true);
        const res: any = await api.uploadLogo(formData);
        if (res?.data) {
          await setPlatformSettings(res.data);
        } else {
          await fetchPlatformSettings();
        }
        Alert.alert('Sukses', 'Logo aplikasi berhasil diunggah dan diperbarui di database.');
      } else {
        setIsUploadingBg(true);
        const res: any = await api.uploadSigninBackground(formData);
        if (res?.data) {
          await setPlatformSettings(res.data);
        } else {
          await fetchPlatformSettings();
        }
        Alert.alert(
          'Sukses',
          'Background halaman login berhasil diunggah dan diperbarui di database.'
        );
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengunggah', err.message || 'Terjadi kesalahan saat mengunggah gambar.');
    } finally {
      setIsUploadingLogo(false);
      setIsUploadingBg(false);
    }
  };

  const handleTogglePreventScreenshot = async (value: boolean) => {
    try {
      const res: any = await api.updatePlatformSettings({ prevent_screenshot: value });
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await setPlatformSettings({ prevent_screenshot: value });
      }
      Alert.alert(
        'Keamanan Diperbarui',
        value
          ? 'Fitur Anti-Screenshot & Screen Recording sekarang AKTIF. Screenshot tidak diizinkan di seluruh aplikasi dan berkas.'
          : 'Fitur Anti-Screenshot berhasil dinonaktifkan.'
      );
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Tidak dapat mengubah pengaturan Anti-Screenshot.');
    }
  };

  const handleToggleSigninBg = async (value: boolean) => {
    try {
      const res: any = await api.updatePlatformSettings({
        show_background_image_in_signin_page: value,
      });
      if (res?.data) {
        await setPlatformSettings(res.data);
      } else {
        await fetchPlatformSettings();
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Tidak dapat mengubah pengaturan background login.');
    }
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
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="Pengaturan" subtitle={`Preferensi ${settings.app_title}`} />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 120 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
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
              <View style={styles.nameBadgeRow}>
                <Text style={styles.name} numberOfLines={1}>
                  {user?.first_name} {user?.last_name}
                </Text>
                <Badge
                  label={roleLabel}
                  color={isAdmin ? primaryColor : '#64748b'}
                />
              </View>
              <Text style={[styles.jobTitle, { color: primaryColor }]}>
                {user?.job_title || roleLabel}
              </Text>
              <Text style={styles.email}>{user?.email}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </View>
        </Card>

        {/* PER-USER PREFERENCE: Personal Chat Display Mode (only shown when Admin enables Personal Chat & backend supports it) */}
        {settings.enable_personal_chat === true && isBackendAvailable && (
          <Card style={styles.brandingCard}>
            <View style={styles.pathHeaderRow}>
              <Ionicons name="chatbubbles-outline" size={20} color={primaryColor} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.subSectionTitle}>Tampilan Chat Perorangan</Text>
                <Text style={styles.mediaItemDesc}>
                  Pilih cara menampilkan akses Chat Perorangan (sinkron dengan Pesan PAAS).
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
              <TouchableOpacity
                style={[
                  {
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: chatDisplayMode === 'bubble' ? primaryColor : '#e2e8f0',
                    backgroundColor: chatDisplayMode === 'bubble' ? `${primaryColor}15` : '#f8fafc',
                    gap: 6,
                  },
                ]}
                onPress={() => setChatDisplayMode('bubble')}
              >
                <Ionicons
                  name="radio-button-on"
                  size={16}
                  color={chatDisplayMode === 'bubble' ? primaryColor : '#64748b'}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: chatDisplayMode === 'bubble' ? primaryColor : '#475569',
                  }}
                >
                  Bubble Mengambang
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  {
                    flex: 1,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingVertical: 10,
                    paddingHorizontal: 12,
                    borderRadius: 10,
                    borderWidth: 1.5,
                    borderColor: chatDisplayMode === 'tab' ? primaryColor : '#e2e8f0',
                    backgroundColor: chatDisplayMode === 'tab' ? `${primaryColor}15` : '#f8fafc',
                    gap: 6,
                  },
                ]}
                onPress={() => setChatDisplayMode('tab')}
              >
                <Ionicons
                  name="albums-outline"
                  size={16}
                  color={chatDisplayMode === 'tab' ? primaryColor : '#64748b'}
                />
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: '700',
                    color: chatDisplayMode === 'tab' ? primaryColor : '#475569',
                  }}
                >
                  Tab Bawah (Pesan)
                </Text>
              </TouchableOpacity>
            </View>
          </Card>
        )}

        {/* PER-USER BIOMETRIC STATUS: Face ID (iOS) / Touch ID (Android) */}
        {settings.enable_biometric_login === true && biometricCaps?.available && (
          <Card style={styles.brandingCard}>
            <View style={styles.pathHeaderRow}>
              <Ionicons name={biometricCaps.iconName} size={20} color={primaryColor} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={styles.subSectionTitle}>
                  Login Biometrik ({biometricCaps.label})
                </Text>
                <Text style={styles.mediaItemDesc}>
                  {hasBiometricCreds
                    ? `Aktif di perangkat ini. Anda bisa masuk menggunakan ${biometricCaps.label} di halaman Login.`
                    : `Belum aktif. Keluar lalu masuk kembali dengan email & kata sandi untuk mengaktifkan ${biometricCaps.label}.`}
                </Text>
              </View>
              <Badge
                label={hasBiometricCreds ? 'Aktif' : 'Belum Aktif'}
                color={hasBiometricCreds ? '#16a34a' : '#64748b'}
              />
            </View>
            {hasBiometricCreds && (
              <TouchableOpacity
                style={{
                  marginTop: 10,
                  paddingVertical: 9,
                  borderRadius: 8,
                  borderWidth: 1,
                  borderColor: '#fecaca',
                  backgroundColor: '#fef2f2',
                  alignItems: 'center',
                }}
                onPress={() => {
                  Alert.alert(
                    `Nonaktifkan ${biometricCaps.label}?`,
                    `Kredensial ${biometricCaps.label} yang tersimpan di perangkat ini akan dihapus.`,
                    [
                      { text: 'Batal', style: 'cancel' },
                      {
                        text: 'Hapus',
                        style: 'destructive',
                        onPress: async () => {
                          await clearBiometricCredentials();
                          setHasBiometricCreds(false);
                        },
                      },
                    ]
                  );
                }}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#dc2626' }}>
                  Nonaktifkan &amp; Hapus Kredensial {biometricCaps.label}
                </Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* =====================================================================
            ADMIN / SUPERADMIN ONLY: TECHNICAL & PLATFORM SETTINGS (permana_settings)
           ===================================================================== */}
        {isAdmin && (
          <>
            <Text style={styles.sectionHeader}>
              Pengaturan Teknis & Tema Platform (permana_settings)
            </Text>

            {/* 1. Branding, Theme Palette, Upload Logo & Upload Background Login */}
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
                  <Text style={styles.dbKeyHint}>Tabel: permana_settings</Text>
                </View>
              </View>

              {/* Upload Logo & Background Login Section */}
              <View style={styles.uploadMediaSection}>
                <Text style={styles.subSectionTitle}>
                  Pengaturan Upload Logo & Background Login
                </Text>

                <View style={styles.mediaActionRow}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.mediaItemTitle}>Upload Logo Aplikasi (site_logo)</Text>
                    <Text style={styles.mediaItemDesc}>
                       Ditampilkan pada halaman Login & Header aplikasi.
                    </Text>
                  </View>
                  <Button
                    title={isUploadingLogo ? 'Mengunggah...' : 'Upload Logo'}
                    size="small"
                    onPress={() => handlePickAndUploadImage('logo')}
                    isLoading={isUploadingLogo}
                    icon={<Ionicons name="image-outline" size={15} color="#ffffff" />}
                    style={{ backgroundColor: primaryColor }}
                  />
                </View>

                <View style={[styles.mediaActionRow, { marginTop: 12 }]}>
                  <View style={{ flex: 1, marginRight: 10 }}>
                    <Text style={styles.mediaItemTitle}>
                      Upload Background Login (signin_page_background)
                    </Text>
                    <Text style={styles.mediaItemDesc}>
                      Gambar latar belakang pada layar masuk aplikasi.
                    </Text>
                  </View>
                  <Button
                    title={isUploadingBg ? 'Mengunggah...' : 'Upload BG'}
                    size="small"
                    onPress={() => handlePickAndUploadImage('background')}
                    isLoading={isUploadingBg}
                    icon={<Ionicons name="images-outline" size={15} color="#ffffff" />}
                    style={{ backgroundColor: primaryColor }}
                  />
                </View>

                {settings.signin_background_url ? (
                  <View style={styles.bgPreviewWrap}>
                    <Image
                      source={{ uri: settings.signin_background_url }}
                      style={styles.bgPreviewImg}
                      resizeMode="cover"
                    />
                  </View>
                ) : null}

                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>
                    Tampilkan Background Gambar di Halaman Login
                  </Text>
                  <Switch
                    value={Boolean(settings.show_background_image_in_signin_page)}
                    onValueChange={handleToggleSigninBg}
                    trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                    thumbColor={
                      settings.show_background_image_in_signin_page ? primaryColor : '#f8fafc'
                    }
                  />
                </View>
              </View>

              {/* App Title & Copyright Form */}
              <View style={styles.paletteSection}>
                <Text style={styles.subSectionTitle}>
                  Identitas Aplikasi (app_title & footer_copyright_text)
                </Text>
                <Input
                  label="Judul Aplikasi (app_title)"
                  value={appTitleInput}
                  onChangeText={setAppTitleInput}
                  placeholder="Indodefence ( IDD )"
                />
                <Input
                  label="Teks Copyright Footer (footer_copyright_text)"
                  value={footerTextInput}
                  onChangeText={setFooterTextInput}
                  placeholder="Medianusa Permana"
                />
                <Button
                  title="Simpan Identitas Platform"
                  size="small"
                  onPress={handleSaveBrandingText}
                  isLoading={isSavingBranding}
                  style={{ alignSelf: 'flex-start', backgroundColor: primaryColor }}
                />
              </View>

              {/* Color Palette */}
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
            </Card>

            {/* 2. Document Upload Path Configuration (upload_doc_path) */}
            <Text style={styles.sectionHeader}>
              Pengaturan Penyimpanan & Server (Khusus Admin)
            </Text>
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="folder-open" size={20} color={primaryColor} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>
                    Path Penyimpanan Upload Dokumen (upload_doc_path)
                  </Text>
                  <Text style={styles.mediaItemDesc}>
                    Direktori tujuan penyimpanan saat pengguna mengunggah dokumen atau berkas.
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 12 }}>
                <Input
                  label="Direktori / Path Upload Dokumen (permana_settings: upload_doc_path)"
                  value={uploadDocPath}
                  onChangeText={setUploadDocPath}
                  placeholder="../paas/files"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <Text style={styles.pathHintText}>
                  Path aktif saat ini: {settings.upload_doc_path || '../paas/files'}
                </Text>
                <Button
                  title="Simpan Path Upload Dokumen"
                  size="small"
                  onPress={handleSaveUploadDocPath}
                  isLoading={isSavingPath}
                  icon={<Ionicons name="save-outline" size={15} color="#ffffff" />}
                  style={{ alignSelf: 'flex-start', marginTop: 8, backgroundColor: primaryColor }}
                />
              </View>
            </Card>

            {/* 3. Server API Configuration */}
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
                    onChangeText={(text) => {
                      setApiUrl(text);
                      setTestApiStatus(null);
                    }}
                    placeholder="https://mobileserver.indodefence.net/api/v1"
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <Text style={styles.pathHintText}>
                    Default (.env): {getDefaultBaseUrl()}. Anda dapat mengisi domain (mis.
                    mobileserver.indodefence.net) atau URL lengkap; aplikasi akan melengkapi
                    format /api/v1 otomatis.
                  </Text>
                  {testApiStatus ? (
                    <Text style={styles.testStatusText}>{testApiStatus}</Text>
                  ) : null}
                  <View style={styles.apiActionRow}>
                    <Button
                      title={isTestingApi ? 'Menguji...' : 'Tes Koneksi'}
                      variant="outline"
                      size="small"
                      onPress={handleTestApiConnection}
                      isLoading={isTestingApi}
                    />
                    <Button
                      title="Reset Default"
                      variant="outline"
                      size="small"
                      onPress={handleResetApiUrl}
                    />
                    <Button
                      title="Simpan URL Server"
                      onPress={handleSaveApiUrl}
                      size="small"
                      style={{ backgroundColor: primaryColor }}
                    />
                  </View>
                </View>
              )}
            </Card>

            {/* 4. URL Portal Web Utama PrimeTeam (web_app_url) */}
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="globe-outline" size={20} color={primaryColor} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>
                    URL Web Utama PrimeTeam (web_app_url)
                  </Text>
                  <Text style={styles.mediaItemDesc}>
                    Rujukan portal web utama untuk fitur lanjutan (Reports, Team Management, dll).
                  </Text>
                </View>
              </View>

              <View style={{ marginTop: 12 }}>
                <Input
                  label="URL Website PrimeTeam Utama"
                  value={webAppUrl}
                  onChangeText={setWebAppUrl}
                  placeholder="https://indodefence.net"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
                <View style={styles.apiActionRow}>
                  <Button
                    title="Simpan URL Web"
                    size="small"
                    onPress={handleSaveWebAppUrl}
                    isLoading={isSavingWebUrl}
                    icon={<Ionicons name="save-outline" size={15} color="#ffffff" />}
                    style={{ backgroundColor: primaryColor }}
                  />
                  <Button
                    title="Buka Web"
                    variant="outline"
                    size="small"
                    onPress={() => {
                      const url = settings.web_app_url || 'https://indodefence.net';
                      Linking.openURL(url).catch(() => {});
                    }}
                    icon={<Ionicons name="open-outline" size={15} color={primaryColor} />}
                  />
                </View>
              </View>
            </Card>

            {/* 5. Keamanan: Anti-Screenshot, Anti-Root & Visibilitas Web Portal */}
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="shield-checkmark-outline" size={20} color={primaryColor} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>
                    Proteksi Anti-Screenshot & Rekaman Layar
                  </Text>
                  <Text style={styles.mediaItemDesc}>
                    Mencegah tangkapan layar pada aplikasi serta memproteksi file & dokumen yang dibagikan.
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.prevent_screenshot)}
                  onValueChange={handleTogglePreventScreenshot}
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.prevent_screenshot ? primaryColor : '#f8fafc'}
                />
              </View>

              <View style={[styles.divider, { marginVertical: 12, marginHorizontal: 0 }]} />

              <View style={styles.pathHeaderRow}>
                <Ionicons name="phone-portrait-outline" size={20} color="#dc2626" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>Blokir Perangkat Root / Jailbreak</Text>
                  <Text style={styles.mediaItemDesc}>
                    Jika aktif, perangkat yang terdeteksi di-root/jailbreak diblokir saat membuka aplikasi.
                  </Text>
                </View>
                <Switch
                  value={settings.allow_rooted_device === false}
                  onValueChange={(block) =>
                    handleQuickSettingToggle(
                      { allow_rooted_device: !block },
                      'Keamanan Perangkat',
                      block
                        ? 'Perangkat Root/Jailbreak sekarang DIBLOKIR.'
                        : 'Pemblokiran perangkat Root/Jailbreak dinonaktifkan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: '#fca5a5' }}
                  thumbColor={settings.allow_rooted_device === false ? '#dc2626' : '#f8fafc'}
                />
              </View>

              <View style={[styles.divider, { marginVertical: 12, marginHorizontal: 0 }]} />

              <View style={styles.pathHeaderRow}>
                <Ionicons name="globe-outline" size={20} color={primaryColor} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>Tampilkan URL Web Portal</Text>
                  <Text style={styles.mediaItemDesc}>
                    Atur apakah tombol akses menuju web portal utama ditampilkan pada aplikasi mobile.
                  </Text>
                </View>
                <Switch
                  value={settings.show_web_portal_url !== false}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { show_web_portal_url: val },
                      'Visibilitas Web Portal',
                      val ? 'Tautan Web Portal ditampilkan.' : 'Tautan Web Portal disembunyikan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.show_web_portal_url !== false ? primaryColor : '#f8fafc'}
                />
              </View>
            </Card>

            {/* 6. Proteksi Cloudflare (Eksklusif Admin) */}
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="cloud-done-outline" size={20} color="#f59e0b" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>Proteksi Cloudflare (Anti-Bypass IP)</Text>
                  <Text style={styles.mediaItemDesc}>
                    Memblokir akses langsung ke IP server jika tidak melalui proxy Cloudflare (CF-Connecting-IP & CF-Ray).
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.cloudflare_enabled)}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { cloudflare_enabled: val },
                      'Proteksi Cloudflare',
                      val
                        ? 'Proteksi Cloudflare AKTIF. Akses langsung ke IP server diblokir.'
                        : 'Proteksi Cloudflare dinonaktifkan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: '#fde68a' }}
                  thumbColor={settings.cloudflare_enabled ? '#d97706' : '#f8fafc'}
                />
              </View>
              <Input
                label="Kunci Secret Proxy Cloudflare (Opsional: X-CF-Proxy-Secret)"
                value={cfProxySecret}
                onChangeText={setCfProxySecret}
                placeholder="Kosongkan jika hanya validasi CF-Connecting-IP & CF-Ray"
                autoCapitalize="none"
              />
              <Input
                label="Cloudflare Turnstile Site Key (Opsional)"
                value={cfTurnstileSiteKey}
                onChangeText={setCfTurnstileSiteKey}
                placeholder="0x4AAAAAAA..."
                autoCapitalize="none"
              />
              <Button
                title="Simpan Konfigurasi Cloudflare"
                size="small"
                isLoading={isSavingCf}
                onPress={handleSaveCloudflareConfig}
                style={{ backgroundColor: primaryColor, alignSelf: 'flex-start' }}
              />
            </Card>

            {/* 7. Durasi Session Mobile, Batas Upload & Manajemen Perangkat Aktif */}
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="hardware-chip-outline" size={20} color={primaryColor} />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>
                    Session Mobile, Batas Upload & Device Manager
                  </Text>
                  <Text style={styles.mediaItemDesc}>
                    Atur durasi sesi login (jam), batas maksimal ukuran file upload (MB), dan kelola perangkat yang sedang login.
                  </Text>
                </View>
              </View>
              <Input
                label="Durasi Session Mobile (dalam Jam, mis. 24 = 1 Hari, 168 = 7 Hari)"
                value={sessionTimeoutHours}
                onChangeText={setSessionTimeoutHours}
                keyboardType="numeric"
                placeholder="168"
              />
              <Input
                label="Maksimal Ukuran File Upload (MB)"
                value={maxUploadMb}
                onChangeText={setMaxUploadMb}
                keyboardType="numeric"
                placeholder="25"
              />
              <View style={styles.apiActionRow}>
                <Button
                  title="Simpan Session & Upload"
                  size="small"
                  isLoading={isSavingSessionAndUpload}
                  onPress={handleSaveSessionAndUpload}
                  style={{ backgroundColor: primaryColor }}
                />
                <Button
                  title="Kelola Perangkat Aktif"
                  size="small"
                  variant="outline"
                  onPress={handleOpenSessionsModal}
                  icon={<Ionicons name="phone-portrait-outline" size={14} color={primaryColor} />}
                />
              </View>
            </Card>

            {/* 8. Penamaan Modul (Project vs Departemen) & Fitur Modular */}
            <Card style={styles.brandingCard}>
              <Text style={styles.subSectionTitle}>Istilah Modul & Fitur Modular Frontend</Text>
              <Text style={[styles.mediaItemDesc, { marginBottom: 10 }]}>
                Pilih istilah tampilan modul utama dan aktifkan/nonaktifkan fitur pada aplikasi mobile.
              </Text>
              <View style={[styles.termRow, { flexWrap: 'wrap' }]}>
                <TouchableOpacity
                  style={[
                    styles.termBtn,
                    settings.project_terminology !== 'department' &&
                      settings.project_terminology !== 'bidang' && {
                        backgroundColor: primaryColor,
                        borderColor: primaryColor,
                      },
                  ]}
                  onPress={() =>
                    handleQuickSettingToggle(
                      { project_terminology: 'project' },
                      'Mode Istilah',
                      'Tampilan modul diubah menjadi Project / Tugas.'
                    )
                  }
                >
                  <Text
                    style={[
                      styles.termBtnText,
                      settings.project_terminology !== 'department' &&
                        settings.project_terminology !== 'bidang' && { color: '#ffffff' },
                    ]}
                  >
                    Project / Tugas
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.termBtn,
                    settings.project_terminology === 'department' && {
                      backgroundColor: primaryColor,
                      borderColor: primaryColor,
                    },
                  ]}
                  onPress={() =>
                    handleQuickSettingToggle(
                      { project_terminology: 'department' },
                      'Mode Istilah',
                      'Tampilan modul diubah menjadi Departemen / Tugas.'
                    )
                  }
                >
                  <Text
                    style={[
                      styles.termBtnText,
                      settings.project_terminology === 'department' && { color: '#ffffff' },
                    ]}
                  >
                    Departemen
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.termBtn,
                    settings.project_terminology === 'bidang' && {
                      backgroundColor: primaryColor,
                      borderColor: primaryColor,
                    },
                  ]}
                  onPress={() =>
                    handleQuickSettingToggle(
                      { project_terminology: 'bidang' },
                      'Mode Istilah',
                      'Tampilan modul diubah menjadi Bidang & Bagian.'
                    )
                  }
                >
                  <Text
                    style={[
                      styles.termBtnText,
                      settings.project_terminology === 'bidang' && { color: '#ffffff' },
                    ]}
                  >
                    Bidang / Bagian
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={[styles.divider, { marginVertical: 10, marginHorizontal: 0 }]} />

              <TouchableOpacity
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingVertical: 10,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  backgroundColor: `${primaryColor}12`,
                  marginBottom: 10,
                }}
                onPress={() => navigation.navigate('UserRoleManagement')}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Ionicons name="people-outline" size={20} color={primaryColor} />
                  <View>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a' }}>
                      Manajemen User, Role & Lintas-Kabag
                    </Text>
                    <Text style={{ fontSize: 11, color: '#64748b' }}>
                      Kelola Pimpinan, Kabid, Kabag, Anggota & akses
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={primaryColor} />
              </TouchableOpacity>

              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Tampilkan Modul Todo (show_todo)</Text>
                <Switch
                  value={settings.show_todo !== false}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { show_todo: val },
                      'Modul Todo',
                      val ? 'Modul Todo ditampilkan.' : 'Modul Todo disembunyikan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.show_todo !== false ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Tampilkan Mode Task Kanban (show_kanban)</Text>
                <Switch
                  value={settings.show_kanban !== false}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { show_kanban: val },
                      'Mode Kanban',
                      val ? 'Mode Kanban ditampilkan.' : 'Mode Kanban disembunyikan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.show_kanban !== false ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Tampilkan Sistem Absensi (show_attendance)</Text>
                <Switch
                  value={settings.show_attendance !== false}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { show_attendance: val },
                      'Sistem Absensi',
                      val ? 'Sistem Absensi ditampilkan.' : 'Sistem Absensi disembunyikan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.show_attendance !== false ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Tampilkan Login dengan Google (enable_google_login)</Text>
                <Switch
                  value={settings.enable_google_login !== false}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { enable_google_login: val },
                      'Login dengan Google',
                      val
                        ? 'Tombol Login dengan Google ditampilkan di halaman Login.'
                        : 'Tombol Login dengan Google disembunyikan dari halaman Login.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.enable_google_login !== false ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Aktifkan Chat Perorangan PAAS (enable_personal_chat)</Text>
                <Switch
                  value={settings.enable_personal_chat === true}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { enable_personal_chat: val },
                      'Chat Perorangan PAAS',
                      val
                        ? 'Chat Perorangan (Bubble/Tab) diaktifkan untuk seluruh pengguna.'
                        : 'Chat Perorangan disembunyikan dari seluruh pengguna.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.enable_personal_chat === true ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>Aktifkan Kirim Suara / Voice Note (enable_voice_note)</Text>
                <Switch
                  value={settings.enable_voice_note === true}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { enable_voice_note: val },
                      'Kirim Suara (Voice Note)',
                      val
                        ? 'Tombol rekam pesan suara diaktifkan pada Chat Perorangan.'
                        : 'Tombol rekam pesan suara disembunyikan dari Chat Perorangan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.enable_voice_note === true ? primaryColor : '#f8fafc'}
                />
              </View>
              <View style={styles.modularRow}>
                <Text style={styles.modularLabel}>
                  Aktifkan Login Biometrik Face ID / Touch ID (enable_biometric_login)
                </Text>
                <Switch
                  value={settings.enable_biometric_login === true}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { enable_biometric_login: val },
                      'Login Biometrik',
                      val
                        ? 'Login Biometrik (Face ID iOS / Sidik Jari Android) diaktifkan.'
                        : 'Login Biometrik disembunyikan dari seluruh pengguna.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: `${primaryColor}88` }}
                  thumbColor={settings.enable_biometric_login === true ? primaryColor : '#f8fafc'}
                />
              </View>
            </Card>

            {/* 9. Kredensial Pusher Realtime & Google Sign-In */}
            <Card style={styles.brandingCard}>
              <View style={styles.pathHeaderRow}>
                <Ionicons name="radio-outline" size={20} color="#059669" />
                <View style={{ flex: 1, marginLeft: 10 }}>
                  <Text style={styles.subSectionTitle}>Pusher Realtime & Google Sign-In</Text>
                  <Text style={styles.mediaItemDesc}>
                    Sinkron dengan kredensial Pusher web portal (paas) untuk notifikasi HP & chat realtime.
                  </Text>
                </View>
                <Switch
                  value={Boolean(settings.enable_push_notification)}
                  onValueChange={(val) =>
                    handleQuickSettingToggle(
                      { enable_push_notification: val },
                      'Pusher Realtime',
                      val ? 'Pusher Realtime diaktifkan.' : 'Pusher Realtime dinonaktifkan.'
                    )
                  }
                  trackColor={{ false: '#cbd5e1', true: '#6ee7b7' }}
                  thumbColor={settings.enable_push_notification ? '#059669' : '#f8fafc'}
                />
              </View>
              <Input
                label="Pusher App ID"
                value={pusherAppId}
                onChangeText={setPusherAppId}
                placeholder="2150512"
                autoCapitalize="none"
              />
              <Input
                label="Pusher Key"
                value={pusherKey}
                onChangeText={setPusherKey}
                placeholder="7de7f619298e92a8bf0e"
                autoCapitalize="none"
              />
              <Input
                label="Pusher Secret"
                value={pusherSecret}
                onChangeText={setPusherSecret}
                placeholder="••••••••••••"
                isPassword
              />
              <Input
                label="Pusher Cluster"
                value={pusherCluster}
                onChangeText={setPusherCluster}
                placeholder="ap1"
                autoCapitalize="none"
              />
              <Input
                label="Google OAuth Client ID (Tipe Web Application — Android, iOS & Web)"
                value={googleClientId}
                onChangeText={setGoogleClientId}
                placeholder="xxxx.apps.googleusercontent.com"
                autoCapitalize="none"
              />
              <Input
                label="Google OAuth Client Secret (Tipe Web Application)"
                value={googleClientSecret}
                onChangeText={setGoogleClientSecret}
                placeholder="GOCSPX-..."
                isPassword
              />
              <Text style={styles.pathHintText}>
                Authorized Redirect URI di Google Cloud Console:{'\n'}
                https://mobileserver.indodefence.net/api/v1/auth/google/callback
              </Text>
              <Button
                title="Simpan Kredensial Pusher & Google"
                size="small"
                isLoading={isSavingPusher}
                onPress={handleSavePusherAndGoogle}
                style={{ backgroundColor: primaryColor, alignSelf: 'flex-start' }}
              />
            </Card>
          </>
        )}

        {/* =====================================================================
            GENERAL ACCOUNT & APP PREFERENCES (VISIBLE TO ALL ROLES)
           ===================================================================== */}
        <Text style={styles.sectionHeader}>Akun & Preferensi</Text>
        <Card style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate('Profile')}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="person-outline" size={20} color={primaryColor} />
              <Text style={styles.menuLabel}>Detail Profil Saya</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#94a3b8" />
          </TouchableOpacity>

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
              <Ionicons name="logo-google" size={20} color="#059669" />
              <Text style={styles.menuLabel}>Integrasi Google Drive</Text>
            </View>
            <Text style={[styles.menuValue, { color: '#059669', fontWeight: '700' }]}>
              {settings.google_drive_enabled ? 'Aktif (Terhubung)' : 'Penyimpanan Lokal'}
            </Text>
          </View>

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
              <Text style={styles.menuLabel}>Hak Akses Akun</Text>
            </View>
            <Text style={styles.menuValue}>{roleLabel}</Text>
          </View>

          {settings.show_web_portal_url !== false && Boolean(settings.web_app_url) && (
            <>
              <View style={styles.divider} />
              <TouchableOpacity
                style={styles.menuItem}
                onPress={() => Linking.openURL(settings.web_app_url).catch(() => {})}
              >
                <View style={styles.menuLeft}>
                  <Ionicons name="globe-outline" size={20} color={primaryColor} />
                  <Text style={styles.menuLabel}>Buka Portal Web Utama</Text>
                </View>
                <Ionicons name="open-outline" size={18} color={primaryColor} />
              </TouchableOpacity>
            </>
          )}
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
      </KeyboardAvoidingView>

      {/* Admin Device & Session Management Modal */}
      <Modal
        visible={showSessionsModal}
        animationType="slide"
        onRequestClose={() => setShowSessionsModal(false)}
      >
        <View
          style={[
            styles.safeArea,
            {
              paddingTop: Math.max(
                insets.top,
                Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
              ),
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}
        >
          <View style={styles.modalHeaderBar}>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setShowSessionsModal(false)}
            >
              <Ionicons name="arrow-back" size={20} color="#0f172a" />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitleText}>Manajemen Sesi & Perangkat Aktif</Text>
              <Text style={styles.modalSubText}>
                {sessions.length} perangkat aktif • Force Logout tersedia
              </Text>
            </View>
            <TouchableOpacity style={styles.modalCloseBtn} onPress={loadActiveSessions}>
              <Ionicons name="refresh" size={18} color={primaryColor} />
            </TouchableOpacity>
          </View>

          {isLoadingSessions ? (
            <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
              <ActivityIndicator size="large" color={primaryColor} />
              <Text style={{ marginTop: 10, color: '#64748b' }}>Memuat daftar sesi perangkat...</Text>
            </View>
          ) : (
            <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 32 }}>
              {sessions.length === 0 ? (
                <Text style={{ textAlign: 'center', color: '#64748b', marginTop: 32 }}>
                  Belum ada sesi perangkat mobile yang aktif.
                </Text>
              ) : (
                sessions.map((s) => (
                  <Card key={s.id} style={styles.sessionCard}>
                    <View style={styles.sessionTopRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.sessionUserName}>{s.user_name}</Text>
                        <Text style={styles.sessionUserEmail}>
                          {s.user_email} • {s.role_title}
                        </Text>
                      </View>
                      <TouchableOpacity
                        style={styles.forceLogoutBtn}
                        onPress={() => handleRevokeSession(s)}
                        disabled={revokingId === s.id}
                      >
                        {revokingId === s.id ? (
                          <ActivityIndicator size="small" color="#dc2626" />
                        ) : (
                          <>
                            <Ionicons name="power-outline" size={14} color="#dc2626" />
                            <Text style={styles.forceLogoutText}>Putus</Text>
                          </>
                        )}
                      </TouchableOpacity>
                    </View>
                    <View style={styles.sessionMetaBox}>
                      <Text style={styles.sessionMetaLine}>
                        📱 {s.device_brand} {s.device_model} ({s.os_name} {s.os_version})
                      </Text>
                      <Text style={styles.sessionMetaLine}>🆔 Device ID: {s.device_id}</Text>
                      <Text style={styles.sessionMetaLine}>🌐 IP Address: {s.ip_address}</Text>
                      <Text style={styles.sessionMetaLine}>
                        🕒 Aktivitas Terakhir:{' '}
                        {s.last_active_at ? new Date(s.last_active_at).toLocaleString('id-ID') : '-'}
                      </Text>
                    </View>
                  </Card>
                ))
              )}
            </ScrollView>
          )}
        </View>
      </Modal>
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
    marginRight: 8,
  },
  nameBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  name: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    flexShrink: 1,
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
    height: 40,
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
  dbKeyHint: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 2,
    fontWeight: '600',
  },
  uploadMediaSection: {
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  subSectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
    marginBottom: 8,
  },
  mediaActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  mediaItemTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  mediaItemDesc: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  bgPreviewWrap: {
    marginTop: 10,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  bgPreviewImg: {
    width: '100%',
    height: 90,
    backgroundColor: '#0f172a',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingVertical: 4,
  },
  switchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
    marginRight: 10,
  },
  paletteSection: {
    marginTop: 16,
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
  pathHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  pathHintText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: -4,
    marginBottom: 4,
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
  apiActionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    marginTop: 6,
  },
  testStatusText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    marginBottom: 8,
  },
  logoutBtn: {
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    marginTop: 8,
    marginBottom: 32,
  },
  termRow: {
    flexDirection: 'row',
    gap: 8,
  },
  termBtn: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  termBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  modularRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  modularLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    flex: 1,
    paddingRight: 10,
  },
  modalHeaderBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  modalCloseBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitleText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalSubText: {
    fontSize: 12,
    color: '#64748b',
  },
  sessionCard: {
    padding: 14,
    marginBottom: 12,
  },
  sessionTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
  },
  sessionUserName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  sessionUserEmail: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  forceLogoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  forceLogoutText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#dc2626',
  },
  sessionMetaBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  sessionMetaLine: {
    fontSize: 12,
    color: '#334155',
  },
});
