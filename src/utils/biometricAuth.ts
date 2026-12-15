import { Platform } from 'react-native';

const BIOMETRIC_CREDS_KEY = 'primeteam_biometric_creds_v1';

export interface BiometricCapabilities {
  available: boolean;
  hasHardware: boolean;
  isEnrolled: boolean;
  biometricType: 'face_id' | 'touch_id' | 'biometric' | 'none';
  label: string;
  iconName: 'scan-outline' | 'finger-print';
}

export interface StoredBiometricCredentials {
  email: string;
  password: string;
}

function getLocalAuth(): typeof import('expo-local-authentication') | null {
  try {
    return require('expo-local-authentication');
  } catch {
    return null;
  }
}

function getSecureStore(): typeof import('expo-secure-store') | null {
  try {
    return require('expo-secure-store');
  } catch {
    return null;
  }
}

/**
 * Inspects device biometric hardware & enrollment:
 * - iOS: prefers Face ID (falls back to Touch ID on older iPhones)
 * - Android: Fingerprint / Touch ID
 * Fails safely (available: false) if native module is missing (e.g., older binary).
 */
export async function getBiometricCapabilities(): Promise<BiometricCapabilities> {
  const fallback: BiometricCapabilities = {
    available: false,
    hasHardware: false,
    isEnrolled: false,
    biometricType: 'none',
    label: Platform.OS === 'ios' ? 'Face ID' : 'Sidik Jari (Touch ID)',
    iconName: Platform.OS === 'ios' ? 'scan-outline' : 'finger-print',
  };

  if (Platform.OS === 'web') return fallback;

  const LocalAuth = getLocalAuth();
  const SecureStore = getSecureStore();
  if (!LocalAuth || !SecureStore) return fallback;

  try {
    const hasHardware = await LocalAuth.hasHardwareAsync();
    const isEnrolled = hasHardware ? await LocalAuth.isEnrolledAsync() : false;
    if (!hasHardware || !isEnrolled) {
      return { ...fallback, hasHardware, isEnrolled };
    }

    const types = await LocalAuth.supportedAuthenticationTypesAsync();
    const hasFace = types.includes(LocalAuth.AuthenticationType.FACIAL_RECOGNITION);
    const hasFingerprint = types.includes(LocalAuth.AuthenticationType.FINGERPRINT);

    if (Platform.OS === 'ios') {
      if (hasFace) {
        return {
          available: true,
          hasHardware,
          isEnrolled,
          biometricType: 'face_id',
          label: 'Face ID',
          iconName: 'scan-outline',
        };
      }
      if (hasFingerprint) {
        return {
          available: true,
          hasHardware,
          isEnrolled,
          biometricType: 'touch_id',
          label: 'Touch ID',
          iconName: 'finger-print',
        };
      }
    } else {
      // Android: Fingerprint / Touch ID primary
      if (hasFingerprint) {
        return {
          available: true,
          hasHardware,
          isEnrolled,
          biometricType: 'touch_id',
          label: 'Sidik Jari (Touch ID)',
          iconName: 'finger-print',
        };
      }
      if (hasFace) {
        return {
          available: true,
          hasHardware,
          isEnrolled,
          biometricType: 'face_id',
          label: 'Biometrik Wajah',
          iconName: 'scan-outline',
        };
      }
    }

    return {
      available: true,
      hasHardware,
      isEnrolled,
      biometricType: 'biometric',
      label: Platform.OS === 'ios' ? 'Face ID / Touch ID' : 'Sidik Jari (Touch ID)',
      iconName: Platform.OS === 'ios' ? 'scan-outline' : 'finger-print',
    };
  } catch {
    return fallback;
  }
}

export async function authenticateWithBiometric(promptMessage?: string): Promise<boolean> {
  const LocalAuth = getLocalAuth();
  if (!LocalAuth) return false;

  try {
    const caps = await getBiometricCapabilities();
    if (!caps.available) return false;

    const primaryPrompt =
      promptMessage ||
      (Platform.OS === 'ios'
        ? `Masuk ke PrimeTeam dengan ${caps.label}`
        : 'Verifikasi Sidik Jari (Touch ID) untuk masuk');

    // Stage 1: Strictly try Biometric FIRST (iOS Face ID via LAPolicyDeviceOwnerAuthenticationWithBiometrics;
    // Android Class 3 Strong Fingerprint/Touch ID via biometricsSecurityLevel: 'strong')
    const bioResult = await LocalAuth.authenticateAsync({
      promptMessage: primaryPrompt,
      promptSubtitle:
        Platform.OS === 'android'
          ? 'Tempelkan jari pada sensor sidik jari Anda'
          : undefined,
      cancelLabel: 'Batal',
      fallbackLabel: 'Gunakan PIN',
      disableDeviceFallback: true,
      biometricsSecurityLevel: 'strong',
      requireConfirmation: false,
    });

    if (bioResult?.success) {
      return true;
    }

    const errCode = (bioResult as any)?.error as string | undefined;
    // If user explicitly cancelled, do NOT prompt for PIN
    if (errCode === 'user_cancel' || errCode === 'system_cancel' || errCode === 'app_cancel') {
      return false;
    }

    // Stage 2: Fallback to Device PIN / Passcode ONLY if Biometric failed, locked out,
    // user tapped "Gunakan PIN" (user_fallback), or missing_usage_description (Expo Go iOS)
    const pinResult = await LocalAuth.authenticateAsync({
      promptMessage:
        Platform.OS === 'ios'
          ? 'Masukkan Passcode / PIN iPhone untuk masuk'
          : 'Masukkan PIN / Pola perangkat untuk masuk',
      cancelLabel: 'Batal',
      disableDeviceFallback: false,
      biometricsSecurityLevel: 'weak',
    });

    return Boolean(pinResult?.success);
  } catch {
    return false;
  }
}

export async function saveBiometricCredentials(
  email: string,
  password: string
): Promise<boolean> {
  const SecureStore = getSecureStore();
  if (!SecureStore) return false;
  try {
    const payload = JSON.stringify({ email: email.trim(), password });
    await SecureStore.setItemAsync(BIOMETRIC_CREDS_KEY, payload);
    return true;
  } catch {
    return false;
  }
}

export async function getBiometricCredentials(): Promise<StoredBiometricCredentials | null> {
  const SecureStore = getSecureStore();
  if (!SecureStore) return null;
  try {
    const raw = await SecureStore.getItemAsync(BIOMETRIC_CREDS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.email === 'string' && typeof parsed?.password === 'string') {
      return { email: parsed.email, password: parsed.password };
    }
    return null;
  } catch {
    return null;
  }
}

export async function hasSavedBiometricCredentials(): Promise<boolean> {
  const creds = await getBiometricCredentials();
  return Boolean(creds?.email && creds?.password);
}

export async function clearBiometricCredentials(): Promise<void> {
  const SecureStore = getSecureStore();
  if (!SecureStore) return;
  try {
    await SecureStore.deleteItemAsync(BIOMETRIC_CREDS_KEY);
  } catch {
    // ignore cleanup error
  }
}
