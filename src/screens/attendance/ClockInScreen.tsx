import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Badge } from '../../components/Badge';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { getCurrentCoordinates, LocationResult } from '../../utils/location';
import { formatTime } from '../../utils/formatDate';
import { useNavigation } from '@react-navigation/native';

export const ClockInScreen = () => {
  const navigation = useNavigation<any>();
  const { isClockedIn, activeAttendance, clockIn, clockOut, isLoading, error, clearError } =
    useAttendanceStore();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';

  const [location, setLocation] = useState<LocationResult | null>(null);
  const [loadingLoc, setLoadingLoc] = useState(true);
  const [selfieUri, setSelfieUri] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const fetchLocation = async () => {
    setLoadingLoc(true);
    const loc = await getCurrentCoordinates();
    setLocation(loc);
    setLoadingLoc(false);
  };

  useEffect(() => {
    fetchLocation();
  }, []);

  const handlePickSelfie = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Izin Ditolak', 'Aplikasi memerlukan izin kamera untuk selfie presensi.');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.6,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setSelfieUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert('Info', 'Tidak dapat membuka kamera. Melanjutkan tanpa foto selfie.');
    }
  };

  const handleSubmit = async () => {
    if (isClockedIn) {
      // Clock Out
      const success = await clockOut({
        latitude: location?.latitude,
        longitude: location?.longitude,
        address: location?.address,
        note: note.trim(),
      });
      if (success) {
        Alert.alert('Sukses', 'Presensi pulang (Clock Out) berhasil dicatat.');
        setNote('');
      }
    } else {
      // Clock In
      const success = await clockIn({
        latitude: location?.latitude,
        longitude: location?.longitude,
        address: location?.address,
        note: note.trim(),
        selfieUrl: selfieUri ? 'selfie_captured' : undefined,
      });
      if (success) {
        Alert.alert('Sukses', 'Presensi masuk (Clock In) berhasil dicatat. Selamat bekerja!');
        setNote('');
        setSelfieUri(null);
      }
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="Presensi Mobile"
        subtitle="Verifikasi GPS & Biometrik"
        rightAction={{
          icon: 'calendar-outline',
          onPress: () => navigation.navigate('AttendanceHistory'),
        }}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Status Card */}
        <Card style={styles.statusCard}>
          <View style={styles.statusRow}>
            <View>
              <Text style={styles.statusSub}>STATUS SAAT INI</Text>
              <Text style={styles.statusTitle}>
                {isClockedIn ? 'Sedang Clocked In' : 'Belum Presensi'}
              </Text>
            </View>
            <Badge
              label={isClockedIn ? 'Aktif' : 'Offline'}
              color={isClockedIn ? '#10b981' : '#64748b'}
            />
          </View>

          {isClockedIn && activeAttendance && (
            <View style={styles.sessionBox}>
              <Ionicons name="time" size={18} color="#10b981" />
              <Text style={styles.sessionText}>
                Masuk jam: {formatTime(activeAttendance.inTime)} • Durasi:{' '}
                {activeAttendance.elapsedFormatted}
              </Text>
            </View>
          )}
        </Card>

        {/* GPS Location Card */}
        <Card style={styles.sectionCard}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="location" size={20} color={primaryColor} />
              <Text style={styles.cardTitle}>Koordinat GPS Presensi</Text>
            </View>
            <TouchableOpacity onPress={fetchLocation} style={styles.refreshBtn}>
              <Ionicons
                name="refresh-outline"
                size={18}
                color={primaryColor}
                style={loadingLoc ? { opacity: 0.5 } : null}
              />
              <Text style={[styles.refreshText, { color: primaryColor }]}>{loadingLoc ? 'Mendeteksi...' : 'Refresh'}</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.gpsDisplayBox}>
            <View style={styles.gpsBadge}>
              <View style={styles.pulseDot} />
              <Text style={styles.gpsCoordText}>
                {location
                  ? `${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}`
                  : 'Mencari sinyal GPS...'}
              </Text>
            </View>
            <Text style={styles.addressText}>
              {location?.address || 'Mendeteksi alamat sekitar...'}
            </Text>
          </View>
        </Card>

        {/* Selfie Capture (Only for Clock In) */}
        {!isClockedIn && (
          <Card style={styles.sectionCard}>
            <View style={styles.cardHeaderLeft}>
              <Ionicons name="camera" size={20} color="#7c3aed" />
              <Text style={styles.cardTitle}>Foto Selfie Verifikasi (Opsional)</Text>
            </View>

            {selfieUri ? (
              <View style={styles.selfiePreviewContainer}>
                <Image source={{ uri: selfieUri }} style={styles.selfieImage} />
                <TouchableOpacity
                  style={styles.retakeBtn}
                  onPress={() => setSelfieUri(null)}
                >
                  <Ionicons name="close-circle" size={24} color="#ef4444" />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={styles.cameraPlaceholder}
                onPress={handlePickSelfie}
              >
                <Ionicons name="camera-outline" size={32} color="#94a3b8" />
                <Text style={styles.cameraText}>Ambil Foto Selfie</Text>
              </TouchableOpacity>
            )}
          </Card>
        )}

        {/* Notes Input */}
        <Card style={styles.sectionCard}>
          <Input
            label="Catatan Presensi (Opsional)"
            placeholder="Contoh: WFO Kantor Sudirman / Kunjungan Klien"
            value={note}
            onChangeText={setNote}
            multiline
            numberOfLines={2}
            style={{ height: 60, textAlignVertical: 'top' }}
          />
        </Card>

        {error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        {/* Big Action Button */}
        <Button
          title={isClockedIn ? 'Presensi Pulang (Clock Out)' : 'Presensi Masuk (Clock In)'}
          variant={isClockedIn ? 'danger' : 'success'}
          size="large"
          onPress={handleSubmit}
          isLoading={isLoading}
          icon={
            <Ionicons
              name={isClockedIn ? 'log-out' : 'finger-print'}
              size={24}
              color="#ffffff"
            />
          }
          style={styles.submitBtn}
        />

        {/* View History Shortcut */}
        <TouchableOpacity
          style={styles.historyLink}
          onPress={() => navigation.navigate('AttendanceHistory')}
        >
          <Ionicons name="time-outline" size={18} color={primaryColor} />
          <Text style={[styles.historyLinkText, { color: primaryColor }]}>Lihat Riwayat Presensi Saya</Text>
        </TouchableOpacity>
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
  statusCard: {
    padding: 16,
    marginBottom: 14,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginTop: 2,
  },
  sessionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 10,
    borderRadius: 10,
    marginTop: 12,
  },
  sessionText: {
    fontSize: 13,
    color: '#065f46',
    fontWeight: '600',
    marginLeft: 8,
  },
  sectionCard: {
    padding: 16,
    marginBottom: 14,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginLeft: 8,
  },
  refreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  refreshText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
    marginLeft: 4,
  },
  gpsDisplayBox: {
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
    padding: 14,
  },
  gpsBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#10b981',
    marginRight: 8,
  },
  gpsCoordText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  addressText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
  },
  cameraPlaceholder: {
    height: 110,
    borderWidth: 2,
    borderColor: '#e2e8f0',
    borderStyle: 'dashed',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f8fafc',
    marginTop: 10,
  },
  cameraText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
    marginTop: 6,
  },
  selfiePreviewContainer: {
    position: 'relative',
    alignSelf: 'center',
    marginTop: 10,
  },
  selfieImage: {
    width: 120,
    height: 120,
    borderRadius: 16,
  },
  retakeBtn: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: '#ffffff',
    borderRadius: 12,
  },
  errorBanner: {
    backgroundColor: '#fef2f2',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },
  errorText: {
    color: '#b91c1c',
    fontSize: 13,
    textAlign: 'center',
  },
  submitBtn: {
    borderRadius: 16,
    marginBottom: 16,
  },
  historyLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 8,
  },
  historyLinkText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563eb',
    marginLeft: 6,
  },
});
