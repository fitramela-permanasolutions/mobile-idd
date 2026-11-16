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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getFriendlyErrorMessage } from '../../utils/errorHandler';
import * as ImagePicker from 'expo-image-picker';
import * as ScreenCapture from 'expo-screen-capture';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { Badge } from '../../components/Badge';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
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

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuthStore();
  const { settings, updateThemeColor, fetchPlatformSettings, setPlatformSettings } =
    usePlatformStore();

  const isAdmin = isAdminOrSuperAdmin(user);
  const roleLabel = getUserRoleLabel(user);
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

  useEffect(() => {
    if (isAdmin) {
      getCurrentBaseUrl().then((url) => setApiUrl(url));
    }
  }, [isAdmin]);

  useEffect(() => {
    setUploadDocPath(settings.upload_doc_path || '../paas/files');
    setWebAppUrl(settings.web_app_url || 'https://indodefence.net');
    setAppTitleInput(settings.app_title || '');
    setFooterTextInput(settings.footer_copyright_text || '');
  }, [
    settings.upload_doc_path,
    settings.web_app_url,
    settings.app_title,
    settings.footer_copyright_text,
  ]);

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
      if (value) {
        await ScreenCapture.preventScreenCaptureAsync().catch(() => {});
      } else {
        await ScreenCapture.allowScreenCaptureAsync().catch(() => {});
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
        behavior="padding"
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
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

            {/* 5. Keamanan & Anti-Screenshot (prevent_screenshot) */}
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
});
