import { Ionicons } from "@expo/vector-icons";
import auth from "@react-native-firebase/auth";
import firestore, {
  FirebaseFirestoreTypes,
} from "@react-native-firebase/firestore";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatCurrency, formatDate } from "../../../utils/formatting";
import type { ExpenseItem } from "../../../utils/offlineQueue";

type Expense = {
  id: string;
  category: string;
  items: ExpenseItem[];
  totalAmount: number;
  date: string;
  notes?: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp;
};

const CATEGORY_COLORS: Record<
  string,
  { bg: string; text: string; icon: string }
> = {
  Packaging: { bg: "#dbeafe", text: "#1e40af", icon: "cube-outline" },
  Ingredients: { bg: "#dcfce7", text: "#166534", icon: "nutrition-outline" },
  Transport: { bg: "#fef3c7", text: "#78350f", icon: "car-outline" },
  Labour: { bg: "#ede9fe", text: "#4c1d95", icon: "people-outline" },
  Other: { bg: "#f3f4f6", text: "#374151", icon: "ellipsis-horizontal" },
};

export default function ExpensesList() {
  const router = useRouter();
  const user = auth().currentUser;

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchExpenses = async () => {
    if (!user) return;
    try {
      const snap = await firestore()
        .collection("expenses")
        .where("userId", "==", user.uid)
        .orderBy("timestamp", "desc")
        .get();
      setExpenses(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Expense, "id">),
        })),
      );
    } catch (e) {
      console.error("Expenses fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchExpenses();
    setRefreshing(false);
  };

  const totalExpenses = expenses.reduce((s, e) => s + (e.totalAmount || 0), 0);

  // Grouped totals
  const byCategory = expenses.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.totalAmount;
    return acc;
  }, {});

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#dc2626" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Expenses</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push("/expenses/new-expense")}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.addText}>Log Expense</Text>
        </TouchableOpacity>
      </View>

      {/* Total */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>Total Expenses</Text>
        <Text style={styles.totalValue}>{formatCurrency(totalExpenses)}</Text>
      </View>

      {/* Category breakdown */}
      {Object.keys(byCategory).length > 0 && (
        <View style={styles.breakdownRow}>
          {Object.entries(byCategory).map(([cat, amt]) => {
            const style = CATEGORY_COLORS[cat] ?? CATEGORY_COLORS.Other;
            return (
              <View
                key={cat}
                style={[styles.breakdownChip, { backgroundColor: style.bg }]}
              >
                <Text style={[styles.breakdownCat, { color: style.text }]}>
                  {cat}
                </Text>
                <Text style={[styles.breakdownAmt, { color: style.text }]}>
                  {formatCurrency(amt)}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <FlatList
        data={expenses}
        keyExtractor={(e) => e.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="wallet-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No expenses logged yet.</Text>
          </View>
        }
        renderItem={({ item: e }) => {
          const style = CATEGORY_COLORS[e.category] ?? CATEGORY_COLORS.Other;
          return (
            <View style={[styles.card, { borderLeftColor: style.text }]}>
              <View style={styles.cardTop}>
                <View style={[styles.catBadge, { backgroundColor: style.bg }]}>
                  <Ionicons
                    name={style.icon as any}
                    size={14}
                    color={style.text}
                  />
                  <Text style={[styles.catText, { color: style.text }]}>
                    {e.category}
                  </Text>
                </View>
                <Text style={styles.dateText}>
                  {e.timestamp
                    ? formatDate(e.timestamp.toDate())
                    : e.date
                      ? formatDate(new Date(e.date))
                      : "—"}
                </Text>
              </View>

              {/* Line items */}
              {e.items?.map((item, i) => (
                <View key={i} style={styles.lineItem}>
                  <Text style={styles.lineItemName}>{item.name}</Text>
                  <Text style={styles.lineItemAmt}>
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
              ))}

              <View style={styles.totalRow}>
                <Text style={styles.totalRowLabel}>Total</Text>
                <Text style={styles.totalRowValue}>
                  {formatCurrency(e.totalAmount)}
                </Text>
              </View>

              {e.notes ? <Text style={styles.notes}>{e.notes}</Text> : null}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f5f3" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  title: { fontSize: 24, fontFamily: "outfit-bold", color: "#3e4e3e" },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#dc2626",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    elevation: 2,
  },
  addText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 14 },
  totalCard: {
    backgroundColor: "#fee2e2",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: { fontSize: 14, fontFamily: "outfit-medium", color: "#7f1d1d" },
  totalValue: { fontSize: 22, fontFamily: "outfit-bold", color: "#dc2626" },
  breakdownRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  breakdownChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 4,
  },
  breakdownCat: { fontSize: 11, fontFamily: "outfit-medium" },
  breakdownAmt: { fontSize: 12, fontFamily: "outfit-bold" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
    borderLeftWidth: 4,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  catBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  catText: { fontSize: 12, fontFamily: "outfit-bold" },
  dateText: { fontSize: 12, fontFamily: "outfit", color: "#9ca3af" },
  lineItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  lineItemName: { fontSize: 14, fontFamily: "outfit", color: "#3e4e3e" },
  lineItemAmt: { fontSize: 14, fontFamily: "outfit-medium", color: "#3e4e3e" },
  totalRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    marginTop: 8,
    paddingTop: 8,
  },
  totalRowLabel: { fontSize: 14, fontFamily: "outfit-bold", color: "#374151" },
  totalRowValue: { fontSize: 16, fontFamily: "outfit-bold", color: "#dc2626" },
  notes: {
    marginTop: 8,
    fontSize: 12,
    fontFamily: "outfit",
    color: "#9ca3af",
    fontStyle: "italic",
  },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 17, fontFamily: "outfit-bold", color: "#6b7a58" },
});
