import { Ionicons } from "@expo/vector-icons";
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
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatCurrency, formatDate } from "../../utils/formatting";
import type { ExpenseItem } from "../../utils/offlineQueue";

type Expense = {
  id: string;
  category: string;
  items: ExpenseItem[];
  totalAmount: number;
  date: string;
  notes?: string;
  userId: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp;
};

const CATEGORY_META: Record<
  string,
  { bg: string; text: string; icon: string }
> = {
  Packaging: { bg: "#dbeafe", text: "#1e40af", icon: "cube-outline" },
  Ingredients: { bg: "#dcfce7", text: "#166534", icon: "nutrition-outline" },
  Transport: { bg: "#fef3c7", text: "#78350f", icon: "car-outline" },
  Labour: { bg: "#ede9fe", text: "#4c1d95", icon: "people-outline" },
  Other: { bg: "#f3f4f6", text: "#374151", icon: "ellipsis-horizontal" },
};

const ALL_CATEGORIES = ["All", ...Object.keys(CATEGORY_META)];

export default function AdminExpenses() {
  const router = useRouter();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("All");

  const fetchExpenses = async () => {
    try {
      const snap = await firestore()
        .collection("expenses")
        .orderBy("timestamp", "desc")
        .get();
      setExpenses(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Expense, "id">),
        })),
      );
    } catch (e) {
      console.error("Admin expenses fetch error:", e);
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

  const filtered = expenses.filter((e) => {
    const matchesSearch = [
      e.category,
      e.notes ?? "",
      ...(e.items?.map((i) => i.name) ?? []),
    ].some((v) => v.toLowerCase().includes(search.toLowerCase()));
    const matchesFilter = activeFilter === "All" || e.category === activeFilter;
    return matchesSearch && matchesFilter;
  });

  const grandTotal = filtered.reduce((s, e) => s + (e.totalAmount || 0), 0);

  // Category breakdown totals across filtered set
  const breakdown = filtered.reduce<Record<string, number>>((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.totalAmount;
    return acc;
  }, {});

  const toDate = (e: Expense) => {
    if (e.timestamp?.toDate) return formatDate(e.timestamp.toDate());
    if (e.date) return formatDate(new Date(e.date));
    return "—";
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#dc2626" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#7f1d1d" />
        </TouchableOpacity>
        <Text style={styles.title}>All Expenses</Text>
      </View>

      {/* Grand total */}
      <View style={styles.totalCard}>
        <View>
          <Text style={styles.totalLabel}>Total Expenses</Text>
          <Text style={styles.totalValue}>{formatCurrency(grandTotal)}</Text>
        </View>
        <View style={styles.totalRight}>
          <Text style={styles.totalCount}>{filtered.length}</Text>
          <Text style={styles.totalCountLabel}>entries</Text>
        </View>
      </View>

      {/* Category breakdown chips */}
      {Object.keys(breakdown).length > 0 && (
        <View style={styles.breakdownRow}>
          {Object.entries(breakdown)
            .sort(([, a], [, b]) => b - a)
            .map(([cat, amt]) => {
              const meta = CATEGORY_META[cat] ?? CATEGORY_META.Other;
              return (
                <View
                  key={cat}
                  style={[styles.breakdownChip, { backgroundColor: meta.bg }]}
                >
                  <Ionicons
                    name={meta.icon as any}
                    size={12}
                    color={meta.text}
                  />
                  <View>
                    <Text style={[styles.breakdownCat, { color: meta.text }]}>
                      {cat}
                    </Text>
                    <Text style={[styles.breakdownAmt, { color: meta.text }]}>
                      {formatCurrency(amt)}
                    </Text>
                  </View>
                </View>
              );
            })}
        </View>
      )}

      {/* Search */}
      <View style={styles.searchBox}>
        <Ionicons
          name="search"
          size={18}
          color="#9ca3af"
          style={{ marginRight: 8 }}
        />
        <TextInput
          style={styles.searchInput}
          placeholder="Search items, notes..."
          placeholderTextColor="#9ca3af"
          value={search}
          onChangeText={setSearch}
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Ionicons name="close-circle" size={18} color="#9ca3af" />
          </TouchableOpacity>
        )}
      </View>

      {/* Category filter pills */}
      <View style={styles.filterRow}>
        {ALL_CATEGORIES.map((cat) => {
          const isActive = activeFilter === cat;
          const meta = cat === "All" ? null : CATEGORY_META[cat];
          return (
            <TouchableOpacity
              key={cat}
              style={[
                styles.filterPill,
                isActive && {
                  backgroundColor: meta ? meta.text : "#dc2626",
                  borderColor: meta ? meta.text : "#dc2626",
                },
              ]}
              onPress={() => setActiveFilter(cat)}
            >
              {meta && (
                <Ionicons
                  name={meta.icon as any}
                  size={12}
                  color={isActive ? "#fff" : meta.text}
                />
              )}
              <Text style={[styles.filterText, isActive && { color: "#fff" }]}>
                {cat}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(e) => e.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="wallet-outline" size={48} color="#fca5a5" />
            <Text style={styles.emptyText}>No expenses found.</Text>
          </View>
        }
        renderItem={({ item: e }) => {
          const meta = CATEGORY_META[e.category] ?? CATEGORY_META.Other;
          return (
            <View style={[styles.card, { borderLeftColor: meta.text }]}>
              {/* Card header */}
              <View style={styles.cardTop}>
                <View style={[styles.catBadge, { backgroundColor: meta.bg }]}>
                  <Ionicons
                    name={meta.icon as any}
                    size={14}
                    color={meta.text}
                  />
                  <Text style={[styles.catText, { color: meta.text }]}>
                    {e.category}
                  </Text>
                </View>
                <Text style={styles.dateText}>{toDate(e)}</Text>
              </View>

              {/* Line items */}
              {e.items?.map((item, i) => (
                <View key={i} style={styles.lineItem}>
                  <View style={styles.lineItemDot} />
                  <Text style={styles.lineItemName}>{item.name}</Text>
                  <Text style={styles.lineItemAmt}>
                    {formatCurrency(item.amount)}
                  </Text>
                </View>
              ))}

              {/* Total row */}
              <View style={styles.cardTotal}>
                <Text style={styles.cardTotalLabel}>Total</Text>
                <Text style={[styles.cardTotalValue, { color: meta.text }]}>
                  {formatCurrency(e.totalAmount)}
                </Text>
              </View>

              {/* Notes */}
              {e.notes ? (
                <View style={styles.notesBox}>
                  <Ionicons
                    name="document-text-outline"
                    size={13}
                    color="#6b7280"
                  />
                  <Text style={styles.notesText}>{e.notes}</Text>
                </View>
              ) : null}
            </View>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff5f5" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 10 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#fee2e2",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontFamily: "outfit-bold", color: "#7f1d1d" },
  totalCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#fee2e2",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    elevation: 1,
  },
  totalLabel: {
    fontSize: 12,
    fontFamily: "outfit-medium",
    color: "#7f1d1d",
    marginBottom: 4,
  },
  totalValue: { fontSize: 24, fontFamily: "outfit-bold", color: "#dc2626" },
  totalRight: { alignItems: "center" },
  totalCount: { fontSize: 28, fontFamily: "outfit-bold", color: "#dc2626" },
  totalCountLabel: {
    fontSize: 11,
    fontFamily: "outfit-medium",
    color: "#7f1d1d",
  },
  breakdownRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  breakdownChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  breakdownCat: { fontSize: 10, fontFamily: "outfit-medium" },
  breakdownAmt: { fontSize: 12, fontFamily: "outfit-bold" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 10,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fca5a5",
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "outfit",
    color: "#7f1d1d",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  filterPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  filterText: { fontSize: 12, fontFamily: "outfit-bold", color: "#374151" },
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
    alignItems: "center",
    paddingVertical: 5,
    gap: 8,
  },
  lineItemDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#d1d5db",
  },
  lineItemName: {
    flex: 1,
    fontSize: 13,
    fontFamily: "outfit",
    color: "#374151",
  },
  lineItemAmt: { fontSize: 13, fontFamily: "outfit-bold", color: "#374151" },
  cardTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    marginTop: 8,
    paddingTop: 10,
  },
  cardTotalLabel: { fontSize: 13, fontFamily: "outfit-bold", color: "#374151" },
  cardTotalValue: { fontSize: 17, fontFamily: "outfit-bold" },
  notesBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 10,
    backgroundColor: "#f9fafb",
    borderRadius: 8,
    padding: 8,
  },
  notesText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "outfit",
    color: "#6b7280",
    lineHeight: 18,
  },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 16, fontFamily: "outfit-medium", color: "#dc2626" },
});
