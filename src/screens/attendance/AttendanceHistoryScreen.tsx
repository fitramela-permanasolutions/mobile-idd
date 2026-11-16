import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  Modal,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { AttendanceItem } from '../../types/index';
import { formatDate, formatTime } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';

export const AttendanceHistoryScreen = () => {
  const insets = useSafeAreaInsets();
  const [history, setHistory] = useState<AttendanceItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<AttendanceItem | null>(null);
  const [summary, setSummary] = useState<{ daysAttendedThisMonth: number; totalHoursThisMonth: string }>({
    daysAttendedThisMonth: 0,
    totalHoursThisMonth: '0.0',
  });
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = async () => {
    try {
      const response: any = await api.getAttendanceHistory({ limit: 30 });
      if (response?.data) {
        setHistory(response.data.records || []);
        if (response.data.summary) {
          setSummary(response.data.summary);
        }
      }
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchHistory();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'approved':
        return '#10b981';
      case 'pending':
        return '#f59e0b';
      case 'rejected':
        return '#ef4444';
      default:
        return '#3b82f6';
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header title="Riwayat Presensi" subtitle="Rekap Kehadiran & Jam Kerja" showBack />

      {/* Month Summary Banner */}
      <View style={styles.summaryContainer}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{summary.daysAttendedThisMonth}</Text>
          <Text style={styles.summaryLabel}>Hari Hadir Bulan Ini</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{summary.totalHoursThisMonth} Jam</Text>
          <Text style={styles.summaryLabel}>Total Jam Kerja</Text>
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      ) : (
        <FlatList
          data={history}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="calendar-outline"
              title="Belum Ada Riwayat"
              description="Data presensi Anda akan tampil di sini setelah Anda melakukan clock in / out."
            />
          }
          renderItem={({ item }) => (
            <Card
              style={styles.historyCard}
              onPress={() => setSelectedItem(item)}
              onLongPress={() => setSelectedItem(item)}
            >
              <View style={styles.historyCardHeader}>
                <View style={styles.dateBox}>
                  <Ionicons name="calendar-outline" size={16} color="#2563eb" />
                  <Text style={styles.dateText}>{formatDate(item.in_time)}</Text>
                </View>
                <Badge label={item.status} color={getStatusColor(item.status)} />
              </View>

              <View style={styles.timeRow}>
                <View style={styles.timeBlock}>
                  <Text style={styles.timeLabel}>Clock In</Text>
                  <Text style={styles.timeValue}>{formatTime(item.in_time)}</Text>
                </View>
                <Ionicons name="arrow-forward" size={16} color="#94a3b8" />
                <View style={styles.timeBlock}>
                  <Text style={styles.timeLabel}>Clock Out</Text>
                  <Text style={styles.timeValue}>{item.out_time ? formatTime(item.out_time) : '--:--'}</Text>
                </View>
                <View style={styles.durationBadge}>
                  <Text style={styles.durationText}>{item.durationFormatted || '-'}</Text>
                </View>
              </View>

              {item.note && (
                <View style={styles.noteBox}>
                  <Text style={styles.noteText} numberOfLines={2}>
                    {item.note}
                  </Text>
                </View>
              )}
            </Card>
          )}
        />
      )}

      {/* Detail Presensi Popup Modal */}
      <Modal
        visible={Boolean(selectedItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedItem(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedItem(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox} onPress={() => {}}>
            {selectedItem ? (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Detail Presensi</Text>
                  <Badge label={selectedItem.status} color={getStatusColor(selectedItem.status)} />
                </View>

                <View style={styles.detailCard}>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Tanggal</Text>
                    <Text style={styles.detailValue}>{formatDate(selectedItem.in_time)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Clock In</Text>
                    <Text style={styles.detailValue}>{formatTime(selectedItem.in_time)}</Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Clock Out</Text>
                    <Text style={styles.detailValue}>
                      {selectedItem.out_time ? formatTime(selectedItem.out_time) : 'Belum Clock Out'}
                    </Text>
                  </View>
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Durasi Kerja</Text>
                    <Text style={styles.detailValue}>
                      {selectedItem.durationFormatted || '-'}
                    </Text>
                  </View>
                </View>

                {selectedItem.note ? (
                  <View style={styles.detailNoteBox}>
                    <Text style={styles.detailLabel}>Catatan</Text>
                    <Text style={styles.detailNoteText}>{selectedItem.note}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  style={styles.closeModalBtn}
                  onPress={() => setSelectedItem(null)}
                >
                  <Text style={styles.closeModalBtnText}>Tutup</Text>
                </TouchableOpacity>
              </>
            ) : null}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  summaryContainer: {
    flexDirection: 'row',
    backgroundColor: '#ffffff',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  summaryLabel: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    backgroundColor: '#e2e8f0',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 20,
  },
  historyCard: {
    padding: 16,
    marginBottom: 12,
  },
  historyCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  dateBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginLeft: 6,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
  },
  timeBlock: {
    alignItems: 'center',
  },
  timeLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '600',
  },
  timeValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  durationBadge: {
    backgroundColor: '#eff6ff',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  durationText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
  },
  noteBox: {
    marginTop: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  noteText: {
    fontSize: 12,
    color: '#64748b',
    fontStyle: 'italic',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.52)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
  },
  detailCard: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
    marginBottom: 14,
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  detailValue: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '700',
  },
  detailNoteBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 14,
  },
  detailNoteText: {
    fontSize: 13,
    color: '#334155',
    marginTop: 4,
    lineHeight: 19,
  },
  closeModalBtn: {
    backgroundColor: '#0f172a',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeModalBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
