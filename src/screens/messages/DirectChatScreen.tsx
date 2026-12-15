import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  Image,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as Haptics from 'expo-haptics';
import {
  useAudioRecorder,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  createAudioPlayer,
} from 'expo-audio';
import { api, getCurrentBaseUrl } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { useMessageStore } from '../../store/useMessageStore';
import { pusherClient } from '../../utils/pusherClient';
import { DirectMessageAttachment, DirectMessageItem } from '../../types/index';
import { FilePreviewModal, PreviewFileTarget } from '../../components/FilePreviewModal';
import { formatDateTime, formatTime } from '../../utils/formatDate';

const AUDIO_EXT_REGEX = /\.(m4a|mp3|wav|ogg|webm|aac|wma|amr|opus)(\?|$)/i;

function isAudioAttachment(att: DirectMessageAttachment): boolean {
  if (att.is_audio) return true;
  return AUDIO_EXT_REGEX.test(att.file_name || '') || AUDIO_EXT_REGEX.test(att.original_name || '');
}

function formatDurationSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${mins}:${rem < 10 ? '0' : ''}${rem}`;
}

interface InlineVoicePlayerProps {
  uri: string;
  label: string;
  isMine: boolean;
  primaryColor: string;
  onLongPress: () => void;
}

const InlineVoicePlayer: React.FC<InlineVoicePlayerProps> = ({
  uri,
  label,
  isMine,
  primaryColor,
  onLongPress,
}) => {
  const playerRef = useRef<any>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [positionSec, setPositionSec] = useState(0);
  const [durationSec, setDurationSec] = useState(0);

  useEffect(() => {
    return () => {
      try {
        playerRef.current?.pause?.();
        playerRef.current?.remove?.();
      } catch {
        // ignore cleanup
      }
      playerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) return;
    const tick = setInterval(() => {
      const p = playerRef.current;
      if (!p) return;
      try {
        const cur = Number(p.currentTime || 0);
        const dur = Number(p.duration || 0);
        setPositionSec(cur);
        if (dur > 0) setDurationSec(dur);
        if (p.playing === false && dur > 0 && cur >= dur - 0.25) {
          setIsPlaying(false);
          setPositionSec(0);
        }
      } catch {
        // ignore status read errors
      }
    }, 300);
    return () => clearInterval(tick);
  }, [isPlaying]);

  const togglePlay = async () => {
    try {
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (!playerRef.current) {
        setIsBuffering(true);
        playerRef.current = createAudioPlayer({ uri });
        setIsBuffering(false);
      }
      if (isPlaying) {
        playerRef.current.pause();
        setIsPlaying(false);
      } else {
        const dur = Number(playerRef.current.duration || 0);
        const cur = Number(playerRef.current.currentTime || 0);
        if (dur > 0 && cur >= dur - 0.25) {
          await playerRef.current.seekTo?.(0);
        }
        playerRef.current.play();
        setIsPlaying(true);
      }
    } catch {
      setIsBuffering(false);
      setIsPlaying(false);
      Alert.alert('Info Audio', 'Tidak dapat memutar audio secara langsung. Tekan tahan untuk membuka di preview.');
    }
  };

  const progressPct = durationSec > 0 ? Math.min(100, (positionSec / durationSec) * 100) : 0;

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={togglePlay}
      onLongPress={onLongPress}
      style={[
        styles.voiceCard,
        { backgroundColor: isMine ? 'rgba(255,255,255,0.18)' : '#f1f5f9' },
      ]}
    >
      <View
        style={[
          styles.voicePlayBtn,
          { backgroundColor: isMine ? '#ffffff' : primaryColor },
        ]}
      >
        {isBuffering ? (
          <ActivityIndicator size="small" color={isMine ? primaryColor : '#ffffff'} />
        ) : (
          <Ionicons
            name={isPlaying ? 'pause' : 'play'}
            size={16}
            color={isMine ? primaryColor : '#ffffff'}
          />
        )}
      </View>

      <View style={{ flex: 1 }}>
        <Text
          style={[styles.voiceLabel, { color: isMine ? '#ffffff' : '#0f172a' }]}
          numberOfLines={1}
        >
          {label}
        </Text>
        <View
          style={[
            styles.voiceBarTrack,
            { backgroundColor: isMine ? 'rgba(255,255,255,0.3)' : '#cbd5e1' },
          ]}
        >
          <View
            style={[
              styles.voiceBarFill,
              {
                width: `${progressPct}%`,
                backgroundColor: isMine ? '#ffffff' : primaryColor,
              },
            ]}
          />
        </View>
        <Text
          style={[
            styles.voiceDuration,
            { color: isMine ? 'rgba(255,255,255,0.8)' : '#64748b' },
          ]}
        >
          {durationSec > 0
            ? `${formatDurationSec(positionSec)} / ${formatDurationSec(durationSec)}`
            : isPlaying
            ? 'Memutar...'
            : 'Ketuk untuk putar • Tahan untuk opsi'}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

export const DirectChatScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const insets = useSafeAreaInsets();

  const { user } = useAuthStore();
  const { settings } = usePlatformStore();
  const { setActiveThreadId, markThreadReadLocal, fetchConversations } = useMessageStore();
  const primaryColor = settings.primary_color || '#00628d';

  const [threadId, setThreadId] = useState<number | undefined>(route.params?.threadId);
  const otherUserId: number | undefined = route.params?.otherUserId;
  const otherUserName: string = route.params?.otherUserName || 'Percakapan';
  const otherUserAvatar: string | null = route.params?.otherUserAvatar || null;
  const [otherUserOnline, setOtherUserOnline] = useState<boolean>(
    Boolean(route.params?.otherUserOnline)
  );
  const [otherUserLastOnline, setOtherUserLastOnline] = useState<string | null>(null);

  const [messages, setMessages] = useState<DirectMessageItem[]>([]);
  const [loading, setLoading] = useState(Boolean(threadId));
  const [sending, setSending] = useState(false);
  const [inputText, setInputText] = useState('');
  const [pendingFile, setPendingFile] = useState<{
    uri: string;
    name: string;
    type: string;
    size?: number;
  } | null>(null);
  const [previewFile, setPreviewFile] = useState<PreviewFileTarget | null>(null);
  const [serverRoot, setServerRoot] = useState('');

  // Voice Note Recording state
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const listRef = useRef<FlatList>(null);

  useEffect(() => {
    getCurrentBaseUrl()
      .then((u) => setServerRoot(u.replace(/\/api\/v\d+\/?$/i, '')))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!isRecording) return;
    const timer = setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [isRecording]);

  const resolveMediaUrl = useCallback(
    (url?: string | null) => {
      if (!url) return '';
      if (/^https?:\/\//i.test(url)) return url;
      const clean = url.startsWith('/') ? url : `/${url}`;
      return serverRoot ? `${serverRoot}${clean}` : clean;
    },
    [serverRoot]
  );

  const loadMessages = useCallback(
    async (silent = false) => {
      if (!threadId) {
        setLoading(false);
        return;
      }
      if (!silent) setLoading(true);
      try {
        const res: any = await api.getDirectThread(threadId, 100);
        if (res?.data?.messages) {
          setMessages(res.data.messages);
          markThreadReadLocal(threadId);
        }
        if (res?.data?.thread?.other_user) {
          setOtherUserOnline(Boolean(res.data.thread.other_user.is_online));
          setOtherUserLastOnline(res.data.thread.other_user.last_online || null);
        }
      } catch {
        // ignore quietly on polling
      } finally {
        setLoading(false);
      }
    },
    [threadId, markThreadReadLocal]
  );

  useEffect(() => {
    if (threadId) {
      setActiveThreadId(threadId);
      loadMessages(false);
    }
    return () => {
      setActiveThreadId(null);
      fetchConversations(true).catch(() => {});
    };
  }, [threadId, setActiveThreadId, loadMessages, fetchConversations]);

  // Realtime Pusher subscription (PAAS exact channel `user_{id}_message_id_{thread}_channel` -> `rise-chat-event`) + 6s fallback poll
  useEffect(() => {
    if (!threadId || !user?.id) return;

    let unsubChat: (() => void) | null = null;
    if (settings.pusher_key) {
      pusherClient.connect(settings.pusher_key, settings.pusher_cluster || 'ap1');
      unsubChat = pusherClient.subscribe(
        `user_${user.id}_message_id_${threadId}_channel`,
        'rise-chat-event',
        () => {
          loadMessages(true);
        }
      );
    }

    const poll = setInterval(() => {
      loadMessages(true);
    }, 6000);

    return () => {
      clearInterval(poll);
      if (unsubChat) unsubChat();
    };
  }, [threadId, user?.id, settings.pusher_key, settings.pusher_cluster, loadMessages]);

  const validateFileSize = (sizeBytes?: number): boolean => {
    if (!sizeBytes) return true;
    const maxMb = settings.max_upload_size || 25;
    if (sizeBytes > maxMb * 1024 * 1024) {
      Alert.alert('File Terlalu Besar', `Maksimal ukuran upload adalah ${maxMb} MB.`);
      return false;
    }
    return true;
  };

  const handlePickCamera = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Izin Ditolak', 'Aplikasi memerlukan izin kamera untuk mengambil foto.');
      return;
    }
    const res = await ImagePicker.launchCameraAsync({ quality: 0.75 });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      if (!validateFileSize(a.fileSize)) return;
      setPendingFile({
        uri: a.uri,
        name: a.fileName || `photo-${Date.now()}.jpg`,
        type: a.mimeType || 'image/jpeg',
        size: a.fileSize,
      });
    }
  };

  const handlePickGallery = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.All,
      quality: 0.8,
    });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      if (!validateFileSize(a.fileSize)) return;
      setPendingFile({
        uri: a.uri,
        name: a.fileName || `media-${Date.now()}.jpg`,
        type: a.mimeType || 'image/jpeg',
        size: a.fileSize,
      });
    }
  };

  const handlePickDocument = async () => {
    const res = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!res.canceled && res.assets[0]) {
      const a = res.assets[0];
      if (!validateFileSize(a.size)) return;
      setPendingFile({
        uri: a.uri,
        name: a.name || `doc-${Date.now()}`,
        type: a.mimeType || 'application/octet-stream',
        size: a.size,
      });
    }
  };

  const sendPayload = async (
    textToSend: string,
    fileToSend: { uri: string; name: string; type: string } | null
  ) => {
    if (!textToSend && !fileToSend) return;
    if (!threadId && !otherUserId) return;

    setSending(true);
    try {
      const formData = new FormData();
      if (textToSend) formData.append('message', textToSend);
      if (otherUserId && !threadId) {
        formData.append('to_user_id', String(otherUserId));
      }
      if (fileToSend) {
        formData.append('file', {
          uri: fileToSend.uri,
          name: fileToSend.name,
          type: fileToSend.type,
        } as any);
      }

      const res: any = threadId
        ? await api.replyDirectMessage(threadId, formData)
        : await api.sendDirectMessage(formData);

      if (res?.data) {
        const sent: DirectMessageItem = res.data;
        if (!threadId && sent.thread_id) {
          setThreadId(sent.thread_id);
        }
        setMessages((prev) => {
          if (prev.some((m) => m.id === sent.id)) return prev;
          return [...prev, sent];
        });
        setInputText('');
        setPendingFile(null);
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
      }
    } catch (err: any) {
      Alert.alert('Gagal Mengirim', err?.message || 'Tidak dapat mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  const handleSend = async () => {
    await sendPayload(inputText.trim(), pendingFile);
  };

  const handleStartRecording = async () => {
    try {
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        Alert.alert('Izin Mikrofon Ditolak', 'Aktifkan izin mikrofon untuk merekam pesan suara.');
        return;
      }
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();
      setRecordSeconds(0);
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    } catch {
      Alert.alert('Gagal Merekam', 'Perangkat tidak mendukung perekaman suara saat ini.');
    }
  };

  const handleCancelRecording = async () => {
    try {
      await audioRecorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } catch {
      // ignore stop error
    }
    setIsRecording(false);
    setRecordSeconds(0);
  };

  const handleStopAndSendRecording = async () => {
    const durationLabel = formatDurationSec(Math.max(1, recordSeconds));
    try {
      await audioRecorder.stop();
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = audioRecorder.uri;
      setIsRecording(false);
      setRecordSeconds(0);

      if (!uri) {
        Alert.alert('Gagal', 'File rekaman suara tidak ditemukan.');
        return;
      }

      await sendPayload(`🎤 Pesan suara (${durationLabel})`, {
        uri,
        name: `voice-note-${Date.now()}.m4a`,
        type: 'audio/mp4',
      });
    } catch {
      setIsRecording(false);
      setRecordSeconds(0);
      Alert.alert('Gagal Mengirim Suara', 'Tidak dapat menyimpan rekaman suara.');
    }
  };

  const openAttachmentPreview = (att: DirectMessageAttachment, useHaptics = false) => {
    if (useHaptics) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    setPreviewFile({
      title: att.original_name || att.file_name,
      url: resolveMediaUrl(att.url),
      isImage: att.is_image,
      serviceType: att.service_type,
      fileId: att.file_id || null,
    });
  };

  const renderMessage = ({ item }: { item: DirectMessageItem }) => {
    const mine = item.is_mine;
    return (
      <View style={[styles.msgRow, mine ? styles.msgRowMine : styles.msgRowOther]}>
        <View
          style={[
            styles.bubble,
            mine
              ? [styles.bubbleMine, { backgroundColor: primaryColor }]
              : styles.bubbleOther,
          ]}
        >
          {item.attachments && item.attachments.length > 0 && (
            <View style={{ marginBottom: item.message ? 6 : 0, gap: 6 }}>
              {item.attachments.map((att, idx) => {
                if (isAudioAttachment(att)) {
                  return (
                    <InlineVoicePlayer
                      key={`${item.id}-att-${idx}`}
                      uri={resolveMediaUrl(att.download_url || att.url)}
                      label={att.original_name || att.file_name}
                      isMine={mine}
                      primaryColor={primaryColor}
                      onLongPress={() => openAttachmentPreview(att, true)}
                    />
                  );
                }
                return (
                  <TouchableOpacity
                    key={`${item.id}-att-${idx}`}
                    onPress={() => openAttachmentPreview(att, false)}
                    onLongPress={() => openAttachmentPreview(att, true)}
                    activeOpacity={0.85}
                  >
                    {att.is_image ? (
                      <Image
                        source={{ uri: resolveMediaUrl(att.thumbnail_url || att.url) }}
                        style={styles.attachmentImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <View
                        style={[
                          styles.attachmentDoc,
                          { backgroundColor: mine ? 'rgba(255,255,255,0.18)' : '#f1f5f9' },
                        ]}
                      >
                        <Ionicons
                          name="document-attach-outline"
                          size={18}
                          color={mine ? '#ffffff' : primaryColor}
                        />
                        <Text
                          style={[
                            styles.attachmentDocName,
                            { color: mine ? '#ffffff' : '#0f172a' },
                          ]}
                          numberOfLines={1}
                        >
                          {att.original_name || att.file_name}
                        </Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}

          {Boolean(item.message) && (
            <Text style={[styles.msgText, { color: mine ? '#ffffff' : '#0f172a' }]}>
              {item.message}
            </Text>
          )}

          <View style={styles.msgMetaRow}>
            <Text
              style={[
                styles.msgTime,
                { color: mine ? 'rgba(255,255,255,0.78)' : '#94a3b8' },
              ]}
            >
              {item.created_at ? formatTime(item.created_at) : ''}
            </Text>
            {mine && (
              <Ionicons
                name={item.status === 'read' ? 'checkmark-done' : 'checkmark'}
                size={14}
                color={item.status === 'read' ? '#bae6fd' : 'rgba(255,255,255,0.75)'}
                style={{ marginLeft: 4 }}
              />
            )}
          </View>
        </View>
      </View>
    );
  };

  const canSendTextOrFile = inputText.trim().length > 0 || Boolean(pendingFile);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Custom Chat Header with Live Online Presence */}
      <View style={[styles.chatHeader, { backgroundColor: primaryColor }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={22} color="#ffffff" />
        </TouchableOpacity>
        <View style={{ position: 'relative' }}>
          {otherUserAvatar ? (
            <Image source={{ uri: resolveMediaUrl(otherUserAvatar) }} style={styles.headerAvatar} />
          ) : (
            <View style={styles.headerAvatarPlaceholder}>
              <Text style={styles.headerAvatarText}>
                {(otherUserName || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {otherUserOnline && <View style={styles.headerOnlineDot} />}
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerName} numberOfLines={1}>
            {otherUserName}
          </Text>
          <Text
            style={[
              styles.headerSub,
              otherUserOnline && { color: '#bbf7d0', fontWeight: '700' },
            ]}
            numberOfLines={1}
          >
            {otherUserOnline
              ? '● Sedang Online'
              : otherUserLastOnline
              ? `Terakhir aktif ${formatDateTime(otherUserLastOnline)}`
              : 'Chat Perorangan • Sinkron PAAS'}
          </Text>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {loading ? (
          <View style={styles.centerBox}>
            <ActivityIndicator size="large" color={primaryColor} />
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={messages}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderMessage}
            contentContainerStyle={styles.messagesList}
            onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
            ListEmptyComponent={
              <View style={styles.centerBox}>
                <Ionicons name="chatbubble-ellipses-outline" size={44} color="#cbd5e1" />
                <Text style={styles.emptyChatText}>
                  Mulai percakapan dengan {otherUserName}
                </Text>
              </View>
            }
          />
        )}

        {/* Pending Attachment Preview */}
        {pendingFile && (
          <View style={styles.pendingBar}>
            <Ionicons name="attach" size={16} color={primaryColor} />
            <Text style={styles.pendingName} numberOfLines={1}>
              {pendingFile.name}
            </Text>
            <TouchableOpacity onPress={() => setPendingFile(null)}>
              <Ionicons name="close-circle" size={18} color="#ef4444" />
            </TouchableOpacity>
          </View>
        )}

        {/* Sticky Bottom Composer or Live Voice Recording Bar */}
        {isRecording ? (
          <View
            style={[
              styles.recordingBar,
              { paddingBottom: Math.max(insets.bottom, 10) },
            ]}
          >
            <TouchableOpacity onPress={handleCancelRecording} style={styles.cancelRecBtn}>
              <Ionicons name="trash-outline" size={20} color="#ef4444" />
            </TouchableOpacity>

            <View style={styles.recordingInfo}>
              <View style={styles.recordingDot} />
              <Text style={styles.recordingLabel}>
                Merekam suara... {formatDurationSec(recordSeconds)}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.sendBtn, { backgroundColor: primaryColor }]}
              onPress={handleStopAndSendRecording}
              disabled={sending}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons name="send" size={18} color="#ffffff" />
              )}
            </TouchableOpacity>
          </View>
        ) : (
          <View
            style={[
              styles.composer,
              { paddingBottom: Math.max(insets.bottom, 10) },
            ]}
          >
            <TouchableOpacity onPress={handlePickCamera} style={styles.iconBtn}>
              <Ionicons name="camera-outline" size={22} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handlePickGallery} style={styles.iconBtn}>
              <Ionicons name="image-outline" size={22} color="#64748b" />
            </TouchableOpacity>
            <TouchableOpacity onPress={handlePickDocument} style={styles.iconBtn}>
              <Ionicons name="attach-outline" size={22} color="#64748b" />
            </TouchableOpacity>

            <TextInput
              style={styles.textInput}
              placeholder="Tulis pesan..."
              placeholderTextColor="#94a3b8"
              value={inputText}
              onChangeText={setInputText}
              multiline
            />

            {canSendTextOrFile || settings.enable_voice_note !== true ? (
              <TouchableOpacity
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor: primaryColor,
                    opacity: sending || !canSendTextOrFile ? 0.5 : 1,
                  },
                ]}
                onPress={handleSend}
                disabled={sending || !canSendTextOrFile}
              >
                {sending ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Ionicons name="send" size={18} color="#ffffff" />
                )}
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[styles.sendBtn, { backgroundColor: primaryColor }]}
                onPress={handleStartRecording}
                disabled={sending}
              >
                <Ionicons name="mic" size={20} color="#ffffff" />
              </TouchableOpacity>
            )}
          </View>
        )}
      </KeyboardAvoidingView>

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#eef2f6' },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  backBtn: { padding: 4 },
  headerAvatar: { width: 38, height: 38, borderRadius: 19 },
  headerAvatarPlaceholder: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerOnlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  headerAvatarText: { color: '#ffffff', fontWeight: '700', fontSize: 16 },
  headerName: { color: '#ffffff', fontSize: 15, fontWeight: '700' },
  headerSub: { color: 'rgba(255,255,255,0.82)', fontSize: 11 },
  centerBox: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 60 },
  emptyChatText: { color: '#64748b', fontSize: 13, marginTop: 10 },
  messagesList: { padding: 12, paddingBottom: 20 },
  msgRow: { marginBottom: 8, flexDirection: 'row' },
  msgRowMine: { justifyContent: 'flex-end' },
  msgRowOther: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  bubbleMine: { borderBottomRightRadius: 4 },
  bubbleOther: {
    backgroundColor: '#ffffff',
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  msgText: { fontSize: 14, lineHeight: 20 },
  msgMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 4,
  },
  msgTime: { fontSize: 10 },
  attachmentImage: { width: 200, height: 150, borderRadius: 10 },
  attachmentDoc: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 6,
  },
  attachmentDocName: { fontSize: 12, fontWeight: '600', maxWidth: 170 },
  voiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 12,
    gap: 10,
    minWidth: 205,
  },
  voicePlayBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceLabel: { fontSize: 12, fontWeight: '700', marginBottom: 4 },
  voiceBarTrack: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 4,
  },
  voiceBarFill: { height: 4, borderRadius: 2 },
  voiceDuration: { fontSize: 10 },
  pendingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8,
  },
  pendingName: { flex: 1, fontSize: 12, color: '#334155', fontWeight: '600' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    backgroundColor: '#ffffff',
    paddingHorizontal: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 4,
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fef2f2',
    paddingHorizontal: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#fecaca',
    gap: 10,
  },
  cancelRecBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#fee2e2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recordingInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  recordingDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#ef4444',
  },
  recordingLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#991b1b',
  },
  iconBtn: { padding: 6, marginBottom: 2 },
  textInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 100,
    backgroundColor: '#f1f5f9',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 14,
    color: '#0f172a',
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
});
