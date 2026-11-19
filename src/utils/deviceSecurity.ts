import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const DEVICE_ID_STORAGE_KEY = 'primeteam_mobile_device_id';

export interface DeviceInfoPayload {
  device_id: string;
  device_brand: string;
  device_model: string;
  os_name: string;
  os_version: string;
  app_version: string;
}

function getDeviceModule(): typeof import('expo-device') | null {
  try {
    return require('expo-device') as typeof import('expo-device');
  } catch {
    return null;
  }
}

async function getOrCreateDeviceId(): Promise<string> {
  try {
    const existing = await AsyncStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (existing) return existing;
    const generated = `PT-${Platform.OS.toUpperCase()}-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 10)
      .toUpperCase()}`;
    await AsyncStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
    return generated;
  } catch {
    return `PT-${Platform.OS.toUpperCase()}-${Date.now().toString(36)}`;
  }
}

export async function getDeviceMetadata(): Promise<DeviceInfoPayload> {
  const deviceId = await getOrCreateDeviceId();
  const Device = getDeviceModule();
  return {
    device_id: deviceId,
    device_brand: Device?.brand || Device?.manufacturer || (Platform.OS === 'ios' ? 'Apple' : 'Android'),
    device_model: Device?.modelName || Device?.deviceName || `${Platform.OS} Device`,
    os_name: Device?.osName || (Platform.OS === 'ios' ? 'iOS' : 'Android'),
    os_version: Device?.osVersion || String(Platform.Version || ''),
    app_version: '1.0.0',
  };
}

export async function checkIsDeviceRooted(): Promise<boolean> {
  const Device = getDeviceModule();
  if (!Device || typeof Device.isRootedExperimentalAsync !== 'function') {
    return false;
  }
  try {
    const rooted = await Device.isRootedExperimentalAsync();
    return Boolean(rooted);
  } catch {
    return false;
  }
}
