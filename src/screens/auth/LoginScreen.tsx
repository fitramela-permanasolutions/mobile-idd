import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Modal,
  Alert,
  Image,
  ImageBackground,
} from 'react-native';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { Ionicons } from '@expo/vector-icons';
import { getCurrentBaseUrl, updateBaseUrl } from '../../api/client';

export const LoginScreen = () => {
  const [email, setEmail] = useState('melania.fitra@permanasolutions.com');
  const [password, setPassword] = useState('password123');
  const { login, isLoading, error, clearError } = useAuthStore();
  const { settings, fetchPlatformSettings } = usePlatformStore();

  const primaryColor = settings.primary_color || '#00628d';
  const [logoError, setLogoError] = useState(false);

  // Server URL Configuration State
  const [serverUrl, setServerUrl] = useState('');
  const [showServerModal, setShowServerModal] = useState(false);
  const [testStatus, setTestStatus] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    getCurrentBaseUrl().then((url) => setServerUrl(url));
    fetchPlatformSettings();
  }, [fetchPlatformSettings]);

  const handleLogin = async () => {
    if (!email || !password) return;
    await login(email.trim(), password);
  };

  const handleTestConnection = async () => {
    if (!serverUrl.trim()) return;
    setIsTesting(true);
    setTestStatus(null);
    try {
      const baseUrl = serverUrl.trim().replace(/\/api\/v1\/?$/, '');
      const healthUrl = `${baseUrl}/health`;
      const res = await fetch(healthUrl, { method: 'GET' });
      if (res.ok) {
        setTestStatus('✅ Berhasil Terhubung ke Server!');
      } else {
        setTestStatus(`⚠️ Server merespon status HTTP ${res.status}`);
      }
    } catch (err: any) {
      setTestStatus(`❌ Gagal: ${err.message || 'Network unreachable'}`);
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveServerUrl = async () => {
    if (!serverUrl.trim()) return;
    await updateBaseUrl(serverUrl.trim());
    await fetchPlatformSettings();
    setShowServerModal(false);
    setTestStatus(null);
    Alert.alert('Sukses', `Alamat server API berhasil diubah ke:\n${serverUrl.trim()}`);
  };

  const content = (
    <SafeAreaView style={styles.safeAreaTransparent}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Dynamic Logo & App Title from DB (permana_settings) */}
          <View style={styles.header}>
            {settings.show_logo_in_signin_page && settings.site_logo_url && !logoError ? (
              <View style={styles.logoCard}>
                <Image
                  source={{ uri: settings.site_logo_url }}
                  style={styles.siteLogoImage}
                  resizeMode="contain"
                  onError={() => setLogoError(true)}
                />
              </View>
            ) : (
              <View style={[styles.logoBadge, { backgroundColor: primaryColor, shadowColor: primaryColor }]}>
                <Ionicons name="layers" size={36} color="#ffffff" />
              </View>
            )}
            <Text style={styles.brandTitle}>{settings.app_title}</Text>
            <Text style={styles.brandSubtitle}>{settings.footer_copyright_text}</Text>
          </View>

          {/* Form Card */}
          <View style={styles.card}>
            <Text style={styles.formTitle}>Masuk ke Akun Anda</Text>
            <Text style={styles.formDescription}>
              Gunakan email & kata sandi yang terdaftar pada portal {settings.app_title}.
            </Text>

            {error && (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={18} color="#ef4444" style={{ marginRight: 6 }} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <Input
              label="Alamat Email"
              placeholder="nama@permanasolutions.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              leftIcon="mail-outline"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (error) clearError();
              }}
            />

            <Input
              label="Kata Sandi"
              placeholder="••••••••"
              isPassword
              leftIcon="lock-closed-outline"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (error) clearError();
              }}
            />

            <TouchableOpacity style={styles.forgotBtn}>
              <Text style={[styles.forgotText, { color: primaryColor }]}>Lupa kata sandi?</Text>
            </TouchableOpacity>

            <Button
              title="Masuk Sekarang"
              onPress={handleLogin}
              isLoading={isLoading}
              size="large"
              style={{ backgroundColor: primaryColor }}
            />

            {/* Server Settings Button */}
            <TouchableOpacity
              style={styles.serverSettingsBtn}
              onPress={() => setShowServerModal(true)}
            >
              <Ionicons name="server-outline" size={15} color="#64748b" style={{ marginRight: 6 }} />
              <Text style={styles.serverSettingsText} numberOfLines={1}>
                Server: {serverUrl || 'Default'}
              </Text>
              <Ionicons name="settings-outline" size={14} color="#64748b" style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            {/* Quick Info Hint */}
            <View style={styles.hintContainer}>
              <View style={styles.hintRow}>
                <Ionicons
                  name={settings.google_drive_enabled ? 'logo-google' : 'cloud-done-outline'}
                  size={14}
                  color={primaryColor}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.hintTitle}>
                  {settings.google_drive_enabled
                    ? 'Google Drive Storage & MySQL Terintegrasi'
                    : 'Database MySQL Terintegrasi'}
                </Text>
              </View>
              <Text style={styles.hintText}>
                Tema & logo disinkronisasi otomatis dari pengaturan platform ({settings.app_title})
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Server Config Modal */}
      <Modal
        visible={showServerModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowServerModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Ionicons name="server" size={24} color={primaryColor} style={{ marginRight: 8 }} />
              <Text style={styles.modalTitle}>Konfigurasi Server API</Text>
            </View>

            <Text style={styles.modalDescription}>
              Jika menggunakan HP fisik (Expo Go), pastikan menggunakan IP Laptop di Wi-Fi yang sama (bukan localhost).
            </Text>

            <Input
              label="Base URL API"
              placeholder="http://192.168.77.175:5000/api/v1"
              value={serverUrl}
              onChangeText={(text) => {
                setServerUrl(text);
                setTestStatus(null);
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />

            {testStatus && (
              <View
                style={[
                  styles.testStatusBox,
                  testStatus.startsWith('✅') ? styles.statusSuccess : styles.statusError,
                ]}
              >
                <Text style={styles.statusText}>{testStatus}</Text>
              </View>
            )}

            <View style={styles.modalButtons}>
              <Button
                title={isTesting ? 'Menguji...' : 'Tes Koneksi'}
                variant="outline"
                onPress={handleTestConnection}
                isLoading={isTesting}
                style={{ flex: 1, marginRight: 8 }}
              />
              <Button
                title="Simpan"
                onPress={handleSaveServerUrl}
                style={{ flex: 1, backgroundColor: primaryColor }}
              />
            </View>

            <TouchableOpacity
              style={styles.closeModalBtn}
              onPress={() => {
                setShowServerModal(false);
                setTestStatus(null);
              }}
            >
              <Text style={styles.closeModalText}>Tutup</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );

  if (settings.show_background_image_in_signin_page && settings.signin_background_url) {
    return (
      <ImageBackground
        source={{ uri: settings.signin_background_url }}
        style={styles.bgImage}
        resizeMode="cover"
      >
        <View style={styles.bgOverlay}>{content}</View>
      </ImageBackground>
    );
  }

  return <View style={[styles.bgFallback, { backgroundColor: '#0f172a' }]}>{content}</View>;
};

const styles = StyleSheet.create({
  bgImage: {
    flex: 1,
  },
  bgOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
  },
  bgFallback: {
    flex: 1,
  },
  safeAreaTransparent: {
    flex: 1,
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  header: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoCard: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 18,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  siteLogoImage: {
    width: 170,
    height: 52,
  },
  logoBadge: {
    width: 68,
    height: 68,
    borderRadius: 20,
    backgroundColor: '#00628d',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  brandTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  brandSubtitle: {
    fontSize: 13,
    color: '#cbd5e1',
    marginTop: 4,
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 6,
  },
  formTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  formDescription: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 20,
    lineHeight: 18,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    flex: 1,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },
  forgotText: {
    fontSize: 13,
    color: '#00628d',
    fontWeight: '600',
  },
  serverSettingsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  serverSettingsText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
    maxWidth: '80%',
  },
  hintContainer: {
    marginTop: 18,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  hintTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
  },
  hintText: {
    fontSize: 11,
    color: '#64748b',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  modalDescription: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 16,
    lineHeight: 18,
  },
  testStatusBox: {
    padding: 10,
    borderRadius: 8,
    marginBottom: 14,
  },
  statusSuccess: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  statusError: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  statusText: {
    fontSize: 13,
    fontWeight: '500',
  },
  modalButtons: {
    flexDirection: 'row',
    marginTop: 8,
  },
  closeModalBtn: {
    alignItems: 'center',
    marginTop: 14,
    padding: 8,
  },
  closeModalText: {
    fontSize: 14,
    color: '#64748b',
    fontWeight: '600',
  },
});
