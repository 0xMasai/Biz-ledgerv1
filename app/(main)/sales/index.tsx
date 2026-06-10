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

type Sale = {
  id: string;
  clientName: string;
  clientContact: string;
  operatorName: string;
  location: string;
  quantity: string;
  unitPrice: string;
  amountPaid: string;
  outstandingBalance: string;
  paymentMethod: "cash" | "mobile_money" | "pending";
  paymentStatus: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp | string;
};

const METHOD_LABELS = {
  cash: { label: "Cash", bg: "#dcfce7", text: "#166534", icon: "cash-outline" },
  mobile_money: {
    label: "MoMo",
    bg: "#dbeafe",
    text: "#1e40af",
    icon: "phone-portrait-outline",
  },
  pending: {
    label: "Pending",
    bg: "#fef3c7",
    text: "#92400e",
    icon: "time-outline",
  },
};

export default function SalesList() {
  const router = useRouter();
  const user = auth().currentUser;

  const [sales, setSales] = useState<Sale[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchSales = async () => {
    if (!user) return;
    try {
      const snap = await firestore()
        .collection("transactions")
        .where("userId", "==", user.uid)
        .orderBy("timestamp", "desc")
        .get();
      setSales(
        snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sale, "id">) })),
      );
    } catch (e) {
      console.error("Sales fetch error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSales();
  }, []);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSales();
    setRefreshing(false);
  };

  const totalRevenue = sales.reduce(
    (s, x) => s + (Number(x.amountPaid) || 0),
    0,
  );
  const totalOutstanding = sales.reduce(
    (s, x) => s + (Number(x.outstandingBalance) || 0),
    0,
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Sales</Text>
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => router.push("/sales/new-sale")}
        >
          <Ionicons name="add" size={22} color="#fff" />
          <Text style={styles.addText}>New Sale</Text>
        </TouchableOpacity>
      </View>

      {/* Totals bar */}
      <View style={styles.totalsBar}>
        <View style={styles.totalItem}>
          <Text style={styles.totalValue}>{formatCurrency(totalRevenue)}</Text>
          <Text style={styles.totalLabel}>Collected</Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={[styles.totalValue, { color: "#dc2626" }]}>
            {formatCurrency(totalOutstanding)}
          </Text>
          <Text style={styles.totalLabel}>Outstanding</Text>
        </View>
        <View style={styles.totalDivider} />
        <View style={styles.totalItem}>
          <Text style={styles.totalValue}>{sales.length}</Text>
          <Text style={styles.totalLabel}>Transactions</Text>
        </View>
      </View>

      <FlatList
        data={sales}
        keyExtractor={(s) => s.id}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="receipt-outline" size={48} color="#9ca3af" />
            <Text style={styles.emptyText}>No sales yet.</Text>
          </View>
        }
        renderItem={({ item: s }) => {
          const method = METHOD_LABELS[s.paymentMethod ?? "pending"];
          const balance = Number(s.outstandingBalance);

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View>
                  <Text style={styles.clientName}>{s.clientName}</Text>
                  <Text style={styles.clientSub}>{s.clientContact}</Text>
                  {s.timestamp && (
                    <Text style={styles.clientSub}>
                      {typeof s.timestamp === "string"
                        ? formatDate(new Date(s.timestamp))
                        : formatDate(
                            (
                              s.timestamp as FirebaseFirestoreTypes.Timestamp
                            ).toDate(),
                          )}
                    </Text>
                  )}
                </View>
                <View
                  style={[styles.methodBadge, { backgroundColor: method.bg }]}
                >
                  <Ionicons
                    name={method.icon as any}
                    size={13}
                    color={method.text}
                  />
                  <Text style={[styles.methodText, { color: method.text }]}>
                    {method.label}
                  </Text>
                </View>
              </View>

              <View style={styles.divider} />

              <View style={styles.cardRow}>
                <View>
                  <Text style={styles.fieldLabel}>Qty</Text>
                  <Text style={styles.fieldValue}>
                    {Number(s.quantity).toLocaleString()}
                  </Text>
                </View>
                <View>
                  <Text style={styles.fieldLabel}>Paid</Text>
                  <Text style={styles.fieldValue}>
                    {formatCurrency(s.amountPaid)}
                  </Text>
                </View>
                <View>
                  <Text style={styles.fieldLabel}>Balance</Text>
                  <Text
                    style={[
                      styles.fieldValue,
                      balance > 0 && { color: "#dc2626" },
                    ]}
                  >
                    {formatCurrency(s.outstandingBalance)}
                  </Text>
                </View>
              </View>

              {balance > 0 && (
                <TouchableOpacity
                  style={styles.collectBtn}
                  onPress={() =>
                    router.push(`/sales/update-payment?id=${s.id}`)
                  }
                >
                  <Ionicons name="card-outline" size={16} color="#fff" />
                  <Text style={styles.collectText}>Collect Payment</Text>
                </TouchableOpacity>
              )}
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
    backgroundColor: "#0d9488",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    elevation: 2,
  },
  addText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 14 },
  totalsBar: {
    flexDirection: "row",
    backgroundColor: "#ccfbf1",
    marginHorizontal: 16,
    borderRadius: 16,
    padding: 16,
    marginBottom: 8,
    elevation: 1,
  },
  totalItem: { flex: 1, alignItems: "center" },
  totalValue: { fontSize: 18, fontFamily: "outfit-bold", color: "#115e59" },
  totalLabel: { fontSize: 11, fontFamily: "outfit-medium", color: "#0f766e" },
  totalDivider: { width: 1, backgroundColor: "#5eead4", marginVertical: 4 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    elevation: 2,
    borderLeftWidth: 4,
    borderLeftColor: "#0d9488",
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  clientName: { fontSize: 17, fontFamily: "outfit-bold", color: "#3e4e3e" },
  clientSub: {
    fontSize: 12,
    fontFamily: "outfit",
    color: "#9ca3af",
    marginTop: 2,
  },
  methodBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  methodText: { fontSize: 12, fontFamily: "outfit-bold" },
  divider: { height: 1, backgroundColor: "#f3f4f6", marginVertical: 12 },
  cardRow: { flexDirection: "row", justifyContent: "space-between" },
  fieldLabel: { fontSize: 11, fontFamily: "outfit", color: "#9ca3af" },
  fieldValue: {
    fontSize: 15,
    fontFamily: "outfit-bold",
    color: "#3e4e3e",
    marginTop: 2,
  },
  collectBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#0d9488",
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 14,
  },
  collectText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 14 },
  empty: { alignItems: "center", paddingTop: 60, gap: 10 },
  emptyText: { fontSize: 17, fontFamily: "outfit-bold", color: "#6b7a58" },
});
