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

export type DateRange = {
  label: string;
  start: Date;
  end: Date;
};

function startOfDay(d: Date) {
  const r = new Date(d);
  r.setHours(0, 0, 0, 0);
  return r;
}
function endOfDay(d: Date) {
  const r = new Date(d);
  r.setHours(23, 59, 59, 999);
  return r;
}

export function getPresets(): DateRange[] {
  const now = new Date();
  const today = startOfDay(now);

  const startOfWeek = new Date(today);
  startOfWeek.setDate(today.getDate() - today.getDay() + 1); // Mon

  const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const startOfLastMonth = new Date(
    today.getFullYear(),
    today.getMonth() - 1,
    1,
  );
  const endOfLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);

  const startOf3Months = new Date(today.getFullYear(), today.getMonth() - 2, 1);
  const startOfYear = new Date(today.getFullYear(), 0, 1);

  return [
    { label: "Today", start: today, end: endOfDay(now) },
    { label: "This week", start: startOfWeek, end: endOfDay(now) },
    { label: "This month", start: startOfMonth, end: endOfDay(now) },
    {
      label: "Last month",
      start: startOfLastMonth,
      end: endOfDay(endOfLastMonth),
    },
    { label: "Last 3 months", start: startOf3Months, end: endOfDay(now) },
    { label: "This year", start: startOfYear, end: endOfDay(now) },
    { label: "All time", start: new Date(2020, 0, 1), end: endOfDay(now) },
  ];
}

type Props = {
  selected: DateRange;
  onChange: (range: DateRange) => void;
  accentColor?: string;
};

export default function DateRangePicker({
  selected,
  onChange,
  accentColor = "#10b981",
}: Props) {
  const [open, setOpen] = useState(false);
  const presets = getPresets();

  return (
    <>
      <TouchableOpacity
        style={[styles.trigger, { borderColor: accentColor }]}
        onPress={() => setOpen(true)}
      >
        <Ionicons name="calendar-outline" size={16} color={accentColor} />
        <Text style={[styles.triggerText, { color: accentColor }]}>
          {selected.label}
        </Text>
        <Ionicons name="chevron-down" size={14} color={accentColor} />
      </TouchableOpacity>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.overlay} onPress={() => setOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Select period</Text>
            {presets.map((p) => {
              const isActive = p.label === selected.label;
              return (
                <TouchableOpacity
                  key={p.label}
                  style={[
                    styles.option,
                    isActive && { backgroundColor: accentColor + "18" },
                  ]}
                  onPress={() => {
                    onChange(p);
                    setOpen(false);
                  }}
                >
                  <Text
                    style={[
                      styles.optionText,
                      isActive && {
                        color: accentColor,
                        fontFamily: "outfit-bold",
                      },
                    ]}
                  >
                    {p.label}
                  </Text>
                  {isActive && (
                    <Ionicons name="checkmark" size={16} color={accentColor} />
                  )}
                </TouchableOpacity>
              );
            })}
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: "#fff",
  },
  triggerText: { fontSize: 13, fontFamily: "outfit-bold" },
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.3)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
  },
  sheetTitle: {
    fontSize: 17,
    fontFamily: "outfit-bold",
    color: "#1f2937",
    marginBottom: 16,
  },
  option: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginBottom: 4,
  },
  optionText: { fontSize: 15, fontFamily: "outfit-medium", color: "#374151" },
});
