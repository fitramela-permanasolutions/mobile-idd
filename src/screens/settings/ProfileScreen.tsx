import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Button } from '../../components/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { api } from '../../api/client';
import { Ionicons } from '@expo/vector-icons';

export const ProfileScreen = () => {
  const { user } = useAuthStore();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPass, setIsChangingPass] = useState(false);

  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword) {
      Alert.alert('Perhatian', 'Mohon isi kata sandi saat ini dan kata sandi baru.');
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert('Perhatian', 'Konfirmasi kata sandi baru tidak cocok.');
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert('Perhatian', 'Kata sandi baru minimal 6 karakter.');
      return;
    }

    setIsChangingPass(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      Alert.alert('Sukses', 'Kata sandi berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengubah kata sandi.');
    } finally {
      setIsChangingPass(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header title="Profil Saya" subtitle="Informasi Karyawan" showBack />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* User Card */}
        <Card style={styles.card}>
          <View style={styles.avatarSection}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {user?.first_name ? user.first_name.charAt(0) : 'U'}
              </Text>
            </View>
            <Text style={styles.fullName}>
              {user?.first_name} {user?.last_name}
            </Text>
            <Text style={styles.jobTitle}>{user?.job_title || 'Staff'}</Text>
          </View>

          <View style={styles.infoGrid}>
            <View style={styles.infoRow}>
              <Ionicons name="mail-outline" size={18} color="#64748b" />
              <View style={styles.infoTextGroup}>
                <Text style={styles.infoLabel}>Email</Text>
                <Text style={styles.infoValue}>{user?.email}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="call-outline" size={18} color="#64748b" />
              <View style={styles.infoTextGroup}>
                <Text style={styles.infoLabel}>Nomor Telepon</Text>
                <Text style={styles.infoValue}>{user?.phone || '-'}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="location-outline" size={18} color="#64748b" />
              <View style={styles.infoTextGroup}>
                <Text style={styles.infoLabel}>Alamat</Text>
                <Text style={styles.infoValue}>{user?.address || '-'}</Text>
              </View>
            </View>

            <View style={styles.infoRow}>
              <Ionicons name="shield-outline" size={18} color="#64748b" />
              <View style={styles.infoTextGroup}>
                <Text style={styles.infoLabel}>Tipe Pengguna</Text>
                <Text style={styles.infoValue}>
                  {user?.is_admin ? 'Administrator' : user?.user_type || 'Staff Member'}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Change Password Card */}
        <Card style={styles.card}>
          <Text style={styles.sectionTitle}>Ubah Kata Sandi</Text>
          <Text style={styles.sectionSubtitle}>
            Kata sandi akan tersinkronisasi langsung dengan sistem web CodeIgniter.
          </Text>

          <Input
            label="Kata Sandi Saat Ini"
            isPassword
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="••••••••"
          />

          <Input
            label="Kata Sandi Baru"
            isPassword
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimal 6 karakter"
          />

          <Input
            label="Konfirmasi Kata Sandi Baru"
            isPassword
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Ulangi kata sandi baru"
          />

          <Button
            title="Simpan Kata Sandi"
            onPress={handleChangePassword}
            isLoading={isChangingPass}
            style={{ marginTop: 8 }}
          />
        </Card>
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
  card: {
    padding: 20,
    marginBottom: 20,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 20,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#0f172a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  avatarText: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '800',
  },
  fullName: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  jobTitle: {
    fontSize: 14,
    color: '#2563eb',
    fontWeight: '600',
    marginTop: 2,
  },
  infoGrid: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 16,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  infoTextGroup: {
    marginLeft: 12,
  },
  infoLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1e293b',
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 16,
  },
});
