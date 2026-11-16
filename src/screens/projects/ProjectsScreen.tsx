import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { Project } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore } from '../../store/usePlatformStore';

export const ProjectsScreen = () => {
  const navigation = useNavigation<any>();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';
  const [projects, setProjects] = useState<Project[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchProjects = async () => {
    try {
      const params = statusFilter === 'all' ? {} : { status: statusFilter };
      const response: any = await api.getProjects(params);
      if (response?.data) {
        setProjects(response.data);
      }
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    fetchProjects();
  }, [statusFilter]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchProjects();
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return '#10b981';
      case 'hold':
        return '#f59e0b';
      case 'canceled':
        return '#ef4444';
      case 'open':
      default:
        return primaryColor;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header title="Projects" subtitle={`Portfolio ${settings.app_title}`} />

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        {[
          { key: 'all', label: 'Semua' },
          { key: 'open', label: 'Berjalan' },
          { key: 'completed', label: 'Selesai' },
          { key: 'hold', label: 'Tertunda' },
        ].map((tab) => (
          <TouchableOpacity
            key={tab.key}
            style={[
              styles.filterTab,
              statusFilter === tab.key && { backgroundColor: primaryColor },
            ]}
            onPress={() => setStatusFilter(tab.key)}
          >
            <Text
              style={[
                styles.filterTabText,
                statusFilter === tab.key && styles.filterTabTextActive,
              ]}
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : (
        <FlatList
          data={projects}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="briefcase-outline"
              title="Tidak Ada Project"
              description="Tidak ada project ditemukan untuk filter yang dipilih."
            />
          }
          renderItem={({ item }) => (
            <Card
              style={styles.projectCard}
              onPress={() =>
                navigation.navigate('ProjectDetail', {
                  projectId: item.id,
                  title: item.title,
                })
              }
            >
              <View style={styles.cardHeader}>
                <Badge
                  label={item.status_title || item.status}
                  color={getStatusColor(item.status)}
                />
                <Text style={styles.clientText}>{item.client_name}</Text>
              </View>

              <Text style={styles.projectTitle}>{item.title}</Text>
              {item.description && (
                <Text style={styles.projectDescription} numberOfLines={2}>
                  {item.description.replace(/<[^>]*>?/gm, '')}
                </Text>
              )}

              {/* Progress Bar */}
              <View style={styles.progressContainer}>
                <View style={styles.progressBar}>
                  <View
                    style={[
                      styles.progressFill,
                      { width: `${item.progress}%`, backgroundColor: primaryColor },
                    ]}
                  />
                </View>
                <Text style={[styles.progressLabel, { color: primaryColor }]}>{item.progress}%</Text>
              </View>

              <View style={styles.cardFooter}>
                <View style={styles.footerItem}>
                  <Ionicons name="checkbox-outline" size={15} color="#64748b" />
                  <Text style={styles.footerText}>
                    {item.completed_tasks}/{item.total_tasks} Tugas
                  </Text>
                </View>

                {item.deadline && (
                  <View style={styles.footerItem}>
                    <Ionicons name="calendar-outline" size={15} color="#64748b" />
                    <Text style={styles.footerText}>Deadline: {formatDate(item.deadline)}</Text>
                  </View>
                )}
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
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  filterTab: {
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#f1f5f9',
  },
  filterTabActive: {
    backgroundColor: '#2563eb',
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748b',
  },
  filterTabTextActive: {
    color: '#ffffff',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 20,
  },
  projectCard: {
    padding: 16,
    marginBottom: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  clientText: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  projectTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  projectDescription: {
    fontSize: 13,
    color: '#64748b',
    lineHeight: 18,
    marginBottom: 12,
  },
  progressContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  progressBar: {
    flex: 1,
    height: 8,
    backgroundColor: '#f1f5f9',
    borderRadius: 4,
    overflow: 'hidden',
    marginRight: 10,
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 4,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563eb',
    width: 36,
    textAlign: 'right',
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 10,
  },
  footerItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 6,
  },
});
