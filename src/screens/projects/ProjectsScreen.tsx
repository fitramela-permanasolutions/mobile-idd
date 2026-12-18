import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { Project } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';

export const ProjectsScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { settings } = usePlatformStore();
  const primaryColor = settings.primary_color || '#00628d';
  const projectLabels = getProjectLabels(settings);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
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
      <Header title={projectLabels.plural} subtitle={`Portfolio ${settings.app_title}`} />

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
              title={`Tidak Ada ${projectLabels.singular}`}
              description={`Tidak ada ${projectLabels.lower} ditemukan untuk filter yang dipilih.`}
            />
          }
          renderItem={({ item }) => (
            <Card
              style={[
                styles.projectCard,
                item.is_assigned && { borderLeftWidth: 4, borderLeftColor: primaryColor },
              ]}
              onPress={() =>
                navigation.navigate('ProjectDetail', {
                  projectId: item.id,
                  title: item.title,
                })
              }
              onLongPress={() => setSelectedProject(item)}
            >
              <View style={styles.cardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Badge
                    label={item.status_title || item.status}
                    color={getStatusColor(item.status)}
                  />
                  {item.can_edit === false ? (
                    <Badge label="View-Only" color="#64748b" />
                  ) : item.is_assigned ? (
                    <Badge label="Utama" color={primaryColor} />
                  ) : null}
                </View>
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

      {/* Long-Press Quick Project Detail Popup */}
      <Modal
        visible={Boolean(selectedProject)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedProject(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedProject(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox} onPress={() => {}}>
            {selectedProject ? (
              <>
                <View style={styles.cardHeader}>
                  <Badge
                    label={selectedProject.status_title || selectedProject.status}
                    color={getStatusColor(selectedProject.status)}
                  />
                  <Text style={styles.clientText}>{selectedProject.client_name}</Text>
                </View>

                <Text style={styles.modalTitle}>{selectedProject.title}</Text>
                {selectedProject.description ? (
                  <Text style={styles.modalDesc}>
                    {selectedProject.description.replace(/<[^>]*>?/gm, '')}
                  </Text>
                ) : null}

                <View style={styles.modalMetaBox}>
                  <Text style={styles.modalMetaLine}>
                    Progress: <Text style={styles.modalMetaBold}>{selectedProject.progress}%</Text>
                  </Text>
                  <Text style={styles.modalMetaLine}>
                    Tugas:{' '}
                    <Text style={styles.modalMetaBold}>
                      {selectedProject.completed_tasks}/{selectedProject.total_tasks} Selesai
                    </Text>
                  </Text>
                  {selectedProject.deadline ? (
                    <Text style={styles.modalMetaLine}>
                      Deadline:{' '}
                      <Text style={styles.modalMetaBold}>
                        {formatDate(selectedProject.deadline)}
                      </Text>
                    </Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: primaryColor }]}
                  onPress={() => {
                    const p = selectedProject;
                    setSelectedProject(null);
                    navigation.navigate('ProjectDetail', {
                      projectId: p.id,
                      title: p.title,
                    });
                  }}
                >
                  <Text style={styles.modalPrimaryBtnText}>Buka Detail Project</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedProject(null)}
                >
                  <Text style={styles.modalCloseBtnText}>Tutup</Text>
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
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 8,
  },
  modalDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 14,
  },
  modalMetaBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 6,
    marginBottom: 16,
  },
  modalMetaLine: {
    fontSize: 12,
    color: '#64748b',
  },
  modalMetaBold: {
    color: '#0f172a',
    fontWeight: '700',
  },
  modalPrimaryBtn: {
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  modalPrimaryBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  modalCloseBtn: {
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
  },
  modalCloseBtnText: {
    color: '#334155',
    fontSize: 13,
    fontWeight: '700',
  },
});
