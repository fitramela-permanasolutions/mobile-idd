import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  StyleSheet,
  Keyboard,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { usePlatformStore } from '../store/usePlatformStore';

interface MiniCalendarPickerProps {
  label: string;
  value: string; // YYYY-MM-DD
  onChange: (dateStr: string) => void;
  placeholder?: string;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_LABELS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

function parseDateValue(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    if (!isNaN(dt.getTime())) return dt;
  }
  return new Date();
}

function formatDisplayDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value || 'Pilih tanggal';
  const [y, m, d] = value.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1]?.slice(0, 3) || m} ${y}`;
}

export const MiniCalendarPicker: React.FC<MiniCalendarPickerProps> = React.memo(
  ({ label, value, onChange, placeholder = 'Pilih tanggal' }) => {
    const insets = useSafeAreaInsets();
    const primaryColor = usePlatformStore((s) => s.settings.primary_color) || '#00628d';

    const initialDate = parseDateValue(value);
    const [visible, setVisible] = useState(false);
    const [viewYear, setViewYear] = useState(initialDate.getFullYear());
    const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

    const openPicker = () => {
      Keyboard.dismiss();
      const dt = parseDateValue(value);
      setViewYear(dt.getFullYear());
      setViewMonth(dt.getMonth());
      setVisible(true);
    };

    const goPrevMonth = () => {
      if (viewMonth === 0) {
        setViewMonth(11);
        setViewYear((y) => y - 1);
      } else {
        setViewMonth((m) => m - 1);
      }
    };

    const goNextMonth = () => {
      if (viewMonth === 11) {
        setViewMonth(0);
        setViewYear((y) => y + 1);
      } else {
        setViewMonth((m) => m + 1);
      }
    };

    const calendarCells = useMemo(() => {
      const firstDayWeekday = new Date(viewYear, viewMonth, 1).getDay();
      const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
      const cells: Array<{ day: number | null; dateStr: string | null }> = [];

      for (let i = 0; i < firstDayWeekday; i++) {
        cells.push({ day: null, dateStr: null });
      }
      for (let d = 1; d <= daysInMonth; d++) {
        cells.push({
          day: d,
          dateStr: `${viewYear}-${pad2(viewMonth + 1)}-${pad2(d)}`,
        });
      }
      while (cells.length % 7 !== 0) {
        cells.push({ day: null, dateStr: null });
      }
      return cells;
    }, [viewYear, viewMonth]);

    const todayStr = useMemo(() => {
      const now = new Date();
      return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
    }, []);

    const handleSelectDate = (dateStr: string) => {
      onChange(dateStr);
      setVisible(false);
    };

    return (
      <View style={styles.wrapper}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <TouchableOpacity
          style={styles.triggerBtn}
          activeOpacity={0.75}
          onPress={openPicker}
        >
          <Ionicons name="calendar-outline" size={18} color={primaryColor} />
          <Text style={[styles.triggerText, !value && styles.placeholderText]}>
            {value ? `${formatDisplayDate(value)} (${value})` : placeholder}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#64748b" />
        </TouchableOpacity>

        <Modal
          visible={visible}
          transparent
          animationType="fade"
          onRequestClose={() => setVisible(false)}
        >
          <TouchableOpacity
            style={[
              styles.modalOverlay,
              { paddingTop: Math.max(insets.top, 20), paddingBottom: Math.max(insets.bottom, 20) },
            ]}
            activeOpacity={1}
            onPress={() => setVisible(false)}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={styles.calendarCard}
              onPress={() => {}}
            >
              {/* Month & Year Header */}
              <View style={styles.calHeader}>
                <TouchableOpacity style={styles.navBtn} onPress={goPrevMonth}>
                  <Ionicons name="chevron-back" size={20} color="#0f172a" />
                </TouchableOpacity>
                <Text style={styles.calMonthTitle}>
                  {MONTH_NAMES[viewMonth]} {viewYear}
                </Text>
                <TouchableOpacity style={styles.navBtn} onPress={goNextMonth}>
                  <Ionicons name="chevron-forward" size={20} color="#0f172a" />
                </TouchableOpacity>
              </View>

              {/* Weekday Labels */}
              <View style={styles.weekRow}>
                {DAY_LABELS.map((day) => (
                  <Text key={day} style={styles.weekLabel}>
                    {day}
                  </Text>
                ))}
              </View>

              {/* Days Grid */}
              <View style={styles.daysGrid}>
                {calendarCells.map((cell, idx) => {
                  if (!cell.day || !cell.dateStr) {
                    return <View key={`empty-${idx}`} style={styles.dayCell} />;
                  }
                  const isSelected = cell.dateStr === value;
                  const isToday = cell.dateStr === todayStr;

                  return (
                    <TouchableOpacity
                      key={cell.dateStr}
                      style={[
                        styles.dayCell,
                        isToday && !isSelected && { borderWidth: 1.5, borderColor: primaryColor },
                        isSelected && { backgroundColor: primaryColor },
                      ]}
                      onPress={() => handleSelectDate(cell.dateStr!)}
                    >
                      <Text
                        style={[
                          styles.dayText,
                          isToday && !isSelected && { color: primaryColor, fontWeight: '800' },
                          isSelected && { color: '#ffffff', fontWeight: '800' },
                        ]}
                      >
                        {cell.day}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Quick Footer Actions */}
              <View style={styles.calFooter}>
                <TouchableOpacity
                  style={styles.todayBtn}
                  onPress={() => handleSelectDate(todayStr)}
                >
                  <Text style={[styles.todayBtnText, { color: primaryColor }]}>Hari Ini</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.closeBtn}
                  onPress={() => setVisible(false)}
                >
                  <Text style={styles.closeBtnText}>Tutup</Text>
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </Modal>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    backgroundColor: '#f8fafc',
    gap: 8,
  },
  triggerText: {
    flex: 1,
    fontSize: 14,
    color: '#0f172a',
    fontWeight: '600',
  },
  placeholderText: {
    color: '#94a3b8',
    fontWeight: '400',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  calendarCard: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 18,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.2,
    shadowRadius: 20,
    elevation: 8,
  },
  calHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#f1f5f9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  calMonthTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0f172a',
  },
  weekRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekLabel: {
    width: `${100 / 7}%`,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
    color: '#64748b',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    marginVertical: 2,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1e293b',
  },
  calFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
  },
  todayBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#f1f5f9',
  },
  todayBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
  closeBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#e2e8f0',
  },
  closeBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
  },
});
