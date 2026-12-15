import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  RefreshControl,
  Modal,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { usePlatformStore } from '../../store/usePlatformStore';
import { useMessageStore } from '../../store/useMessageStore';
import { api } from '../../api/client';
import { DirectConversation, DirectRecipient } from '../../types/index';
import { formatDateTime } from '../../utils/formatDate';

export const MessagesListScreen = () => {
  const navigation = useNavigation<any>();
  const primaryColor = usePlatformStore((s) => s.settings.primary_color || '#00628d');
  const {
    conversations,
    isLoading,
    chatDisplayMode,
    setChatDisplayMode,
    fetchConversations,
    isBackendAvailable,
  } = useMessageStore();

  const [refreshing, setRefreshing] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [onlineUsers, setOnlineUsers] = useState<DirectRecipient[]>([]);

  // New Chat Modal state
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [recipients, setRecipients] = useState<DirectRecipient[]>([]);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  const canGoBack = navigation.canGoBack();

  const fetchOnlineUsers = useCallback(async () => {
    if (!isBackendAvailable) return;
    try {
      const res: any = await api.getDirectOnlineUsers();
      if (Array.isArray(res?.data)) {
        setOnlineUsers(res.data);
      }
    } catch {
      // ignore quietly
    }
  }, [isBackendAvailable]);

  useFocusEffect(
    useCallback(() => {
      fetchConversations(conversations.length > 0);
      fetchOnlineUsers();
      const pollOnline = setInterval(() => {
        fetchOnlineUsers();
      }, 20000);
      return () => clearInterval(pollOnline);
    }, [fetchConversations, fetchOnlineUsers, conversations.length])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([fetchConversations(false), fetchOnlineUsers()]);
    setRefreshing(false);
  };

  const loadRecipients = async (q?: string) => {
    setLoadingRecipients(true);
    try {
      const res: any = await api.getDirectRecipients(q);
      if (Array.isArray(res?.data)) {
        setRecipients(res.data);
      }
    } catch {
      // ignore gracefully
    } finally {
      setLoadingRecipients(false);
    }
  };

  useEffect(() => {
    if (showNewChatModal) {
      const timer = setTimeout(() => {
        loadRecipients(recipientQuery);
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [showNewChatModal, recipientQuery]);

  const filteredConversations = conversations.filter((c) => {
    if (!searchText.trim()) return true;
    const q = searchText.toLowerCase();
    return (
      c.other_user.name.toLowerCase().includes(q) ||
      (c.last_message || '').toLowerCase().includes(q) ||
      (c.subject || '').toLowerCase().includes(q)
    );
  });

  const handleOpenConversation = (conv: DirectConversation) => {
    navigation.navigate('DirectChat', {
      threadId: conv.thread_id,
      otherUserId: conv.other_user.id,
      otherUserName: conv.other_user.name,
      otherUserAvatar: conv.other_user.avatar || null,
      otherUserOnline: Boolean(conv.other_user.is_online),
    });
  };

  const handleSelectRecipient = (recipient: DirectRecipient) => {
    setShowNewChatModal(false);
    setRecipientQuery('');
    const existing = conversations.find((c) => c.other_user.id === recipient.id);
    navigation.navigate('DirectChat', {
      threadId: existing?.thread_id,
      otherUserId: recipient.id,
      otherUserName: recipient.name,
      otherUserAvatar: recipient.avatar || null,
      otherUserOnline: Boolean(recipient.is_online),
    });
  };

  const toggleDisplayMode = () => {
    const next = chatDisplayMode === 'bubble' ? 'tab' : 'bubble';
    setChatDisplayMode(next);
  };

  const renderConversation = ({ item }: { item: DirectConversation }) => {
    const hasUnread = item.unread_count > 0;
    return (
      <TouchableOpacity
        style={[styles.convCard, hasUnread && styles.convCardUnread]}
        activeOpacity={0.75}
        onPress={() => handleOpenConversation(item)}
      >
        <View style={styles.avatarWrap}>
          {item.other_user.avatar ? (
            <Image source={{ uri: item.other_user.avatar }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarPlaceholder, { backgroundColor: primaryColor }]}>
              <Text style={styles.avatarInitial}>
                {(item.other_user.name || 'U').charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
          {item.other_user.is_online && <View style={styles.onlineDot} />}
        </View>

        <View style={styles.convBody}>
          <View style={styles.convTopRow}>
            <Text style={[styles.convName, hasUnread && styles.convNameUnread]} numberOfLines={1}>
              {item.other_user.name}
            </Text>
            <Text style={[styles.convTime, hasUnread && { color: primaryColor, fontWeight: '700' }]}>
              {item.last_message_at ? formatDateTime(item.last_message_at) : ''}
            </Text>
          </View>
          <View style={styles.convBottomRow}>
            <Text
              style={[styles.convPreview, hasUnread && styles.convPreviewUnread]}
              numberOfLines={1}
            >
              {item.last_message || item.subject || 'Mulai percakapan'}
            </Text>
            {hasUnread && (
              <View style={[styles.unreadBadge, { backgroundColor: primaryColor }]}>
                <Text style={styles.unreadBadgeText}>
                  {item.unread_count > 99 ? '99+' : item.unread_count}
                </Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title="Pesan Perorangan"
        subtitle="Sinkron real-time dengan PAAS"
        showBack={canGoBack}
        rightAction={{
          icon: 'create-outline',
          onPress: () => setShowNewChatModal(true),
        }}
      />

      {/* Search + Quick Mode Switch Bar */}
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={16} color="#94a3b8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari percakapan atau nama..."
            placeholderTextColor="#94a3b8"
            value={searchText}
            onChangeText={setSearchText}
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')}>
              <Ionicons name="close-circle" size={16} color="#94a3b8" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          style={[styles.modePill, { borderColor: primaryColor }]}
          onPress={toggleDisplayMode}
        >
          <Ionicons
            name={chatDisplayMode === 'bubble' ? 'radio-button-on' : 'albums-outline'}
            size={14}
            color={primaryColor}
          />
          <Text style={[styles.modePillText, { color: primaryColor }]}>
            {chatDisplayMode === 'bubble' ? 'Bubble' : 'Tab'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Live Online Users Horizontal Bar (Synced with PAAS last_online <= 5 min) */}
      {isBackendAvailable && onlineUsers.length > 0 && (
        <View style={styles.onlineStrip}>
          <View style={styles.onlineStripHeader}>
            <View style={styles.onlinePulseDot} />
            <Text style={styles.onlineStripTitle}>
              Sedang Aktif ({onlineUsers.length})
            </Text>
          </View>
          <FlatList
            data={onlineUsers}
            horizontal
            showsHorizontalScrollIndicator={false}
            keyExtractor={(u) => `online-${u.id}`}
            contentContainerStyle={{ paddingHorizontal: 14, gap: 12 }}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.onlineUserItem}
                activeOpacity={0.75}
                onPress={() => handleSelectRecipient(item)}
              >
                <View style={styles.onlineAvatarWrap}>
                  {item.avatar ? (
                    <Image source={{ uri: item.avatar }} style={styles.onlineAvatar} />
                  ) : (
                    <View
                      style={[
                        styles.onlineAvatarPlaceholder,
                        { backgroundColor: primaryColor },
                      ]}
                    >
                      <Text style={styles.onlineAvatarInitial}>
                        {(item.name || 'U').charAt(0).toUpperCase()}
                      </Text>
                    </View>
                  )}
                  <View style={styles.onlineDot} />
                </View>
                <Text style={styles.onlineUserName} numberOfLines={1}>
                  {(item.name || 'User').split(' ')[0]}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>
      )}

      {!isBackendAvailable ? (
        <View style={styles.emptyBox}>
          <Ionicons name="cloud-offline-outline" size={44} color="#94a3b8" />
          <Text style={styles.emptyTitle}>Fitur Pesan Belum Tersedia di Server</Text>
          <Text style={styles.emptyDesc}>
            Server backend saat ini belum mengaktifkan endpoint pesan perorangan.
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredConversations}
          keyExtractor={(item) => String(item.thread_id)}
          renderItem={renderConversation}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing || isLoading}
              onRefresh={onRefresh}
              tintColor={primaryColor}
            />
          }
          ListEmptyComponent={
            !isLoading ? (
              <View style={styles.emptyBox}>
                <Ionicons name="chatbubbles-outline" size={48} color="#cbd5e1" />
                <Text style={styles.emptyTitle}>Belum Ada Percakapan</Text>
                <Text style={styles.emptyDesc}>
                  Ketuk tombol tulis di kanan atas untuk memulai chat perorangan dengan rekan tim.
                </Text>
                <TouchableOpacity
                  style={[styles.startBtn, { backgroundColor: primaryColor }]}
                  onPress={() => setShowNewChatModal(true)}
                >
                  <Ionicons name="add" size={18} color="#ffffff" />
                  <Text style={styles.startBtnText}>Mulai Chat Baru</Text>
                </TouchableOpacity>
              </View>
            ) : undefined
          }
        />
      )}

      {/* New Chat Recipient Picker Modal */}
      <Modal
        visible={showNewChatModal}
        animationType="slide"
        transparent
        onRequestClose={() => setShowNewChatModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Mulai Chat Baru</Text>
              <TouchableOpacity onPress={() => setShowNewChatModal(false)}>
                <Ionicons name="close" size={24} color="#475569" />
              </TouchableOpacity>
            </View>

            <View style={[styles.searchBox, { marginHorizontal: 16, marginBottom: 10 }]}>
              <Ionicons name="search" size={16} color="#94a3b8" />
              <TextInput
                style={styles.searchInput}
                placeholder="Cari nama atau email rekan tim..."
                placeholderTextColor="#94a3b8"
                value={recipientQuery}
                onChangeText={setRecipientQuery}
              />
            </View>

            {loadingRecipients ? (
              <ActivityIndicator style={{ marginVertical: 24 }} color={primaryColor} />
            ) : (
              <FlatList
                data={recipients}
                keyExtractor={(item) => String(item.id)}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.recipientRow}
                    onPress={() => handleSelectRecipient(item)}
                  >
                    <View style={styles.avatarWrap}>
                      {item.avatar ? (
                        <Image source={{ uri: item.avatar }} style={styles.recipientAvatar} />
                      ) : (
                        <View
                          style={[
                            styles.recipientAvatarPlaceholder,
                            { backgroundColor: primaryColor },
                          ]}
                        >
                          <Text style={styles.avatarInitial}>
                            {(item.name || 'U').charAt(0).toUpperCase()}
                          </Text>
                        </View>
                      )}
                      {item.is_online && <View style={styles.onlineDot} />}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recipientName}>{item.name}</Text>
                      <Text style={styles.recipientSub} numberOfLines={1}>
                        {item.job_title || item.email || item.user_type}
                      </Text>
                    </View>
                    <Ionicons name="chatbubble-ellipses-outline" size={20} color={primaryColor} />
                  </TouchableOpacity>
                )}
                ListEmptyComponent={
                  <Text style={styles.noRecipientsText}>Tidak ada pengguna ditemukan.</Text>
                }
              />
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#f8fafc' },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 8,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    gap: 6,
  },
  searchInput: { flex: 1, fontSize: 13, color: '#0f172a', paddingVertical: 0 },
  modePill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.2,
    borderRadius: 18,
    paddingHorizontal: 10,
    height: 34,
    gap: 4,
    backgroundColor: '#ffffff',
  },
  modePillText: { fontSize: 11, fontWeight: '700' },
  onlineStrip: {
    backgroundColor: '#ffffff',
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  onlineStripHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 6,
  },
  onlinePulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#22c55e',
  },
  onlineStripTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  onlineUserItem: {
    alignItems: 'center',
    width: 58,
  },
  onlineAvatarWrap: {
    position: 'relative',
    marginBottom: 4,
  },
  onlineAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: '#22c55e',
  },
  onlineAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#22c55e',
  },
  onlineAvatarInitial: { color: '#ffffff', fontSize: 16, fontWeight: '700' },
  onlineUserName: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },
  listContent: { padding: 12, paddingBottom: 100 },
  convCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#f1f5f9',
  },
  convCardUnread: {
    backgroundColor: '#f0f9ff',
    borderColor: '#bae6fd',
  },
  avatarWrap: { position: 'relative', marginRight: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { color: '#ffffff', fontSize: 17, fontWeight: '700' },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#22c55e',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  convBody: { flex: 1 },
  convTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  convName: { flex: 1, fontSize: 14, fontWeight: '600', color: '#0f172a', marginRight: 8 },
  convNameUnread: { fontWeight: '800' },
  convTime: { fontSize: 11, color: '#94a3b8' },
  convBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  convPreview: { flex: 1, fontSize: 13, color: '#64748b', marginRight: 8 },
  convPreviewUnread: { color: '#0f172a', fontWeight: '600' },
  unreadBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: { color: '#ffffff', fontSize: 11, fontWeight: '800' },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    paddingTop: 72,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#334155', marginTop: 12 },
  emptyDesc: {
    fontSize: 13,
    color: '#64748b',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 16,
  },
  startBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '700' },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingTop: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  modalTitle: { fontSize: 16, fontWeight: '700', color: '#0f172a' },
  recipientRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  recipientAvatar: { width: 40, height: 40, borderRadius: 20 },
  recipientAvatarPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recipientName: { fontSize: 14, fontWeight: '600', color: '#0f172a' },
  recipientSub: { fontSize: 12, color: '#64748b', marginTop: 2 },
  noRecipientsText: { textAlign: 'center', color: '#94a3b8', marginTop: 20 },
});
