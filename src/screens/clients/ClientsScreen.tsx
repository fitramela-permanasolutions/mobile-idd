import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { api } from '../../api/client';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';
import { ClientItem } from '../../types/index';

export const ClientsScreen = () => {
  const navigation = useNavigation<any>();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';
  const labels = getProjectLabels(settings);

  const [clients, setClients] = useState<ClientItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadClients = useCallback(async () => {
    try {
      const res: any = await api.getClients();
      if (Array.isArray(res?.data)) {
        setClients(res.data);
      }
    } catch {
      // keep existing list
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  useFocusEffect(
    useCallback(() => {
      loadClients();
    }, [loadClients])
  );

  const filtered = clients.filter((c) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.owner_name || '').toLowerCase().includes(q)
    );
  });

  // Assigned items ALWAYS appear first as the primary section
  const assignedList = filtered.filter((c) => c.is_assigned);
  const otherList = filtered.filter((c) => !c.is_assigned);

  const renderClientCard = (item: ClientItem) => (
    <TouchableOpacity
      key={item.id}
      activeOpacity={0.75}
      style={[
        styles.card,
        item.is_assigned && { borderLeftWidth: 4, borderLeftColor: primaryColor },
      ]}
      onPress={() =>
        navigation.navigate('ClientDetail', {
          clientId: item.id,
          title: item.name,
        })
      }
    >
      <View style={styles.cardTop}>
        <View style={{ flex: 1, marginRight: 8 }}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {item.name}
          </Text>
          {item.owner_name ? (
            <Text style={styles.ownerText} numberOfLines={1}>
              PIC / Pimpinan: {item.owner_name}
            </Text>
          ) : null}
        </View>
        <View
          style={[
            styles.accessBadge,
            { backgroundColor: item.can_edit ? '#dcfce7' : '#f1f5f9' },
          ]}
        >
          <Ionicons
            name={item.can_edit ? 'create-outline' : 'eye-outline'}
            size={12}
            color={item.can_edit ? '#15803d' : '#64748b'}
          />
          <Text
            style={[
              styles.accessBadgeText,
              { color: item.can_edit ? '#15803d' : '#64748b' },
            ]}
          >
            {item.can_edit ? 'Dapat Diubah' : 'View-Only'}
          </Text>
        </View>
      </View>

      <View style={styles.progressRow}>
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${Math.min(100, Math.max(0, item.progress))}%`, backgroundColor: primaryColor },
            ]}
          />
        </View>
        <Text style={[styles.progressText, { color: primaryColor }]}>{item.progress}%</Text>
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          {item.total_projects} {labels.plural} • {item.completed_tasks}/{item.total_tasks} {labels.taskPlural} Selesai
        </Text>
        <Ionicons name="chevron-forward" size={16} color="#94a3b8" />
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>{labels.clientPlural}</Text>
          <Text style={styles.headerSub}>
            {labels.clientSingular} yang ditugaskan ke Anda tampil paling atas
          </Text>
        </View>
      </View>

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={16} color="#94a3b8" />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={`Cari ${labels.clientSingular.toLowerCase()} atau PIC...`}
          style={styles.searchInput}
        />
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadClients();
              }}
            />
          }
        >
          {assignedList.length > 0 && (
            <View style={{ marginBottom: 14 }}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="star" size={15} color={primaryColor} />
                <Text style={[styles.sectionTitle, { color: primaryColor }]}>
                  {labels.clientSingular} Anda (Utama — {assignedList.length})
                </Text>
              </View>
              {assignedList.map(renderClientCard)}
            </View>
          )}

          {otherList.length > 0 && (
            <View>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="eye-outline" size={15} color="#64748b" />
                <Text style={styles.sectionTitle}>
                  {labels.clientSingular} Lainnya ({otherList.length})
                </Text>
              </View>
              {otherList.map(renderClientCard)}
            </View>
          )}

          {filtered.length === 0 && (
            <View style={styles.emptyBox}>
              <Ionicons name="business-outline" size={36} color="#94a3b8" />
              <Text style={styles.emptyText}>
                Belum ada data {labels.clientSingular.toLowerCase()} yang cocok.
              </Text>
            </View>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  header: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  headerTitle: { fontSize: 19, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    gap: 8,
  },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 13, color: '#0f172a' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  sectionTitle: { fontSize: 13, fontWeight: '800', color: '#475569' },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a' },
  ownerText: { fontSize: 12, color: '#64748b', marginTop: 3 },
  accessBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  accessBadgeText: { fontSize: 11, fontWeight: '700' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 },
  progressTrack: { flex: 1, height: 7, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  progressText: { fontSize: 12, fontWeight: '800' },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  metaText: { fontSize: 12, color: '#64748b' },
  emptyBox: { alignItems: 'center', paddingVertical: 40, gap: 8 },
  emptyText: { fontSize: 13, color: '#64748b' },
});
