import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { api } from '../../api/client';
import { Task, TaskStatus, ChecklistItem } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore } from '../../store/usePlatformStore';

export const TaskDetailScreen = () => {
  const route = useRoute<any>();
  const { taskId } = route.params;
  const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';

  const [task, setTask] = useState<Task | null>(null);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);

  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);

  const fetchTask = useCallback(async () => {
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
  }, [taskId]);

  useEffect(() => {
    fetchTask();
  }, [fetchTask]);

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

  const handleToggleChecklist = async (item: ChecklistItem) => {
    try {
      await api.toggleTaskChecklist(item.id);
      await fetchTask();
    } catch {
      Alert.alert('Gagal', 'Tidak dapat mengubah status checklist.');
    }
  };

  const handleAddChecklist = async () => {
    if (!newChecklistTitle.trim()) return;
    try {
      await api.addTaskChecklist(taskId, newChecklistTitle.trim());
      setNewChecklistTitle('');
      await fetchTask();
    } catch {
      Alert.alert('Gagal', 'Tidak dapat menambahkan item checklist.');
    }
  };

  const handleAddComment = async () => {
    if (!newCommentText.trim()) return;
    setIsSubmittingComment(true);
    try {
      await api.addTaskComment(taskId, newCommentText.trim());
      setNewCommentText('');
      await fetchTask();
    } catch {
      Alert.alert('Gagal', 'Tidak dapat mengirim komentar.');
    } finally {
      setIsSubmittingComment(false);
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <Header title="Detail Tugas" showBack />
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      </SafeAreaView>
    );
  }

  const checklists = task?.checklists || [];
  const comments = task?.comments || [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header title="Detail Tugas" subtitle={task?.project_title} showBack />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {/* Main Task Card */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Badge label={task?.status_title || 'To Do'} color={task?.status_color || primaryColor} />
            {task?.milestone_title ? (
              <Text style={[styles.milestoneTag, { color: primaryColor }]}>
                🎯 {task.milestone_title}
              </Text>
            ) : (
              <Text style={styles.projectText}>{task?.project_title}</Text>
            )}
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
                  <Ionicons name="person-circle" size={20} color={primaryColor} />
                  <Text style={styles.metaValue}>{task?.assigned_to_name}</Text>
                </View>
              </View>

              <View style={styles.metaCol}>
                <Text style={styles.metaLabel}>PRIORITAS</Text>
                <View style={styles.priorityBox}>
                  <Ionicons name="flag" size={16} color={task?.priority_color || '#f59e0b'} />
                  <Text style={[styles.metaValue, { color: task?.priority_color || '#f59e0b', marginLeft: 4 }]}>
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
            Pilih status untuk sinkronisasi dengan papan Kanban:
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
                  <Text style={[styles.statusBtnText, isCurrent && { color: '#ffffff' }]}>
                    {s.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Card>

        {/* Checklist Items (`permana_checklist_items`) */}
        <Card style={styles.statusCard}>
          <View style={styles.checklistHeader}>
            <Text style={styles.sectionTitle}>
              Checklist Sub-Tugas ({task?.checklist_completed || 0}/{checklists.length})
            </Text>
          </View>

          {checklists.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={styles.checklistRow}
              onPress={() => handleToggleChecklist(item)}
            >
              <Ionicons
                name={item.is_checked ? 'checkbox' : 'square-outline'}
                size={22}
                color={item.is_checked ? '#10b981' : '#94a3b8'}
              />
              <Text
                style={[
                  styles.checklistText,
                  item.is_checked && styles.checklistTextDone,
                ]}
              >
                {item.title}
              </Text>
            </TouchableOpacity>
          ))}

          <View style={styles.addInlineRow}>
            <TextInput
              style={styles.inlineInput}
              placeholder="Tambah item checklist baru..."
              value={newChecklistTitle}
              onChangeText={setNewChecklistTitle}
            />
            <TouchableOpacity
              style={[styles.inlineAddBtn, { backgroundColor: primaryColor }]}
              onPress={handleAddChecklist}
            >
              <Ionicons name="add" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </Card>

        {/* Task Comments (`permana_project_comments`) */}
        <Card style={styles.statusCard}>
          <Text style={styles.sectionTitle}>Diskusi & Komentar ({comments.length})</Text>

          {comments.length === 0 ? (
            <Text style={styles.emptySmallText}>Belum ada komentar pada tugas ini.</Text>
          ) : (
            comments.map((c) => (
              <View key={c.id} style={styles.commentItem}>
                <View style={styles.commentHeader}>
                  <Text style={[styles.commentAuthor, { color: primaryColor }]}>
                    {c.author_name}
                  </Text>
                  <Text style={styles.commentDate}>{formatDate(c.created_at)}</Text>
                </View>
                <Text style={styles.commentBody}>
                  {c.description.replace(/<[^>]*>?/gm, '')}
                </Text>
              </View>
            ))
          )}

          <View style={[styles.addInlineRow, { marginTop: 10 }]}>
            <TextInput
              style={styles.inlineInput}
              placeholder="Tulis komentar atau update..."
              value={newCommentText}
              onChangeText={setNewCommentText}
            />
            <TouchableOpacity
              style={[styles.inlineAddBtn, { backgroundColor: primaryColor }]}
              onPress={handleAddComment}
              disabled={isSubmittingComment}
            >
              <Ionicons name="send" size={16} color="#ffffff" />
            </TouchableOpacity>
          </View>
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
  milestoneTag: {
    fontSize: 12,
    fontWeight: '700',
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
    marginLeft: 4,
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
    marginBottom: 16,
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
  checklistHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  checklistRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  checklistText: {
    fontSize: 14,
    color: '#1e293b',
    marginLeft: 10,
    flex: 1,
  },
  checklistTextDone: {
    textDecorationLine: 'line-through',
    color: '#94a3b8',
  },
  addInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  inlineInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
  },
  inlineAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptySmallText: {
    fontSize: 12,
    color: '#94a3b8',
    fontStyle: 'italic',
    marginVertical: 6,
  },
  commentItem: {
    backgroundColor: '#f8fafc',
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentAuthor: {
    fontSize: 12,
    fontWeight: '700',
  },
  commentDate: {
    fontSize: 11,
    color: '#94a3b8',
  },
  commentBody: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
});
