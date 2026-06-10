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
import { formatDate } from "../../../utils/formatting";

type Batch = {
  id: string;
  batchId: string;
  quantityProduced: number;
  unit: string;
  operatorName: string;
  date: string;
  notes?: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp;
};

export default function ProductionList() {
  const router = useRouter();
  const user = auth().currentUser;

  const [batches, setBatches] = useState<Batch[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch = async () => {
    if (!user) return;
    try {
      const snap = await firestore()
        .collection("productions")
        .where("userId", "==", user.uid)
        .orderBy("timestamp", "desc")
        .get();
      setBatches(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Batch, "id">),
        })),
      );
    } catch (e) {
      console.error("Production fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetch();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetch();
    setRefreshing(false);
  };

  const totalProduced = batches.reduce(
    (s, b) => s + (b.quantityProduced || 0),
    0,
  );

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
        <Text style={styles.title}>Production</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push("/production/new-batch")}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.addText}>New Batch</Text>
        </TouchableOpacity>
      </View>

      {/* Summary */}
      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>{batches.length}</Text>
          <Text style={styles.summaryLabel}>Batches</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryValue}>
            {totalProduced.toLocaleString()}
          </Text>
          <Text style={styles.summaryLabel}>Total Litres</Text>
        </View>
      </View>

      <FlatList
        data={batches}
        keyExtractor={(b) => b.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="beaker-outline" size={48} color="#d4b896" />
            <Text style={styles.emptyText}>No batches recorded yet.</Text>
            <Text style={styles.emptyHint}>
              Tap "New Batch" to record your first production run.
            </Text>
          </View>
        }
        renderItem={({ item: b }) => (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.batchBadge}>
                <Text style={styles.batchId}>{b.batchId}</Text>
              </View>
              <Text style={styles.dateText}>
                {b.timestamp
                  ? formatDate(b.timestamp.toDate())
                  : b.date
                    ? formatDate(new Date(b.date))
                    : "—"}
              </Text>
            </View>
            <View style={styles.cardBody}>
              <View style={styles.qtyBlock}>
                <Ionicons name="beaker" size={20} color="#d97706" />
                <Text style={styles.qtyText}>
                  {b.quantityProduced.toLocaleString()} {b.unit}
                </Text>
              </View>
              <View style={styles.opBlock}>
                <Ionicons name="person-outline" size={16} color="#6b7280" />
                <Text style={styles.opText}>{b.operatorName}</Text>
              </View>
            </View>
            {b.notes ? <Text style={styles.notes}>{b.notes}</Text> : null}
          </View>
        )}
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
    backgroundColor: "#d97706",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    elevation: 2,
  },
  addText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 14 },
  summary: {
    flexDirection: "row",
    backgroundColor: "#fef3c7",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 20,
    marginBottom: 8,
    elevation: 1,
  },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryValue: { fontSize: 28, fontFamily: "outfit-bold", color: "#78350f" },
  summaryLabel: { fontSize: 13, fontFamily: "outfit-medium", color: "#a16207" },
  summaryDivider: { width: 1, backgroundColor: "#fcd34d", marginVertical: 4 },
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
    marginBottom: 12,
  },
  batchBadge: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  batchId: { fontFamily: "outfit-bold", color: "#78350f", fontSize: 13 },
  dateText: { fontSize: 12, fontFamily: "outfit", color: "#9ca3af" },
  cardBody: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  qtyBlock: { flexDirection: "row", alignItems: "center", gap: 6 },
  qtyText: { fontSize: 20, fontFamily: "outfit-bold", color: "#3e4e3e" },
  opBlock: { flexDirection: "row", alignItems: "center", gap: 4 },
  opText: { fontSize: 13, fontFamily: "outfit", color: "#6b7280" },
  notes: {
    marginTop: 10,
    fontSize: 13,
    fontFamily: "outfit",
    color: "#9ca3af",
    fontStyle: "italic",
  },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 17, fontFamily: "outfit-bold", color: "#6b7a58" },
  emptyHint: {
    fontSize: 13,
    fontFamily: "outfit",
    color: "#9ca3af",
    textAlign: "center",
    paddingHorizontal: 40,
  },
});
