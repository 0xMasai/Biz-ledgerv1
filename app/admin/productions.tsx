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
import { formatDate } from "../../utils/formatting";

type Batch = {
  id: string;
  batchId: string;
  quantityProduced: number;
  unit: string;
  operatorName: string;
  date: string;
  notes?: string;
  userId: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp;
};

export default function AdminProductions() {
  const router = useRouter();
  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  const fetchBatches = async () => {
    try {
      const snap = await firestore()
        .collection("productions")
        .orderBy("timestamp", "desc")
        .get();
      setBatches(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Batch, "id">),
        })),
      );
    } catch (e) {
      console.error("Admin productions fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBatches();
  }, []);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBatches();
    setRefreshing(false);
  };

  const filtered = batches.filter((b) =>
    [b.batchId, b.operatorName, b.unit, b.notes ?? ""].some((v) =>
      v.toLowerCase().includes(search.toLowerCase()),
    ),
  );

  const totalLitres = filtered.reduce(
    (s, b) => s + (b.quantityProduced || 0),
    0,
  );

  const toDate = (b: Batch) => {
    if (b.timestamp?.toDate) return formatDate(b.timestamp.toDate());
    if (b.date) return formatDate(new Date(b.date));
    return "—";
  };

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#d97706" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#78350f" />
        </TouchableOpacity>
        <Text style={styles.title}>All Productions</Text>
      </View>

      {/* Summary bar */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{filtered.length}</Text>
          <Text style={styles.summaryLabel}>Batches</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {totalLitres.toLocaleString()}
          </Text>
          <Text style={styles.summaryLabel}>Total Cartons</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {filtered.length > 0
              ? (totalLitres / filtered.length).toFixed(1)
              : "0"}
          </Text>
          <Text style={styles.summaryLabel}>Avg / Batch</Text>
        </View>
      </View>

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
          placeholder="Search batch ID, operator..."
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

      <FlatList
        data={filtered}
        keyExtractor={(b) => b.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="beaker-outline" size={48} color="#fcd34d" />
            <Text style={styles.emptyText}>No production batches found.</Text>
          </View>
        }
        renderItem={({ item: b }) => (
          <View style={styles.card}>
            {/* Top row */}
            <View style={styles.cardTop}>
              <View style={styles.batchBadge}>
                <Ionicons
                  name="beaker"
                  size={14}
                  color="#78350f"
                  style={{ marginRight: 4 }}
                />
                <Text style={styles.batchId}>{b.batchId}</Text>
              </View>
              <Text style={styles.dateText}>{toDate(b)}</Text>
            </View>

            {/* Stats row */}
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Quantity</Text>
                <Text style={styles.statValue}>
                  {b.quantityProduced.toLocaleString()} {b.unit}
                </Text>
              </View>
              <View style={styles.statItem}>
                <Text style={styles.statLabel}>Operator</Text>
                <Text style={styles.statValue}>{b.operatorName}</Text>
              </View>
            </View>

            {b.notes ? (
              <View style={styles.notesBox}>
                <Ionicons
                  name="document-text-outline"
                  size={13}
                  color="#a16207"
                />
                <Text style={styles.notesText}>{b.notes}</Text>
              </View>
            ) : null}
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fffbeb" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 10 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#fef3c7",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontFamily: "outfit-bold", color: "#78350f" },
  summaryBar: {
    flexDirection: "row",
    backgroundColor: "#fef3c7",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 18,
    marginBottom: 12,
    elevation: 1,
  },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryValue: { fontSize: 22, fontFamily: "outfit-bold", color: "#78350f" },
  summaryLabel: {
    fontSize: 11,
    fontFamily: "outfit-medium",
    color: "#a16207",
    marginTop: 2,
  },
  summaryDivider: { width: 1, backgroundColor: "#fcd34d", marginVertical: 4 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fcd34d",
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "outfit",
    color: "#78350f",
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: "#f59e0b",
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  batchBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fef3c7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  batchId: { fontFamily: "outfit-bold", color: "#78350f", fontSize: 13 },
  dateText: { fontSize: 12, fontFamily: "outfit", color: "#9ca3af" },
  statsRow: { flexDirection: "row", justifyContent: "space-between" },
  statItem: { flex: 1 },
  statLabel: {
    fontSize: 11,
    fontFamily: "outfit",
    color: "#9ca3af",
    marginBottom: 2,
  },
  statValue: { fontSize: 16, fontFamily: "outfit-bold", color: "#3e4e3e" },
  notesBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
    marginTop: 12,
    backgroundColor: "#fef9c3",
    borderRadius: 8,
    padding: 8,
  },
  notesText: {
    flex: 1,
    fontSize: 12,
    fontFamily: "outfit",
    color: "#a16207",
    lineHeight: 18,
  },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 16, fontFamily: "outfit-medium", color: "#a16207" },
});
