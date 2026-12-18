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
  Image,
  Linking,
  Platform,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { FilePreviewModal, PreviewFileTarget } from '../../components/FilePreviewModal';
import * as Haptics from 'expo-haptics';
import { api, getCurrentBaseUrl } from '../../api/client';
import { Task, TaskStatus, ChecklistItem } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore } from '../../store/usePlatformStore';
import { useAuthStore } from '../../store/useAuthStore';
import { canWriteInProject, canManageChecklistItem } from '../../utils/rbac';
import { pusherClient } from '../../utils/pusherClient';
import { getFriendlyErrorMessage } from '../../utils/errorHandler';

export const TaskDetailScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { taskId } = route.params;
  const insets = useSafeAreaInsets();
  const { settings } = usePlatformStore();
  const { user } = useAuthStore();
  const primaryColor = settings.primary_color || '#00628d';
  const canWrite = canWriteInProject(user);
  const canManageChecklist = canManageChecklistItem(user);

  const [task, setTask] = useState<Task | null>(null);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [serverRoot, setServerRoot] = useState('https://mobileserver.indodefence.net');

  const [newChecklistTitle, setNewChecklistTitle] = useState('');
  const [editingChecklistId, setEditingChecklistId] = useState<number | null>(null);
  const [editingChecklistTitle, setEditingChecklistTitle] = useState('');

  // PIC / Admin Edit Task modal states
  const [showEditTaskModal, setShowEditTaskModal] = useState(false);
  const [editTaskTitle, setEditTaskTitle] = useState('');
  const [editTaskDesc, setEditTaskDesc] = useState('');
  const [isSavingTask, setIsSavingTask] = useState(false);

  // PIC / Admin Edit Comment states
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editingCommentText, setEditingCommentText] = useState('');
  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);

  const [newCommentText, setNewCommentText] = useState('');
  const [commentAttachment, setCommentAttachment] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
  } | null>(null);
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
    getCurrentBaseUrl().then((url) => setServerRoot(url.replace(/\/api\/v\d+\/?$/i, '')));
    fetchTask();
  }, [fetchTask]);

  // Realtime Pusher subscription for Task Comments & Checklists
  useEffect(() => {
    if (!settings.enable_push_notification || !settings.pusher_key) return;
    pusherClient.connect(settings.pusher_key, settings.pusher_cluster || 'ap1');

    const unsubComment = pusherClient.subscribe(
      `task_${taskId}_comments`,
      'new-comment',
      () => {
        fetchTask();
      }
    );
    const unsubChecklist = pusherClient.subscribe(
      `task_${taskId}_comments`,
      'checklist-updated',
      () => {
        fetchTask();
      }
    );

    return () => {
      unsubComment();
      unsubChecklist();
    };
  }, [taskId, settings.enable_push_notification, settings.pusher_key, settings.pusher_cluster, fetchTask]);

  const handleChangeStatus = async (statusId: number) => {
    if (!canWrite) return;
    setIsUpdating(true);
    try {
      const response: any = await api.updateTaskStatus(taskId, statusId);
      if (response?.data) {
        setTask(response.data);
        Alert.alert('Sukses', 'Status tugas berhasil diperbarui.');
      }
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat mengubah status tugas.'));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleUpdateProgress = async (pct: number) => {
    if (!canWrite) return;
    setIsUpdating(true);
    try {
      await api.updateTaskProgress(taskId, pct);
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat memperbarui persentase progres.'));
    } finally {
      setIsUpdating(false);
    }
  };

  const handleToggleChecklist = async (item: ChecklistItem) => {
    if (!canWrite) return;
    try {
      await api.toggleTaskChecklist(item.id);
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat mengubah status checklist.'));
    }
  };

  const handleAddChecklist = async () => {
    if (!canWrite || !newChecklistTitle.trim()) return;
    try {
      await api.addTaskChecklist(taskId, newChecklistTitle.trim());
      setNewChecklistTitle('');
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat menambahkan item checklist.'));
    }
  };

  const handleSaveEditChecklist = async () => {
    if (!canManageChecklist || !editingChecklistId || !editingChecklistTitle.trim()) return;
    try {
      await api.editTaskChecklist(editingChecklistId, editingChecklistTitle.trim());
      setEditingChecklistId(null);
      setEditingChecklistTitle('');
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat mengedit item checklist.'));
    }
  };

  const handleDeleteChecklist = (item: ChecklistItem) => {
    if (!canManageChecklist) return;
    Alert.alert('Hapus Checklist', `Hapus item "${item.title}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteTaskChecklist(item.id);
            await fetchTask();
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus checklist.'));
          }
        },
      },
    ]);
  };

  const validateFileSize = (size?: number): boolean => {
    const maxMb = settings.max_upload_size || 25;
    if (size && size > maxMb * 1024 * 1024) {
      Alert.alert(
        'Ukuran Berkas Terlalu Besar',
        `Ukuran berkas melebihi batas maksimal ${maxMb} MB yang ditetapkan oleh Admin.`
      );
      return false;
    }
    return true;
  };

  const handlePickCommentAttachment = async (mode: 'file' | 'gallery' | 'camera') => {
    try {
      if (mode === 'file') {
        const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
        if (res.canceled || !res.assets?.[0]) return;
        const a = res.assets[0];
        if (!validateFileSize(a.size)) return;
        setCommentAttachment({
          uri: a.uri,
          name: a.name || `file-${Date.now()}`,
          mimeType: a.mimeType || 'application/octet-stream',
          size: a.size,
        });
        return;
      }
      if (mode === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Izin Kamera', 'Izinkan akses kamera untuk mengambil foto.');
          return;
        }
        const res = await ImagePicker.launchCameraAsync({ quality: 0.75 });
        if (res.canceled || !res.assets?.[0]) return;
        const a = res.assets[0];
        if (!validateFileSize(a.fileSize)) return;
        setCommentAttachment({
          uri: a.uri,
          name: a.fileName || `camera-${Date.now()}.jpg`,
          mimeType: a.mimeType || 'image/jpeg',
          size: a.fileSize,
        });
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const a = res.assets[0];
      if (!validateFileSize(a.fileSize)) return;
      setCommentAttachment({
        uri: a.uri,
        name: a.fileName || `gallery-${Date.now()}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        size: a.fileSize,
      });
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat memilih lampiran.'));
    }
  };

  const handleAddComment = async () => {
    if (!canWrite || (!newCommentText.trim() && !commentAttachment)) return;
    setIsSubmittingComment(true);
    try {
      if (commentAttachment) {
        const fd = new FormData();
        fd.append('description', newCommentText.trim());
        fd.append('file', {
          uri: commentAttachment.uri,
          name: commentAttachment.name,
          type: commentAttachment.mimeType,
        } as any);
        await api.addTaskComment(taskId, newCommentText.trim(), fd);
      } else {
        await api.addTaskComment(taskId, newCommentText.trim());
      }
      setNewCommentText('');
      setCommentAttachment(null);
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat mengirim komentar.'));
    } finally {
      setIsSubmittingComment(false);
    }
  };

  const resolveMediaUrl = (url?: string | null) => {
    if (!url) return '';
    return url.startsWith('http') ? url : `${serverRoot}${url}`;
  };

  const handleOpenEditTask = () => {
    if (!canManageChecklist || !task) return;
    setEditTaskTitle(task.title || '');
    setEditTaskDesc((task.description || '').replace(/<[^>]*>?/gm, ''));
    setShowEditTaskModal(true);
  };

  const handleSaveEditTask = async () => {
    if (!canManageChecklist || !editTaskTitle.trim()) return;
    setIsSavingTask(true);
    try {
      const res: any = await api.updateTask(taskId, {
        title: editTaskTitle.trim(),
        description: editTaskDesc.trim(),
      });
      if (res?.data) setTask(res.data);
      setShowEditTaskModal(false);
      Alert.alert('Sukses', 'Task berhasil diperbarui.');
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal memperbarui task.'));
    } finally {
      setIsSavingTask(false);
    }
  };

  const handleDeleteTask = () => {
    if (!canManageChecklist) return;
    Alert.alert('Hapus Task', 'Apakah Anda yakin ingin menghapus task ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteTask(taskId);
            Alert.alert('Berhasil', 'Task telah dihapus.');
            navigation.goBack();
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus task.'));
          }
        },
      },
    ]);
  };

  const handleSaveEditComment = async () => {
    if (!canManageChecklist || !editingCommentId || !editingCommentText.trim()) return;
    try {
      await api.editTaskComment(taskId, editingCommentId, editingCommentText.trim());
      setEditingCommentId(null);
      setEditingCommentText('');
      await fetchTask();
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal mengedit komentar.'));
    }
  };

  const handleDeleteComment = (commentId: number) => {
    Alert.alert('Hapus Komentar', 'Hapus komentar ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteTaskComment(taskId, commentId);
            await fetchTask();
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus komentar.'));
          }
        },
      },
    ]);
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
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      >
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 110 }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        {/* Main Task Card */}
        <Card style={styles.card}>
          <View style={styles.headerRow}>
            <Badge label={task?.status_title || 'To Do'} color={task?.status_color || primaryColor} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              {task?.milestone_title ? (
                <Text style={[styles.milestoneTag, { color: primaryColor }]}>
                  🎯 {task.milestone_title}
                </Text>
              ) : (
                <Text style={styles.projectText}>{task?.project_title}</Text>
              )}
              {canManageChecklist && (
                <>
                  <TouchableOpacity onPress={handleOpenEditTask} style={styles.smallIconBtn}>
                    <Ionicons name="pencil-outline" size={16} color={primaryColor} />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleDeleteTask} style={styles.smallIconBtn}>
                    <Ionicons name="trash-outline" size={16} color="#ef4444" />
                  </TouchableOpacity>
                </>
              )}
            </View>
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
                <Text style={styles.metaLabel}>PROGRESS PENGERJAAN</Text>
                <Text style={[styles.metaValue, { color: primaryColor, fontWeight: '800' }]}>
                  {task?.progress_percent ?? 0}%
                </Text>
              </View>
            </View>
          </View>
        </Card>

        {/* Progress Percentage Card (%) */}
        <Card style={styles.statusCard}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <Text style={styles.sectionTitle}>Progress Pengerjaan (%)</Text>
            <Text style={{ fontSize: 16, fontWeight: '800', color: primaryColor }}>
              {task?.progress_percent ?? 0}%
            </Text>
          </View>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#e2e8f0', overflow: 'hidden', marginBottom: 12 }}>
            <View
              style={{
                height: '100%',
                width: `${Math.min(100, Math.max(0, task?.progress_percent ?? 0))}%`,
                backgroundColor: primaryColor,
                borderRadius: 5,
              }}
            />
          </View>
          {canWrite && (
            <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
              {[0, 25, 50, 75, 100].map((pct) => {
                const active = (task?.progress_percent ?? 0) === pct;
                return (
                  <TouchableOpacity
                    key={pct}
                    disabled={isUpdating}
                    onPress={() => handleUpdateProgress(pct)}
                    style={{
                      flex: 1,
                      minWidth: 52,
                      paddingVertical: 8,
                      borderRadius: 8,
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: active ? primaryColor : '#cbd5e1',
                      backgroundColor: active ? primaryColor : '#f8fafc',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#ffffff' : '#334155' }}>
                      {pct}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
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

          {checklists.map((item) => {
            const isEditing = editingChecklistId === item.id;
            return (
              <View key={item.id} style={styles.checklistRow}>
                <TouchableOpacity
                  style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}
                  onPress={() => handleToggleChecklist(item)}
                  disabled={!canWrite}
                >
                  <Ionicons
                    name={item.is_checked ? 'checkbox' : 'square-outline'}
                    size={22}
                    color={item.is_checked ? '#10b981' : '#94a3b8'}
                  />
                  {isEditing ? (
                    <TextInput
                      style={[styles.inlineInput, { marginLeft: 8, paddingVertical: 6 }]}
                      value={editingChecklistTitle}
                      onChangeText={setEditingChecklistTitle}
                      autoFocus
                    />
                  ) : (
                    <Text
                      style={[
                        styles.checklistText,
                        item.is_checked && styles.checklistTextDone,
                      ]}
                    >
                      {item.title}
                    </Text>
                  )}
                </TouchableOpacity>

                {canManageChecklist && (
                  <View style={styles.checklistActions}>
                    {isEditing ? (
                      <>
                        <TouchableOpacity onPress={handleSaveEditChecklist} style={styles.smallIconBtn}>
                          <Ionicons name="checkmark" size={18} color="#10b981" />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => {
                            setEditingChecklistId(null);
                            setEditingChecklistTitle('');
                          }}
                          style={styles.smallIconBtn}
                        >
                          <Ionicons name="close" size={18} color="#64748b" />
                        </TouchableOpacity>
                      </>
                    ) : (
                      <>
                        <TouchableOpacity
                          onPress={() => {
                            setEditingChecklistId(item.id);
                            setEditingChecklistTitle(item.title);
                          }}
                          style={styles.smallIconBtn}
                        >
                          <Ionicons name="pencil-outline" size={16} color={primaryColor} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteChecklist(item)}
                          style={styles.smallIconBtn}
                        >
                          <Ionicons name="trash-outline" size={16} color="#ef4444" />
                        </TouchableOpacity>
                      </>
                    )}
                  </View>
                )}
              </View>
            );
          })}

          {canWrite && (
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
          )}
        </Card>

        {/* Task Comments (`permana_project_comments`) Realtime + File/Gallery/Camera */}
        <Card style={styles.statusCard}>
          <Text style={styles.sectionTitle}>Diskusi & Komentar Realtime ({comments.length})</Text>

          {comments.length === 0 ? (
            <Text style={styles.emptySmallText}>Belum ada komentar pada tugas ini.</Text>
          ) : (
            comments.map((c: any) => {
              const isOwnComment = Number(c.created_by) === Number(user?.id);
              const canDeleteThis = canManageChecklist || (canWrite && isOwnComment);
              const isEditingThis = editingCommentId === c.id;
              return (
              <View key={c.id} style={styles.commentItem}>
                <View style={styles.commentHeader}>
                  <Text style={[styles.commentAuthor, { color: primaryColor }]}>
                    {c.author_name}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.commentDate}>{formatDate(c.created_at)}</Text>
                    {canManageChecklist && !isEditingThis && (
                      <TouchableOpacity
                        onPress={() => {
                          setEditingCommentId(c.id);
                          setEditingCommentText(c.description.replace(/<[^>]*>?/gm, ''));
                        }}
                      >
                        <Ionicons name="pencil-outline" size={14} color={primaryColor} />
                      </TouchableOpacity>
                    )}
                    {canDeleteThis && !isEditingThis && (
                      <TouchableOpacity onPress={() => handleDeleteComment(c.id)}>
                        <Ionicons name="trash-outline" size={14} color="#ef4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                {isEditingThis ? (
                  <View style={[styles.addInlineRow, { marginTop: 6 }]}>
                    <TextInput
                      style={styles.inlineInput}
                      value={editingCommentText}
                      onChangeText={setEditingCommentText}
                      autoFocus
                    />
                    <TouchableOpacity onPress={handleSaveEditComment} style={styles.smallIconBtn}>
                      <Ionicons name="checkmark" size={18} color="#10b981" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => {
                        setEditingCommentId(null);
                        setEditingCommentText('');
                      }}
                      style={styles.smallIconBtn}
                    >
                      <Ionicons name="close" size={18} color="#64748b" />
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.commentBody}>
                    {c.description.replace(/<[^>]*>?/gm, '')}
                  </Text>
                )}
                {Array.isArray(c.attachments) &&
                  c.attachments.map((att: any, idx: number) =>
                    att.is_image ? (
                      <TouchableOpacity
                        key={idx}
                        onPress={() =>
                          setPreviewTarget({
                            title: att.original_name || 'Foto',
                            url: resolveMediaUrl(att.url),
                            isImage: true,
                            uploadedBy: c.author_name,
                          })
                        }
                        onLongPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                          setPreviewTarget({
                            title: att.original_name || 'Foto',
                            url: resolveMediaUrl(att.url),
                            isImage: true,
                            uploadedBy: c.author_name,
                          });
                        }}
                      >
                        <Image
                          source={{ uri: resolveMediaUrl(att.url) }}
                          style={styles.commentImg}
                          resizeMode="cover"
                        />
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        key={idx}
                        style={styles.commentAttachChip}
                        onPress={() =>
                          setPreviewTarget({
                            title: att.original_name || 'Dokumen',
                            url: resolveMediaUrl(att.url),
                            isImage: false,
                            uploadedBy: c.author_name,
                          })
                        }
                        onLongPress={() => {
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                          setPreviewTarget({
                            title: att.original_name || 'Dokumen',
                            url: resolveMediaUrl(att.url),
                            isImage: false,
                            uploadedBy: c.author_name,
                          });
                        }}
                      >
                        <Ionicons name="document-attach-outline" size={14} color={primaryColor} />
                        <Text style={[styles.commentAttachText, { color: primaryColor }]} numberOfLines={1}>
                          {att.original_name}
                        </Text>
                      </TouchableOpacity>
                    )
                  )}
              </View>
              );
            })
          )}

          {canWrite ? (
            <View style={{ marginTop: 10 }}>
              {commentAttachment && (
                <View style={styles.pendingAttachRow}>
                  <Ionicons name="attach" size={15} color={primaryColor} />
                  <Text style={styles.pendingAttachText} numberOfLines={1}>
                    {commentAttachment.name}
                  </Text>
                  <TouchableOpacity onPress={() => setCommentAttachment(null)}>
                    <Ionicons name="close-circle" size={18} color="#ef4444" />
                  </TouchableOpacity>
                </View>
              )}
              <View style={styles.addInlineRow}>
                <TouchableOpacity
                  style={styles.attachBtn}
                  onPress={() => handlePickCommentAttachment('camera')}
                >
                  <Ionicons name="camera-outline" size={18} color="#475569" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.attachBtn}
                  onPress={() => handlePickCommentAttachment('gallery')}
                >
                  <Ionicons name="image-outline" size={18} color="#475569" />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.attachBtn}
                  onPress={() => handlePickCommentAttachment('file')}
                >
                  <Ionicons name="attach" size={18} color="#475569" />
                </TouchableOpacity>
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
                  {isSubmittingComment ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons name="send" size={16} color="#ffffff" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <Text style={styles.emptySmallText}>
              Mode Read-Only (Client): Anda hanya dapat melihat diskusi tugas ini.
            </Text>
          )}
        </Card>
      </ScrollView>
      </KeyboardAvoidingView>

      {/* Edit Task Modal (PIC & Admin Only) */}
      <Modal
        visible={showEditTaskModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditTaskModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View style={{ backgroundColor: '#ffffff', borderRadius: 16, padding: 18 }}>
            <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a', marginBottom: 12 }}>
              Edit Tugas
            </Text>
            <TextInput
              style={[styles.inlineInput, { marginBottom: 10 }]}
              placeholder="Judul tugas"
              value={editTaskTitle}
              onChangeText={setEditTaskTitle}
            />
            <TextInput
              style={[styles.inlineInput, { minHeight: 80, textAlignVertical: 'top', marginBottom: 14 }]}
              placeholder="Deskripsi tugas"
              value={editTaskDesc}
              onChangeText={setEditTaskDesc}
              multiline
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#f1f5f9' }}
                onPress={() => setShowEditTaskModal(false)}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: primaryColor }}
                onPress={handleSaveEditTask}
                disabled={isSavingTask}
              >
                <Text style={{ fontWeight: '700', color: '#ffffff' }}>
                  {isSavingTask ? 'Menyimpan...' : 'Simpan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* In-App File & Photo Preview Modal (with Copy URL, Open in Web, Share & Hold support) */}
      <FilePreviewModal file={previewTarget} onClose={() => setPreviewTarget(null)} />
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
  checklistActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginLeft: 8,
  },
  smallIconBtn: {
    padding: 5,
    borderRadius: 6,
    backgroundColor: '#f1f5f9',
  },
  commentImg: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    marginTop: 8,
    backgroundColor: '#e2e8f0',
  },
  commentAttachChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  commentAttachText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  pendingAttachRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f1f5f9',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginBottom: 8,
  },
  pendingAttachText: {
    flex: 1,
    fontSize: 12,
    color: '#334155',
    fontWeight: '600',
  },
  attachBtn: {
    width: 34,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
