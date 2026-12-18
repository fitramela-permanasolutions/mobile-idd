import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
  TextInput,
  Alert,
  Image,
  Linking,
  KeyboardAvoidingView,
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
import { Project, Task } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';
import { useAuthStore } from '../../store/useAuthStore';
import { canWriteInProject, isClientRole, isAdminOrSuperAdmin, isPicRole } from '../../utils/rbac';
import { pusherClient } from '../../utils/pusherClient';
import { getFriendlyErrorMessage } from '../../utils/errorHandler';

type ProjectSubTab = 'overview' | 'tasks' | 'chat' | 'comments' | 'files' | 'milestones' | 'timesheets';

export const ProjectDetailScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { projectId, title } = route.params;
  const insets = useSafeAreaInsets();
  const { settings } = usePlatformStore();
  const { user } = useAuthStore();
  const primaryColor = settings.primary_color || '#00628d';
  const projectLabels = getProjectLabels(settings);
  const [project, setProject] = useState<Project | null>(null);
  const canWrite = canWriteInProject(user) && (project?.can_edit !== false);
  const canManageProject = (isAdminOrSuperAdmin(user) || isPicRole(user)) && (project?.can_edit !== false);
  const isClient = isClientRole(user);

  const [tasks, setTasks] = useState<Task[]>([]);
  const [onlyMyTasks, setOnlyMyTasks] = useState(false);
  const [comments, setComments] = useState<any[]>([]);
  const [projectFiles, setProjectFiles] = useState<any[]>([]);
  const [chatMessages, setChatMessages] = useState<any[]>([]);
  const [serverRoot, setServerRoot] = useState('https://mobileserver.indodefence.net');

  const [isLoading, setIsLoading] = useState(true);
  const [subTab, setSubTab] = useState<ProjectSubTab>('overview');

  // Comment & Chat inputs + attachments
  const [commentText, setCommentText] = useState('');
  const [commentAttachment, setCommentAttachment] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
  } | null>(null);
  const [isSendingComment, setIsSendingComment] = useState(false);

  const [chatText, setChatText] = useState('');
  const [chatAttachment, setChatAttachment] = useState<{
    uri: string;
    name: string;
    mimeType: string;
    size?: number;
  } | null>(null);
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [editingItem, setEditingItem] = useState<{
    kind: 'chat' | 'comment' | 'file';
    id: number;
    text: string;
  } | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [previewTarget, setPreviewTarget] = useState<PreviewFileTarget | null>(null);
  const chatScrollRef = useRef<any>(null);

  const loadTasks = useCallback(
    async (mineOnly: boolean) => {
      try {
        const res: any = await api.getTasks({
          projectId,
          onlyMyTasks: mineOnly || undefined,
        });
        if (res?.data) setTasks(res.data);
      } catch {
        // ignore
      }
    },
    [projectId]
  );

  const loadExtras = useCallback(async () => {
    try {
      const [cRes, fRes, chatRes]: any = await Promise.allSettled([
        api.getProjectComments(projectId),
        api.getProjectFiles(projectId),
        api.getProjectChat(projectId),
      ]);
      if (cRes.status === 'fulfilled' && cRes.value?.data) setComments(cRes.value.data);
      if (fRes.status === 'fulfilled' && fRes.value?.data) setProjectFiles(fRes.value.data);
      if (chatRes.status === 'fulfilled' && chatRes.value?.data) setChatMessages(chatRes.value.data);
    } catch {
      // ignore
    }
  }, [projectId]);

  useEffect(() => {
    getCurrentBaseUrl().then((url) => setServerRoot(url.replace(/\/api\/v\d+\/?$/i, '')));
    const fetchDetail = async () => {
      try {
        const [projRes, tasksRes]: any = await Promise.all([
          api.getProjectById(projectId),
          api.getTasks({ projectId }),
        ]);

        if (projRes?.data) setProject(projRes.data);
        if (tasksRes?.data) setTasks(tasksRes.data);
        await loadExtras();
      } catch {
        // Continue
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [projectId, loadExtras]);

  useEffect(() => {
    loadTasks(onlyMyTasks);
  }, [onlyMyTasks, loadTasks]);

  // Realtime Pusher subscriptions for Project Group Chat & Project Comments
  useEffect(() => {
    if (!settings.enable_push_notification || !settings.pusher_key) return;
    pusherClient.connect(settings.pusher_key, settings.pusher_cluster || 'ap1');

    const unsubChat = pusherClient.subscribe(
      `project_${projectId}_chat`,
      'new-message',
      (msg: any) => {
        if (!msg?.id) return;
        if (msg.action === 'edit') {
          setChatMessages((prev) =>
            prev.map((m) => (m.id === msg.id ? { ...m, message: msg.message } : m))
          );
          return;
        }
        if (msg.action === 'delete') {
          setChatMessages((prev) => prev.filter((m) => m.id !== msg.id));
          return;
        }
        setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      }
    );

    const unsubComments = pusherClient.subscribe(
      `project_${projectId}_comments`,
      'new-comment',
      (c: any) => {
        if (!c?.id) return;
        if (c.action === 'edit') {
          setComments((prev) =>
            prev.map((x) => (x.id === c.id ? { ...x, description: c.description } : x))
          );
          return;
        }
        if (c.action === 'delete') {
          setComments((prev) => prev.filter((x) => x.id !== c.id));
          return;
        }
        setComments((prev) => (prev.some((x) => x.id === c.id) ? prev : [c, ...prev]));
      }
    );

    return () => {
      unsubChat();
      unsubComments();
    };
  }, [projectId, settings.enable_push_notification, settings.pusher_key, settings.pusher_cluster]);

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

  const pickFileOrPhoto = async (
    mode: 'file' | 'gallery' | 'camera'
  ): Promise<{ uri: string; name: string; mimeType: string; size?: number } | null> => {
    try {
      if (mode === 'file') {
        const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true, type: '*/*' });
        if (res.canceled || !res.assets?.[0]) return null;
        const a = res.assets[0];
        if (!validateFileSize(a.size)) return null;
        return {
          uri: a.uri,
          name: a.name || `file-${Date.now()}`,
          mimeType: a.mimeType || 'application/octet-stream',
          size: a.size,
        };
      }
      if (mode === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Izin Kamera', 'Izinkan akses kamera untuk mengambil foto.');
          return null;
        }
        const res = await ImagePicker.launchCameraAsync({ quality: 0.75 });
        if (res.canceled || !res.assets?.[0]) return null;
        const a = res.assets[0];
        if (!validateFileSize(a.fileSize)) return null;
        return {
          uri: a.uri,
          name: a.fileName || `photo-${Date.now()}.jpg`,
          mimeType: a.mimeType || 'image/jpeg',
          size: a.fileSize,
        };
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
      });
      if (res.canceled || !res.assets?.[0]) return null;
      const a = res.assets[0];
      if (!validateFileSize(a.fileSize)) return null;
      return {
        uri: a.uri,
        name: a.fileName || `image-${Date.now()}.jpg`,
        mimeType: a.mimeType || 'image/jpeg',
        size: a.fileSize,
      };
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Tidak dapat memilih berkas.'));
      return null;
    }
  };

  const handleSendProjectComment = async () => {
    if (!canWrite || (!commentText.trim() && !commentAttachment)) return;
    setIsSendingComment(true);
    try {
      let res: any;
      if (commentAttachment) {
        const fd = new FormData();
        fd.append('description', commentText.trim());
        fd.append('file', {
          uri: commentAttachment.uri,
          name: commentAttachment.name,
          type: commentAttachment.mimeType,
        } as any);
        res = await api.addProjectComment(projectId, commentText.trim(), fd);
      } else {
        res = await api.addProjectComment(projectId, commentText.trim());
      }
      if (res?.data) {
        setComments((prev) =>
          prev.some((c) => c.id === res.data.id) ? prev : [res.data, ...prev]
        );
      }
      setCommentText('');
      setCommentAttachment(null);
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal mengirim komentar.'));
    } finally {
      setIsSendingComment(false);
    }
  };

  const handleSendChat = async () => {
    if (!canWrite || (!chatText.trim() && !chatAttachment)) return;
    setIsSendingChat(true);
    try {
      let res: any;
      if (chatAttachment) {
        const fd = new FormData();
        fd.append('message', chatText.trim());
        fd.append('file', {
          uri: chatAttachment.uri,
          name: chatAttachment.name,
          type: chatAttachment.mimeType,
        } as any);
        res = await api.sendProjectChat(projectId, chatText.trim(), fd);
      } else {
        res = await api.sendProjectChat(projectId, chatText.trim());
      }
      if (res?.data) {
        setChatMessages((prev) =>
          prev.some((m) => m.id === res.data.id) ? prev : [...prev, res.data]
        );
      }
      setChatText('');
      setChatAttachment(null);
      setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 150);
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal mengirim pesan.'));
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleUploadProjectFile = async (mode: 'file' | 'gallery' | 'camera') => {
    if (!canWrite) return;
    const picked = await pickFileOrPhoto(mode);
    if (!picked) return;
    setIsUploadingFile(true);
    try {
      const fd = new FormData();
      fd.append('description', `Diunggah di ${projectLabels.singular}`);
      fd.append('file', {
        uri: picked.uri,
        name: picked.name,
        type: picked.mimeType,
      } as any);
      const res: any = await api.uploadProjectFile(projectId, fd);
      if (res?.data) {
        setProjectFiles((prev) => [res.data, ...prev]);
        Alert.alert('Sukses', `Berkas "${picked.name}" berhasil diunggah.`);
      }
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal mengunggah berkas.'));
    } finally {
      setIsUploadingFile(false);
    }
  };

  const handleDeleteProjectFile = (fileId: number, fileName: string) => {
    if (!canWrite) return;
    Alert.alert('Hapus Berkas', `Hapus "${fileName}" dari ${projectLabels.lower} ini?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteProjectFile(projectId, fileId);
            setProjectFiles((prev) => prev.filter((f) => f.id !== fileId));
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus berkas.'));
          }
        },
      },
    ]);
  };

  const handleDeleteProjectComment = (commentId: number) => {
    if (!canWrite) return;
    Alert.alert('Hapus Komentar', 'Hapus komentar ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteProjectComment(projectId, commentId);
            setComments((prev) => prev.filter((c) => c.id !== commentId));
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus komentar.'));
          }
        },
      },
    ]);
  };

  const handleDeleteChatMessage = (messageId: number) => {
    if (!canWrite) return;
    Alert.alert('Hapus Pesan', 'Hapus pesan chat ini?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteProjectChat(projectId, messageId);
            setChatMessages((prev) => prev.filter((m) => m.id !== messageId));
          } catch (err: any) {
            Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menghapus pesan.'));
          }
        },
      },
    ]);
  };

  const handleSaveEditItem = async () => {
    if (!canManageProject || !editingItem || !editingItem.text.trim()) return;
    setIsSavingEdit(true);
    try {
      const cleanText = editingItem.text.trim();
      if (editingItem.kind === 'chat') {
        await api.editProjectChat(projectId, editingItem.id, cleanText);
        setChatMessages((prev) =>
          prev.map((m) => (m.id === editingItem.id ? { ...m, message: cleanText } : m))
        );
      } else if (editingItem.kind === 'comment') {
        await api.editProjectComment(projectId, editingItem.id, cleanText);
        setComments((prev) =>
          prev.map((c) => (c.id === editingItem.id ? { ...c, description: cleanText } : c))
        );
      } else if (editingItem.kind === 'file') {
        await api.editProjectFile(projectId, editingItem.id, cleanText);
        setProjectFiles((prev) =>
          prev.map((f) => (f.id === editingItem.id ? { ...f, description: cleanText } : f))
        );
      }
      setEditingItem(null);
    } catch (err: any) {
      Alert.alert('Gagal', getFriendlyErrorMessage(err, 'Gagal menyimpan perubahan.'));
    } finally {
      setIsSavingEdit(false);
    }
  };

  const resolveMediaUrl = (url?: string | null) => {
    if (!url) return '';
    return url.startsWith('http') ? url : `${serverRoot}${url}`;
  };

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <Header title={title || `Detail ${projectLabels.singular}`} showBack />
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      </SafeAreaView>
    );
  }

  const milestones = project?.milestones || [];
  const timesheets = project?.timesheets || [];
  const notes = project?.notes || [];

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header
        title={project?.title || `Detail ${projectLabels.singular}`}
        subtitle={
          isClient
            ? `${project?.client_name || projectLabels.singular} • Mode Read-Only`
            : project?.client_name
        }
        showBack
      />

      {/* Project Sub-Navigation Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabScrollWrap}
        contentContainerStyle={styles.tabRow}
      >
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'tasks', label: `Tugas (${tasks.length})` },
          { key: 'chat', label: `Chat (${chatMessages.length})` },
          { key: 'comments', label: `Diskusi (${comments.length})` },
          { key: 'files', label: `Berkas (${projectFiles.length})` },
          { key: 'milestones', label: `Milestone (${milestones.length})` },
          { key: 'timesheets', label: `Timesheet (${timesheets.length})` },
        ].map((tab) => {
          const active = subTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[
                styles.tabBtn,
                active && { backgroundColor: primaryColor, borderColor: primaryColor },
              ]}
              onPress={() => setSubTab(tab.key as ProjectSubTab)}
            >
              <Text style={[styles.tabText, active && { color: '#ffffff' }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
      >
      <ScrollView
        ref={subTab === 'chat' ? chatScrollRef : undefined}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: subTab === 'chat' ? 24 : 96 }]}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        {subTab === 'overview' && (
          <>
            {/* Info Card */}
            <Card style={styles.card}>
              <View style={styles.statusRow}>
                <Badge
                  label={project?.status_title || project?.status || 'Open'}
                  color={primaryColor}
                />
                <Text style={styles.clientLabel}>{project?.client_name}</Text>
              </View>

              <Text style={styles.title}>{project?.title}</Text>

              {project?.description && (
                <Text style={styles.description}>
                  {project.description.replace(/<[^>]*>?/gm, '')}
                </Text>
              )}

              {/* Progress Bar */}
              <View style={styles.progressSection}>
                <View style={styles.progressRow}>
                  <Text style={styles.progressTitle}>Progress Keseluruhan</Text>
                  <Text style={[styles.progressPercent, { color: primaryColor }]}>
                    {project?.progress || 0}%
                  </Text>
                </View>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${project?.progress || 0}%`, backgroundColor: primaryColor },
                    ]}
                  />
                </View>
              </View>

              <View style={styles.metaGrid}>
                <View style={styles.metaItem}>
                  <Ionicons name="calendar-outline" size={16} color="#64748b" />
                  <View style={styles.metaTextGroup}>
                    <Text style={styles.metaLabel}>Mulai</Text>
                    <Text style={styles.metaValue}>{formatDate(project?.start_date)}</Text>
                  </View>
                </View>

                <View style={styles.metaItem}>
                  <Ionicons name="flag-outline" size={16} color="#64748b" />
                  <View style={styles.metaTextGroup}>
                    <Text style={styles.metaLabel}>Tenggat Waktu</Text>
                    <Text style={styles.metaValue}>{formatDate(project?.deadline)}</Text>
                  </View>
                </View>
              </View>
            </Card>

            {/* Assigned Team Members */}
            {Boolean(project?.members && project.members.length > 0) && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Tim Project ({project?.members?.length})</Text>
                <Card style={styles.membersCard}>
                  {project?.members?.map((member) => (
                    <View key={member.id} style={styles.memberRow}>
                      <View style={[styles.avatar, { backgroundColor: primaryColor }]}>
                        <Text style={styles.avatarText}>{member.name.charAt(0)}</Text>
                      </View>
                      <View style={styles.memberInfo}>
                        <Text style={styles.memberName}>{member.name}</Text>
                        <Text style={styles.memberRole}>{member.job_title || 'Team Member'}</Text>
                      </View>
                    </View>
                  ))}
                </Card>
              </View>
            )}

            {/* Project Notes (`permana_notes`) */}
            {notes.length > 0 && (
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Catatan Project ({notes.length})</Text>
                {notes.map((n) => (
                  <Card key={n.id} style={styles.taskCard}>
                    <Text style={styles.taskTitle}>{n.title}</Text>
                    {n.description ? (
                      <Text style={styles.noteDesc}>
                        {n.description.replace(/<[^>]*>?/gm, '')}
                      </Text>
                    ) : null}
                    <Text style={styles.noteMeta}>
                      Oleh {n.author_name} • {formatDate(n.created_at)}
                    </Text>
                  </Card>
                ))}
              </View>
            )}
          </>
        )}

        {subTab === 'tasks' && (
          <View style={styles.section}>
            <View style={styles.taskFilterHeader}>
              <Text style={styles.sectionTitle}>
                Daftar Tugas ({tasks.length})
              </Text>
              <View style={styles.taskFilterPills}>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    !onlyMyTasks && { backgroundColor: primaryColor, borderColor: primaryColor },
                  ]}
                  onPress={() => setOnlyMyTasks(false)}
                >
                  <Text style={[styles.filterPillText, !onlyMyTasks && { color: '#ffffff' }]}>
                    Semua {projectLabels.taskSingular}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    onlyMyTasks && { backgroundColor: primaryColor, borderColor: primaryColor },
                  ]}
                  onPress={() => setOnlyMyTasks(true)}
                >
                  <Text style={[styles.filterPillText, onlyMyTasks && { color: '#ffffff' }]}>
                    {projectLabels.taskSingular} Saya
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
            {tasks.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  {onlyMyTasks
                    ? `Belum ada tugas yang ditugaskan kepada Anda di ${projectLabels.lower} ini.`
                    : `Belum ada tugas di ${projectLabels.lower} ini.`}
                </Text>
              </Card>
            ) : (
              tasks.map((task) => (
                <Card
                  key={task.id}
                  style={styles.taskCard}
                  onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
                >
                  <View style={styles.taskHeader}>
                    <Badge label={task.status_title} color={task.status_color} />
                    <Text style={styles.assigneeName}>{task.assigned_to_name}</Text>
                  </View>
                  <Text style={styles.taskTitle}>{task.title}</Text>
                </Card>
              ))
            )}
          </View>
        )}

        {subTab === 'chat' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>
              Group Chat {projectLabels.singular} (Realtime)
            </Text>
            {chatMessages.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>
                  Belum ada pesan chat di {projectLabels.lower} ini. Mulai diskusi dengan tim!
                </Text>
              </Card>
            ) : (
              chatMessages.map((m) => {
                const isMe = Number(m.user_id) === Number(user?.id);
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.chatBubble,
                      isMe
                        ? { alignSelf: 'flex-end', backgroundColor: `${primaryColor}16`, borderColor: `${primaryColor}40` }
                        : { alignSelf: 'flex-start', backgroundColor: '#ffffff', borderColor: '#e2e8f0' },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                      <Text style={[styles.chatSender, { color: primaryColor }]}>
                        {isMe ? 'Anda' : m.sender_name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {canManageProject && (
                          <TouchableOpacity
                            onPress={() =>
                              setEditingItem({ kind: 'chat', id: m.id, text: m.message || '' })
                            }
                          >
                            <Ionicons name="pencil-outline" size={13} color={primaryColor} />
                          </TouchableOpacity>
                        )}
                        {(canManageProject || (canWrite && isMe)) && (
                          <TouchableOpacity onPress={() => handleDeleteChatMessage(m.id)}>
                            <Ionicons name="trash-outline" size={13} color="#ef4444" />
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                    <Text style={styles.chatMsgText}>{m.message}</Text>
                    {Array.isArray(m.attachments) &&
                      m.attachments.map((att: any, idx: number) =>
                        att.is_image ? (
                          <TouchableOpacity
                            key={idx}
                            onPress={() =>
                              setPreviewTarget({
                                title: att.original_name || 'Foto',
                                url: resolveMediaUrl(att.url),
                                isImage: true,
                                uploadedBy: m.sender_name,
                              })
                            }
                            onLongPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                              setPreviewTarget({
                                title: att.original_name || 'Foto',
                                url: resolveMediaUrl(att.url),
                                isImage: true,
                                uploadedBy: m.sender_name,
                              });
                            }}
                          >
                            <Image
                              source={{ uri: resolveMediaUrl(att.url) }}
                              style={styles.inlineAttachmentImg}
                              resizeMode="cover"
                            />
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            key={idx}
                            style={styles.attachmentChip}
                            onPress={() =>
                              setPreviewTarget({
                                title: att.original_name || 'Dokumen',
                                url: resolveMediaUrl(att.url),
                                isImage: false,
                                uploadedBy: m.sender_name,
                              })
                            }
                            onLongPress={() => {
                              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                              setPreviewTarget({
                                title: att.original_name || 'Dokumen',
                                url: resolveMediaUrl(att.url),
                                isImage: false,
                                uploadedBy: m.sender_name,
                              });
                            }}
                          >
                            <Ionicons name="document-attach-outline" size={14} color={primaryColor} />
                            <Text style={[styles.attachmentChipText, { color: primaryColor }]} numberOfLines={1}>
                              {att.original_name}
                            </Text>
                          </TouchableOpacity>
                        )
                      )}
                    <Text style={styles.chatTime}>
                      {m.created_at ? new Date(m.created_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) : ''}
                    </Text>
                  </View>
                );
              })
            )}

            {!canWrite && (
              <View style={styles.readOnlyNotice}>
                <Ionicons name="eye-outline" size={16} color="#64748b" />
                <Text style={styles.readOnlyNoticeText}>
                  Mode Read-Only (Client): Anda hanya dapat membaca pesan chat.
                </Text>
              </View>
            )}
          </View>
        )}

        {subTab === 'comments' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Diskusi & Komentar ({comments.length})</Text>
            {canWrite ? (
              <Card style={[styles.composerCard, { marginBottom: 12 }]}>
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
                <View style={styles.composerRow}>
                  <TouchableOpacity
                    style={styles.attachIconBtn}
                    onPress={async () => {
                      const p = await pickFileOrPhoto('camera');
                      if (p) setCommentAttachment(p);
                    }}
                  >
                    <Ionicons name="camera-outline" size={20} color="#475569" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.attachIconBtn}
                    onPress={async () => {
                      const p = await pickFileOrPhoto('gallery');
                      if (p) setCommentAttachment(p);
                    }}
                  >
                    <Ionicons name="image-outline" size={20} color="#475569" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.attachIconBtn}
                    onPress={async () => {
                      const p = await pickFileOrPhoto('file');
                      if (p) setCommentAttachment(p);
                    }}
                  >
                    <Ionicons name="attach" size={20} color="#475569" />
                  </TouchableOpacity>
                  <TextInput
                    style={styles.composerInput}
                    placeholder="Tulis komentar project..."
                    value={commentText}
                    onChangeText={setCommentText}
                  />
                  <TouchableOpacity
                    style={[styles.sendBtn, { backgroundColor: primaryColor }]}
                    onPress={handleSendProjectComment}
                    disabled={isSendingComment}
                  >
                    {isSendingComment ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <Ionicons name="send" size={16} color="#ffffff" />
                    )}
                  </TouchableOpacity>
                </View>
              </Card>
            ) : null}

            {comments.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada komentar di {projectLabels.lower} ini.</Text>
              </Card>
            ) : (
              comments.map((c) => (
                <Card key={c.id} style={styles.taskCard}>
                  <View style={styles.taskHeader}>
                    <Text style={[styles.chatSender, { color: primaryColor }]}>{c.author_name}</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Text style={styles.noteMeta}>{formatDate(c.created_at)}</Text>
                      {canManageProject && (
                        <TouchableOpacity
                          onPress={() =>
                            setEditingItem({ kind: 'comment', id: c.id, text: c.description || '' })
                          }
                        >
                          <Ionicons name="pencil-outline" size={15} color={primaryColor} />
                        </TouchableOpacity>
                      )}
                      {(canManageProject || (canWrite && Number(c.created_by) === Number(user?.id))) && (
                        <TouchableOpacity onPress={() => handleDeleteProjectComment(c.id)}>
                          <Ionicons name="trash-outline" size={16} color="#ef4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                  <Text style={styles.noteDesc}>{c.description}</Text>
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
                            style={styles.inlineAttachmentImg}
                            resizeMode="cover"
                          />
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          key={idx}
                          style={styles.attachmentChip}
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
                          <Text style={[styles.attachmentChipText, { color: primaryColor }]} numberOfLines={1}>
                            {att.original_name}
                          </Text>
                        </TouchableOpacity>
                      )
                    )}
                </Card>
              ))
            )}
          </View>
        )}

        {subTab === 'files' && (
          <View style={styles.section}>
            <View style={styles.taskFilterHeader}>
              <Text style={styles.sectionTitle}>
                Dokumen & Foto {projectLabels.singular} ({projectFiles.length})
              </Text>
              {canWrite && (
                <View style={styles.taskFilterPills}>
                  <TouchableOpacity
                    style={[styles.filterPill, { backgroundColor: primaryColor, borderColor: primaryColor }]}
                    onPress={() => handleUploadProjectFile('camera')}
                    disabled={isUploadingFile}
                  >
                    <Ionicons name="camera-outline" size={14} color="#ffffff" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.filterPill, { backgroundColor: primaryColor, borderColor: primaryColor }]}
                    onPress={() => handleUploadProjectFile('gallery')}
                    disabled={isUploadingFile}
                  >
                    <Ionicons name="image-outline" size={14} color="#ffffff" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.filterPill, { backgroundColor: primaryColor, borderColor: primaryColor }]}
                    onPress={() => handleUploadProjectFile('file')}
                    disabled={isUploadingFile}
                  >
                    <Text style={[styles.filterPillText, { color: '#ffffff' }]}>
                      {isUploadingFile ? '...' : '+ File'}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
            {projectFiles.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada dokumen yang diunggah di {projectLabels.lower} ini.</Text>
              </Card>
            ) : (
              projectFiles.map((f) => (
                <Card
                  key={f.id}
                  style={styles.taskCard}
                  onPress={() =>
                    setPreviewTarget({
                      title: f.original_name,
                      url: resolveMediaUrl(f.preview_url),
                      fileSizeFormatted: f.file_size_formatted,
                      uploadedBy: f.uploaded_by_name,
                      createdAt: f.created_at,
                      isImage: f.is_image,
                      serviceType: f.service_type,
                      fileId: f.file_id,
                    })
                  }
                  onLongPress={() =>
                    setPreviewTarget({
                      title: f.original_name,
                      url: resolveMediaUrl(f.preview_url),
                      fileSizeFormatted: f.file_size_formatted,
                      uploadedBy: f.uploaded_by_name,
                      createdAt: f.created_at,
                      isImage: f.is_image,
                      serviceType: f.service_type,
                      fileId: f.file_id,
                    })
                  }
                >
                  <View style={styles.taskHeader}>
                    <Ionicons
                      name={f.is_image ? 'image-outline' : 'document-text-outline'}
                      size={20}
                      color={primaryColor}
                    />
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.taskTitle} numberOfLines={1}>
                        {f.original_name}
                      </Text>
                      <Text style={styles.noteMeta}>
                        {f.file_size_formatted} • Oleh {f.uploaded_by_name} • {formatDate(f.created_at)}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {canManageProject && (
                        <TouchableOpacity
                          onPress={() =>
                            setEditingItem({
                              kind: 'file',
                              id: f.id,
                              text: f.description || f.original_name || '',
                            })
                          }
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="pencil-outline" size={16} color={primaryColor} />
                        </TouchableOpacity>
                      )}
                      {(canManageProject || (canWrite && Number(f.uploaded_by) === Number(user?.id))) && (
                        <TouchableOpacity
                          onPress={() => handleDeleteProjectFile(f.id, f.original_name)}
                          style={{ padding: 6 }}
                        >
                          <Ionicons name="trash-outline" size={18} color="#ef4444" />
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                  {f.is_image && f.preview_url ? (
                    <Image
                      source={{ uri: resolveMediaUrl(f.preview_url) }}
                      style={styles.inlineAttachmentImg}
                      resizeMode="cover"
                    />
                  ) : null}
                </Card>
              ))
            )}
          </View>
        )}

        {subTab === 'milestones' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Milestone Project ({milestones.length})</Text>
            {milestones.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada milestone untuk project ini.</Text>
              </Card>
            ) : (
              milestones.map((m) => (
                <Card key={m.id} style={styles.taskCard}>
                  <View style={styles.taskHeader}>
                    <Text style={styles.taskTitle}>🎯 {m.title}</Text>
                    <Badge label={formatDate(m.due_date)} color={primaryColor} />
                  </View>
                  {m.description ? <Text style={styles.noteDesc}>{m.description}</Text> : null}
                </Card>
              ))
            )}
          </View>
        )}

        {subTab === 'timesheets' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Project Timesheet ({timesheets.length})</Text>
            {timesheets.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada log timesheet pada project ini.</Text>
              </Card>
            ) : (
              timesheets.map((ts) => (
                <Card key={ts.id} style={styles.taskCard}>
                  <View style={styles.taskHeader}>
                    <Text style={styles.taskTitle}>{ts.user_name}</Text>
                    <Badge label={`${ts.hours} Jam`} color="#059669" />
                  </View>
                  {ts.task_title ? (
                    <Text style={[styles.noteDesc, { fontWeight: '600', color: primaryColor }]}>
                      Tugas: {ts.task_title}
                    </Text>
                  ) : null}
                  {ts.note ? <Text style={styles.noteDesc}>{ts.note}</Text> : null}
                  <Text style={styles.noteMeta}>
                    {formatDate(ts.start_time)} s/d {formatDate(ts.end_time)}
                  </Text>
                </Card>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Sticky WhatsApp-style Group Chat Composer (never covered by keyboard) */}
      {subTab === 'chat' && canWrite && (
        <View
          style={[
            styles.stickyChatComposer,
            { paddingBottom: Math.max(insets.bottom, 8) },
          ]}
        >
          {chatAttachment && (
            <View style={styles.pendingAttachRow}>
              <Ionicons name="attach" size={15} color={primaryColor} />
              <Text style={styles.pendingAttachText} numberOfLines={1}>
                {chatAttachment.name}
              </Text>
              <TouchableOpacity onPress={() => setChatAttachment(null)}>
                <Ionicons name="close-circle" size={18} color="#ef4444" />
              </TouchableOpacity>
            </View>
          )}
          <View style={styles.composerRow}>
            <TouchableOpacity
              style={styles.attachIconBtn}
              onPress={async () => {
                const p = await pickFileOrPhoto('camera');
                if (p) setChatAttachment(p);
              }}
            >
              <Ionicons name="camera-outline" size={20} color="#475569" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.attachIconBtn}
              onPress={async () => {
                const p = await pickFileOrPhoto('gallery');
                if (p) setChatAttachment(p);
              }}
            >
              <Ionicons name="image-outline" size={20} color="#475569" />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.attachIconBtn}
              onPress={async () => {
                const p = await pickFileOrPhoto('file');
                if (p) setChatAttachment(p);
              }}
            >
              <Ionicons name="attach" size={20} color="#475569" />
            </TouchableOpacity>
            <TextInput
              style={styles.composerInput}
              placeholder="Ketik pesan grup..."
              value={chatText}
              onChangeText={setChatText}
              onFocus={() => setTimeout(() => chatScrollRef.current?.scrollToEnd({ animated: true }), 200)}
            />
            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: primaryColor }]}
              onPress={handleSendChat}
              disabled={isSendingChat}
            >
              {isSendingChat ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="send" size={16} color="#ffffff" />
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}
      </KeyboardAvoidingView>

      {/* Edit Modal for PIC & Admin (Chat, Komentar, Keterangan Berkas) */}
      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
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
              {editingItem?.kind === 'chat'
                ? 'Edit Pesan Chat'
                : editingItem?.kind === 'comment'
                ? 'Edit Komentar'
                : 'Edit Keterangan Berkas'}
            </Text>
            <TextInput
              style={[styles.composerInput, { minHeight: 72, textAlignVertical: 'top', marginBottom: 14 }]}
              value={editingItem?.text || ''}
              onChangeText={(txt) =>
                setEditingItem((prev) => (prev ? { ...prev, text: txt } : null))
              }
              multiline
              autoFocus
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <TouchableOpacity
                style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, backgroundColor: '#f1f5f9' }}
                onPress={() => setEditingItem(null)}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10, backgroundColor: primaryColor }}
                onPress={handleSaveEditItem}
                disabled={isSavingEdit}
              >
                <Text style={{ fontWeight: '700', color: '#ffffff' }}>
                  {isSavingEdit ? 'Menyimpan...' : 'Simpan'}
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
  tabScrollWrap: {
    flexGrow: 0,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  tabBtn: {
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    alignItems: 'center',
  },
  tabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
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
    marginBottom: 20,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  clientLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 16,
  },
  progressSection: {
    marginBottom: 16,
  },
  progressRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  progressTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#475569',
  },
  progressPercent: {
    fontSize: 13,
    fontWeight: '700',
  },
  progressBar: {
    height: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  metaGrid: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 12,
  },
  metaItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaTextGroup: {
    marginLeft: 8,
  },
  metaLabel: {
    fontSize: 11,
    color: '#94a3b8',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
    marginTop: 1,
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 10,
  },
  membersCard: {
    padding: 12,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#f8fafc',
  },
  avatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
  },
  avatarText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  memberInfo: {
    flex: 1,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  memberRole: {
    fontSize: 12,
    color: '#64748b',
  },
  taskCard: {
    padding: 14,
    marginBottom: 10,
  },
  taskHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  assigneeName: {
    fontSize: 12,
    color: '#64748b',
  },
  taskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  noteDesc: {
    fontSize: 13,
    color: '#475569',
    marginTop: 4,
    lineHeight: 18,
  },
  noteMeta: {
    fontSize: 11,
    color: '#94a3b8',
    marginTop: 6,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 13,
    color: '#94a3b8',
  },
  taskFilterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    flexWrap: 'wrap',
    gap: 8,
  },
  taskFilterPills: {
    flexDirection: 'row',
    gap: 6,
  },
  filterPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  chatBubble: {
    maxWidth: '86%',
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 10,
  },
  chatSender: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 3,
  },
  chatMsgText: {
    fontSize: 14,
    color: '#1e293b',
    lineHeight: 20,
  },
  chatTime: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'right',
    marginTop: 4,
  },
  composerCard: {
    padding: 10,
    marginTop: 8,
  },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  composerInput: {
    flex: 1,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0f172a',
  },
  attachIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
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
  inlineAttachmentImg: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    marginTop: 8,
    backgroundColor: '#e2e8f0',
  },
  attachmentChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 6,
  },
  attachmentChipText: {
    fontSize: 12,
    fontWeight: '700',
    flex: 1,
  },
  readOnlyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 12,
    marginTop: 8,
  },
  readOnlyNoticeText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '600',
    flex: 1,
  },
  stickyChatComposer: {
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    paddingHorizontal: 12,
    paddingTop: 10,
  },
});
