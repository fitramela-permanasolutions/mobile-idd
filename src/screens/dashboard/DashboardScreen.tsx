import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { StatCard } from '../../components/StatCard';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { api } from '../../api/client';
import { Project, Task } from '../../types/index';
import { useNavigation } from '@react-navigation/native';
import { formatTime } from '../../utils/formatDate';

export const DashboardScreen = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const { isClockedIn, activeAttendance, checkStatus } = useAttendanceStore();

  const [refreshing, setRefreshing] = useState(false);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [activeProjects, setActiveProjects] = useState<Project[]>([]);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  const loadDashboardData = useCallback(async () => {
    try {
      await checkStatus();

      const [projectsRes, tasksRes, notifRes]: any = await Promise.all([
        api.getProjects({ status: 'open' }),
        api.getTasks({ onlyMyTasks: true }),
        api.getNotifications({ limit: 1 }),
      ]);

      if (projectsRes?.data) setActiveProjects(projectsRes.data.slice(0, 3));
      if (tasksRes?.data) setMyTasks(tasksRes.data.slice(0, 4));
      if (notifRes?.data) setUnreadNotifications(notifRes.data.unread_count || 0);
    } catch {
      // Continue with available state
    } finally {
      setLoadingData(false);
    }
  }, [checkStatus]);

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      {/* Top Bar Header */}
      <View style={styles.topBar}>
        <View>
          <Text style={styles.greeting}>Halo, {user?.first_name || 'Rekan'} 👋</Text>
          <Text style={styles.jobTitle}>{user?.job_title || 'PrimeTeam Member'}</Text>
        </View>

        <TouchableOpacity
          style={styles.notifBtn}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Ionicons name="notifications-outline" size={24} color="#0f172a" />
          {unreadNotifications > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{unreadNotifications}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Attendance Action Widget */}
        <Card style={styles.attendanceCard}>
          <View style={styles.attendanceHeader}>
            <View>
              <Text style={styles.widgetSub}>STATUS KEHADIRAN HARI INI</Text>
              <Text style={styles.widgetTitle}>
                {isClockedIn ? 'Sedang Bekerja (Clocked In)' : 'Belum Presensi Masuk'}
              </Text>
            </View>
            <Badge
              label={isClockedIn ? 'Aktif' : 'Offline'}
              color={isClockedIn ? '#10b981' : '#94a3b8'}
            />
          </View>

          {isClockedIn && activeAttendance ? (
            <View style={styles.activeTimeBox}>
              <Ionicons name="time-outline" size={20} color="#10b981" />
              <Text style={styles.activeTimeText}>
                Mulai pukul {formatTime(activeAttendance.inTime)} ({activeAttendance.elapsedFormatted})
              </Text>
            </View>
          ) : (
            <Text style={styles.idleText}>
              Ambil presensi dengan verifikasi lokasi GPS & foto selfie Anda.
            </Text>
          )}

          <Button
            title={isClockedIn ? 'Presensi Pulang (Clock Out)' : 'Presensi Masuk Sekarang'}
            variant={isClockedIn ? 'danger' : 'success'}
            onPress={() => navigation.navigate('ClockIn')}
            icon={
              <Ionicons
                name={isClockedIn ? 'log-out-outline' : 'finger-print-outline'}
                size={20}
                color="#ffffff"
              />
            }
            style={styles.clockActionBtn}
          />
        </Card>

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard
            title="Projects Aktif"
            value={activeProjects.length}
            icon="briefcase-outline"
            color="#2563eb"
          />
          <StatCard
            title="Tugas Saya"
            value={myTasks.length}
            icon="checkbox-outline"
            color="#f59e0b"
          />
        </View>

        {/* Quick Shortcuts */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Akses Cepat</Text>
        </View>
        <View style={styles.shortcutRow}>
          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('ClockIn')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#eff6ff' }]}>
              <Ionicons name="location-outline" size={24} color="#2563eb" />
            </View>
            <Text style={styles.shortcutLabel}>Presensi GPS</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('Tasks')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#fef3c7' }]}>
              <Ionicons name="git-branch-outline" size={24} color="#d97706" />
            </View>
            <Text style={styles.shortcutLabel}>Kanban Board</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('Files')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#ecfdf5' }]}>
              <Ionicons name="folder-open-outline" size={24} color="#059669" />
            </View>
            <Text style={styles.shortcutLabel}>Dokumen</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('AttendanceHistory')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#f5f3ff' }]}>
              <Ionicons name="calendar-outline" size={24} color="#7c3aed" />
            </View>
            <Text style={styles.shortcutLabel}>Riwayat</Text>
          </TouchableOpacity>
        </View>

        {/* My Tasks Preview */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Tugas Perlu Dikerjakan</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
            <Text style={styles.seeAllText}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>

        {myTasks.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyCardText}>Belum ada tugas yang ditugaskan kepada Anda.</Text>
          </Card>
        ) : (
          myTasks.map((task) => (
            <Card
              key={task.id}
              style={styles.taskCard}
              onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
            >
              <View style={styles.taskCardHeader}>
                <Badge label={task.status_title} color={task.status_color} />
                <Text style={styles.taskProjectTitle}>{task.project_title}</Text>
              </View>
              <Text style={styles.taskTitle}>{task.title}</Text>
              {task.deadline && (
                <View style={styles.taskFooter}>
                  <Ionicons name="calendar-outline" size={14} color="#64748b" />
                  <Text style={styles.taskDeadline}>Batas waktu: {task.deadline}</Text>
                </View>
              )}
            </Card>
          ))
        )}

        {/* Projects Preview */}
        <View style={[styles.sectionHeader, { marginTop: 12 }]}>
          <Text style={styles.sectionTitle}>Project Berjalan</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Projects')}>
            <Text style={styles.seeAllText}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>

        {activeProjects.map((project) => (
          <Card
            key={project.id}
            style={styles.projectCard}
            onPress={() => navigation.navigate('ProjectDetail', { projectId: project.id, title: project.title })}
          >
            <View style={styles.projectCardHeader}>
              <Text style={styles.projectName}>{project.title}</Text>
              <Text style={styles.projectClient}>{project.client_name}</Text>
            </View>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${project.progress}%` }]} />
            </View>
            <View style={styles.projectFooter}>
              <Text style={styles.progressText}>{project.progress}% Selesai</Text>
              <Text style={styles.taskCountText}>
                {project.completed_tasks}/{project.total_tasks} Tugas
              </Text>
            </View>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  topBar: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#ffffff',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#f1f5f9',
  },
  greeting: {
    fontSize: 20,
    fontWeight: '800',
    color: '#0f172a',
  },
  jobTitle: {
    fontSize: 13,
    color: '#64748b',
    marginTop: 2,
  },
  notifBtn: {
    padding: 8,
    position: 'relative',
    backgroundColor: '#f1f5f9',
    borderRadius: 12,
  },
  badge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: '#ef4444',
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '700',
  },
  scrollContent: {
    padding: 20,
  },
  attendanceCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
  },
  attendanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  widgetSub: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94a3b8',
    letterSpacing: 0.5,
  },
  widgetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  activeTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  activeTimeText: {
    fontSize: 13,
    color: '#065f46',
    fontWeight: '600',
    marginLeft: 8,
  },
  idleText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 14,
    lineHeight: 18,
  },
  clockActionBtn: {
    borderRadius: 12,
  },
  statsRow: {
    flexDirection: 'row',
    marginHorizontal: -4,
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0f172a',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563eb',
  },
  shortcutRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 24,
  },
  shortcutItem: {
    alignItems: 'center',
    flex: 1,
  },
  shortcutIcon: {
    width: 54,
    height: 54,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  shortcutLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  taskCard: {
    padding: 14,
    marginBottom: 10,
  },
  taskCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  taskProjectTitle: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '500',
  },
  taskTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 6,
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskDeadline: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 6,
  },
  emptyCard: {
    padding: 20,
    alignItems: 'center',
  },
  emptyCardText: {
    fontSize: 13,
    color: '#94a3b8',
  },
  projectCard: {
    padding: 14,
    marginBottom: 10,
  },
  projectCardHeader: {
    marginBottom: 10,
  },
  projectName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0f172a',
  },
  projectClient: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  progressBarBg: {
    height: 6,
    backgroundColor: '#e2e8f0',
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#2563eb',
    borderRadius: 3,
  },
  projectFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#2563eb',
  },
  taskCountText: {
    fontSize: 12,
    color: '#64748b',
  },
});
