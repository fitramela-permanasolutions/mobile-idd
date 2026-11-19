import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Linking,
  Alert,
  TextInput,
  Modal,
  Keyboard,
  TouchableWithoutFeedback,
  KeyboardAvoidingView,
  Platform,
  StatusBar as RNStatusBar,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as AuthSession from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import * as Haptics from 'expo-haptics';
import { useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { Header } from '../../components/Header';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { MiniCalendarPicker } from '../../components/MiniCalendarPicker';
import { LiquidLogoLoader, LiquidLoadingOverlay } from '../../components/LoadingScreen';

WebBrowser.maybeCompleteAuthSession();
import { api } from '../../api/client';
import { usePlatformStore } from '../../store/usePlatformStore';
import { useAuthStore } from '../../store/useAuthStore';
import { isAdminOrSuperAdmin } from '../../utils/rbac';
import {
  GoogleMeetItem,
  LeaveItem,
  CalendarEvent,
  NoteItem,
  TodoItem,
  TicketItem,
} from '../../types/index';
import { formatDate } from '../../utils/formatDate';

type HubTab = 'google' | 'leaves' | 'events' | 'notes' | 'tickets';

export const WorkspaceHubScreen = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<any>();
  const initialTab: HubTab = route.params?.initialTab || 'google';
  const { settings } = usePlatformStore();
  const { user } = useAuthStore();
  const isAdmin = isAdminOrSuperAdmin(user);
  const primaryColor = settings.primary_color || '#00628d';

  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Data states
  const [googleStatus, setGoogleStatus] = useState<any>(null);
  const [meets, setMeets] = useState<GoogleMeetItem[]>([]);
  const [leaves, setLeaves] = useState<LeaveItem[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<Array<{ id: number; title: string; color: string }>>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [tickets, setTickets] = useState<TicketItem[]>([]);
  const [ticketTypes, setTicketTypes] = useState<Array<{ id: number; title: string }>>([]);
  const [ticketClients, setTicketClients] = useState<Array<{ id: number; company_name: string }>>([]);
  const [ticketProjects, setTicketProjects] = useState<Array<{ id: number; title: string; client_id: number }>>([]);
  const [ticketStaff, setTicketStaff] = useState<Array<{ id: number; name: string }>>([]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<'all' | 'open' | 'closed'>('all');
  const [selectedClientId, setSelectedClientId] = useState<number>(0);
  const [selectedProjectId, setSelectedProjectId] = useState<number>(0);
  const [selectedAssigneeId, setSelectedAssigneeId] = useState<number>(0);
  const [activeTicketDetail, setActiveTicketDetail] = useState<any | null>(null);
  const [ticketReplyText, setTicketReplyText] = useState('');
  const [isReplyingTicket, setIsReplyingTicket] = useState(false);

  // Modal state for creating items
  const [showModal, setShowModal] = useState(false);
  const [titleInput, setTitleInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [dateInput, setDateInput] = useState(new Date().toISOString().slice(0, 10));
  const [endDateInput, setEndDateInput] = useState(new Date().toISOString().slice(0, 10));
  const [selectedTypeId, setSelectedTypeId] = useState<number>(1);
  const [newTodoTitle, setNewTodoTitle] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [detailPopup, setDetailPopup] = useState<{
    title: string;
    badge?: string;
    badgeColor?: string;
    rows: Array<{ label: string; value: string }>;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const loadTabContent = useCallback(async () => {
    try {
      if (activeTab === 'google') {
        const [statusRes, meetsRes]: any = await Promise.all([
          api.getGoogleStatus(),
          api.getGoogleMeets(),
        ]);
        if (statusRes?.data) setGoogleStatus(statusRes.data);
        if (meetsRes?.data) setMeets(meetsRes.data);
      } else if (activeTab === 'leaves') {
        const [leavesRes, typesRes]: any = await Promise.all([
          api.getLeaves(),
          api.getLeaveTypes(),
        ]);
        if (leavesRes?.data) setLeaves(leavesRes.data);
        if (typesRes?.data) {
          setLeaveTypes(typesRes.data);
          if (typesRes.data.length > 0) setSelectedTypeId(typesRes.data[0].id);
        }
      } else if (activeTab === 'events') {
        const eventsRes: any = await api.getEvents();
        if (eventsRes?.data) setEvents(eventsRes.data);
      } else if (activeTab === 'notes') {
        const [notesRes, todosRes]: any = await Promise.all([
          api.getNotes(),
          api.getTodos(),
        ]);
        if (notesRes?.data) setNotes(notesRes.data);
        if (todosRes?.data) setTodos(todosRes.data);
      } else if (activeTab === 'tickets') {
        const [ticketsRes, optionsRes]: any = await Promise.all([
          api.getTickets(ticketStatusFilter === 'all' ? undefined : ticketStatusFilter),
          api.getTicketOptions(),
        ]);
        if (ticketsRes?.data) setTickets(ticketsRes.data);
        if (optionsRes?.data) {
          const tTypes = optionsRes.data.ticket_types || [];
          setTicketTypes(tTypes);
          if (tTypes.length > 0) setSelectedTypeId(tTypes[0].id);
          setTicketClients(optionsRes.data.clients || []);
          setTicketProjects(optionsRes.data.projects || []);
          setTicketStaff(optionsRes.data.staff || []);
        }
      }
    } catch {
      // continue
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, ticketStatusFilter]);

  useEffect(() => {
    setIsLoading(true);
    loadTabContent();
  }, [loadTabContent]);

  const onRefresh = () => {
    setRefreshing(true);
    loadTabContent();
  };

  const handleReAuthorizeGoogle = async (
    service: 'drive' | 'docs' | 'sheets' | 'meet' | 'calendar'
  ) => {
    try {
      const appRedirectUri = AuthSession.makeRedirectUri({
        scheme: 'primeteam',
        path: 'oauth',
      });
      const res: any = await api.getGoogleOAuthUrl(service, appRedirectUri);
      if (res?.data?.auth_url) {
        const result = await WebBrowser.openAuthSessionAsync(res.data.auth_url, appRedirectUri);
        if (result.type === 'success') {
          Alert.alert('Berhasil', `Layanan Google (${service.toUpperCase()}) berhasil diotorisasi.`);
          await loadTabContent();
        }
      } else {
        Alert.alert('Info', 'URL otorisasi Google tidak ditemukan.');
      }
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal membuka halaman otorisasi Google.');
    }
  };

  const handleAddTodo = async () => {
    if (!newTodoTitle.trim()) return;
    Keyboard.dismiss();
    try {
      await api.createTodo({
        title: newTodoTitle.trim(),
        startDate: dateInput || new Date().toISOString().slice(0, 10),
      });
      setNewTodoTitle('');
      loadTabContent();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Tidak dapat menambah To-Do.');
    }
  };

  const handleToggleTodo = async (id: number) => {
    try {
      await api.toggleTodo(id);
      loadTabContent();
    } catch {
      // ignore
    }
  };

  const handleSubmitModal = async () => {
    Keyboard.dismiss();
    setIsSubmitting(true);
    try {
      const activeDate = dateInput || new Date().toISOString().slice(0, 10);
      const activeEndDate = endDateInput || activeDate;

      if (activeTab === 'google') {
        if (!titleInput.trim()) throw new Error('Judul meeting wajib diisi.');
        await api.createGoogleMeet({
          title: titleInput.trim(),
          description: descInput.trim(),
          startTime: `${activeDate} 10:00:00`,
        });
        Alert.alert('Sukses', 'Jadwal Google Meet berhasil dibuat.');
      } else if (activeTab === 'leaves') {
        if (!descInput.trim()) throw new Error('Alasan cuti wajib diisi.');
        const resolvedLeaveTypeId = selectedTypeId || leaveTypes[0]?.id || 1;
        await api.createLeave({
          leaveTypeId: resolvedLeaveTypeId,
          startDate: activeDate,
          endDate: activeEndDate,
          reason: descInput.trim(),
        });
        Alert.alert('Sukses', 'Pengajuan cuti berhasil dikirim.');
      } else if (activeTab === 'events') {
        if (!titleInput.trim()) throw new Error('Judul agenda wajib diisi.');
        await api.createEvent({
          title: titleInput.trim(),
          description: descInput.trim(),
          startDate: activeDate,
          endDate: activeEndDate,
          color: primaryColor,
        });
        Alert.alert('Sukses', 'Agenda kalender berhasil disimpan.');
      } else if (activeTab === 'notes') {
        if (!titleInput.trim()) throw new Error('Judul catatan wajib diisi.');
        await api.createNote({
          title: titleInput.trim(),
          description: descInput.trim(),
        });
        Alert.alert('Sukses', 'Catatan berhasil disimpan.');
      } else if (activeTab === 'tickets') {
        if (!titleInput.trim()) throw new Error('Subjek tiket wajib diisi.');
        const resolvedTicketTypeId = selectedTypeId || ticketTypes[0]?.id || 1;
        await api.createTicket({
          title: titleInput.trim(),
          description: descInput.trim() || titleInput.trim(),
          ticketTypeId: resolvedTicketTypeId,
          clientId: selectedClientId || 0,
          projectId: selectedProjectId || 0,
          assignedTo: selectedAssigneeId || 0,
        });
        Alert.alert('Sukses', 'Tiket bantuan berhasil dikirim.');
      }

      setTitleInput('');
      setDescInput('');
      setShowModal(false);
      await loadTabContent();
    } catch (err: any) {
      Alert.alert('Perhatian', err.message || 'Gagal menyimpan data.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openTicketDetail = async (ticketId: number) => {
    try {
      const res: any = await api.getTicketById(ticketId);
      if (res?.data) {
        setActiveTicketDetail(res.data);
        setTicketReplyText('');
      }
    } catch (err: any) {
      Alert.alert('Info', err.message || 'Gagal memuat detail tiket.');
    }
  };

  const handleReplyTicket = async () => {
    if (!activeTicketDetail || !ticketReplyText.trim()) return;
    Keyboard.dismiss();
    setIsReplyingTicket(true);
    try {
      const res: any = await api.replyTicket(activeTicketDetail.id, ticketReplyText.trim());
      if (res?.data) {
        setActiveTicketDetail(res.data);
      }
      setTicketReplyText('');
      loadTabContent();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal mengirim balasan tiket.');
    } finally {
      setIsReplyingTicket(false);
    }
  };

  const handleToggleTicketStatus = async (nextStatus: 'open' | 'closed') => {
    if (!activeTicketDetail) return;
    try {
      const res: any = await api.updateTicketStatus(activeTicketDetail.id, nextStatus);
      if (res?.data) {
        setActiveTicketDetail(res.data);
      }
      loadTabContent();
    } catch (err: any) {
      Alert.alert('Gagal', err.message || 'Gagal memperbarui status tiket.');
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
      <Header
        title="Workspace & Integrasi"
        subtitle={`Modul ${settings.app_title}`}
        showBack
        rightAction={{
          icon: 'add-circle-outline',
          onPress: () => {
            setTitleInput('');
            setDescInput('');
            setShowModal(true);
          },
        }}
      />

      {/* Horizontal Module Tabs */}
      <View style={styles.tabWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabScroll}
        >
          {[
            { key: 'google', label: 'Google Meet & API', icon: 'videocam-outline' },
            { key: 'leaves', label: 'Cuti & Izin', icon: 'airplane-outline' },
            { key: 'events', label: 'Kalender Event', icon: 'calendar-outline' },
            { key: 'notes', label: 'To-Do & Catatan', icon: 'document-text-outline' },
            { key: 'tickets', label: 'Tiket Support', icon: 'help-buoy-outline' },
          ].map((t) => {
            const active = activeTab === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[
                  styles.tabChip,
                  active && { backgroundColor: primaryColor, borderColor: primaryColor },
                ]}
                onPress={() => setActiveTab(t.key as HubTab)}
              >
                <Ionicons
                  name={t.icon as any}
                  size={15}
                  color={active ? '#ffffff' : '#475569'}
                />
                <Text style={[styles.tabChipText, active && { color: '#ffffff' }]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <LiquidLogoLoader message="Memuat modul workspace..." />
        </View>
      ) : (
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          {/* TAB 1: GOOGLE MEET & OAUTH STATUS */}
          {activeTab === 'google' && (
            <>
              {isAdmin && (
                <Card style={styles.sectionCard}>
                  <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cardTitle}>Status Koneksi Google API</Text>
                      <Text style={styles.cardSub}>
                        Sinkronisasi OAuth2 Drive, Docs, Sheets, Meet & Calendar
                      </Text>
                    </View>
                    <Ionicons name="logo-google" size={24} color={primaryColor} />
                  </View>

                  {[
                    { key: 'drive', label: 'Google Drive Storage', data: googleStatus?.drive },
                    { key: 'docs', label: 'Google Docs Plugin', data: googleStatus?.docs },
                    { key: 'sheets', label: 'Google Sheets Plugin', data: googleStatus?.sheets },
                    { key: 'meet', label: 'Google Meet Plugin', data: googleStatus?.meet },
                    { key: 'calendar', label: 'Google Calendar Sync', data: googleStatus?.calendar },
                  ].map((svc) => {
                    const isLive = Boolean(svc.data?.token_active || svc.data?.token_valid);
                    return (
                      <View key={svc.key} style={styles.serviceRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.serviceName}>{svc.label}</Text>
                          <Text
                            style={[
                              styles.serviceStatusText,
                              { color: isLive ? '#059669' : '#d97706' },
                            ]}
                          >
                            {isLive
                              ? '● Token OAuth2 Aktif'
                              : '● Mode Public Link / Perlu Re-Otorisasi OAuth'}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={[
                            styles.oauthBtn,
                            { borderColor: isLive ? '#10b981' : primaryColor },
                          ]}
                          onPress={() => handleReAuthorizeGoogle(svc.key as any)}
                        >
                          <Text
                            style={[
                              styles.oauthBtnText,
                              { color: isLive ? '#059669' : primaryColor },
                            ]}
                          >
                            {isLive ? 'Perbarui' : 'Otorisasi'}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}

                  <View style={styles.redirectInfoBox}>
                    <Text style={styles.redirectInfoTitle}>
                      Authorized Redirect URI (Google Cloud Console):
                    </Text>
                    <Text style={styles.redirectInfoUri} selectable>
                      {googleStatus?.redirect_uri ||
                        'https://mobileserver.indodefence.net/api/v1/google/oauth/callback'}
                    </Text>
                  </View>
                </Card>
              )}

              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Jadwal Google Meet ({meets.length})</Text>
                <TouchableOpacity onPress={() => setShowModal(true)}>
                  <Text style={[styles.addLink, { color: primaryColor }]}>+ Jadwalkan</Text>
                </TouchableOpacity>
              </View>

              {meets.map((m) => (
                <Card
                  key={m.id}
                  style={styles.itemCard}
                  onPress={() =>
                    setDetailPopup({
                      title: m.title,
                      badge: 'GOOGLE MEET',
                      badgeColor: '#059669',
                      rows: [
                        { label: 'Waktu Mulai', value: formatDate(m.start_time) },
                        { label: 'Dibuat Oleh', value: m.creator_name },
                      ],
                      description: m.description || undefined,
                      actionLabel: 'Gabung Google Meet',
                      onAction: () => Linking.openURL(m.join_url),
                    })
                  }
                  onLongPress={() =>
                    setDetailPopup({
                      title: m.title,
                      badge: 'GOOGLE MEET',
                      badgeColor: '#059669',
                      rows: [
                        { label: 'Waktu Mulai', value: formatDate(m.start_time) },
                        { label: 'Dibuat Oleh', value: m.creator_name },
                      ],
                      description: m.description || undefined,
                      actionLabel: 'Gabung Google Meet',
                      onAction: () => Linking.openURL(m.join_url),
                    })
                  }
                >
                  <View style={styles.itemTopRow}>
                    <View style={[styles.meetIcon, { backgroundColor: '#dcfce7' }]}>
                      <Ionicons name="videocam" size={20} color="#059669" />
                    </View>
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <Text style={styles.itemTitle}>{m.title}</Text>
                      <Text style={styles.itemMeta}>
                        Mulai: {formatDate(m.start_time)} • Oleh: {m.creator_name}
                      </Text>
                    </View>
                  </View>
                  {m.description ? <Text style={styles.itemDesc}>{m.description}</Text> : null}
                  <Button
                    title="Gabung Google Meet"
                    size="small"
                    onPress={() => Linking.openURL(m.join_url)}
                    icon={<Ionicons name="open-outline" size={16} color="#ffffff" />}
                    style={{ marginTop: 10 }}
                  />
                </Card>
              ))}
            </>
          )}

          {/* TAB 2: LEAVES (CUTI & IZIN) */}
          {activeTab === 'leaves' && (
            <>
              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Riwayat Cuti & Izin ({leaves.length})</Text>
                <TouchableOpacity onPress={() => setShowModal(true)}>
                  <Text style={[styles.addLink, { color: primaryColor }]}>+ Ajukan Cuti</Text>
                </TouchableOpacity>
              </View>

              {leaves.map((lv) => (
                <Card
                  key={lv.id}
                  style={styles.itemCard}
                  onPress={() =>
                    setDetailPopup({
                      title: `${lv.applicant_name} (${lv.total_days} Hari)`,
                      badge: lv.status.toUpperCase(),
                      badgeColor:
                        lv.status === 'approved'
                          ? '#10b981'
                          : lv.status === 'rejected'
                          ? '#ef4444'
                          : '#f59e0b',
                      rows: [
                        { label: 'Jenis Cuti', value: lv.leave_type_title },
                        {
                          label: 'Periode',
                          value: `${formatDate(lv.start_date)} s/d ${formatDate(lv.end_date)}`,
                        },
                      ],
                      description: lv.reason.replace(/<[^>]*>?/gm, ''),
                    })
                  }
                  onLongPress={() =>
                    setDetailPopup({
                      title: `${lv.applicant_name} (${lv.total_days} Hari)`,
                      badge: lv.status.toUpperCase(),
                      badgeColor:
                        lv.status === 'approved'
                          ? '#10b981'
                          : lv.status === 'rejected'
                          ? '#ef4444'
                          : '#f59e0b',
                      rows: [
                        { label: 'Jenis Cuti', value: lv.leave_type_title },
                        {
                          label: 'Periode',
                          value: `${formatDate(lv.start_date)} s/d ${formatDate(lv.end_date)}`,
                        },
                      ],
                      description: lv.reason.replace(/<[^>]*>?/gm, ''),
                    })
                  }
                >
                  <View style={styles.itemHeaderBetween}>
                    <Badge label={lv.leave_type_title} color={lv.leave_type_color || primaryColor} />
                    <Badge
                      label={lv.status.toUpperCase()}
                      color={
                        lv.status === 'approved'
                          ? '#10b981'
                          : lv.status === 'rejected'
                          ? '#ef4444'
                          : '#f59e0b'
                      }
                    />
                  </View>
                  <Text style={[styles.itemTitle, { marginTop: 8 }]}>
                    {lv.applicant_name} ({lv.total_days} Hari)
                  </Text>
                  <Text style={styles.itemDesc}>{lv.reason.replace(/<[^>]*>?/gm, '')}</Text>
                  <Text style={styles.itemMeta}>
                    📅 {formatDate(lv.start_date)} s/d {formatDate(lv.end_date)}
                  </Text>
                </Card>
              ))}
            </>
          )}

          {/* TAB 3: CALENDAR EVENTS */}
          {activeTab === 'events' && (
            <>
              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Agenda & Kalender ({events.length})</Text>
                <TouchableOpacity onPress={() => setShowModal(true)}>
                  <Text style={[styles.addLink, { color: primaryColor }]}>+ Buat Agenda</Text>
                </TouchableOpacity>
              </View>

              {events.map((ev) => (
                <Card
                  key={ev.id}
                  style={[
                    styles.itemCard,
                    { borderLeftWidth: 4, borderLeftColor: ev.color || primaryColor },
                  ]}
                  onPress={() =>
                    setDetailPopup({
                      title: ev.title,
                      badge: 'AGENDA KALENDER',
                      badgeColor: ev.color || primaryColor,
                      rows: [
                        {
                          label: 'Tanggal',
                          value: `${formatDate(ev.start_date)} ${ev.start_time || ''}`.trim(),
                        },
                        ...(ev.location ? [{ label: 'Lokasi', value: ev.location }] : []),
                      ],
                      description: ev.description
                        ? ev.description.replace(/<[^>]*>?/gm, '')
                        : undefined,
                    })
                  }
                  onLongPress={() =>
                    setDetailPopup({
                      title: ev.title,
                      badge: 'AGENDA KALENDER',
                      badgeColor: ev.color || primaryColor,
                      rows: [
                        {
                          label: 'Tanggal',
                          value: `${formatDate(ev.start_date)} ${ev.start_time || ''}`.trim(),
                        },
                        ...(ev.location ? [{ label: 'Lokasi', value: ev.location }] : []),
                      ],
                      description: ev.description
                        ? ev.description.replace(/<[^>]*>?/gm, '')
                        : undefined,
                    })
                  }
                >
                  <Text style={styles.itemTitle}>{ev.title}</Text>
                  {ev.description ? (
                    <Text style={styles.itemDesc}>
                      {ev.description.replace(/<[^>]*>?/gm, '')}
                    </Text>
                  ) : null}
                  <View style={styles.eventMetaRow}>
                    <Text style={styles.itemMeta}>
                      📅 {formatDate(ev.start_date)} {ev.start_time || ''}
                    </Text>
                    {ev.location ? (
                      <Text style={styles.itemMeta}>📍 {ev.location}</Text>
                    ) : null}
                  </View>
                </Card>
              ))}
            </>
          )}

          {/* TAB 4: TODOS & NOTES */}
          {activeTab === 'notes' && (
            <>
              {settings.show_todo !== false && (
              <Card style={styles.sectionCard}>
                <Text style={styles.cardTitle}>To-Do List Pribadi ({todos.length})</Text>
                <View style={styles.todoInputRow}>
                  <TextInput
                    style={styles.todoInput}
                    placeholder="Tambah tugas pribadi cepat..."
                    value={newTodoTitle}
                    onChangeText={setNewTodoTitle}
                  />
                  <TouchableOpacity
                    style={[styles.todoAddBtn, { backgroundColor: primaryColor }]}
                    onPress={handleAddTodo}
                  >
                    <Ionicons name="add" size={20} color="#ffffff" />
                  </TouchableOpacity>
                </View>

                {todos.map((td) => (
                  <TouchableOpacity
                    key={td.id}
                    style={styles.todoRow}
                    onPress={() => handleToggleTodo(td.id)}
                    onLongPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                      setDetailPopup({
                        title: td.title,
                        badge: td.status === 'done' ? 'SELESAI' : 'BELUM SELESAI',
                        badgeColor: td.status === 'done' ? '#10b981' : '#f59e0b',
                        rows: [
                          {
                            label: 'Dibuat',
                            value: td.created_at ? formatDate(td.created_at) : '-',
                          },
                        ],
                        description: td.description || undefined,
                        actionLabel:
                          td.status === 'done' ? 'Tandai Belum Selesai' : 'Tandai Selesai',
                        onAction: () => handleToggleTodo(td.id),
                      });
                    }}
                    delayLongPress={320}
                  >
                    <Ionicons
                      name={td.status === 'done' ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={td.status === 'done' ? '#10b981' : '#94a3b8'}
                    />
                    <Text
                      style={[
                        styles.todoText,
                        td.status === 'done' && {
                          textDecorationLine: 'line-through',
                          color: '#94a3b8',
                        },
                      ]}
                    >
                      {td.title}
                    </Text>
                  </TouchableOpacity>
                ))}
              </Card>
              )}

              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Catatan Tersimpan ({notes.length})</Text>
                <TouchableOpacity onPress={() => setShowModal(true)}>
                  <Text style={[styles.addLink, { color: primaryColor }]}>+ Catatan Baru</Text>
                </TouchableOpacity>
              </View>

              {notes.map((n) => (
                <Card
                  key={n.id}
                  style={styles.itemCard}
                  onPress={() =>
                    setDetailPopup({
                      title: n.title,
                      badge: 'CATATAN',
                      badgeColor: primaryColor,
                      rows: [{ label: 'Tanggal', value: formatDate(n.created_at) }],
                      description: n.description
                        ? n.description.replace(/<[^>]*>?/gm, '')
                        : undefined,
                    })
                  }
                  onLongPress={() =>
                    setDetailPopup({
                      title: n.title,
                      badge: 'CATATAN',
                      badgeColor: primaryColor,
                      rows: [{ label: 'Tanggal', value: formatDate(n.created_at) }],
                      description: n.description
                        ? n.description.replace(/<[^>]*>?/gm, '')
                        : undefined,
                    })
                  }
                >
                  <Text style={styles.itemTitle}>{n.title}</Text>
                  {n.description ? (
                    <Text style={styles.itemDesc}>
                      {n.description.replace(/<[^>]*>?/gm, '')}
                    </Text>
                  ) : null}
                  <Text style={styles.itemMeta}>{formatDate(n.created_at)}</Text>
                </Card>
              ))}
            </>
          )}

          {/* TAB 5: SUPPORT TICKETS */}
          {activeTab === 'tickets' && (
            <>
              <View style={styles.listHeader}>
                <Text style={styles.listTitle}>Tiket Bantuan & Support ({tickets.length})</Text>
                <TouchableOpacity onPress={() => setShowModal(true)}>
                  <Text style={[styles.addLink, { color: primaryColor }]}>+ Buat Tiket</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.ticketFilterRow}>
                {[
                  { key: 'all', label: 'Semua' },
                  { key: 'open', label: 'Aktif / Open' },
                  { key: 'closed', label: 'Selesai' },
                ].map((f) => {
                  const active = ticketStatusFilter === f.key;
                  return (
                    <TouchableOpacity
                      key={f.key}
                      style={[
                        styles.typeChip,
                        active && { backgroundColor: primaryColor, borderColor: primaryColor },
                      ]}
                      onPress={() => setTicketStatusFilter(f.key as any)}
                    >
                      <Text style={[styles.typeChipText, active && { color: '#ffffff' }]}>
                        {f.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {tickets.map((tk) => (
                <Card
                  key={tk.id}
                  style={styles.itemCard}
                  onPress={() => openTicketDetail(tk.id)}
                  onLongPress={() => openTicketDetail(tk.id)}
                >
                  <View style={styles.itemHeaderBetween}>
                    <Badge label={tk.ticket_type_title} color={primaryColor} />
                    <Badge
                      label={tk.status.toUpperCase()}
                      color={tk.status === 'closed' ? '#64748b' : '#10b981'}
                    />
                  </View>
                  <Text style={[styles.itemTitle, { marginTop: 8 }]}>
                    #{tk.id} - {tk.title}
                  </Text>
                  <Text style={styles.itemMeta}>
                    Partner: {tk.client_name}
                    {tk.project_title ? ` • ${tk.project_title}` : ''} • Ditangani:{' '}
                    {tk.assigned_to_name}
                  </Text>
                </Card>
              ))}
            </>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
      )}

      {/* Modal Form */}
      <Modal visible={showModal} transparent animationType="slide">
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior="padding"
        >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View
            style={[
              styles.modalOverlay,
              { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
            ]}
          >
            <TouchableWithoutFeedback onPress={() => {}}>
              <View style={styles.modalBox}>
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  showsVerticalScrollIndicator={false}
                >
            <Text style={styles.modalTitle}>
              {activeTab === 'google'
                ? 'Jadwalkan Google Meet'
                : activeTab === 'leaves'
                ? 'Ajukan Cuti / Izin'
                : activeTab === 'events'
                ? 'Buat Agenda Kalender'
                : activeTab === 'notes'
                ? 'Buat Catatan Baru'
                : 'Buat Tiket Support'}
            </Text>

            {activeTab === 'leaves' && leaveTypes.length > 0 && (
              <View style={{ marginBottom: 12 }}>
                <Text style={styles.inputLabel}>Jenis Cuti</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {leaveTypes.map((lt) => (
                    <TouchableOpacity
                      key={lt.id}
                      style={[
                        styles.typeChip,
                        selectedTypeId === lt.id && {
                          backgroundColor: primaryColor,
                          borderColor: primaryColor,
                        },
                      ]}
                      onPress={() => setSelectedTypeId(lt.id)}
                    >
                      <Text
                        style={[
                          styles.typeChipText,
                          selectedTypeId === lt.id && { color: '#ffffff' },
                        ]}
                      >
                        {lt.title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {activeTab === 'tickets' && (
              <>
                {ticketTypes.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={styles.inputLabel}>Kategori Tiket</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      {ticketTypes.map((tt) => (
                        <TouchableOpacity
                          key={tt.id}
                          style={[
                            styles.typeChip,
                            selectedTypeId === tt.id && {
                              backgroundColor: primaryColor,
                              borderColor: primaryColor,
                            },
                          ]}
                          onPress={() => setSelectedTypeId(tt.id)}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              selectedTypeId === tt.id && { color: '#ffffff' },
                            ]}
                          >
                            {tt.title}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {ticketClients.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={styles.inputLabel}>Partner / Klien (Opsional)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.typeChip,
                          selectedClientId === 0 && {
                            backgroundColor: primaryColor,
                            borderColor: primaryColor,
                          },
                        ]}
                        onPress={() => setSelectedClientId(0)}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            selectedClientId === 0 && { color: '#ffffff' },
                          ]}
                        >
                          Internal
                        </Text>
                      </TouchableOpacity>
                      {ticketClients.slice(0, 15).map((cl) => (
                        <TouchableOpacity
                          key={cl.id}
                          style={[
                            styles.typeChip,
                            selectedClientId === cl.id && {
                              backgroundColor: primaryColor,
                              borderColor: primaryColor,
                            },
                          ]}
                          onPress={() => setSelectedClientId(cl.id)}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              selectedClientId === cl.id && { color: '#ffffff' },
                            ]}
                          >
                            {cl.company_name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {ticketProjects.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={styles.inputLabel}>Project / Bagian (Opsional)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.typeChip,
                          selectedProjectId === 0 && {
                            backgroundColor: primaryColor,
                            borderColor: primaryColor,
                          },
                        ]}
                        onPress={() => setSelectedProjectId(0)}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            selectedProjectId === 0 && { color: '#ffffff' },
                          ]}
                        >
                          Umum
                        </Text>
                      </TouchableOpacity>
                      {ticketProjects.slice(0, 15).map((pr) => (
                        <TouchableOpacity
                          key={pr.id}
                          style={[
                            styles.typeChip,
                            selectedProjectId === pr.id && {
                              backgroundColor: primaryColor,
                              borderColor: primaryColor,
                            },
                          ]}
                          onPress={() => setSelectedProjectId(pr.id)}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              selectedProjectId === pr.id && { color: '#ffffff' },
                            ]}
                          >
                            {pr.title}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}

                {ticketStaff.length > 0 && (
                  <View style={{ marginBottom: 12 }}>
                    <Text style={styles.inputLabel}>Assign Ke Tim (Opsional)</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <TouchableOpacity
                        style={[
                          styles.typeChip,
                          selectedAssigneeId === 0 && {
                            backgroundColor: primaryColor,
                            borderColor: primaryColor,
                          },
                        ]}
                        onPress={() => setSelectedAssigneeId(0)}
                      >
                        <Text
                          style={[
                            styles.typeChipText,
                            selectedAssigneeId === 0 && { color: '#ffffff' },
                          ]}
                        >
                          Auto / Unassigned
                        </Text>
                      </TouchableOpacity>
                      {ticketStaff.slice(0, 15).map((st) => (
                        <TouchableOpacity
                          key={st.id}
                          style={[
                            styles.typeChip,
                            selectedAssigneeId === st.id && {
                              backgroundColor: primaryColor,
                              borderColor: primaryColor,
                            },
                          ]}
                          onPress={() => setSelectedAssigneeId(st.id)}
                        >
                          <Text
                            style={[
                              styles.typeChipText,
                              selectedAssigneeId === st.id && { color: '#ffffff' },
                            ]}
                          >
                            {st.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </>
            )}

            {activeTab !== 'leaves' && (
              <>
                <Text style={styles.inputLabel}>Judul</Text>
                <TextInput
                  style={styles.textInput}
                  placeholder="Masukkan judul..."
                  value={titleInput}
                  onChangeText={setTitleInput}
                />
              </>
            )}

            {(activeTab === 'google' || activeTab === 'leaves' || activeTab === 'events') && (
              <MiniCalendarPicker
                label="Tanggal Mulai"
                value={dateInput}
                onChange={(d) => {
                  setDateInput(d);
                  if (!endDateInput || endDateInput < d) {
                    setEndDateInput(d);
                  }
                }}
              />
            )}

            {(activeTab === 'leaves' || activeTab === 'events') && (
              <MiniCalendarPicker
                label="Tanggal Selesai"
                value={endDateInput}
                onChange={setEndDateInput}
              />
            )}

            <Text style={styles.inputLabel}>
              {activeTab === 'leaves' ? 'Alasan Cuti' : 'Deskripsi / Keterangan'}
            </Text>
            <TextInput
              style={[styles.textInput, { height: 75, textAlignVertical: 'top' }]}
              multiline
              placeholder="Tuliskan keterangan..."
              value={descInput}
              onChangeText={setDescInput}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={() => {
                  Keyboard.dismiss();
                  setShowModal(false);
                }}
              >
                <Text style={styles.cancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                onPress={handleSubmitModal}
                disabled={isSubmitting}
              >
                <Text style={styles.saveText}>
                  {isSubmitting ? 'Menyimpan...' : 'Simpan'}
                </Text>
              </TouchableOpacity>
            </View>
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      <LiquidLoadingOverlay visible={isSubmitting} message="Menyimpan data..." />

      {/* Full Ticket Detail & Conversation Modal */}
      <Modal
        visible={Boolean(activeTicketDetail)}
        animationType="slide"
        statusBarTranslucent={false}
        onRequestClose={() => setActiveTicketDetail(null)}
      >
        <View
          style={[
            styles.safeArea,
            {
              paddingTop: Math.max(
                insets.top,
                Platform.OS === 'android' ? RNStatusBar.currentHeight || 24 : 0
              ),
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}
        >
          {activeTicketDetail ? (
            <KeyboardAvoidingView
              style={{ flex: 1 }}
              behavior="padding"
            >
              <View style={styles.ticketDetailHeader}>
                <TouchableOpacity
                  style={styles.ticketBackBtn}
                  onPress={() => setActiveTicketDetail(null)}
                >
                  <Ionicons name="arrow-back" size={22} color="#0f172a" />
                </TouchableOpacity>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ticketHeaderTitle} numberOfLines={1}>
                    Tiket #{activeTicketDetail.id}
                  </Text>
                  <Text style={styles.ticketHeaderSub} numberOfLines={1}>
                    {activeTicketDetail.ticket_type_title}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.ticketStatusBtn,
                    {
                      backgroundColor:
                        activeTicketDetail.status === 'closed' ? '#10b981' : '#64748b',
                    },
                  ]}
                  onPress={() =>
                    handleToggleTicketStatus(
                      activeTicketDetail.status === 'closed' ? 'open' : 'closed'
                    )
                  }
                >
                  <Text style={styles.ticketStatusBtnText}>
                    {activeTicketDetail.status === 'closed' ? 'Buka Lagi' : 'Tutup Tiket'}
                  </Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={{ padding: 16 }}
                keyboardShouldPersistTaps="handled"
              >
                <Card style={styles.sectionCard}>
                  <View style={styles.itemHeaderBetween}>
                    <Badge
                      label={String(activeTicketDetail.status || 'new').toUpperCase()}
                      color={activeTicketDetail.status === 'closed' ? '#64748b' : '#10b981'}
                    />
                    <Text style={styles.itemMeta}>
                      {formatDate(activeTicketDetail.created_at)}
                    </Text>
                  </View>
                  <Text style={[styles.itemTitle, { fontSize: 17, marginTop: 10 }]}>
                    {activeTicketDetail.title}
                  </Text>
                  <View style={[styles.detailMetaBox, { marginTop: 12, marginBottom: 0 }]}>
                    <View style={styles.detailMetaRow}>
                      <Text style={styles.detailMetaLabel}>Partner / Klien</Text>
                      <Text style={styles.detailMetaValue}>
                        {activeTicketDetail.client_name || 'Internal'}
                      </Text>
                    </View>
                    {activeTicketDetail.project_title ? (
                      <View style={styles.detailMetaRow}>
                        <Text style={styles.detailMetaLabel}>Project / Bagian</Text>
                        <Text style={styles.detailMetaValue}>
                          {activeTicketDetail.project_title}
                        </Text>
                      </View>
                    ) : null}
                    <View style={styles.detailMetaRow}>
                      <Text style={styles.detailMetaLabel}>Ditangani Oleh</Text>
                      <Text style={styles.detailMetaValue}>
                        {activeTicketDetail.assigned_to_name || 'Unassigned'}
                      </Text>
                    </View>
                  </View>
                </Card>

                <Text style={[styles.listTitle, { marginBottom: 10 }]}>
                  Percakapan & Balasan ({activeTicketDetail.comments?.length || 0})
                </Text>

                {(activeTicketDetail.comments || []).map((c: any) => (
                  <Card key={c.id} style={styles.itemCard}>
                    <View style={styles.itemHeaderBetween}>
                      <Text style={[styles.itemTitle, { fontSize: 13, color: primaryColor }]}>
                        {c.author_name}
                      </Text>
                      <Text style={styles.itemMeta}>{formatDate(c.created_at)}</Text>
                    </View>
                    <Text style={[styles.itemDesc, { marginTop: 6 }]}>{c.description}</Text>
                  </Card>
                ))}
              </ScrollView>

              <View style={styles.ticketReplyBar}>
                <TextInput
                  style={styles.ticketReplyInput}
                  placeholder="Tulis balasan tiket..."
                  value={ticketReplyText}
                  onChangeText={setTicketReplyText}
                  multiline
                />
                <TouchableOpacity
                  style={[styles.ticketSendBtn, { backgroundColor: primaryColor }]}
                  onPress={handleReplyTicket}
                  disabled={isReplyingTicket}
                >
                  {isReplyingTicket ? (
                    <ActivityIndicator size="small" color="#ffffff" />
                  ) : (
                    <Ionicons name="send" size={18} color="#ffffff" />
                  )}
                </TouchableOpacity>
              </View>
            </KeyboardAvoidingView>
          ) : null}
        </View>
      </Modal>

      {/* Tap / Long-Press Detail Popup Modal */}
      <Modal
        visible={Boolean(detailPopup)}
        transparent
        animationType="fade"
        onRequestClose={() => setDetailPopup(null)}
      >
        <TouchableOpacity
          style={[
            styles.modalOverlay,
            { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
          ]}
          activeOpacity={1}
          onPress={() => setDetailPopup(null)}
        >
          <TouchableOpacity activeOpacity={1} style={styles.modalBox} onPress={() => {}}>
            {detailPopup ? (
              <>
                <View style={[styles.itemHeaderBetween, { marginBottom: 10 }]}>
                  {detailPopup.badge ? (
                    <Badge
                      label={detailPopup.badge}
                      color={detailPopup.badgeColor || primaryColor}
                    />
                  ) : (
                    <View />
                  )}
                  <TouchableOpacity onPress={() => setDetailPopup(null)}>
                    <Ionicons name="close" size={22} color="#64748b" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.modalTitle}>{detailPopup.title}</Text>

                {detailPopup.description ? (
                  <Text style={[styles.itemDesc, { marginBottom: 14 }]}>
                    {detailPopup.description}
                  </Text>
                ) : null}

                {detailPopup.rows.length > 0 && (
                  <View style={styles.detailMetaBox}>
                    {detailPopup.rows.map((r, i) => (
                      <View key={i} style={styles.detailMetaRow}>
                        <Text style={styles.detailMetaLabel}>{r.label}</Text>
                        <Text style={styles.detailMetaValue}>{r.value}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.modalActions}>
                  {detailPopup.actionLabel && detailPopup.onAction && (
                    <TouchableOpacity
                      style={[styles.saveBtn, { backgroundColor: primaryColor }]}
                      onPress={() => {
                        const fn = detailPopup.onAction;
                        setDetailPopup(null);
                        fn?.();
                      }}
                    >
                      <Text style={styles.saveText}>{detailPopup.actionLabel}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    style={styles.cancelBtn}
                    onPress={() => setDetailPopup(null)}
                  >
                    <Text style={styles.cancelText}>Tutup</Text>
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
  tabWrap: {
    backgroundColor: '#ffffff',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
  },
  tabScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#f8fafc',
    gap: 6,
  },
  tabChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  loadingBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 16,
  },
  sectionCard: {
    padding: 16,
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  cardSub: {
    fontSize: 12,
    color: '#64748b',
    marginTop: 2,
  },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  serviceName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
  },
  serviceStatusText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  oauthBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  oauthBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  listTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  addLink: {
    fontSize: 13,
    fontWeight: '700',
  },
  itemCard: {
    padding: 14,
    marginBottom: 10,
  },
  itemTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  meetIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemHeaderBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
  },
  itemDesc: {
    fontSize: 13,
    color: '#475569',
    marginTop: 6,
    lineHeight: 18,
  },
  itemMeta: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
  },
  eventMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  todoInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    marginBottom: 8,
  },
  todoInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
    backgroundColor: '#f8fafc',
  },
  todoAddBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  todoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    gap: 10,
  },
  todoText: {
    fontSize: 13,
    color: '#1e293b',
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    padding: 20,
  },
  modalBox: {
    backgroundColor: '#ffffff',
    borderRadius: 18,
    padding: 20,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0f172a',
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
    marginBottom: 12,
    backgroundColor: '#f8fafc',
  },
  typeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    marginRight: 8,
  },
  typeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#475569',
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 4,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
  },
  cancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#475569',
  },
  saveBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  saveText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#ffffff',
  },
  redirectInfoBox: {
    marginTop: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: '#f8fafc',
    borderWidth: 1,
    borderColor: '#e2e8f0',
  },
  redirectInfoTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 4,
  },
  redirectInfoUri: {
    fontSize: 11,
    color: '#00628d',
    fontWeight: '600',
  },
  detailMetaBox: {
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 8,
    marginBottom: 16,
  },
  detailMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  detailMetaLabel: {
    fontSize: 12,
    color: '#64748b',
    fontWeight: '600',
  },
  detailMetaValue: {
    fontSize: 12,
    color: '#0f172a',
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  ticketFilterRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  ticketDetailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0',
    gap: 10,
  },
  ticketBackBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ticketHeaderTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0f172a',
  },
  ticketHeaderSub: {
    fontSize: 11,
    color: '#64748b',
    fontWeight: '600',
  },
  ticketStatusBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  ticketStatusBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  ticketReplyBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#ffffff',
    borderTopWidth: 1,
    borderTopColor: '#e2e8f0',
    gap: 8,
  },
  ticketReplyInput: {
    flex: 1,
    maxHeight: 96,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 14,
    backgroundColor: '#f8fafc',
    color: '#0f172a',
  },
  ticketSendBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
