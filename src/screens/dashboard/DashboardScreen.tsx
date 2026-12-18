import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Image,
  Animated,
  Linking,
  Modal,
  TextInput,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../../store/useAuthStore';
import { useAttendanceStore } from '../../store/useAttendanceStore';
import { usePlatformStore, getProjectLabels } from '../../store/usePlatformStore';
import { useNotificationStore } from '../../store/useNotificationStore';
import { StatCard } from '../../components/StatCard';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { api } from '../../api/client';
import { Project, Task, ExecutiveDashboardData, AgendaDecisionItem } from '../../types/index';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { formatTime, formatDate } from '../../utils/formatDate';
import {
  getUserRoleLabel,
  canViewExecutiveDashboard,
  canManageUsersOrRoles,
  canManageAgendaDecisions,
} from '../../utils/rbac';

export const DashboardScreen = () => {
  const navigation = useNavigation<any>();
  const { user } = useAuthStore();
  const { isClockedIn, activeAttendance, checkStatus } = useAttendanceStore();
  const { settings, fetchPlatformSettings } = usePlatformStore();
  const { unreadCount: unreadNotifications, fetchNotifications } = useNotificationStore();

  const primaryColor = settings.primary_color || '#00628d';
  const projectLabels = getProjectLabels(settings);

  const [refreshing, setRefreshing] = useState(false);
  const [activeProjects, setActiveProjects] = useState<Project[]>([]);
  const [myTasks, setMyTasks] = useState<Task[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [banners, setBanners] = useState<any[]>([]);
  const [summary, setSummary] = useState<{
    events_today: number;
    projects_completed: number;
    open_tickets: number;
    task_status_breakdown: { to_do: number; in_progress: number; done: number };
  }>({
    events_today: 0,
    projects_completed: 0,
    open_tickets: 0,
    task_status_breakdown: { to_do: 0, in_progress: 0, done: 0 },
  });
  const [iconError, setIconError] = useState(false);
  const bellScale = useRef(new Animated.Value(1)).current;

  // IDD Executive Dashboard & Riwayat Agenda & Keputusan
  const [execDashboard, setExecDashboard] = useState<ExecutiveDashboardData | null>(null);
  const [agendas, setAgendas] = useState<AgendaDecisionItem[]>([]);
  const [expandedBidangId, setExpandedBidangId] = useState<number | null>(null);
  const [showAgendaModal, setShowAgendaModal] = useState(false);
  const [agendaDate, setAgendaDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [agendaTitle, setAgendaTitle] = useState('');
  const [decisionSummary, setDecisionSummary] = useState('');
  const [savingAgenda, setSavingAgenda] = useState(false);

  const showExecSection = canViewExecutiveDashboard(user);
  const showUserRoleShortcut = canManageUsersOrRoles(user);
  const canAddAgenda = canManageAgendaDecisions(user);

  useEffect(() => {
    if (unreadNotifications <= 0) {
      bellScale.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(bellScale, {
          toValue: 1.14,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(bellScale, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.delay(1800),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [unreadNotifications, bellScale]);

  const loadDashboardData = useCallback(async () => {
    try {
      await Promise.allSettled([checkStatus(), fetchPlatformSettings(), fetchNotifications(true)]);

      const [projectsRes, tasksRes, annRes, sumRes, execRes, agendaRes] = await Promise.allSettled([
        api.getProjects({ status: 'open', onlyMyProjects: true }),
        api.getTasks({ onlyMyTasks: true, activeOnly: true }),
        api.getBannersAndAnnouncements(),
        api.getDashboardSummary(),
        showExecSection ? api.getExecutiveDashboard() : Promise.resolve(null),
        api.getAgendaDecisions(10),
      ]);

      if (projectsRes.status === 'fulfilled' && (projectsRes.value as any)?.data) {
        setActiveProjects((projectsRes.value as any).data.slice(0, 5));
      }
      if (tasksRes.status === 'fulfilled' && (tasksRes.value as any)?.data) {
        setMyTasks((tasksRes.value as any).data.slice(0, 5));
      }
      if (annRes.status === 'fulfilled' && (annRes.value as any)?.data) {
        setAnnouncements((annRes.value as any).data.announcements || []);
        setBanners((annRes.value as any).data.banners || []);
      }
      if (sumRes.status === 'fulfilled' && (sumRes.value as any)?.data) {
        setSummary((sumRes.value as any).data);
      }
      if (execRes.status === 'fulfilled' && (execRes.value as any)?.data) {
        setExecDashboard((execRes.value as any).data);
      }
      if (agendaRes.status === 'fulfilled' && Array.isArray((agendaRes.value as any)?.data)) {
        setAgendas((agendaRes.value as any).data);
      }
    } catch {
      // Continue with available state
    }
  }, [checkStatus, fetchPlatformSettings, fetchNotifications, user?.id, showExecSection]);

  const handleSaveAgenda = async () => {
    if (!agendaTitle.trim() || !decisionSummary.trim()) {
      Alert.alert('Validasi', 'Judul agenda dan ringkasan keputusan wajib diisi.');
      return;
    }
    setSavingAgenda(true);
    try {
      await api.createAgendaDecision({
        agenda_date: agendaDate.trim() || new Date().toISOString().slice(0, 10),
        title: agendaTitle.trim(),
        decision_text: decisionSummary.trim(),
        status: 'decided',
      });
      setAgendaTitle('');
      setDecisionSummary('');
      setShowAgendaModal(false);
      await loadDashboardData();
    } catch (err: any) {
      Alert.alert('Gagal', err?.response?.data?.message || 'Tidak dapat menyimpan agenda.');
    } finally {
      setSavingAgenda(false);
    }
  };

  const handleDeleteAgenda = (item: AgendaDecisionItem) => {
    Alert.alert('Hapus Agenda', `Hapus "${item.title}"?`, [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            await api.deleteAgendaDecision(item.id);
            await loadDashboardData();
          } catch {
            // ignore
          }
        },
      },
    ]);
  };

  useEffect(() => {
    loadDashboardData();
  }, [loadDashboardData]);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadDashboardData();
    setRefreshing(false);
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
      {/* Top Bar Header with Dynamic Platform Logo & App Title */}
      <View style={[styles.topBar, { borderBottomColor: `${primaryColor}22` }]}>
        <View style={styles.topBarLeft}>
          {settings.favicon_url && !iconError ? (
            <Image
              source={{ uri: settings.favicon_url }}
              style={styles.platformIcon}
              resizeMode="contain"
              onError={() => setIconError(true)}
            />
          ) : (
            <View style={[styles.platformIconFallback, { backgroundColor: primaryColor }]}>
              <Ionicons name="layers" size={20} color="#ffffff" />
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={[styles.platformTag, { color: primaryColor }]} numberOfLines={1}>
              {settings.app_title}
            </Text>
            <Text style={styles.greeting} numberOfLines={1}>
              Halo, {user?.first_name?.trim() || 'Rekan'} 👋
            </Text>
            <Text style={styles.jobTitle} numberOfLines={1}>
              {user?.job_title || getUserRoleLabel(user)}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={[styles.notifBtn, { backgroundColor: `${primaryColor}12` }]}
          onPress={() => navigation.navigate('Notifications')}
        >
          <Animated.View style={{ transform: [{ scale: bellScale }] }}>
            <Ionicons name="notifications-outline" size={22} color={primaryColor} />
          </Animated.View>
          {unreadNotifications > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>
                {unreadNotifications > 99 ? '99+' : unreadNotifications}
              </Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Active Platform Announcements & Banners (`permana_announcements` & `permana_banner_manager`) */}
        {announcements.length > 0 && (
          <Card
            style={[
              styles.announcementBanner,
              { borderLeftWidth: 4, borderLeftColor: primaryColor },
            ]}
          >
            <View style={styles.announcementRow}>
              <Ionicons name="megaphone-outline" size={20} color={primaryColor} />
              <View style={{ flex: 1, marginLeft: 10 }}>
                <Text style={[styles.announcementLabel, { color: primaryColor }]}>
                  PENGUMUMAN PLATFORM
                </Text>
                <Text style={styles.announcementTitle} numberOfLines={1}>
                  {announcements[0].title}
                </Text>
              </View>
            </View>
          </Card>
        )}

        {banners.length > 0 && banners[0].image_url && (
          <Card style={styles.bannerImageCard}>
            <Image
              source={{ uri: banners[0].image_url }}
              style={styles.bannerImg}
              resizeMode="cover"
            />
            <View style={styles.bannerCaptionRow}>
              <Text style={styles.bannerCaption} numberOfLines={1}>
                {banners[0].title}
              </Text>
            </View>
          </Card>
        )}

        {/* Attendance Action Widget (controlled by Admin show_attendance toggle) */}
        {settings.show_attendance !== false && (
          <Card style={[styles.attendanceCard, { borderTopWidth: 4, borderTopColor: primaryColor }]}>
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
              variant={isClockedIn ? 'danger' : 'primary'}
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
        )}

        {/* Stats Row */}
        <View style={styles.statsRow}>
          <StatCard
            title={`${projectLabels.plural} Aktif`}
            value={activeProjects.length}
            icon="briefcase-outline"
            color={primaryColor}
          />
          <StatCard
            title="Tugas Saya"
            value={myTasks.length}
            icon="checkbox-outline"
            color="#f59e0b"
          />
        </View>

        <View style={[styles.statsRow, { marginTop: 8 }]}>
          <StatCard
            title="Event Hari Ini"
            value={summary.events_today}
            icon="calendar-outline"
            color="#8b5cf6"
          />
          <StatCard
            title="Tiket Aktif"
            value={summary.open_tickets}
            icon="help-buoy-outline"
            color="#10b981"
          />
        </View>

        {/* IDD 2027 KPI Banding Historis & Target Capaian (View-Only Pimpinan / Preview Admin) */}
        {execDashboard && (execDashboard.kpi_cards?.length || 0) > 0 && (
          <View style={{ marginBottom: 14 }}>
            <Text style={{ fontSize: 13, fontWeight: '800', color: '#0f2a4a', marginBottom: 8 }}>
              Banding Historis IDD {execDashboard.baseline_year || 2025}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {(execDashboard.kpi_cards || []).map((kpi) => (
                <View
                  key={kpi.id}
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: 12,
                    padding: 12,
                    minWidth: 138,
                    borderTopWidth: 3,
                    borderTopColor: '#0d7a6f',
                    borderWidth: 1,
                    borderColor: '#e2e8f0',
                  }}
                >
                  <Text style={{ fontSize: 20, fontWeight: '800', color: '#0f172a' }}>
                    {kpi.value_display}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#0d7a6f', marginTop: 2 }}>
                    {kpi.title}
                  </Text>
                  {kpi.subtitle ? (
                    <Text style={{ fontSize: 10, color: '#64748b', marginTop: 2 }} numberOfLines={1}>
                      {kpi.subtitle}
                    </Text>
                  ) : null}
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {execDashboard && (execDashboard.target_indicators?.length || 0) > 0 && (
          <Card style={styles.taskSummaryCard}>
            <View style={styles.taskSummaryHeader}>
              <Text style={styles.taskSummaryTitle}>
                Target dan Capaian {execDashboard.target_year || 2027}
              </Text>
            </View>
            <View
              style={{
                flexDirection: 'row',
                borderBottomWidth: 1.5,
                borderBottomColor: '#e2e8f0',
                paddingBottom: 6,
                marginBottom: 4,
              }}
            >
              <Text style={{ flex: 2.2, fontSize: 11, fontWeight: '700', color: '#0d7a6f' }}>Indikator</Text>
              <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: '#0d7a6f', textAlign: 'right' }}>
                {execDashboard.baseline_year || 2025}
              </Text>
              <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: '#0d7a6f', textAlign: 'right' }}>
                Target
              </Text>
              <Text style={{ flex: 1, fontSize: 11, fontWeight: '700', color: '#0d7a6f', textAlign: 'right' }}>
                Aktual
              </Text>
            </View>
            {(execDashboard.target_indicators || []).map((ind) => (
              <View
                key={ind.id}
                style={{
                  flexDirection: 'row',
                  paddingVertical: 7,
                  borderBottomWidth: 1,
                  borderBottomColor: '#f1f5f9',
                  alignItems: 'center',
                }}
              >
                <Text style={{ flex: 2.2, fontSize: 12, fontWeight: '600', color: '#0f172a' }} numberOfLines={1}>
                  {ind.indicator_name}
                </Text>
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#334155', textAlign: 'right' }}>
                  {ind.baseline_value}
                </Text>
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#1d4ed8', textAlign: 'right' }}>
                  {ind.target_value}
                </Text>
                <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: '#0d9488', textAlign: 'right' }}>
                  {ind.actual_value}
                </Text>
              </View>
            ))}
          </Card>
        )}

        {/* IDD Executive Summary per Bidang (%) — 3-Color Stacked Progress (Selesai / Berjalan / Terlambat) */}
        {execDashboard && execDashboard.bidang_summary.length > 0 && (
          <Card style={[styles.taskSummaryCard, { borderTopWidth: 4, borderTopColor: primaryColor }]}>
            <View style={styles.taskSummaryHeader}>
              <Text style={styles.taskSummaryTitle}>Progres Tugas per Bidang</Text>
              <Text style={{ fontSize: 13, fontWeight: '800', color: '#0d7a6f' }}>
                {execDashboard.overall.progress_percent}% selesai ({execDashboard.overall.completed_tasks}/{execDashboard.overall.total_tasks})
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: '#0d9488' }} />
                <Text style={{ fontSize: 10, color: '#475569' }}>Selesai</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: '#f59e0b' }} />
                <Text style={{ fontSize: 10, color: '#475569' }}>Berjalan</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: '#dc2626' }} />
                <Text style={{ fontSize: 10, color: '#475569' }}>Terlambat</Text>
              </View>
            </View>

            {execDashboard.bidang_summary.map((b) => {
              const canExpand = execDashboard.can_drill_down || b.is_own_bidang;
              const isExpanded = expandedBidangId === b.id;
              const donePct = b.done_percent ?? b.progress_percent ?? 0;
              const latePct = b.overdue_percent ?? 0;
              const progPct = b.in_progress_percent ?? Math.max(0, 100 - donePct - latePct);
              return (
                <View
                  key={b.id}
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: '#f1f5f9',
                    paddingVertical: 10,
                  }}
                >
                  <TouchableOpacity
                    activeOpacity={canExpand ? 0.7 : 1}
                    onPress={() => {
                      if (!canExpand) return;
                      setExpandedBidangId(isExpanded ? null : b.id);
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                        <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a' }} numberOfLines={1}>
                          {b.name}
                        </Text>
                        {b.is_own_bidang && (
                          <View style={{ marginLeft: 6, backgroundColor: `${primaryColor}18`, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 }}>
                            <Text style={{ fontSize: 10, fontWeight: '700', color: primaryColor }}>Bidang Anda</Text>
                          </View>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={{ fontSize: 11, fontWeight: '800', color: '#0d9488' }}>{donePct}%</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#d97706' }}>{progPct}%</Text>
                        <Text style={{ fontSize: 11, fontWeight: '700', color: '#dc2626' }}>{latePct}%</Text>
                        {canExpand && (
                          <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={16}
                            color="#64748b"
                          />
                        )}
                      </View>
                    </View>
                    <View style={{ flexDirection: 'row', height: 8, borderRadius: 4, backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                      {donePct > 0 && <View style={{ height: '100%', width: `${donePct}%`, backgroundColor: '#0d9488' }} />}
                      {progPct > 0 && <View style={{ height: '100%', width: `${progPct}%`, backgroundColor: '#f59e0b' }} />}
                      {latePct > 0 && <View style={{ height: '100%', width: `${latePct}%`, backgroundColor: '#dc2626' }} />}
                    </View>
                    <Text style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                      {b.total_bagian} Bagian • {b.completed_tasks}/{b.total_tasks} Tugas Selesai
                    </Text>
                  </TouchableOpacity>

                  {isExpanded && b.bagian_list.length > 0 && (
                    <View style={{ marginTop: 8, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: `${primaryColor}40`, gap: 6 }}>
                      {b.bagian_list.map((bg) => (
                        <TouchableOpacity
                          key={bg.id}
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            backgroundColor: '#f8fafc',
                            paddingHorizontal: 10,
                            paddingVertical: 8,
                            borderRadius: 8,
                          }}
                          onPress={() =>
                            navigation.navigate('ProjectDetail', {
                              projectId: bg.id,
                              title: bg.title,
                            })
                          }
                        >
                          <View style={{ flex: 1, marginRight: 8 }}>
                            <Text style={{ fontSize: 12, fontWeight: '600', color: '#1e293b' }} numberOfLines={1}>
                              {bg.title}
                            </Text>
                            <Text style={{ fontSize: 11, color: '#64748b' }}>
                              {bg.completed_tasks}/{bg.total_tasks} Tugas
                            </Text>
                          </View>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                            <Text style={{ fontSize: 12, fontWeight: '700', color: primaryColor }}>
                              {bg.progress_percent}%
                            </Text>
                            <Ionicons name="chevron-forward" size={14} color="#94a3b8" />
                          </View>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              );
            })}
            {execDashboard.highest_overdue_bidang && execDashboard.highest_overdue_bidang.overdue_percent > 0 && (
              <Text style={{ fontSize: 11, fontWeight: '700', color: '#dc2626', marginTop: 8 }}>
                Perhatian: {execDashboard.highest_overdue_bidang.name} memiliki proporsi terlambat tertinggi ({execDashboard.highest_overdue_bidang.overdue_percent}%).
              </Text>
            )}
          </Card>
        )}

        {/* Riwayat Agenda & Keputusan (Pengganti Arahan Pimpinan sesuai ketetapan NAPINDO) */}
        {(agendas.length > 0 || canAddAgenda) && (
          <Card style={styles.taskSummaryCard}>
            <View style={styles.taskSummaryHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                <Ionicons name="document-text-outline" size={18} color={primaryColor} />
                <Text style={styles.taskSummaryTitle}>Riwayat Agenda & Keputusan</Text>
              </View>
              {canAddAgenda && (
                <TouchableOpacity
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: primaryColor,
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: 8,
                    gap: 4,
                  }}
                  onPress={() => setShowAgendaModal(true)}
                >
                  <Ionicons name="add" size={15} color="#ffffff" />
                  <Text style={{ fontSize: 12, fontWeight: '700', color: '#ffffff' }}>Tambah</Text>
                </TouchableOpacity>
              )}
            </View>

            {agendas.length === 0 ? (
              <Text style={{ fontSize: 12, color: '#64748b', marginTop: 4 }}>
                Belum ada riwayat agenda dan keputusan yang dicatat.
              </Text>
            ) : (
              agendas.slice(0, 5).map((item) => (
                <View
                  key={item.id}
                  style={{
                    borderTopWidth: 1,
                    borderTopColor: '#f1f5f9',
                    paddingTop: 10,
                    marginTop: 8,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: primaryColor }}>
                      {item.agenda_date || '-'}{item.bidang_name ? ` • ${item.bidang_name}` : ''}
                    </Text>
                    {canAddAgenda && (
                      <TouchableOpacity onPress={() => handleDeleteAgenda(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                        <Ionicons name="trash-outline" size={15} color="#ef4444" />
                      </TouchableOpacity>
                    )}
                  </View>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: '#0f172a', marginTop: 2 }}>
                    {item.title}
                  </Text>
                  <Text style={{ fontSize: 12, color: '#475569', marginTop: 3, lineHeight: 17 }}>
                    {item.decision_text}
                  </Text>
                </View>
              ))
            )}
          </Card>
        )}

        {/* Task Status Overview + Web Portal Shortcut */}
        <Card style={styles.taskSummaryCard}>
          <View style={styles.taskSummaryHeader}>
            <Text style={styles.taskSummaryTitle}>Grafik Status Tugas</Text>
            <Text style={styles.taskSummaryMeta}>
              {projectLabels.singular} Selesai: {summary.projects_completed}
            </Text>
          </View>
          <View style={styles.breakdownRow}>
            <View style={styles.breakdownItem}>
              <Text style={[styles.breakdownCount, { color: '#64748b' }]}>
                {summary.task_status_breakdown.to_do}
              </Text>
              <Text style={styles.breakdownLabel}>To Do</Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={[styles.breakdownCount, { color: '#f59e0b' }]}>
                {summary.task_status_breakdown.in_progress}
              </Text>
              <Text style={styles.breakdownLabel}>Doing</Text>
            </View>
            <View style={styles.breakdownItem}>
              <Text style={[styles.breakdownCount, { color: '#10b981' }]}>
                {summary.task_status_breakdown.done}
              </Text>
              <Text style={styles.breakdownLabel}>Done</Text>
            </View>
          </View>
          {settings.show_web_portal_url !== false && (
            <TouchableOpacity
              style={[styles.webPortalBtn, { borderColor: `${primaryColor}35`, backgroundColor: `${primaryColor}0D` }]}
              onPress={() => {
                const url = settings.web_app_url || 'https://indodefence.net';
                Linking.openURL(url).catch(() => {});
              }}
            >
              <Ionicons name="globe-outline" size={16} color={primaryColor} />
              <Text style={[styles.webPortalText, { color: primaryColor }]} numberOfLines={1}>
                Buka Portal Web Utama ({(settings.web_app_url || 'https://indodefence.net').replace(/^https?:\/\//i, '')})
              </Text>
              <Ionicons name="open-outline" size={15} color={primaryColor} />
            </TouchableOpacity>
          )}
        </Card>

        {/* Enriched Platform Modules & Google Workspace Shortcuts */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Modul Platform & Google Workspace</Text>
          <TouchableOpacity onPress={() => navigation.navigate('WorkspaceHub')}>
            <Text style={[styles.seeAllText, { color: primaryColor }]}>Buka Hub</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.shortcutGrid}>
          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('WorkspaceHub', { initialTab: 'google' })}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#dcfce7' }]}>
              <Ionicons name="videocam-outline" size={24} color="#059669" />
            </View>
            <Text style={styles.shortcutLabel}>Google Meet</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('Files')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#dbeafe' }]}>
              <Ionicons name="logo-google" size={22} color="#2563eb" />
            </View>
            <Text style={styles.shortcutLabel}>Drive & Docs</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('WorkspaceHub', { initialTab: 'leaves' })}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#fef3c7' }]}>
              <Ionicons name="airplane-outline" size={24} color="#d97706" />
            </View>
            <Text style={styles.shortcutLabel}>Cuti & Izin</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('WorkspaceHub', { initialTab: 'events' })}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#f3e8ff' }]}>
              <Ionicons name="calendar-outline" size={24} color="#7c3aed" />
            </View>
            <Text style={styles.shortcutLabel}>Kalender</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('WorkspaceHub', { initialTab: 'notes' })}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#ffedd5' }]}>
              <Ionicons name="create-outline" size={24} color="#ea580c" />
            </View>
            <Text style={styles.shortcutLabel}>
              {settings.show_todo !== false ? 'To-Do & Note' : 'Catatan'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('WorkspaceHub', { initialTab: 'tickets' })}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: '#fce7f3' }]}>
              <Ionicons name="help-buoy-outline" size={24} color="#db2777" />
            </View>
            <Text style={styles.shortcutLabel}>Tiket Support</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.shortcutItem}
            onPress={() => navigation.navigate('Tasks')}
          >
            <View style={[styles.shortcutIcon, { backgroundColor: `${primaryColor}15` }]}>
              <Ionicons name="git-branch-outline" size={24} color={primaryColor} />
            </View>
            <Text style={styles.shortcutLabel}>
              {settings.show_kanban !== false ? 'Kanban Tugas' : 'Daftar Tugas'}
            </Text>
          </TouchableOpacity>

          {showUserRoleShortcut && (
            <TouchableOpacity
              style={styles.shortcutItem}
              onPress={() => navigation.navigate('UserRoleManagement')}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: '#e0e7ff' }]}>
                <Ionicons name="people-outline" size={24} color="#4338ca" />
              </View>
              <Text style={styles.shortcutLabel}>User & Role</Text>
            </TouchableOpacity>
          )}

          {settings.show_attendance !== false && (
            <TouchableOpacity
              style={styles.shortcutItem}
              onPress={() => navigation.navigate('AttendanceHistory')}
            >
              <View style={[styles.shortcutIcon, { backgroundColor: '#f1f5f9' }]}>
                <Ionicons name="time-outline" size={24} color="#475569" />
              </View>
              <Text style={styles.shortcutLabel}>Log Presensi</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* My Tasks Preview */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>List Tugas yang Perlu Dikerjakan</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Tasks')}>
            <Text style={[styles.seeAllText, { color: primaryColor }]}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>

        {myTasks.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="checkmark-done-circle-outline" size={28} color="#94a3b8" />
            <Text style={[styles.emptyCardText, { marginTop: 6 }]}>
              Tidak ada tugas aktif yang perlu dikerjakan saat ini.
            </Text>
          </Card>
        ) : (
          myTasks.map((task) => (
            <Card
              key={task.id}
              style={styles.taskCard}
              onPress={() => navigation.navigate('TaskDetail', { taskId: task.id })}
            >
              <View style={styles.taskCardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Badge label={task.status_title || 'To Do'} color={task.status_color || primaryColor} />
                  {task.priority_title ? (
                    <Badge
                      label={task.priority_title}
                      color={task.priority_color || '#f59e0b'}
                    />
                  ) : null}
                </View>
                <Text style={styles.taskProjectTitle} numberOfLines={1}>
                  {task.project_title}
                </Text>
              </View>
              <Text style={styles.taskTitle}>{task.title}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, marginBottom: 4 }}>
                <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: '#e2e8f0', overflow: 'hidden' }}>
                  <View
                    style={{
                      height: '100%',
                      width: `${Math.min(100, Math.max(0, task.progress_percent ?? 0))}%`,
                      backgroundColor: primaryColor,
                    }}
                  />
                </View>
                <Text style={{ fontSize: 11, fontWeight: '700', color: primaryColor }}>
                  {task.progress_percent ?? 0}%
                </Text>
              </View>
              <View style={styles.taskFooterBetween}>
                <View style={styles.taskFooter}>
                  <Ionicons name="person-circle-outline" size={15} color="#64748b" />
                  <Text style={styles.taskDeadline} numberOfLines={1}>
                    {task.assigned_to_name || `${user?.first_name || ''} ${user?.last_name || ''}`.trim()}
                  </Text>
                </View>
                {task.deadline ? (
                  <View style={styles.taskFooter}>
                    <Ionicons name="calendar-outline" size={14} color="#64748b" />
                    <Text style={styles.taskDeadline}>{formatDate(task.deadline)}</Text>
                  </View>
                ) : null}
              </View>
            </Card>
          ))
        )}

        {/* Projects / Bagian Preview */}
        <View style={[styles.sectionHeader, { marginTop: 12 }]}>
          <Text style={styles.sectionTitle}>{projectLabels.singular} Berjalan</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Projects')}>
            <Text style={[styles.seeAllText, { color: primaryColor }]}>Lihat Semua</Text>
          </TouchableOpacity>
        </View>

        {activeProjects.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Ionicons name="briefcase-outline" size={26} color="#94a3b8" />
            <Text style={[styles.emptyCardText, { marginTop: 6 }]}>
              Belum ada project berjalan yang terkait dengan akun Anda.
            </Text>
          </Card>
        ) : (
          activeProjects.map((project) => (
            <Card
              key={project.id}
              style={styles.projectCard}
              onPress={() =>
                navigation.navigate('ProjectDetail', {
                  projectId: project.id,
                  title: project.title,
                })
              }
            >
              <View style={styles.projectCardHeader}>
                <View style={styles.projectTitleRow}>
                  <Text style={[styles.projectName, { flex: 1, marginRight: 8 }]} numberOfLines={1}>
                    {project.title}
                  </Text>
                  <Badge
                    label={project.status_title || project.status || 'Open'}
                    color={primaryColor}
                  />
                </View>
                <Text style={styles.projectClient}>{project.client_name}</Text>
              </View>
              <View style={styles.progressBarBg}>
                <View
                  style={[
                    styles.progressBarFill,
                    { width: `${project.progress || 0}%`, backgroundColor: primaryColor },
                  ]}
                />
              </View>
              <View style={styles.projectFooter}>
                <Text style={[styles.progressText, { color: primaryColor }]}>
                  {project.progress || 0}% Selesai
                </Text>
                <Text style={styles.taskCountText}>
                  {project.completed_tasks || 0}/{project.total_tasks || 0} Tugas
                </Text>
              </View>
            </Card>
          ))
        )}
      </ScrollView>

      {/* Modal Tambah Riwayat Agenda & Keputusan */}
      <Modal
        visible={showAgendaModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowAgendaModal(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <View
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 16,
              padding: 18,
            }}
          >
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: '#0f172a' }}>
                Tambah Agenda & Keputusan
              </Text>
              <TouchableOpacity onPress={() => setShowAgendaModal(false)}>
                <Ionicons name="close" size={22} color="#64748b" />
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 }}>
              Tanggal Agenda (YYYY-MM-DD)
            </Text>
            <TextInput
              value={agendaDate}
              onChangeText={setAgendaDate}
              placeholder="2026-12-18"
              style={{
                borderWidth: 1,
                borderColor: '#cbd5e1',
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                marginBottom: 12,
                color: '#0f172a',
              }}
            />

            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 }}>
              Judul Agenda / Rapat
            </Text>
            <TextInput
              value={agendaTitle}
              onChangeText={setAgendaTitle}
              placeholder="Contoh: Rapat Koordinasi Persiapan IDD"
              style={{
                borderWidth: 1,
                borderColor: '#cbd5e1',
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                marginBottom: 12,
                color: '#0f172a',
              }}
            />

            <Text style={{ fontSize: 12, fontWeight: '700', color: '#475569', marginBottom: 4 }}>
              Ringkasan Keputusan / Tindak Lanjut
            </Text>
            <TextInput
              value={decisionSummary}
              onChangeText={setDecisionSummary}
              placeholder="Tuliskan hasil keputusan yang ditetapkan..."
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              style={{
                borderWidth: 1,
                borderColor: '#cbd5e1',
                borderRadius: 10,
                paddingHorizontal: 12,
                paddingVertical: 10,
                fontSize: 14,
                minHeight: 90,
                marginBottom: 16,
                color: '#0f172a',
              }}
            />

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={() => setShowAgendaModal(false)}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: '#cbd5e1',
                  alignItems: 'center',
                }}
              >
                <Text style={{ fontWeight: '700', color: '#475569' }}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={savingAgenda}
                onPress={handleSaveAgenda}
                style={{
                  flex: 1,
                  paddingVertical: 12,
                  borderRadius: 10,
                  backgroundColor: primaryColor,
                  alignItems: 'center',
                  opacity: savingAgenda ? 0.6 : 1,
                }}
              >
                <Text style={{ fontWeight: '700', color: '#ffffff' }}>
                  {savingAgenda ? 'Menyimpan...' : 'Simpan'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
    borderBottomWidth: 1.5,
    borderBottomColor: '#f1f5f9',
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 12,
  },
  platformIcon: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginRight: 12,
  },
  platformIconFallback: {
    width: 42,
    height: 42,
    borderRadius: 10,
    marginRight: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  platformTag: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  greeting: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0f172a',
  },
  jobTitle: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 1,
  },
  notifBtn: {
    padding: 9,
    position: 'relative',
    borderRadius: 12,
  },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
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
  announcementBanner: {
    padding: 12,
    marginBottom: 12,
    backgroundColor: '#ffffff',
  },
  announcementRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  announcementLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  announcementTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0f172a',
    marginTop: 2,
  },
  bannerImageCard: {
    padding: 0,
    overflow: 'hidden',
    marginBottom: 14,
  },
  bannerImg: {
    width: '100%',
    height: 120,
    backgroundColor: '#e2e8f0',
  },
  bannerCaptionRow: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#ffffff',
  },
  bannerCaption: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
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
    marginTop: 3,
  },
  activeTimeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ecfdf5',
    padding: 12,
    borderRadius: 12,
    marginBottom: 14,
  },
  activeTimeText: {
    marginLeft: 8,
    color: '#065f46',
    fontWeight: '600',
    fontSize: 14,
  },
  idleText: {
    fontSize: 13,
    color: '#64748b',
    marginBottom: 14,
    lineHeight: 19,
  },
  clockActionBtn: {
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
  },
  seeAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
  shortcutGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  shortcutItem: {
    alignItems: 'center',
    width: '23%',
    marginBottom: 14,
  },
  shortcutIcon: {
    width: 52,
    height: 52,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 6,
  },
  shortcutLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    padding: 20,
  },
  emptyCardText: {
    color: '#94a3b8',
    fontSize: 13,
  },
  taskCard: {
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
    fontWeight: '600',
    color: '#1e293b',
  },
  taskFooterBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  taskFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  taskDeadline: {
    fontSize: 12,
    color: '#64748b',
    marginLeft: 5,
  },
  projectCard: {
    marginBottom: 12,
  },
  projectCardHeader: {
    marginBottom: 10,
  },
  projectTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    height: 8,
    backgroundColor: '#e2e8f0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  projectFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 12,
    fontWeight: '600',
  },
  taskCountText: {
    fontSize: 12,
    color: '#64748b',
  },
  taskSummaryCard: {
    marginTop: 12,
    marginBottom: 4,
    padding: 14,
  },
  taskSummaryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  taskSummaryTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0f172a',
  },
  taskSummaryMeta: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748b',
  },
  breakdownRow: {
    flexDirection: 'row',
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  breakdownItem: {
    flex: 1,
    alignItems: 'center',
  },
  breakdownCount: {
    fontSize: 18,
    fontWeight: '800',
  },
  breakdownLabel: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
    marginTop: 2,
  },
  webPortalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  webPortalText: {
    fontSize: 12,
    fontWeight: '700',
    flexShrink: 1,
  },
});
