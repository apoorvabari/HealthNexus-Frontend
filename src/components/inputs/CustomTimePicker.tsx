import React, { useState, useMemo, useCallback } from "react";
import {
  View, Text, StyleSheet, TouchableOpacity, Modal, Platform, ScrollView,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Ionicons } from "@expo/vector-icons";

export interface CustomTimePickerProps {
  label?: string;
  value: string; // HH:mm (24h)
  onChange: (time: string) => void;
  error?: string;
  style?: any;
  placeholder?: string;
}

// ─── Clock Face Component ───
function ClockFace({ hour12, minute }: { hour12: number; minute: number }) {
  const size = 180;
  const center = size / 2;
  const hourAngle = ((hour12 % 12) + minute / 60) * 30 - 90;
  const minuteAngle = minute * 6 - 90;

  const hourRad = (hourAngle * Math.PI) / 180;
  const minRad = (minuteAngle * Math.PI) / 180;

  const hourLen = 38;
  const minLen = 55;

  const hourX = center + hourLen * Math.cos(hourRad);
  const hourY = center + hourLen * Math.sin(hourRad);
  const minX = center + minLen * Math.cos(minRad);
  const minY = center + minLen * Math.sin(minRad);

  // Hour markers
  const markers = [];
  for (let i = 1; i <= 12; i++) {
    const angle = (i * 30 - 90) * (Math.PI / 180);
    const r = 68;
    const x = center + r * Math.cos(angle);
    const y = center + r * Math.sin(angle);
    markers.push({ num: i, x, y });
  }

  // Tick marks
  const ticks = [];
  for (let i = 0; i < 60; i++) {
    const angle = (i * 6 - 90) * (Math.PI / 180);
    const isHourTick = i % 5 === 0;
    const outerR = 78;
    const innerR = isHourTick ? 72 : 74;
    ticks.push({
      x1: center + innerR * Math.cos(angle),
      y1: center + innerR * Math.sin(angle),
      x2: center + outerR * Math.cos(angle),
      y2: center + outerR * Math.sin(angle),
      isHour: isHourTick,
    });
  }

  return (
    <View style={clockStyles.container}>
      {/* Outer ring */}
      <View style={[clockStyles.outerRing, { width: size, height: size, borderRadius: size / 2 }]}>
        {/* Inner face */}
        <View style={[clockStyles.face, { width: size - 8, height: size - 8, borderRadius: (size - 8) / 2 }]}>

          {/* Hour numbers */}
          {markers.map(m => (
            <Text
              key={m.num}
              style={[
                clockStyles.hourNumber,
                {
                  position: "absolute",
                  left: m.x - 8,
                  top: m.y - 8,
                  width: 16,
                  height: 16,
                  textAlign: "center",
                  lineHeight: 16,
                },
              ]}
            >
              {m.num}
            </Text>
          ))}

          {/* Center dot */}
          <View style={[clockStyles.centerDot, { left: center - 5, top: center - 5 }]} />

          {/* Hour hand */}
          <View
            style={[
              clockStyles.hourHand,
              {
                left: center,
                top: center,
                width: hourLen,
                height: 3.5,
                transformOrigin: "0% 50%",
                transform: [{ rotate: `${hourAngle + 90}deg` }],
              } as any,
            ]}
          />

          {/* Minute hand */}
          <View
            style={[
              clockStyles.minuteHand,
              {
                left: center,
                top: center,
                width: minLen,
                height: 2.5,
                transformOrigin: "0% 50%",
                transform: [{ rotate: `${minuteAngle + 90}deg` }],
              } as any,
            ]}
          />
        </View>
      </View>
    </View>
  );
}

const clockStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
    marginVertical: 16,
  },
  outerRing: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E2E8F0",
    borderWidth: 2,
    borderColor: "#CBD5E1",
  },
  face: {
    backgroundColor: "#FFFFFF",
    position: "relative",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  hourNumber: {
    fontSize: 12,
    fontWeight: "700",
    color: "#334155",
  },
  centerDot: {
    position: "absolute",
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#0F172A",
    zIndex: 10,
  },
  hourHand: {
    position: "absolute",
    backgroundColor: "#0F172A",
    borderRadius: 2,
    zIndex: 5,
  },
  minuteHand: {
    position: "absolute",
    backgroundColor: "#475569",
    borderRadius: 2,
    zIndex: 4,
  },
});

// ─── Scroll Selector Component ───
function ScrollSelector({
  items, selected, onSelect, width = 56,
}: { items: string[]; selected: string; onSelect: (v: string) => void; width?: number }) {
  return (
    <View style={[selectorStyles.container, { width }]}>
      <TouchableOpacity
        style={selectorStyles.arrowBtn}
        onPress={() => {
          const idx = items.indexOf(selected);
          if (idx > 0) onSelect(items[idx - 1]);
          else onSelect(items[items.length - 1]);
        }}
      >
        <Ionicons name="chevron-up" size={16} color="#0F766E" />
      </TouchableOpacity>

      <View style={selectorStyles.valueBox}>
        <Text style={selectorStyles.valueText}>{selected}</Text>
      </View>

      <TouchableOpacity
        style={selectorStyles.arrowBtn}
        onPress={() => {
          const idx = items.indexOf(selected);
          if (idx < items.length - 1) onSelect(items[idx + 1]);
          else onSelect(items[0]);
        }}
      >
        <Ionicons name="chevron-down" size={16} color="#0F766E" />
      </TouchableOpacity>
    </View>
  );
}

const selectorStyles = StyleSheet.create({
  container: {
    alignItems: "center",
    gap: 4,
  },
  arrowBtn: {
    width: 36,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
  },
  valueBox: {
    backgroundColor: "#0F172A",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minWidth: 48,
    alignItems: "center",
  },
  valueText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800",
  },
});

// ─── HOURS / MINUTES / PERIOD arrays ───
const HOURS = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, "0"));
const PERIODS = ["AM", "PM"];

export default function CustomTimePicker({
  label, value, onChange, error, style, placeholder = "HH:mm",
}: CustomTimePickerProps) {
  const [showModal, setShowModal] = useState(false);
  const [showNative, setShowNative] = useState(false);

  // Parse 24h HH:mm into 12h components
  const parsed = useMemo(() => {
    let h24 = 0, m = 0;
    if (value && value.includes(":")) {
      const parts = value.split(":");
      h24 = parseInt(parts[0], 10) || 0;
      m = parseInt(parts[1], 10) || 0;
    }
    const period = h24 >= 12 ? "PM" : "AM";
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return {
      hour12: String(h12).padStart(2, "0"),
      minute: String(m).padStart(2, "0"),
      period,
    };
  }, [value]);

  const [selHour, setSelHour] = useState(parsed.hour12);
  const [selMinute, setSelMinute] = useState(parsed.minute);
  const [selPeriod, setSelPeriod] = useState(parsed.period);

  const openModal = useCallback(() => {
    setSelHour(parsed.hour12);
    setSelMinute(parsed.minute);
    setSelPeriod(parsed.period);
    setShowModal(true);
  }, [parsed]);

  const handleSetTime = () => {
    let h24 = parseInt(selHour, 10);
    if (selPeriod === "AM" && h24 === 12) h24 = 0;
    else if (selPeriod === "PM" && h24 !== 12) h24 += 12;
    const hh = String(h24).padStart(2, "0");
    onChange(`${hh}:${selMinute}`);
    setShowModal(false);
  };

  // Display value
  const displayValue = value
    ? (() => {
        const p = parsed;
        return `${p.hour12}:${p.minute} ${p.period}`;
      })()
    : "";

  // Numeric for clock
  const clockH = parseInt(selHour, 10);
  const clockM = parseInt(selMinute, 10);

  // Native picker (mobile)
  const parsedDate = useMemo(() => {
    const d = new Date();
    if (value && value.includes(":")) {
      const parts = value.split(":");
      d.setHours(parseInt(parts[0], 10) || 0);
      d.setMinutes(parseInt(parts[1], 10) || 0);
      d.setSeconds(0);
    }
    return d;
  }, [value]);

  const handleNativeChange = (event: any, selectedDate?: Date) => {
    setShowNative(false);
    if (selectedDate) {
      const h = String(selectedDate.getHours()).padStart(2, "0");
      const m = String(selectedDate.getMinutes()).padStart(2, "0");
      onChange(`${h}:${m}`);
    }
  };

  // ─── MOBILE ───
  if (Platform.OS !== "web") {
    return (
      <View style={[styles.container, style]}>
        {label ? <Text style={styles.label}>{label}</Text> : null}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setShowNative(true)}
          style={[styles.trigger, error ? styles.triggerError : null]}
        >
          <Ionicons name="time-outline" size={18} color="#0F766E" style={{ marginRight: 8 }} />
          <Text style={[styles.triggerText, !value && { color: "#94A3B8" }]}>
            {displayValue || placeholder}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#64748B" />
        </TouchableOpacity>
        {showNative && (
          <DateTimePicker
            value={parsedDate}
            mode="time"
            display="default"
            onChange={handleNativeChange}
          />
        )}
        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </View>
    );
  }

  // ─── WEB (custom modal) ───
  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      {/* Trigger */}
      <TouchableOpacity
        activeOpacity={0.8}
        onPress={openModal}
        style={[styles.trigger, error ? styles.triggerError : null]}
      >
        <Ionicons name="time-outline" size={18} color="#0F766E" style={{ marginRight: 8 }} />
        <Text style={[styles.triggerText, !value && { color: "#94A3B8" }]}>
          {displayValue || placeholder}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#64748B" />
      </TouchableOpacity>

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Time Modal */}
      <Modal visible={showModal} transparent animationType="fade" onRequestClose={() => setShowModal(false)}>
        <View style={styles.overlay}>
          <View style={styles.modalCard}>

            {/* Header */}
            <Text style={styles.modalTitle}>Set Time</Text>

            {/* Clock face */}
            <ClockFace hour12={clockH} minute={clockM} />

            {/* Selectors row */}
            <View style={styles.selectorRow}>
              <ScrollSelector items={HOURS} selected={selHour} onSelect={setSelHour} />
              <Text style={styles.selectorColon}>:</Text>
              <ScrollSelector items={MINUTES} selected={selMinute} onSelect={setSelMinute} />
              <ScrollSelector items={PERIODS} selected={selPeriod} onSelect={setSelPeriod} width={52} />
            </View>

            {/* Action buttons */}
            <TouchableOpacity style={styles.setBtn} onPress={handleSetTime} activeOpacity={0.85}>
              <Text style={styles.setBtnText}>Set Time</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setShowModal(false)} style={styles.cancelBtn}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 16, width: "100%" },
  label: { fontSize: 14, fontWeight: "600", color: "#334155", marginBottom: 6 },

  // ─── Trigger ───
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 50,
  },
  triggerText: { flex: 1, fontSize: 15, color: "#0F172A", fontWeight: "500" },
  triggerError: { borderColor: "#EF4444" },
  errorText: { fontSize: 12, color: "#F87171", marginTop: 4 },

  // ─── Modal ───
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 16 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.3,
    alignSelf: "flex-start",
  },

  // ─── Selector row ───
  selectorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
    marginBottom: 8,
  },
  selectorColon: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    marginHorizontal: -2,
  },

  // ─── Action buttons ───
  setBtn: {
    backgroundColor: "#0F766E",
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 40,
    alignItems: "center",
    marginTop: 14,
    width: "100%",
    shadowColor: "#0F766E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 4,
  },
  setBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 0.3,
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
