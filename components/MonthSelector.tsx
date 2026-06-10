import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
    Modal,
    Pressable,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

export type MonthYear = { month: number; year: number }; // month: 0-11

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const FULL_MONTHS = [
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

export function monthLabel(m: MonthYear) {
  return `${FULL_MONTHS[m.month]} ${m.year}`;
}

export function monthRange(m: MonthYear): { start: Date; end: Date } {
  const start = new Date(m.year, m.month, 1, 0, 0, 0, 0);
  const end = new Date(m.year, m.month + 1, 0, 23, 59, 59, 999);
  return { start, end };
}

export function currentMonth(): MonthYear {
  const d = new Date();
  return { month: d.getMonth(), year: d.getFullYear() };
}

type Props = {
  value: MonthYear;
  onChange: (m: MonthYear) => void;
  accentColor?: string;
};

export default function MonthSelector({
  value,
  onChange,
  accentColor = "#10b981",
}: Props) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(value.year);

  const thisYear = new Date().getFullYear();

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, { borderColor: accentColor }]}
        onPress={() => {
          setViewYear(value.year);
          setOpen(true);
        }}
      >
        <Ionicons name="calendar" size={15} color={accentColor} />
        <Text style={[styles.triggerText, { color: accentColor }]}>
          {monthLabel(value)}
        </Text>
        <Ionicons name="chevron-down" size={13} color={accentColor} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            {/* Year row */}
            <View style={styles.yearRow}>
              <TouchableOpacity
                onPress={() => setViewYear((y) => y - 1)}
                disabled={viewYear <= 2023}
                style={styles.yearBtn}
              >
                <Ionicons
                  name="chevron-back"
                  size={18}
                  color={viewYear <= 2023 ? "#d1d5db" : "#374151"}
                />
              </TouchableOpacity>
              <Text style={styles.yearText}>{viewYear}</Text>
              <TouchableOpacity
                onPress={() => setViewYear((y) => y + 1)}
                disabled={viewYear >= thisYear}
                style={styles.yearBtn}
              >
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={viewYear >= thisYear ? "#d1d5db" : "#374151"}
                />
              </TouchableOpacity>
            </View>

            {/* Month grid */}
            <View style={styles.grid}>
              {MONTHS.map((label, idx) => {
                const isActive = value.month === idx && value.year === viewYear;
                const isFuture =
                  viewYear === thisYear && idx > new Date().getMonth();
                return (
                  <TouchableOpacity
                    key={label}
                    disabled={isFuture}
                    style={[
                      styles.monthBtn,
                      isActive && { backgroundColor: accentColor },
                      isFuture && { opacity: 0.3 },
                    ]}
                    onPress={() => {
                      onChange({ month: idx, year: viewYear });
                      setOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.monthText,
                        isActive && {
                          color: "#fff",
                          fontFamily: "outfit-bold",
                        },
                      ]}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1.5,
    backgroundColor: "#fff",
  },
  triggerText: { fontSize: 13, fontFamily: "outfit-bold" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.35)",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  sheet: { backgroundColor: "#fff", borderRadius: 20, padding: 20 },
  yearRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  yearBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  yearText: { fontSize: 18, fontFamily: "outfit-bold", color: "#1f2937" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  monthBtn: {
    width: "22%",
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  monthText: { fontSize: 14, fontFamily: "outfit-medium", color: "#374151" },
});
