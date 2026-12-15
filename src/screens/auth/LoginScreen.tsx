import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  TouchableOpacity,
  Image,
  ImageBackground,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Input } from '../../components/Input';

WebBrowser.maybeCompleteAuthSession();
import { Button } from '../../components/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import {
  getCurrentBaseUrl,
  updateBaseUrl,
  resetBaseUrl,
  normalizeApiBaseUrl,
  getDefaultBaseUrl,
} from '../../api/client';
import { getFriendlyErrorMessage, isDebugMode } from '../../utils/errorHandler';
import {
  BiometricCapabilities,
  getBiometricCapabilities,
  authenticateWithBiometric,
  getBiometricCredentials,
  hasSavedBiometricCredentials,
  saveBiometricCredentials,
  clearBiometricCredentials,
} from '../../utils/biometricAuth';
import { Ionicons } from '@expo/vector-icons';

export const LoginScreen = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [biometricCaps, setBiometricCaps] = useState<BiometricCapabilities | null>(null);
  const [hasBiometricCreds, setHasBiometricCreds] = useState(false);
  const { login, googleLogin, isLoading, error, setError, clearError } = useAuthStore();
  const { settings, fetchPlatformSettings } = usePlatformStore();

  const primaryColor = settings.primary_color || '#00628d';
  const [logoError, setLogoError] = useState(false);

  // Server URL toggleable config state
  const [showServerConfig, setShowServerConfig] = useState(false);
  const [activeApiUrl, setActiveApiUrl] = useState(getDefaultBaseUrl());
  const [serverUrlInput, setServerUrlInput] = useState(getDefaultBaseUrl());
  const [isTestingServer, setIsTestingServer] = useState(false);
  const [serverTestStatus, setServerTestStatus] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  useEffect(() => {
    fetchPlatformSettings();
    getCurrentBaseUrl().then((url) => {
      setActiveApiUrl(url);
      setServerUrlInput(url);
    });
    Promise.all([getBiometricCapabilities(), hasSavedBiometricCredentials()])
      .then(([caps, saved]) => {
        setBiometricCaps(caps);
        setHasBiometricCreds(saved);
      })
      .catch(() => {});
  }, [fetchPlatformSettings]);

  const handleTestServerUrl = async () => {
    const normalized = normalizeApiBaseUrl(serverUrlInput);
    setServerUrlInput(normalized);
    setIsTestingServer(true);
    setServerTestStatus(null);
    try {
      const rootUrl = normalized.replace(/\/api\/v\d+\/?$/i, '');
      const res = await fetch(`${rootUrl}/health`, { method: 'GET' });
      if (res.ok) {
        setServerTestStatus({ ok: true, message: '✅ Berhasil terhubung ke server!' });
      } else {
        setServerTestStatus({
          ok: false,
          message: `⚠️ Server merespon status HTTP ${res.status}`,
        });
      }
    } catch (err: any) {
      setServerTestStatus({
        ok: false,
        message: `❌ ${getFriendlyErrorMessage(err, 'Gagal terhubung ke server. Periksa koneksi Anda.')}`,
      });
    } finally {
      setIsTestingServer(false);
    }
  };

  const handleSaveServerUrl = async () => {
    const normalized = await updateBaseUrl(serverUrlInput);
    setServerUrlInput(normalized);
    setActiveApiUrl(normalized);
    setServerTestStatus(null);
    await fetchPlatformSettings();
    Alert.alert('Sukses', `Server API diatur ke:\n${normalized}`);
    setShowServerConfig(false);
  };

  const handleResetServerUrl = async () => {
    const defaultUrl = await resetBaseUrl();
    setServerUrlInput(defaultUrl);
    setActiveApiUrl(defaultUrl);
    setServerTestStatus(null);
    await fetchPlatformSettings();
    Alert.alert('Reset Berhasil', `Server API dikembalikan ke default:\n${defaultUrl}`);
  };

  useEffect(() => {
    setLogoError(false);
  }, [settings.site_logo_url]);

  const handleLogin = async () => {
    clearError();
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Alamat email tidak boleh kosong.');
      return;
    }
    if (!trimmedEmail.includes('@') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError('Format email tidak valid, wajib menyertakan tanda @.');
      return;
    }
    if (!password || !password.trim()) {
      setError('Kata sandi tidak boleh kosong.');
      return;
    }
    const success = await login(trimmedEmail, password);
    if (success && settings.enable_biometric_login === true && biometricCaps?.available) {
      if (hasBiometricCreds) {
        // Keep stored encrypted credentials updated for the signed-in account
        saveBiometricCredentials(trimmedEmail, password).catch(() => {});
      } else {
        const bioLabel = biometricCaps.label;
        Alert.alert(
          `Aktifkan ${bioLabel}?`,
          `Simpan kredensial terenkripsi di perangkat ini agar login berikutnya cukup menggunakan ${bioLabel}.`,
          [
            { text: 'Nanti Saja', style: 'cancel' },
            {
              text: 'Aktifkan',
              onPress: () => {
                saveBiometricCredentials(trimmedEmail, password).catch(() => {});
              },
            },
          ]
        );
      }
    }
  };

  const handleBiometricLogin = async () => {
    clearError();
    if (!biometricCaps?.available) return;
    setIsBiometricLoading(true);
    try {
      const verified = await authenticateWithBiometric(
        `Masuk ke ${settings.app_title} dengan ${biometricCaps.label}`
      );
      if (!verified) return;

      const creds = await getBiometricCredentials();
      if (!creds) {
        setHasBiometricCreds(false);
        setError(
          `Data ${biometricCaps.label} belum tersimpan. Silakan masuk sekali dengan email & kata sandi terlebih dahulu.`
        );
        return;
      }

      const ok = await login(creds.email, creds.password);
      if (!ok) {
        await clearBiometricCredentials();
        setHasBiometricCreds(false);
        setError(
          `Kata sandi akun mungkin telah berubah. Silakan masuk kembali dengan email & kata sandi untuk memperbarui ${biometricCaps.label}.`
        );
      }
    } catch (err: any) {
      setError(
        getFriendlyErrorMessage(err, `Gagal memverifikasi ${biometricCaps.label}. Silakan coba lagi.`)
      );
    } finally {
      setIsBiometricLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    clearError();
    const clientId =
      settings.google_oauth_client_id ||
      process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ||
      '';
    if (!clientId) {
      setError(
        'Login dengan Google belum dikonfigurasi oleh Admin (Google OAuth Client ID kosong).'
      );
      return;
    }

    setIsGoogleLoading(true);
    try {
      const apiBase = await getCurrentBaseUrl();
      // Backend /auth/google/start initiates compliant Google OAuth 2.0 Authorization Code Flow
      // using Web Client ID + HTTPS callback (/api/v1/auth/google/callback), then bridges back to the app.
      const appReturnUrl = AuthSession.makeRedirectUri({
        scheme: 'primeteam',
        path: 'google-auth',
      });
      const startUrl =
        `${apiBase.replace(/\/+$/, '')}/auth/google/start` +
        `?app_redirect_uri=${encodeURIComponent(appReturnUrl)}`;

      const result = await WebBrowser.openAuthSessionAsync(startUrl, appReturnUrl);
      if (result.type === 'success' && result.url) {
        const hashPart = result.url.split('#')[1] || result.url.split('?')[1] || '';
        const params = new URLSearchParams(hashPart);
        const oauthErr = params.get('error');
        if (oauthErr) {
          setError(`Autentikasi Google dibatalkan atau gagal (${oauthErr}).`);
          return;
        }
        const accessToken = params.get('access_token') || undefined;
        const idToken = params.get('id_token') || undefined;
        if (accessToken || idToken) {
          await googleLogin({ accessToken, idToken });
        } else {
          setError('Autentikasi Google tidak mengembalikan token. Silakan coba lagi.');
        }
      }
    } catch (err: any) {
      setError(
        getFriendlyErrorMessage(err, 'Gagal membuka halaman Login Google. Silakan coba lagi.')
      );
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const content = (
    <SafeAreaView style={styles.safeAreaTransparent} edges={['top', 'bottom', 'left', 'right']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 64 }]}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
        >
          {/* Dynamic Logo & App Title */}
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
              <View
                style={[
                  styles.logoBadge,
                  { backgroundColor: primaryColor, shadowColor: primaryColor },
                ]}
              >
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
                <Ionicons
                  name="alert-circle"
                  size={18}
                  color="#ef4444"
                  style={{ marginRight: 6 }}
                />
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

            {settings.enable_biometric_login === true &&
              biometricCaps?.available &&
              hasBiometricCreds && (
                <TouchableOpacity
                  style={[
                    styles.googleSignInBtn,
                    {
                      marginTop: 12,
                      borderColor: `${primaryColor}55`,
                      backgroundColor: `${primaryColor}0d`,
                    },
                  ]}
                  onPress={handleBiometricLogin}
                  disabled={isLoading || isBiometricLoading}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={biometricCaps.iconName}
                    size={20}
                    color={primaryColor}
                    style={{ marginRight: 10 }}
                  />
                  <Text style={[styles.googleSignInText, { color: primaryColor }]}>
                    {isBiometricLoading
                      ? `Memverifikasi ${biometricCaps.label}...`
                      : `Masuk dengan ${biometricCaps.label}`}
                  </Text>
                </TouchableOpacity>
              )}

            {settings.enable_google_login !== false && (
              <>
                <View style={styles.orDividerRow}>
                  <View style={styles.orDividerLine} />
                  <Text style={styles.orDividerText}>atau</Text>
                  <View style={styles.orDividerLine} />
                </View>

                <TouchableOpacity
                  style={styles.googleSignInBtn}
                  onPress={handleGoogleSignIn}
                  disabled={isLoading || isGoogleLoading}
                  activeOpacity={0.8}
                >
                  <Ionicons name="logo-google" size={18} color="#ea4335" style={{ marginRight: 10 }} />
                  <Text style={styles.googleSignInText}>
                    {isGoogleLoading ? 'Menghubungkan Google...' : 'Masuk dengan Google'}
                  </Text>
                </TouchableOpacity>
              </>
            )}

            {/* Toggleable Server API Configuration (Only shown when EXPO_PUBLIC_DEBUG=1) */}
            {isDebugMode() && (
              <>
                <TouchableOpacity
                  style={styles.serverSettingsBtn}
                  onPress={() => setShowServerConfig(!showServerConfig)}
                >
                  <Ionicons
                    name="server-outline"
                    size={15}
                    color="#64748b"
                    style={{ marginRight: 6 }}
                  />
                  <Text style={styles.serverSettingsText} numberOfLines={1}>
                    Server: {activeApiUrl.replace(/^https?:\/\//i, '').replace(/\/api\/v1$/i, '')}
                  </Text>
                  <Ionicons
                    name={showServerConfig ? 'chevron-up' : 'chevron-down'}
                    size={15}
                    color="#64748b"
                    style={{ marginLeft: 4 }}
                  />
                </TouchableOpacity>

                {showServerConfig && (
                  <View style={styles.serverPanel}>
                    <Input
                      label="Pengaturan Server API (URL Backend)"
                      value={serverUrlInput}
                      onChangeText={(text) => {
                        setServerUrlInput(text);
                        setServerTestStatus(null);
                      }}
                      placeholder="https://mobileserver.indodefence.net/api/v1"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    <Text style={styles.serverHintText}>
                      Default: {getDefaultBaseUrl()}
                    </Text>

                    {serverTestStatus && (
                      <View
                        style={[
                          styles.testStatusBox,
                          serverTestStatus.ok ? styles.statusSuccess : styles.statusError,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            { color: serverTestStatus.ok ? '#166534' : '#991b1b' },
                          ]}
                        >
                          {serverTestStatus.message}
                        </Text>
                      </View>
                    )}

                    <View style={styles.serverBtnRow}>
                      <Button
                        title={isTestingServer ? 'Tes...' : 'Tes Koneksi'}
                        variant="outline"
                        size="small"
                        onPress={handleTestServerUrl}
                        isLoading={isTestingServer}
                      />
                      <Button
                        title="Reset"
                        variant="outline"
                        size="small"
                        onPress={handleResetServerUrl}
                      />
                      <Button
                        title="Simpan"
                        size="small"
                        onPress={handleSaveServerUrl}
                        style={{ backgroundColor: primaryColor }}
                      />
                    </View>
                  </View>
                )}
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  serverPanel: {
    marginTop: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  serverHintText: {
    fontSize: 11,
    color: '#64748b',
    marginTop: -6,
    marginBottom: 10,
  },
  serverBtnRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    alignItems: 'center',
  },
  orDividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
  },
  orDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#e2e8f0',
  },
  orDividerText: {
    marginHorizontal: 10,
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  googleSignInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 16,
  },
  googleSignInText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1e293b',
  },
});
