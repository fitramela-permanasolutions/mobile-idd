import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { updateBaseUrl } from '../../api/client';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

export const SettingsScreen = () => {
  const navigation = useNavigation<any>();
  const { user, logout } = useAuthStore();

  const [apiUrl, setApiUrl] = useState('http://10.0.2.2:5000/api/v1');
  const [showApiInput, setShowApiInput] = useState(false);

  const handleSaveApiUrl = async () => {
    if (!apiUrl) return;
    await updateBaseUrl(apiUrl.trim());
    Alert.alert('Sukses', 'Alamat server API berhasil diperbarui.');
    setShowApiInput(false);
  };

  const handleLogout = () => {
    Alert.alert('Konfirmasi Logout', 'Apakah Anda yakin ingin keluar dari aplikasi PrimeTeam?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: () => logout(),
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Pengaturan" subtitle="Preferensi Akun & Sistem" />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* User Card */}
        <Card
          style={styles.profileCard}
          onPress={() => navigation.navigate('Profile')}
        >
          <View style={styles.profileRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.first_name ? user.first_name.charAt(0) : 'U'}
              </Text>
            </View>
            <View style={styles.profileInfo}>
              <Text style={styles.name}>
                {user?.first_name} {user?.last_name}
              </Text>
              <Text style={styles.jobTitle}>{user?.job_title || 'Staff'}</Text>
              <Text style={styles.email}>{user?.email}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#94a3b8" />
          </View>
        </Card>

        {/* Section: General Settings */}
        <Text style={styles.sectionHeader}>Koneksi & Sistem</Text>
        <Card style={styles.menuCard}>
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => setShowApiInput(!showApiInput)}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="server-outline" size={20} color="#2563eb" />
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
                placeholder="http://192.168.1.X:5000/api/v1"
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
              <Ionicons name="globe-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Bahasa / Language</Text>
            </View>
            <Text style={styles.menuValue}>Bahasa Indonesia</Text>
          </View>
        </Card>

        {/* Section: App Info */}
        <Text style={styles.sectionHeader}>Tentang Aplikasi</Text>
        <Card style={styles.menuCard}>
          <View style={styles.menuItem}>
            <View style={styles.menuLeft}>
              <Ionicons name="information-circle-outline" size={20} color="#475569" />
              <Text style={styles.menuLabel}>Versi Aplikasi</Text>
            </View>
            <Text style={styles.menuValue}>1.0.0 (Build 2026)</Text>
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
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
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
    color: '#2563eb',
    fontWeight: '600',
    marginTop: 2,
  },
  email: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 8,
    marginLeft: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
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
    marginLeft: 48,
  },
  apiInputContainer: {
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  logoutBtn: {
    borderColor: '#fecaca',
    backgroundColor: '#fef2f2',
    borderRadius: 14,
    marginTop: 10,
    marginBottom: 30,
  },
});
