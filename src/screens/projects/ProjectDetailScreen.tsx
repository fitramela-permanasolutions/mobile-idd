import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { api } from '../../api/client';
import { Project, Task } from '../../types/index';
import { formatDate } from '../../utils/formatDate';
import { useRoute, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { usePlatformStore } from '../../store/usePlatformStore';

type ProjectSubTab = 'overview' | 'tasks' | 'milestones' | 'timesheets';

export const ProjectDetailScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const { projectId, title } = route.params;
  const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [subTab, setSubTab] = useState<ProjectSubTab>('overview');

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const [projRes, tasksRes]: any = await Promise.all([
          api.getProjectById(projectId),
          api.getTasks({ projectId }),
        ]);

        if (projRes?.data) setProject(projRes.data);
        if (tasksRes?.data) setTasks(tasksRes.data);
      } catch {
        // Continue
      } finally {
        setIsLoading(false);
      }
    };

    fetchDetail();
  }, [projectId]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
        <Header title={title || 'Detail Project'} showBack />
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
        title={project?.title || 'Detail Project'}
        subtitle={project?.client_name}
        showBack
      />

      {/* Project Sub-Navigation Tabs following project_tab_order */}
      <View style={styles.tabRow}>
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'tasks', label: `Tugas (${tasks.length})` },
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
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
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
            <Text style={styles.sectionTitle}>Daftar Tugas Project ({tasks.length})</Text>
            {tasks.length === 0 ? (
              <Card style={styles.emptyCard}>
                <Text style={styles.emptyText}>Belum ada tugas di project ini.</Text>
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
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 6,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 7,
    paddingHorizontal: 6,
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
});
