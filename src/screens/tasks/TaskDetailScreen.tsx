import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  SafeAreaView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { api } from '../../api/client';
import { Task, TaskStatus } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

export const TaskDetailScreen = () => {
  const route = useRoute<any>();
  const { taskId } = route.params;

  const [task, setTask] = useState<Task | null>(null);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const fetchTask = async () => {
      try {
        const [taskRes, statusesRes]: any = await Promise.all([
          api.getTaskById(taskId),
          api.getTaskStatuses(),
        ]);
        if (taskRes?.data) setTask(taskRes.data);
        if (statusesRes?.data) setStatuses(statusesRes.data);
      } catch {
        // Continue
      } finally {
        setIsLoading(false);
      }
    };

    fetchTask();
  }, [taskId]);

  const handleChangeStatus = async (statusId: number) => {
    setIsUpdating(true);
    try {
      const response: any = await api.updateTaskStatus(taskId, statusId);
      if (response?.data) {
        setTask(response.data);
        Alert.alert('Sukses', 'Status tugas berhasil diperbarui.');
      }
    } catch {
      Alert.alert('Gagal', 'Tidak dapat mengubah status tugas.');
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <Header title="Detail Tugas" showBack />
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563eb" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <Header title="Detail Tugas" showBack />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Main Task Card */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Badge label={task?.status_title || 'To Do'} color={task?.status_color || '#3b82f6'} />
            <Text style={styles.projectText}>{task?.project_title}</Text>
          </View>

          <Text style={styles.title}>{task?.title}</Text>

          {task?.description ? (
            <Text style={styles.description}>
              {task.description.replace(/<[^>]*>?/gm, '')}
            </Text>
          ) : (
            <Text style={styles.noDescription}>Tidak ada deskripsi rinci untuk tugas ini.</Text>
          )}

          {/* Metadata Grid */}
          <View style={styles.metaContainer}>
            <View style={styles.metaRow}>
              <View style={styles.metaCol}>
                <Text style={styles.metaLabel}>DITUGASKAN KEPADA</Text>
                <View style={styles.assigneeBox}>
                  <Ionicons name="person-circle" size={20} color="#2563eb" />
                  <Text style={styles.metaValue}>{task?.assigned_to_name}</Text>
                </View>
              </View>

              <View style={styles.metaCol}>
                <Text style={styles.metaLabel}>PRIORITAS</Text>
                <View style={styles.priorityBox}>
                  <Ionicons name="flag" size={16} color={task?.priority_color || '#f59e0b'} />
                  <Text style={[styles.metaValue, { color: task?.priority_color || '#f59e0b' }]}>
                    {task?.priority_title}
                  </Text>
                </View>
              </View>
            </View>

            <View style={[styles.metaRow, { marginTop: 12 }]}>
              <View style={styles.metaCol}>
                <Text style={styles.metaLabel}>BATAS WAKTU</Text>
                <Text style={styles.metaValue}>{formatDate(task?.deadline)}</Text>
              </View>

              <View style={styles.metaCol}>
                <Text style={styles.metaLabel}>POIN ESTIMASI</Text>
                <Text style={styles.metaValue}>{task?.points || 1} Poin</Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Change Status Card */}
        <Card style={styles.statusCard}>
          <Text style={styles.sectionTitle}>Ubah Status Pengerjaan</Text>
          <Text style={styles.sectionSubtitle}>
            Pilih status untuk sinkronisasi dengan papan Kanban web CodeIgniter:
          </Text>

          <View style={styles.statusButtonGroup}>
            {statuses.map((s) => {
              const isCurrent = task?.status_id === s.id;
              return (
                <TouchableOpacity
                  key={s.id}
                  disabled={isUpdating}
                  style={[
                    styles.statusBtn,
                    isCurrent && { backgroundColor: s.color, borderColor: s.color },
                  ]}
                  onPress={() => handleChangeStatus(s.id)}
                >
                  <Text
                    style={[
                      styles.statusBtnText,
                      isCurrent && { color: '#ffffff' },
                    ]}
                  >
                    {s.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
  },
  card: {
    padding: 18,
    marginBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  projectText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 10,
    lineHeight: 24,
  },
  description: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 16,
  },
  noDescription: {
    fontSize: 13,
    color: '#94a3b8',
    fontStyle: 'italic',
    marginBottom: 16,
  },
  metaContainer: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  metaRow: {
    flexDirection: 'row',
  },
  metaCol: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  assigneeBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  priorityBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statusCard: {
    padding: 18,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: '#64748b',
    marginBottom: 14,
  },
  statusButtonGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -4,
  },
  statusBtn: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    margin: 4,
  },
  statusBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
});
