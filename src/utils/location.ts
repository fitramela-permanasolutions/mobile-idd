import * as Location from 'expo-location';

export interface LocationResult {
  latitude: number;
  longitude: number;
  address?: string;
  error?: string;
}

export async function getCurrentCoordinates(): Promise<LocationResult> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return {
        latitude: -6.2088,
        longitude: 106.8456,
        address: 'Kantor Pusat Permana Solutions (Default GPS)',
        error: 'Permission denied',
      };
    }

    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    let address = 'Menara Sudirman, Jakarta';
    try {
      const geocode = await Location.reverseGeocodeAsync({
        latitude: loc.coords.latitude,
        longitude: loc.coords.longitude,
      });

      if (geocode && geocode.length > 0) {
        const item = geocode[0];
        address = [item.name, item.street, item.subregion, item.city].filter(Boolean).join(', ');
      }
    } catch {
      // Ignore geocode error
    }

    return {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      address,
    };
  } catch (err: any) {
    return {
      latitude: -6.2088,
      longitude: 106.8456,
      address: 'Kantor Permana Solutions (Fallback)',
      error: err.message,
    };
  }
}
