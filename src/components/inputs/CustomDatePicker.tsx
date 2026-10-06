import React, { useMemo, useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Platform,
  ScrollView,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";

export interface CustomDatePickerProps {
  label?: string;
  value: string; // YYYY-MM-DD
  onChange: (date: string) => void;
  error?: string;
  style?: any;
  placeholder?: string;

  /**
   * Optional lower/upper date limits.
   * Example:
   * minimumDate={new Date()}
   * maximumDate={new Date()}
   */
  minimumDate?: Date;
  maximumDate?: Date;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function normalizeDate(date: Date): Date {
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    0,
    0,
    0,
    0,
  );
}

function isBeforeDay(a: Date, b: Date): boolean {
  return normalizeDate(a).getTime() < normalizeDate(b).getTime();
}

function isAfterDay(a: Date, b: Date): boolean {
  return normalizeDate(a).getTime() > normalizeDate(b).getTime();
}

function isSameDay(a: Date, b: Date): boolean {
  return normalizeDate(a).getTime() === normalizeDate(b).getTime();
}

function getDaysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

function toDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

function parseDate(value: string): Date | null {
  if (!value) {
    return null;
  }

  const parts = value.split("-");

  if (parts.length !== 3) {
    return null;
  }

  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day)
  ) {
    return null;
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return normalizeDate(date);
}

export default function CustomDatePicker({
  label,
  value,
  onChange,
  error,
  style,
  placeholder = "YYYY-MM-DD",
  minimumDate,
  maximumDate,
}: CustomDatePickerProps) {
  const [showModal, setShowModal] = useState(false);
  const [showNative, setShowNative] = useState(false);

  const normalizedMinimumDate = useMemo(
    () => (minimumDate ? normalizeDate(minimumDate) : undefined),
    [minimumDate],
  );

  const normalizedMaximumDate = useMemo(
    () => (maximumDate ? normalizeDate(maximumDate) : undefined),
    [maximumDate],
  );

  const today = useMemo(() => normalizeDate(new Date()), []);

  const parsed = useMemo(() => {
    const parsedValue = parseDate(value);

    if (parsedValue) {
      return {
        year: parsedValue.getFullYear(),
        month: parsedValue.getMonth(),
        day: parsedValue.getDate(),
      };
    }

    let fallback = today;

    if (
      normalizedMinimumDate &&
      isBeforeDay(fallback, normalizedMinimumDate)
    ) {
      fallback = normalizedMinimumDate;
    }

    if (
      normalizedMaximumDate &&
      isAfterDay(fallback, normalizedMaximumDate)
    ) {
      fallback = normalizedMaximumDate;
    }

    return {
      year: fallback.getFullYear(),
      month: fallback.getMonth(),
      day: fallback.getDate(),
    };
  }, [value, today, normalizedMinimumDate, normalizedMaximumDate]);

  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const [selectedDay, setSelectedDay] = useState(parsed.day);

  const openModal = useCallback(() => {
    setViewYear(parsed.year);
    setViewMonth(parsed.month);
    setSelectedDay(parsed.day);
    setShowModal(true);
  }, [parsed]);

  const selectedDate = useMemo(
    () => new Date(viewYear, viewMonth, selectedDay),
    [viewYear, viewMonth, selectedDay],
  );

  const isDateAllowed = useCallback(
    (date: Date) => {
      const normalized = normalizeDate(date);

      if (
        normalizedMinimumDate &&
        isBeforeDay(normalized, normalizedMinimumDate)
      ) {
        return false;
      }

      if (
        normalizedMaximumDate &&
        isAfterDay(normalized, normalizedMaximumDate)
      ) {
        return false;
      }

      return true;
    },
    [normalizedMinimumDate, normalizedMaximumDate],
  );

  const canNavigateToMonth = useCallback(
    (year: number, month: number) => {
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);

      if (
        normalizedMaximumDate &&
        isBeforeDay(normalizedMaximumDate, firstDay)
      ) {
        return false;
      }

      if (
        normalizedMinimumDate &&
        isAfterDay(normalizedMinimumDate, lastDay)
      ) {
        return false;
      }

      return true;
    },
    [normalizedMinimumDate, normalizedMaximumDate],
  );

  const [showYearPicker, setShowYearPicker] = useState(false);

  const yearsList = useMemo(() => {
    const currentYr = new Date().getFullYear();
    const startYr = normalizedMinimumDate ? normalizedMinimumDate.getFullYear() : 1930;
    const endYr = normalizedMaximumDate ? normalizedMaximumDate.getFullYear() : currentYr + 10;
    const list: number[] = [];
    for (let y = endYr; y >= startYr; y--) {
      list.push(y);
    }
    return list;
  }, [normalizedMinimumDate, normalizedMaximumDate]);

  const prevMonth = () => {
    const nextYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    const nextMonth = viewMonth === 0 ? 11 : viewMonth - 1;

    if (canNavigateToMonth(nextYear, nextMonth)) {
      setViewYear(nextYear);
      setViewMonth(nextMonth);
    }
  };

  const nextMonth = () => {
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;

    if (canNavigateToMonth(nextYear, nextMonth)) {
      setViewYear(nextYear);
      setViewMonth(nextMonth);
    }
  };

  const handleSelect = () => {
    if (!isDateAllowed(selectedDate)) {
      return;
    }

    onChange(toDateString(selectedDate));
    setShowModal(false);
  };

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);

  const calendarCells: (number | null)[] = [];

  for (let i = 0; i < firstDay; i++) {
    calendarCells.push(null);
  }

  for (let d = 1; d <= daysInMonth; d++) {
    calendarCells.push(d);
  }

  while (calendarCells.length % 7 !== 0) {
    calendarCells.push(null);
  }

  const displayValue = value
    ? (() => {
        const parsedValue = parseDate(value);

        if (!parsedValue) {
          return value;
        }

        return `${MONTHS[parsedValue.getMonth()].slice(0, 3)} ${parsedValue.getDate()}, ${parsedValue.getFullYear()}`;
      })()
    : "";

  const isToday = (day: number) =>
    day === today.getDate() &&
    viewMonth === today.getMonth() &&
    viewYear === today.getFullYear();

  const parsedDate = useMemo(() => {
    const parsedValue = parseDate(value);

    if (parsedValue && isDateAllowed(parsedValue)) {
      return parsedValue;
    }

    if (normalizedMinimumDate) {
      return normalizedMinimumDate;
    }

    if (normalizedMaximumDate) {
      return normalizedMaximumDate;
    }

    return today;
  }, [
    value,
    isDateAllowed,
    normalizedMinimumDate,
    normalizedMaximumDate,
    today,
  ]);

  const handleNativeChange = (event: any, selected?: Date) => {
    setShowNative(false);

    if (!selected) {
      return;
    }

    const normalized = normalizeDate(selected);

    if (!isDateAllowed(normalized)) {
      return;
    }

    onChange(toDateString(normalized));
  };

  if (Platform.OS !== "web") {
    return (
      <View style={[styles.container, style]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setShowNative(true)}
          style={[
            styles.trigger,
            error ? styles.triggerError : undefined,
          ]}
        >
          <Ionicons
            name="calendar-outline"
            size={18}
            color="#0F766E"
            style={styles.triggerIcon}
          />

          <Text
            style={[
              styles.triggerText,
              !value ? styles.placeholderText : undefined,
            ]}
            numberOfLines={1}
          >
            {displayValue || placeholder}
          </Text>

          <Ionicons
            name="chevron-down"
            size={16}
            color="#64748B"
          />
        </TouchableOpacity>

        {showNative && (
          <DateTimePicker
            value={parsedDate}
            mode="date"
            display="default"
            minimumDate={normalizedMinimumDate}
            maximumDate={normalizedMaximumDate}
            onChange={handleNativeChange}
          />
        )}

        {error ? (
          <Text style={styles.errorText}>{error}</Text>
        ) : null}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <TouchableOpacity
        activeOpacity={0.8}
        onPress={openModal}
        style={[
          styles.trigger,
          error ? styles.triggerError : undefined,
        ]}
      >
        <Ionicons
          name="calendar-outline"
          size={18}
          color="#0F766E"
          style={styles.triggerIcon}
        />

        <Text
          style={[
            styles.triggerText,
            !value ? styles.placeholderText : undefined,
          ]}
          numberOfLines={1}
        >
          {displayValue || placeholder}
        </Text>

        <Ionicons
          name="chevron-down"
          size={16}
          color="#64748B"
        />
      </TouchableOpacity>

      {error ? (
        <Text style={styles.errorText}>{error}</Text>
      ) : null}

      <Modal
        visible={showModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowModal(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                <Ionicons
                  name="calendar-outline"
                  size={20}
                  color="#334155"
                />

                <Text style={styles.modalTitle}>
                  Select Date
                </Text>
              </View>

              <Text style={styles.calendarEmoji}>📅</Text>
            </View>

            <View style={styles.monthNav}>
              <TouchableOpacity
                onPress={prevMonth}
                style={styles.navArrow}
                disabled={
                  showYearPicker ||
                  !canNavigateToMonth(
                    viewMonth === 0 ? viewYear - 1 : viewYear,
                    viewMonth === 0 ? 11 : viewMonth - 1,
                  )
                }
              >
                <Ionicons
                  name="chevron-back"
                  size={18}
                  color="#0F766E"
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowYearPicker(!showYearPicker)}
                style={styles.monthLabelBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.monthLabel}>
                  {MONTHS[viewMonth]} {viewYear}
                </Text>
                <Ionicons
                  name={showYearPicker ? "chevron-up" : "chevron-down"}
                  size={16}
                  color="#0F766E"
                />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={nextMonth}
                style={styles.navArrow}
                disabled={
                  showYearPicker ||
                  !canNavigateToMonth(
                    viewMonth === 11 ? viewYear + 1 : viewYear,
                    viewMonth === 11 ? 0 : viewMonth + 1,
                  )
                }
              >
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color="#0F766E"
                />
              </TouchableOpacity>
            </View>

            {showYearPicker ? (
              <ScrollView style={styles.yearPickerGrid} showsVerticalScrollIndicator={true}>
                <View style={styles.yearGridInner}>
                  {yearsList.map((y) => (
                    <TouchableOpacity
                      key={y}
                      style={[
                        styles.yearCell,
                        y === viewYear && styles.yearCellSelected,
                      ]}
                      onPress={() => {
                        setViewYear(y);
                        setShowYearPicker(false);
                      }}
                    >
                      <Text
                        style={[
                          styles.yearCellText,
                          y === viewYear && styles.yearCellTextSelected,
                        ]}
                      >
                        {y}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
            ) : (
              <>
                <View style={styles.dayHeaderRow}>
                  {DAYS.map((day) => (
                    <View
                      key={day}
                      style={styles.dayHeaderCell}
                    >
                      <Text style={styles.dayHeaderText}>
                        {day}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={styles.calendarGrid}>
                  {calendarCells.map((day, index) => {
                    if (day === null) {
                      return (
                        <View
                          key={`empty-${index}`}
                          style={styles.dayCell}
                        />
                      );
                    }

                    const cellDate = new Date(
                      viewYear,
                      viewMonth,
                      day,
                    );

                    const allowed = isDateAllowed(cellDate);
                    const selected = isSameDay(
                      cellDate,
                      selectedDate,
                    );
                    const todayCell = isToday(day);

                    return (
                      <TouchableOpacity
                        key={`${viewYear}-${viewMonth}-${day}`}
                        style={[
                          styles.dayCell,
                          selected && styles.dayCellSelected,
                          todayCell &&
                            !selected &&
                            allowed &&
                            styles.dayCellToday,
                          !allowed && styles.dayCellDisabled,
                        ]}
                        onPress={() => {
                          if (allowed) {
                            setSelectedDay(day);
                          }
                        }}
                        disabled={!allowed}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.dayCellText,
                            selected &&
                              styles.dayCellTextSelected,
                            todayCell &&
                              !selected &&
                              allowed &&
                              styles.dayCellTextToday,
                            !allowed &&
                              styles.dayCellTextDisabled,
                          ]}
                        >
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}

            <TouchableOpacity
              style={[
                styles.selectBtn,
                !isDateAllowed(selectedDate) &&
                  styles.selectBtnDisabled,
              ]}
              onPress={handleSelect}
              disabled={!isDateAllowed(selectedDate)}
              activeOpacity={0.85}
            >
              <Text style={styles.selectBtnText}>
                Select Date
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setShowModal(false)}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelBtnText}>
                Cancel
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
    width: "100%",
  },

  label: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
    marginBottom: 6,
  },

  trigger: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
    minWidth: 0,
  },

  triggerIcon: {
    marginRight: 8,
  },

  triggerText: {
    flex: 1,
    minWidth: 0,
    fontSize: 15,
    color: "#0F172A",
    fontWeight: "500",
  },

  placeholderText: {
    color: "#94A3B8",
  },

  triggerError: {
    borderColor: "#EF4444",
  },

  errorText: {
    fontSize: 12,
    color: "#EF4444",
    marginTop: 4,
  },

  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },

  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 18,
    width: "100%",
    maxWidth: 360,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 16,
    },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },

  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },

  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },

  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },

  calendarEmoji: {
    fontSize: 18,
  },

  monthNav: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#F1F5F9",
    borderRadius: 12,
    paddingHorizontal: 6,
    paddingVertical: 8,
    marginBottom: 12,
  },

  navArrow: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },

  monthLabelBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(15, 118, 110, 0.08)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },

  monthLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },

  yearPickerGrid: {
    maxHeight: 210,
    marginVertical: 8,
  },

  yearGridInner: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    justifyContent: "center",
  },

  yearCell: {
    width: "28%",
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
  },

  yearCellSelected: {
    backgroundColor: "#0F766E",
  },

  yearCellText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#334155",
  },

  yearCellTextSelected: {
    color: "#FFFFFF",
  },

  dayHeaderRow: {
    flexDirection: "row",
    marginBottom: 4,
  },

  dayHeaderCell: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 6,
  },

  dayHeaderText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#94A3B8",
    textTransform: "uppercase",
  },

  calendarGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },

  dayCell: {
    width: `${100 / 7}%` as any,
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 10,
  },

  dayCellSelected: {
    backgroundColor: "#0F766E",
    borderRadius: 12,
  },

  dayCellToday: {
    borderWidth: 1.5,
    borderColor: "#0F766E",
    borderRadius: 12,
  },

  dayCellDisabled: {
    opacity: 0.3,
  },

  dayCellText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#334155",
  },

  dayCellTextSelected: {
    color: "#FFFFFF",
    fontWeight: "800",
  },

  dayCellTextToday: {
    color: "#0F766E",
    fontWeight: "800",
  },

  dayCellTextDisabled: {
    color: "#CBD5E1",
  },

  selectBtn: {
    backgroundColor: "#0F766E",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 14,
  },

  selectBtnDisabled: {
    opacity: 0.45,
  },

  selectBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  cancelBtn: {
    alignItems: "center",
    paddingVertical: 10,
    marginTop: 4,
  },

  cancelBtnText: {
    color: "#64748B",
    fontSize: 14,
    fontWeight: "600",
  },
});