import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { api } from '../../api/client';
import { Task, TaskStatus } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';

export const TasksScreen = () => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const { settings } = usePlatformStore();
  const projectLabels = getProjectLabels(settings);
  const primaryColor = settings.primary_color || '#00628d';
  const [tasks, setTasks] = useState<Task[]>([]);
  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [viewMode, setViewMode] = useState<'kanban' | 'list'>(
    settings.show_kanban === false ? 'list' : 'kanban'
  );
  const [onlyMyTasks, setOnlyMyTasks] = useState(true);

  useEffect(() => {
    if (settings.show_kanban === false && viewMode === 'kanban') {
      setViewMode('list');
    }
  }, [settings.show_kanban, viewMode]);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchTasksData = async () => {
    try {
      const [statusesRes, tasksRes]: any = await Promise.all([
        api.getTaskStatuses(),
        api.getTasks({ onlyMyTasks }),
      ]);

      if (statusesRes?.data) setStatuses(statusesRes.data);
      if (tasksRes?.data) setTasks(tasksRes.data);
    } catch {
      // Continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    fetchTasksData();
  }, [onlyMyTasks]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchTasksData();
  };

  const handleQuickStatusChange = async (taskId: number, currentStatusId: number) => {
    // Cycle to next status
    const statusIds = statuses.map((s) => s.id);
    const currentIndex = statusIds.indexOf(currentStatusId);
    const nextIndex = (currentIndex + 1) % statusIds.length;
    const nextStatusId = statusIds[nextIndex];
    const nextStatusObj = statuses[nextIndex];

    try {
      await api.updateTaskStatus(taskId, nextStatusId);
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status_id: nextStatusId,
                status_title: nextStatusObj.title,
                status_color: nextStatusObj.color,
              }
            : t
        )
      );
    } catch {
      Alert.alert('Gagal', 'Tidak dapat mengubah status tugas.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      <Header
        title={`${projectLabels.taskSingular} & Aktivitas`}
        subtitle={`Manajemen ${projectLabels.taskSingular} Terintegrasi`}
        rightAction={
          settings.show_kanban !== false
            ? {
                icon: viewMode === 'kanban' ? 'list-outline' : 'grid-outline',
                onPress: () => setViewMode(viewMode === 'kanban' ? 'list' : 'kanban'),
              }
            : undefined
        }
      />

      {/* Control Bar: View Toggle & My Tasks Filter */}
      <View style={styles.controlBar}>
        <View style={styles.viewToggleGroup}>
          {settings.show_kanban !== false && (
            <TouchableOpacity
              style={[
                styles.toggleBtn,
                viewMode === 'kanban' && { backgroundColor: primaryColor },
              ]}
              onPress={() => setViewMode('kanban')}
            >
              <Ionicons
                name="grid-outline"
                size={16}
                color={viewMode === 'kanban' ? '#ffffff' : '#64748b'}
              />
              <Text
                style={[
                  styles.toggleText,
                  viewMode === 'kanban' && styles.toggleTextActive,
                ]}
              >
                Kanban
              </Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={[
              styles.toggleBtn,
              viewMode === 'list' && { backgroundColor: primaryColor },
            ]}
            onPress={() => setViewMode('list')}
          >
            <Ionicons
              name="list-outline"
              size={16}
              color={viewMode === 'list' ? '#ffffff' : '#64748b'}
            />
            <Text
              style={[
                styles.toggleText,
                viewMode === 'list' && styles.toggleTextActive,
              ]}
            >
              List
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.myTasksFilter, onlyMyTasks && styles.myTasksFilterActive]}
          onPress={() => setOnlyMyTasks(!onlyMyTasks)}
        >
          <Ionicons
            name={onlyMyTasks ? 'person' : 'people-outline'}
            size={16}
            color={onlyMyTasks ? primaryColor : '#64748b'}
          />
          <Text
            style={[
              styles.myTasksText,
              onlyMyTasks && { color: primaryColor },
            ]}
          >
            {onlyMyTasks ? `${projectLabels.taskSingular} Saya` : 'Semua Tim'}
          </Text>
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator size="large" color={primaryColor} />
        </View>
      ) : viewMode === 'kanban' ? (
        /* KANBAN VIEW */
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.kanbanContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {statuses.map((column) => {
            const columnTasks = tasks.filter((t) => t.status_id === column.id);

            return (
              <View key={column.id} style={styles.kanbanColumn}>
                <View style={styles.columnHeader}>
                  <View style={styles.columnHeaderLeft}>
                    <View style={[styles.columnDot, { backgroundColor: column.color }]} />
                    <Text style={styles.columnTitle}>{column.title}</Text>
                  </View>
                  <View style={styles.countBadge}>
                    <Text style={styles.countText}>{columnTasks.length}</Text>
                  </View>
                </View>

                <ScrollView style={styles.columnScroll} showsVerticalScrollIndicator={false}>
                  {columnTasks.length === 0 ? (
                    <View style={styles.emptyColumn}>
                      <Text style={styles.emptyColumnText}>Tidak ada tugas</Text>
                    </View>
                  ) : (
                    columnTasks.map((task) => (
                        <Card
                        key={task.id}
                        style={styles.kanbanCard}
                        onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
                        onLongPress={() => setSelectedTask(task)}
                      >
                        <Text style={styles.kanbanProjectTitle}>{task.project_title}</Text>
                        <Text style={styles.kanbanTaskTitle}>{task.title}</Text>

                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                          <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                            <View
                              style={{
                                height: '100%',
                                width: `${Math.min(100, Math.max(0, task.progress_percent ?? 0))}%`,
                                backgroundColor: primaryColor,
                                borderRadius: 3,
                              }}
                            />
                          </View>
                          <Text style={{ fontSize: 11, fontWeight: '700', color: primaryColor }}>
                            {task.progress_percent ?? 0}%
                          </Text>
                        </View>

                        <View style={styles.kanbanFooter}>
                          <View style={styles.kanbanAssignee}>
                            <View style={[styles.smallAvatar, { backgroundColor: primaryColor }]}>
                              <Text style={styles.smallAvatarText}>
                                {task.assigned_to_name.charAt(0)}
                              </Text>
                            </View>
                            <Text style={styles.assigneeText} numberOfLines={1}>
                              {task.assigned_to_name.split(' ')[0]}
                            </Text>
                          </View>

                          <TouchableOpacity
                            style={styles.moveBtn}
                            onPress={() => handleQuickStatusChange(task.id, task.status_id)}
                          >
                            <Ionicons name="arrow-forward-circle" size={20} color={primaryColor} />
                          </TouchableOpacity>
                        </View>
                      </Card>
                    ))
                  )}
                </ScrollView>
              </View>
            );
          })}
        </ScrollView>
      ) : (
        /* LIST VIEW */
        <FlatList
          data={tasks}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.listContent}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews={true}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListEmptyComponent={
            <EmptyState
              icon="checkbox-outline"
              title="Tidak Ada Tugas"
              description="Belum ada tugas yang cocok dengan kriteria filter Anda."
            />
          }
          renderItem={({ item }) => (
            <Card
              style={styles.listCard}
              onPress={() => navigation.navigate('TaskDetail', { taskId: item.id })}
              onLongPress={() => setSelectedTask(item)}
            >
              <View style={styles.listCardHeader}>
                <Badge label={item.status_title} color={item.status_color} />
                <Text style={styles.listProject}>{item.project_title}</Text>
              </View>

              <Text style={styles.listTitle}>{item.title}</Text>

              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 4 }}>
                <View style={{ flex: 1, height: 6, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${Math.min(100, Math.max(0, item.progress_percent ?? 0))}%`,
                      backgroundColor: primaryColor,
                      borderRadius: 3,
                    }}
                  />
                </View>
                <Text style={{ fontSize: 12, fontWeight: '700', color: primaryColor }}>
                  {item.progress_percent ?? 0}%
                </Text>
              </View>

              <View style={styles.listFooter}>
                <View style={styles.assigneeGroup}>
                  <Ionicons name="person-circle-outline" size={16} color="#64748b" />
                  <Text style={styles.listAssignee}>{item.assigned_to_name}</Text>
                </View>

                {item.deadline && (
                  <View style={styles.deadlineGroup}>
                    <Ionicons name="calendar-outline" size={14} color="#64748b" />
                    <Text style={styles.listDeadline}>{formatDate(item.deadline)}</Text>
                  </View>
                )}
              </View>
            </Card>
          )}
        />
      )}

      {/* Long-Press Quick Task Detail & Status Modal */}
      <Modal
        visible={Boolean(selectedTask)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTask(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setSelectedTask(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox} onPress={() => {}}>
            {selectedTask ? (
              <>
                <View style={styles.listCardHeader}>
                  <Badge label={selectedTask.status_title} color={selectedTask.status_color} />
                  <Text style={styles.listProject}>{selectedTask.project_title}</Text>
                </View>

                <Text style={styles.modalTitle}>{selectedTask.title}</Text>
                {selectedTask.description ? (
                  <Text style={styles.modalDesc}>
                    {selectedTask.description.replace(/<[^>]*>?/gm, '')}
                  </Text>
                ) : null}

                <View style={styles.modalMetaBox}>
                  <Text style={styles.modalMetaLine}>
                    Ditugaskan ke:{' '}
                    <Text style={styles.modalMetaBold}>
                      {selectedTask.assigned_to_name || 'Belum ditugaskan'}
                    </Text>
                  </Text>
                  {selectedTask.deadline ? (
                    <Text style={styles.modalMetaLine}>
                      Deadline:{' '}
                      <Text style={styles.modalMetaBold}>
                        {formatDate(selectedTask.deadline)}
                      </Text>
                    </Text>
                  ) : null}
                </View>

                <TouchableOpacity
                  style={[styles.modalPrimaryBtn, { backgroundColor: primaryColor }]}
                  onPress={() => {
                    const t = selectedTask;
                    setSelectedTask(null);
                    navigation.navigate('TaskDetail', { taskId: t.id });
                  }}
                >
                  <Text style={styles.modalPrimaryBtnText}>Buka Detail Tugas</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.modalCloseBtn}
                  onPress={() => setSelectedTask(null)}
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
  controlBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  viewToggleGroup: {
    flexDirection: 'row',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 3,
  },
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  toggleBtnActive: {
    backgroundColor: '#2563eb',
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginLeft: 4,
  },
  toggleTextActive: {
    color: '#ffffff',
  },
  myTasksFilter: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f1f5f9',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  myTasksFilterActive: {
    backgroundColor: '#eff6ff',
    borderColor: '#bfdbfe',
  },
  myTasksText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
    marginLeft: 6,
  },
  myTasksTextActive: {
    color: '#2563eb',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  kanbanContainer: {
    padding: 16,
  },
  kanbanColumn: {
    width: 280,
    backgroundColor: '#f1f5f9',
    borderRadius: 18,
    padding: 12,
    marginRight: 14,
    maxHeight: '100%',
  },
  columnHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  columnHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  columnDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  columnTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  countBadge: {
    backgroundColor: '#e2e8f0',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  countText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  columnScroll: {
    flex: 1,
  },
  emptyColumn: {
    padding: 24,
    alignItems: 'center',
  },
  emptyColumnText: {
    fontSize: 12,
    color: '#94a3b8',
  },
  kanbanCard: {
    padding: 12,
    marginBottom: 10,
    borderRadius: 12,
  },
  kanbanProjectTitle: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748b',
    marginBottom: 4,
  },
  kanbanTaskTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 10,
    lineHeight: 18,
  },
  kanbanFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
  },
  kanbanAssignee: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  smallAvatar: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#2563eb',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 6,
  },
  smallAvatarText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  assigneeText: {
    fontSize: 12,
    color: '#64748b',
    flex: 1,
  },
  moveBtn: {
    padding: 2,
  },
  listContent: {
    padding: 20,
  },
  listCard: {
    padding: 14,
    marginBottom: 10,
  },
  listCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  listProject: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 10,
  },
  listFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#f8fafc',
    paddingTop: 8,
  },
  assigneeGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listAssignee: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 6,
  },
  deadlineGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listDeadline: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 4,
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
