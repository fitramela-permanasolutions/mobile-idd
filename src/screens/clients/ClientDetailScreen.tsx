import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import { api } from '../../api/client';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';
import { ClientDetail } from '../../types/index';

export const ClientDetailScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { clientId, title } = route.params || {};
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';
  const labels = getProjectLabels(settings);

  const [detail, setDetail] = useState<ClientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!clientId) return;
    try {
      const res: any = await api.getClientById(clientId);
      if (res?.data) {
        setDetail(res.data);
      }
    } catch {
      // keep existing
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [clientId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4 }}>
          <Ionicons name="arrow-back" size={22} color="#0f172a" />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {detail?.name || title || labels.clientSingular}
          </Text>
          <Text style={styles.headerSub}>
            Daftar {labels.plural} di bawah {labels.clientSingular} ini
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : !detail ? (
        <View style={styles.centerBox}>
          <Text style={{ color: '#64748b' }}>Data {labels.clientSingular} tidak ditemukan.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => {
                setRefreshing(true);
                loadDetail();
              }}
            />
          }
        >
          {/* Access Banner */}
          <View
            style={[
              styles.banner,
              {
                backgroundColor: detail.can_edit ? '#ecfdf5' : '#f1f5f9',
                borderColor: detail.can_edit ? '#a7f3d0' : '#cbd5e1',
              },
            ]}
          >
            <Ionicons
              name={detail.can_edit ? 'shield-checkmark-outline' : 'eye-outline'}
              size={18}
              color={detail.can_edit ? '#047857' : '#475569'}
            />
            <Text style={[styles.bannerText, { color: detail.can_edit ? '#065f46' : '#334155' }]}>
              {detail.can_edit
                ? `Anda memiliki akses pengelolaan pada ${labels.singular} yang ditugaskan di ${labels.clientSingular} ini.`
                : `Mode Lihat Saja (View-Only) — Anda hanya dapat memantau progres di ${labels.clientSingular} ini.`}
            </Text>
          </View>

          {/* Summary Card */}
          <View style={styles.summaryCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={styles.summaryLabel}>Progres Keseluruhan</Text>
              <Text style={[styles.summaryPct, { color: primaryColor }]}>{detail.progress}%</Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.min(100, Math.max(0, detail.progress))}%`, backgroundColor: primaryColor },
                ]}
              />
            </View>
            <Text style={styles.summaryMeta}>
              {detail.total_projects} {labels.plural} • {detail.completed_tasks}/{detail.total_tasks} {labels.taskPlural} Selesai
            </Text>
            {detail.owner_name ? (
              <Text style={styles.summaryMeta}>PIC / Pimpinan: {detail.owner_name}</Text>
            ) : null}
          </View>

          {/* Bagian / Projects List (assigned on top!) */}
          <Text style={styles.listHeading}>
            Daftar {labels.plural} ({detail.projects.length})
          </Text>

          {detail.projects.length === 0 ? (
            <View style={styles.emptyCard}>
              <Text style={{ color: '#64748b', fontSize: 13 }}>
                Belum ada {labels.singular.toLowerCase()} di bawah {labels.clientSingular.toLowerCase()} ini.
              </Text>
            </View>
          ) : (
            detail.projects.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[
                  styles.projCard,
                  p.is_assigned && { borderLeftWidth: 4, borderLeftColor: primaryColor },
                ]}
                onPress={() =>
                  navigation.navigate('ProjectDetail', {
                    projectId: p.id,
                    title: p.title,
                  })
                }
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <Text style={styles.projTitle} numberOfLines={2}>
                    {p.title}
                  </Text>
                  <View
                    style={[
                      styles.badge,
                      { backgroundColor: p.can_edit ? '#dcfce7' : '#f1f5f9' },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '700',
                        color: p.can_edit ? '#15803d' : '#64748b',
                      }}
                    >
                      {p.can_edit ? 'Bisa Edit' : 'View-Only'}
                    </Text>
                  </View>
                </View>

                <View style={styles.progressRow}>
                  <View style={styles.progressTrack}>
                    <View
                      style={[
                        styles.progressFill,
                        { width: `${Math.min(100, Math.max(0, p.progress))}%`, backgroundColor: primaryColor },
                      ]}
                    />
                  </View>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: primaryColor }}>
                    {p.progress}%
                  </Text>
                </View>

                <Text style={styles.projMeta}>
                  {p.completed_tasks}/{p.total_tasks} {labels.taskPlural} Selesai
                </Text>
              </TouchableOpacity>
            ))
          )}
        </ScrollView>
      )}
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
  headerTitle: { fontSize: 17, fontWeight: '800', color: '#0f172a' },
  headerSub: { fontSize: 12, color: '#64748b' },
  centerBox: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContent: { padding: 16, paddingBottom: 40 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 14,
  },
  bannerText: { flex: 1, fontSize: 12, fontWeight: '600', lineHeight: 17 },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
  },
  summaryLabel: { fontSize: 13, fontWeight: '700', color: '#0f172a' },
  summaryPct: { fontSize: 16, fontWeight: '800' },
  progressTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden', marginVertical: 8 },
  progressFill: { height: '100%', borderRadius: 4 },
  summaryMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
  listHeading: { fontSize: 14, fontWeight: '800', color: '#0f172a', marginBottom: 10 },
  emptyCard: { backgroundColor: '#ffffff', padding: 16, borderRadius: 12, alignItems: 'center' },
  projCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  projTitle: { flex: 1, fontSize: 14, fontWeight: '700', color: '#0f172a', marginRight: 8 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  projMeta: { fontSize: 12, color: '#64748b', marginTop: 2 },
});
