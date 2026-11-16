import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Modal,
  Animated,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { LiquidLogoLoader } from '../../components/LoadingScreen';
import { useNotificationStore } from '../../store/useNotificationStore';
import { usePlatformStore } from '../../store/usePlatformStore';
import { NotificationItem } from '../../types/index';
import { formatDateTime } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';

const AnimatedNotifRow: React.FC<{
  item: NotificationItem;
  index: number;
  primaryColor: string;
  onPress: () => void;
  onLongPress: () => void;
}> = React.memo(({ item, index, primaryColor, onPress, onLongPress }) => {
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(14)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 240,
        delay: Math.min(index * 35, 250),
        useNativeDriver: true,
      }),
      Animated.timing(slide, {
        toValue: 0,
        duration: 240,
        delay: Math.min(index * 35, 250),
        useNativeDriver: true,
      }),
    ]).start();
  }, [fade, slide, index]);

  return (
    <Animated.View style={{ opacity: fade, transform: [{ translateY: slide }] }}>
      <Card
        style={[
          styles.notifCard,
          !item.is_read && [styles.unreadCard, { borderColor: `${primaryColor}40` }],
        ]}
        onPress={onPress}
        onLongPress={onLongPress}
      >
        <View style={styles.notifRow}>
          <View
            style={[
              styles.iconCircle,
              { backgroundColor: item.is_read ? '#f1f5f9' : `${primaryColor}15` },
            ]}
          >
            <Ionicons
              name={item.is_read ? 'notifications-outline' : 'notifications'}
              size={20}
              color={item.is_read ? '#64748b' : primaryColor}
            />
          </View>

          <View style={styles.content}>
            <View style={styles.headerRow}>
              <Text style={styles.creatorName}>{item.creator?.name || 'Sistem'}</Text>
              <Text style={styles.timeText}>{formatDateTime(item.created_at)}</Text>
            </View>

            <Text style={styles.description}>{item.description}</Text>

            {item.project_title ? (
              <Text style={[styles.referenceText, { color: primaryColor }]}>
                Project: {item.project_title}
              </Text>
            ) : null}
            {item.task_title ? (
              <Text style={[styles.referenceText, { color: primaryColor }]}>
                Tugas: {item.task_title}
              </Text>
            ) : null}
          </View>

          {!item.is_read && <View style={[styles.unreadDot, { backgroundColor: primaryColor }]} />}
        </View>
      </Card>
    </Animated.View>
  );
});

export const NotificationsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';
  const {
    notifications,
    unreadCount,
    isLoading,
    fetchNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotificationStore();

  const [refreshing, setRefreshing] = useState(false);
  const [selectedNotif, setSelectedNotif] = useState<NotificationItem | null>(null);

  useEffect(() => {
    fetchNotifications(notifications.length > 0);
  }, [fetchNotifications]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchNotifications(true);
    setRefreshing(false);
  }, [fetchNotifications]);

  const handleOpenNotif = useCallback(
    (item: NotificationItem) => {
      if (!item.is_read) {
        markAsRead(item.id);
      }
      setSelectedNotif({ ...item, is_read: true });
    },
    [markAsRead]
  );

  const handleNavigateRef = () => {
    if (!selectedNotif) return;
    const item = selectedNotif;
    setSelectedNotif(null);
    if (item.task_id) {
      navigation.navigate('TaskDetail', { taskId: item.task_id });
    } else if (item.project_id) {
      navigation.navigate('ProjectDetail', {
        projectId: item.project_id,
        title: item.project_title || 'Detail Project',
      });
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header
        title="Notifikasi"
        subtitle={
          unreadCount > 0 ? `${unreadCount} belum dibaca • Real-time aktif` : 'Semua telah dibaca'
        }
        showBack
        rightAction={{
          icon: 'checkmark-done-outline',
          onPress: markAllAsRead,
        }}
      />

      {isLoading && notifications.length === 0 ? (
        <View style={styles.loadingBox}>
          <LiquidLogoLoader message="Memuat notifikasi..." />
        </View>
      ) : (
        <FlatList
          data={notifications}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="notifications-off-outline"
              title="Tidak Ada Notifikasi"
              description="Anda belum memiliki pemberitahuan baru saat ini."
            />
          }
          renderItem={({ item, index }) => (
            <AnimatedNotifRow
              item={item}
              index={index}
              primaryColor={primaryColor}
              onPress={() => handleOpenNotif(item)}
              onLongPress={() => handleOpenNotif(item)}
            />
          )}
        />
      )}

      {/* Detail Notifikasi Modal */}
      <Modal
        visible={Boolean(selectedNotif)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedNotif(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedNotif(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox} onPress={() => {}}>
            {selectedNotif ? (
              <>
                <View style={styles.modalHeader}>
                  <View style={[styles.iconCircle, { backgroundColor: `${primaryColor}15` }]}>
                    <Ionicons name="notifications" size={22} color={primaryColor} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.modalSender}>
                      {selectedNotif.creator?.name || 'Sistem'}
                    </Text>
                    <Text style={styles.modalTime}>
                      {formatDateTime(selectedNotif.created_at)}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setSelectedNotif(null)}>
                    <Ionicons name="close" size={22} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalMessage}>{selectedNotif.description}</Text>

                {(selectedNotif.project_title || selectedNotif.task_title) && (
                  <View style={styles.refBox}>
                    {selectedNotif.project_title ? (
                      <Text style={styles.refLine}>
                        Project: <Text style={styles.refBold}>{selectedNotif.project_title}</Text>
                      </Text>
                    ) : null}
                    {selectedNotif.task_title ? (
                      <Text style={styles.refLine}>
                        Tugas: <Text style={styles.refBold}>{selectedNotif.task_title}</Text>
                      </Text>
                    ) : null}
                  </View>
                )}

                <View style={styles.modalActions}>
                  {(selectedNotif.task_id || selectedNotif.project_id) && (
                    <TouchableOpacity
                      style={[styles.primaryBtn, { backgroundColor: primaryColor }]}
                      onPress={handleNavigateRef}
                    >
                      <Ionicons name="open-outline" size={16} color="#ffffff" />
                      <Text style={styles.primaryBtnText}>
                        {selectedNotif.task_id ? 'Buka Detail Tugas' : 'Buka Detail Project'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.secondaryBtn}
                    onPress={() => setSelectedNotif(null)}
                  >
                    <Text style={styles.secondaryBtnText}>Tutup</Text>
                  </TouchableOpacity>
                </View>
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
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  notifCard: {
    padding: 14,
    marginBottom: 10,
  },
  unreadCard: {
    backgroundColor: '#f8fbff',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  content: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  creatorName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
  },
  timeText: {
    fontSize: 11,
    color: '#94a3b8',
  },
  description: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 18,
  },
  referenceText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginLeft: 8,
    marginTop: 6,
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
    alignItems: 'center',
    marginBottom: 14,
  },
  modalSender: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  modalTime: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 2,
  },
  modalMessage: {
    fontSize: 14,
    color: '#1e293b',
    lineHeight: 21,
    marginBottom: 14,
  },
  refBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginBottom: 16,
    gap: 4,
  },
  refLine: {
    fontSize: 12,
    color: '#64748b',
  },
  refBold: {
    color: '#0f172a',
    fontWeight: '700',
  },
  modalActions: {
    gap: 10,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  primaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 12,
    backgroundColor: '#f1f5f9',
  },
  secondaryBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
});
