import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { api } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { isAdminOrSuperAdmin, isKabidRole } from '../../utils/rbac';
import {
  IddUserItem,
  IddRoleItem,
  KabagVisibilityItem,
  Project,
} from '../../types/index';

type ActiveTab = 'users' | 'roles' | 'kabag';

export const UserRoleManagementScreen = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';

  const isAdmin = isAdminOrSuperAdmin(user);
  const canManageCrossKabag = isAdmin || isKabidRole(user);

  const [activeTab, setActiveTab] = useState<ActiveTab>('users');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [users, setUsers] = useState<IddUserItem[]>([]);
  const [roles, setRoles] = useState<IddRoleItem[]>([]);
  const [visibilities, setVisibilities] = useState<KabagVisibilityItem[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');

  // Modals
  const [showAddUser, setShowAddUser] = useState(false);
  const [newFirstName, setNewFirstName] = useState('');
  const [newLastName, setNewLastName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newJobTitle, setNewJobTitle] = useState('');
  const [newRoleId, setNewRoleId] = useState<number>(0);

  const [editingUser, setEditingUser] = useState<IddUserItem | null>(null);
  const [editRoleId, setEditRoleId] = useState<number>(0);
  const [editJobTitle, setEditJobTitle] = useState('');

  const [showAddRole, setShowAddRole] = useState(false);
  const [newRoleTitle, setNewRoleTitle] = useState('');

  const [showAddVis, setShowAddVis] = useState(false);
  const [visViewerId, setVisViewerId] = useState<number>(0);
  const [visProjectId, setVisProjectId] = useState<number>(0);

  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    try {
      const [uRes, rRes, vRes, pRes] = await Promise.allSettled([
        api.getIddUsers(search.trim() || undefined),
        api.getIddRoles(),
        canManageCrossKabag ? api.getKabagVisibility() : Promise.resolve(null),
        canManageCrossKabag ? api.getProjects({ onlyMyProjects: false }) : Promise.resolve(null),
      ]);

      if (uRes.status === 'fulfilled' && Array.isArray((uRes.value as any)?.data)) {
        setUsers((uRes.value as any).data);
      }
      if (rRes.status === 'fulfilled' && Array.isArray((rRes.value as any)?.data)) {
        const list: IddRoleItem[] = (rRes.value as any).data;
        setRoles(list);
        if (list.length > 0 && newRoleId === 0) {
          setNewRoleId(list[0].id);
        }
      }
      if (vRes.status === 'fulfilled' && Array.isArray((vRes.value as any)?.data)) {
        setVisibilities((vRes.value as any).data);
      }
      if (pRes.status === 'fulfilled' && Array.isArray((pRes.value as any)?.data)) {
        setProjects((pRes.value as any).data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [search, canManageCrossKabag, newRoleId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const onRefresh = () => {
    setRefreshing(true);
    loadAll();
  };

  const handleCreateUser = async () => {
    if (!newFirstName.trim() || !newEmail.trim() || newPassword.length < 6) {
      Alert.alert('Validasi', 'Nama depan, email, dan password (minimal 6 karakter) wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await api.createIddUser({
        first_name: newFirstName.trim(),
        last_name: newLastName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        role_id: newRoleId,
        job_title: newJobTitle.trim(),
      });
      setShowAddUser(false);
      setNewFirstName('');
      setNewLastName('');
      setNewEmail('');
      setNewPassword('');
      setNewJobTitle('');
      Alert.alert('Sukses', 'User baru berhasil ditambahkan.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Gagal', err?.response?.data?.message || 'Gagal membuat user.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUserRole = async () => {
    if (!editingUser || !editRoleId) return;
    setSaving(true);
    try {
      await api.updateIddUserRole(editingUser.id, {
        role_id: editRoleId,
        job_title: editJobTitle.trim(),
      });
      setEditingUser(null);
      Alert.alert('Sukses', 'Role user berhasil diperbarui.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Gagal', err?.response?.data?.message || 'Gagal memperbarui role user.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRole = async () => {
    if (!newRoleTitle.trim()) {
      Alert.alert('Validasi', 'Nama role wajib diisi.');
      return;
    }
    setSaving(true);
    try {
      await api.createIddRole(newRoleTitle.trim());
      setNewRoleTitle('');
      setShowAddRole(false);
      Alert.alert('Sukses', 'Role baru berhasil dibuat.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Gagal', err?.response?.data?.message || 'Gagal membuat role.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddVisibility = async () => {
    if (!visViewerId || !visProjectId) {
      Alert.alert('Validasi', 'Pilih user (Kabag) dan Bagian target terlebih dahulu.');
      return;
    }
    setSaving(true);
    try {
      await api.addKabagVisibility(visViewerId, visProjectId);
      setShowAddVis(false);
      setVisViewerId(0);
      setVisProjectId(0);
      Alert.alert('Sukses', 'Akses lihat lintas-Kabag berhasil ditambahkan.');
      await loadAll();
    } catch (err: any) {
      Alert.alert('Gagal', err?.response?.data?.message || 'Gagal menambahkan akses.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteVisibility = (item: KabagVisibilityItem) => {
    Alert.alert(
      'Cabut Akses',
      `Cabut akses "${item.viewer_name}" melihat "${item.target_project_title}"?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Cabut',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.removeKabagVisibility(item.id);
              await loadAll();
            } catch {
              // ignore
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>Manajemen User & Role</Text>
          <Text style={styles.headerSub}>Struktur Pimpinan, Kabid, Kabag & Anggota</Text>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabRow}>
        {(
          [
            { key: 'users', label: `Users (${users.length})` },
            { key: 'roles', label: `Roles (${roles.length})` },
            ...(canManageCrossKabag ? [{ key: 'kabag', label: 'Lintas-Kabag' }] : []),
          ] as Array<{ key: ActiveTab; label: string }>
        ).map((t) => {
          const active = activeTab === t.key;
          return (
            <TouchableOpacity
              key={t.key}
              onPress={() => setActiveTab(t.key)}
              style={[
                styles.tabBtn,
                active && { borderBottomColor: primaryColor, borderBottomWidth: 2.5 },
              ]}
            >
              <Text style={[styles.tabText, active && { color: primaryColor, fontWeight: '800' }]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* TAB 1: USERS */}
          {activeTab === 'users' && (
            <>
              <View style={styles.toolbarRow}>
                <View style={styles.searchBox}>
                  <Ionicons name="search" size={16} color="#94a3b8" />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Cari nama, email, jabatan..."
                    style={styles.searchInput}
                    returnKeyType="search"
                    onSubmitEditing={loadAll}
                  />
                </View>
                <TouchableOpacity
                  style={[styles.addBtn, { backgroundColor: primaryColor }]}
                  onPress={() => setShowAddUser(true)}
                >
                  <Ionicons name="person-add-outline" size={16} color="#ffffff" />
                  <Text style={styles.addBtnText}>User</Text>
                </TouchableOpacity>
              </View>

              {users.map((u) => (
                <TouchableOpacity
                  key={u.id}
                  style={styles.card}
                  onPress={() => {
                    setEditingUser(u);
                    setEditRoleId(u.role_id || (roles[0]?.id ?? 0));
                    setEditJobTitle(u.job_title || '');
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.cardTitle}>{u.name}</Text>
                      <Text style={styles.cardSub}>{u.email}</Text>
                      {u.job_title ? <Text style={styles.cardMeta}>{u.job_title}</Text> : null}
                    </View>
                    <View style={{ alignItems: 'flex-end', gap: 4 }}>
                      <View style={[styles.roleBadge, { backgroundColor: `${primaryColor}18` }]}>
                        <Text style={[styles.roleBadgeText, { color: primaryColor }]}>
                          {u.role_title}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 11, color: '#64748b' }}>Ketuk ubah role</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
            </>
          )}

          {/* TAB 2: ROLES */}
          {activeTab === 'roles' && (
            <>
              {isAdmin && (
                <TouchableOpacity
                  style={[styles.fullAddBtn, { backgroundColor: primaryColor }]}
                  onPress={() => setShowAddRole(true)}
                >
                  <Ionicons name="shield-checkmark-outline" size={18} color="#ffffff" />
                  <Text style={styles.addBtnText}>Tambah Role Baru</Text>
                </TouchableOpacity>
              )}

              {roles.map((r) => (
                <View key={r.id} style={styles.card}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>{r.title}</Text>
                      <Text style={styles.cardSub}>ID Role: #{r.id}</Text>
                    </View>
                    <View style={[styles.roleBadge, { backgroundColor: '#f1f5f9' }]}>
                      <Text style={[styles.roleBadgeText, { color: '#334155' }]}>
                        {r.user_count} User
                      </Text>
                    </View>
                  </View>
                </View>
              ))}
            </>
          )}

          {/* TAB 3: LINTAS-KABAG VISIBILITY */}
          {activeTab === 'kabag' && canManageCrossKabag && (
            <>
              <View style={styles.infoBanner}>
                <Ionicons name="eye-outline" size={18} color={primaryColor} />
                <Text style={styles.infoBannerText}>
                  Atur Kabag mana yang diizinkan melihat Bagian (Kabag) lain secara read-only.
                </Text>
              </View>

              <TouchableOpacity
                style={[styles.fullAddBtn, { backgroundColor: primaryColor }]}
                onPress={() => setShowAddVis(true)}
              >
                <Ionicons name="add-circle-outline" size={18} color="#ffffff" />
                <Text style={styles.addBtnText}>Tambah Akses Lintas-Kabag</Text>
              </TouchableOpacity>

              {visibilities.length === 0 ? (
                <View style={styles.card}>
                  <Text style={styles.cardSub}>Belum ada pengaturan akses lintas-Kabag.</Text>
                </View>
              ) : (
                visibilities.map((v) => (
                  <View key={v.id} style={styles.card}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <View style={{ flex: 1, marginRight: 10 }}>
                        <Text style={styles.cardTitle}>{v.viewer_name}</Text>
                        <Text style={styles.cardSub}>
                          Dapat melihat: <Text style={{ fontWeight: '700', color: '#0f172a' }}>{v.target_project_title}</Text>
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteVisibility(v)}>
                        <Ionicons name="trash-outline" size={20} color="#ef4444" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}
            </>
          )}
        </ScrollView>
      )}

      {/* MODAL: TAMBAH USER */}
      <Modal visible={showAddUser} transparent animationType="slide" onRequestClose={() => setShowAddUser(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Tambah User Baru</Text>
              <TextInput value={newFirstName} onChangeText={setNewFirstName} placeholder="Nama Depan *" style={styles.input} />
              <TextInput value={newLastName} onChangeText={setNewLastName} placeholder="Nama Belakang" style={styles.input} />
              <TextInput value={newEmail} onChangeText={setNewEmail} placeholder="Email *" autoCapitalize="none" keyboardType="email-address" style={styles.input} />
              <TextInput value={newPassword} onChangeText={setNewPassword} placeholder="Password (min. 6 karakter) *" secureTextEntry style={styles.input} />
              <TextInput value={newJobTitle} onChangeText={setNewJobTitle} placeholder="Jabatan (misal: Kabag 1 / Anggota)" style={styles.input} />

              <Text style={styles.fieldLabel}>Pilih Role:</Text>
              <View style={styles.chipWrap}>
                {roles.map((r) => {
                  const sel = newRoleId === r.id;
                  return (
                    <TouchableOpacity
                      key={r.id}
                      onPress={() => setNewRoleId(r.id)}
                      style={[styles.chip, sel && { backgroundColor: primaryColor, borderColor: primaryColor }]}
                    >
                      <Text style={[styles.chipText, sel && { color: '#ffffff' }]}>{r.title}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddUser(false)}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={saving}
                  style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                  onPress={handleCreateUser}
                >
                  <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>

      {/* MODAL: EDIT USER ROLE */}
      <Modal visible={Boolean(editingUser)} transparent animationType="slide" onRequestClose={() => setEditingUser(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Ubah Role: {editingUser?.name}</Text>
            <TextInput
              value={editJobTitle}
              onChangeText={setEditJobTitle}
              placeholder="Jabatan"
              style={styles.input}
            />
            <Text style={styles.fieldLabel}>Pilih Role:</Text>
            <View style={styles.chipWrap}>
              {roles.map((r) => {
                const sel = editRoleId === r.id;
                return (
                  <TouchableOpacity
                    key={r.id}
                    onPress={() => setEditRoleId(r.id)}
                    style={[styles.chip, sel && { backgroundColor: primaryColor, borderColor: primaryColor }]}
                  >
                    <Text style={[styles.chipText, sel && { color: '#ffffff' }]}>{r.title}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingUser(null)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                onPress={handleUpdateUserRole}
              >
                <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL: TAMBAH ROLE */}
      <Modal visible={showAddRole} transparent animationType="fade" onRequestClose={() => setShowAddRole(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Tambah Role Baru</Text>
            <TextInput
              value={newRoleTitle}
              onChangeText={setNewRoleTitle}
              placeholder="Contoh: Kabid 1 / Kabag Logistik"
              style={styles.input}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddRole(false)}>
                <Text style={styles.cancelBtnText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={saving}
                style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                onPress={handleCreateRole}
              >
                <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* MODAL: TAMBAH AKSES LINTAS-KABAG */}
      <Modal visible={showAddVis} transparent animationType="slide" onRequestClose={() => setShowAddVis(false)}>
        <View style={styles.modalBackdrop}>
          <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Tambah Akses Lintas-Kabag</Text>
              <Text style={styles.fieldLabel}>1. Pilih User (Kabag Pengakses):</Text>
              <ScrollView style={{ maxHeight: 150, marginBottom: 12 }}>
                <View style={styles.chipWrap}>
                  {users.map((u) => {
                    const sel = visViewerId === u.id;
                    return (
                      <TouchableOpacity
                        key={u.id}
                        onPress={() => setVisViewerId(u.id)}
                        style={[styles.chip, sel && { backgroundColor: primaryColor, borderColor: primaryColor }]}
                      >
                        <Text style={[styles.chipText, sel && { color: '#ffffff' }]}>
                          {u.name} ({u.role_title})
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <Text style={styles.fieldLabel}>2. Pilih Bagian Target yang Dapat Dilihat:</Text>
              <ScrollView style={{ maxHeight: 150, marginBottom: 12 }}>
                <View style={styles.chipWrap}>
                  {projects.map((p) => {
                    const sel = visProjectId === p.id;
                    return (
                      <TouchableOpacity
                        key={p.id}
                        onPress={() => setVisProjectId(p.id)}
                        style={[styles.chip, sel && { backgroundColor: primaryColor, borderColor: primaryColor }]}
                      >
                        <Text style={[styles.chipText, sel && { color: '#ffffff' }]}>
                          {p.title}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <View style={styles.modalActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setShowAddVis(false)}>
                  <Text style={styles.cancelBtnText}>Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={saving}
                  style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                  onPress={handleAddVisibility}
                >
                  <Text style={styles.saveBtnText}>{saving ? 'Menyimpan...' : 'Simpan'}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b' },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabBtn: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#64748b' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  toolbarRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 10,
    gap: 6,
  },
  searchInput: { flex: 1, paddingVertical: 8, fontSize: 13, color: '#0f172a' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 6,
  },
  fullAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 10,
    marginBottom: 14,
    gap: 8,
  },
  addBtnText: { color: '#ffffff', fontWeight: '700', fontSize: 13 },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#0f172a' },
  cardSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  cardMeta: { fontSize: 11, color: '#475569', marginTop: 2 },
  roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  roleBadgeText: { fontSize: 11, fontWeight: '700' },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#eff6ff',
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    gap: 8,
  },
  infoBannerText: { flex: 1, fontSize: 12, color: '#1e3a8a', lineHeight: 17 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: '#ffffff', borderRadius: 16, padding: 18 },
  modalTitle: { fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 },
  fieldLabel: { fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    marginBottom: 10,
    color: '#0f172a',
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
  },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 6 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    alignItems: 'center',
  },
  cancelBtnText: { fontWeight: '700', color: '#475569' },
  saveBtn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
  saveBtnText: { fontWeight: '700', color: '#ffffff' },
});
