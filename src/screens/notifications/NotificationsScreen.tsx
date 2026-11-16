import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { NotificationItem } from '../../types/index';
import { formatDateTime } from '../../utils/formatDate';
import { Ionicons } from '@expo/vector-icons';

export const NotificationsScreen = () => {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    try {
      const response: any = await api.getNotifications({ limit: 50 });
      if (response?.data) {
        setNotifications(response.data.notifications || []);
      }
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAsRead = async (id: number) => {
    try {
      await api.markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch {
      // Continue
    }
  };

  const handleMarkAllAsRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch {
      // Continue
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header
        title="Notifikasi"
        subtitle="Pemberitahuan Sistem & Tim"
        showBack
        rightAction={{
          icon: 'checkmark-done-outline',
          onPress: handleMarkAllAsRead,
        }}
      />

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color="#2563eb" />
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
          renderItem={({ item }) => (
            <Card
              style={[styles.notifCard, !item.is_read && styles.unreadCard]}
              onPress={() => handleMarkAsRead(item.id)}
            >
              <View style={styles.notifRow}>
                <View
                  style={[
                    styles.iconCircle,
                    { backgroundColor: item.is_read ? '#f1f5f9' : '#eff6ff' },
                  ]}
                >
                  <Ionicons
                    name={item.is_read ? 'notifications-outline' : 'notifications'}
                    size={20}
                    color={item.is_read ? '#64748b' : '#2563eb'}
                  />
                </View>

                <View style={styles.content}>
                  <View style={styles.headerRow}>
                    <Text style={styles.creatorName}>{item.creator.name}</Text>
                    <Text style={styles.timeText}>{formatDateTime(item.created_at)}</Text>
                  </View>

                  <Text style={styles.description}>{item.description}</Text>

                  {item.project_title && (
                    <Text style={styles.referenceText}>Project: {item.project_title}</Text>
                  )}
                  {item.task_title && (
                    <Text style={styles.referenceText}>Tugas: {item.task_title}</Text>
                  )}
                </View>

                {!item.is_read && <View style={styles.unreadDot} />}
              </View>
            </Card>
          )}
        />
      )}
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
    padding: 20,
  },
  notifCard: {
    padding: 14,
    marginBottom: 10,
  },
  unreadCard: {
    backgroundColor: '#ffffff',
    borderColor: '#bfdbfe',
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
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
    alignItems: 'center',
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
    marginBottom: 4,
  },
  referenceText: {
    fontSize: 11,
    color: '#2563eb',
    fontWeight: '600',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#2563eb',
    marginLeft: 8,
    marginTop: 6,
  },
});
