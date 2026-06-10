import { Ionicons } from "@expo/vector-icons";
import firestore, {
  FirebaseFirestoreTypes,
} from "@react-native-firebase/firestore";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatCurrency, formatDate } from "../../utils/formatting";

type TransactionRecord = {
  id: string;
  timestamp?: FirebaseFirestoreTypes.Timestamp | string;
  operatorName: string;
  clientName: string;
  clientContact: string;
  location: string;
  quantity: number;
  unitPrice: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentMethod?: string;
  edited?: boolean;
};

const METHOD_COLORS: Record<string, string> = {
  cash: "#16a34a",
  mobile_money: "#1d4ed8",
  pending: "#d97706",
};

export default function AdminRecords() {
  const router = useRouter();
  const [records, setRecords] = useState<TransactionRecord[]>([]);
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<TransactionRecord | null>(null);
  const [editQty, setEditQty] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editPaid, setEditPaid] = useState("");

  const newBalance =
    (parseFloat(editQty) || 0) * (parseFloat(editPrice) || 0) -
    (parseFloat(editPaid) || 0);

  const fetchRecords = async () => {
    try {
      const snap = await firestore()
        .collection("transactions")
        .orderBy("timestamp", "desc")
        .get();
      setRecords(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<TransactionRecord, "id">),
        })),
      );
    } catch (e) {
      console.error("Admin fetch error:", e);
    }
  };

  useEffect(() => {
    fetchRecords();
  }, []);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchRecords();
    setRefreshing(false);
  };

  const openEdit = (r: TransactionRecord) => {
    setSelected(r);
    setEditQty(String(r.quantity));
    setEditPrice(String(r.unitPrice));
    setEditPaid(String(r.amountPaid));
  };

  const handleSave = async () => {
    if (!selected) return;
    try {
      const qty = parseFloat(editQty) || 0;
      const price = parseFloat(editPrice) || 0;
      const paid = parseFloat(editPaid) || 0;
      const bal = qty * price - paid;
      await firestore()
        .collection("transactions")
        .doc(selected.id)
        .update({
          quantity: qty,
          unitPrice: price,
          amountPaid: paid,
          outstandingBalance: bal,
          paymentStatus: bal <= 0 ? "Completed" : "Pending",
          edited: true,
        });
      setSelected(null);
      await fetchRecords();
      Alert.alert("Updated", "Transaction saved.");
    } catch {
      Alert.alert("Error", "Save failed.");
    }
  };

  const filtered = records.filter((r) =>
    [
      r.clientName,
      r.operatorName,
      r.clientContact,
      r.location,
      r.paymentMethod ?? "",
    ].some((v) => v.toLowerCase().includes(search.toLowerCase())),
  );

  const toDate = (
    ts: FirebaseFirestoreTypes.Timestamp | string | undefined,
  ) => {
    if (!ts) return "—";
    if (typeof ts === "string") return formatDate(new Date(ts));
    return formatDate(ts.toDate());
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color="#065f46" />
        </TouchableOpacity>
        <Text style={styles.title}>All Transactions</Text>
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
          placeholder="Search client, operator, location..."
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

      <Text style={styles.count}>{filtered.length} records</Text>

      <ScrollView
        horizontal
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>
          {/* Table header */}
          <View style={[styles.row, styles.headerRow]}>
            {[
              "Date",
              "Operator",
              "Client",
              "Contact",
              "Qty",
              "Price",
              "Paid",
              "Balance",
              "Method",
              "Status",
              "Edit",
            ].map((h) => (
              <Text key={h} style={[styles.cell, styles.headerCell]}>
                {h}
              </Text>
            ))}
          </View>

          {filtered.map((r) => {
            const isPending = r.outstandingBalance > 0;
            const methodColor =
              METHOD_COLORS[r.paymentMethod ?? "pending"] ?? "#6b7280";
            return (
              <View
                key={r.id}
                style={[styles.row, r.edited && styles.editedRow]}
              >
                <Text style={styles.cell}>{toDate(r.timestamp)}</Text>
                <Text style={styles.cell}>{r.operatorName}</Text>
                <Text style={styles.cell}>{r.clientName}</Text>
                <Text style={styles.cell}>{r.clientContact}</Text>
                <Text style={styles.cell}>
                  {Number(r.quantity).toLocaleString()}
                </Text>
                <Text style={styles.cell}>{formatCurrency(r.unitPrice)}</Text>
                <Text style={styles.cell}>{formatCurrency(r.amountPaid)}</Text>
                <Text
                  style={[
                    styles.cell,
                    isPending ? styles.pendingText : styles.completedText,
                  ]}
                >
                  {formatCurrency(r.outstandingBalance)}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    { color: methodColor, fontFamily: "outfit-bold" },
                  ]}
                >
                  {(r.paymentMethod ?? "pending").replace("_", " ")}
                </Text>
                <Text
                  style={[
                    styles.cell,
                    isPending ? styles.pendingText : styles.completedText,
                  ]}
                >
                  {isPending ? "Pending" : "Done"}
                </Text>
                <TouchableOpacity
                  onPress={() => openEdit(r)}
                  style={[styles.cell, { padding: 0, alignItems: "center" }]}
                >
                  <View style={styles.editBtn}>
                    <Ionicons name="create-outline" size={16} color="#10b981" />
                  </View>
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </ScrollView>

      {/* Edit modal */}
      <Modal visible={!!selected} transparent animationType="slide">
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setSelected(null)}
        >
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit — {selected?.clientName}</Text>

            {[
              { label: "Quantity", val: editQty, set: setEditQty },
              { label: "Unit Price (UGX)", val: editPrice, set: setEditPrice },
              { label: "Amount Paid (UGX)", val: editPaid, set: setEditPaid },
            ].map(({ label, val, set }) => (
              <View key={label} style={styles.modalField}>
                <Text style={styles.modalLabel}>{label}</Text>
                <TextInput
                  style={styles.modalInput}
                  keyboardType="numeric"
                  value={val}
                  onChangeText={set}
                  placeholderTextColor="#9ca3af"
                />
              </View>
            ))}

            <View style={styles.modalField}>
              <Text style={styles.modalLabel}>Outstanding Balance</Text>
              <View style={[styles.modalInput, styles.readonlyInput]}>
                <Text
                  style={{
                    color: newBalance > 0 ? "#dc2626" : "#16a34a",
                    fontFamily: "outfit-bold",
                    fontSize: 16,
                  }}
                >
                  {formatCurrency(Math.max(newBalance, 0))}
                </Text>
              </View>
            </View>

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Save Changes</Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const CELL_W = 110;

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f0fdf4" },
  header: { flexDirection: "row", alignItems: "center", padding: 16, gap: 10 },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#d1fae5",
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 20, fontFamily: "outfit-bold", color: "#065f46" },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: "#fff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#a7f3d0",
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: "outfit",
    color: "#065f46",
  },
  count: {
    marginLeft: 16,
    marginBottom: 10,
    fontSize: 12,
    fontFamily: "outfit-medium",
    color: "#9ca3af",
  },
  row: { flexDirection: "row", borderTopWidth: 1, borderTopColor: "#d1fae5" },
  headerRow: { backgroundColor: "#10b981" },
  headerCell: {
    color: "#f0fdf4",
    fontFamily: "outfit-bold",
    textTransform: "uppercase",
    fontSize: 11,
    letterSpacing: 0.5,
  },
  cell: {
    width: CELL_W,
    paddingVertical: 12,
    paddingHorizontal: 8,
    fontSize: 13,
    fontFamily: "outfit",
    color: "#065f46",
    borderRightWidth: 1,
    borderRightColor: "#d1fae5",
    textAlign: "center",
  },
  editedRow: {
    borderLeftWidth: 4,
    borderLeftColor: "#22c55e",
    backgroundColor: "#f0fdf4",
  },
  pendingText: { color: "#f97316", fontFamily: "outfit-bold" },
  completedText: { color: "#16a34a", fontFamily: "outfit-bold" },
  editBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#d1fae5",
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(6,95,70,0.3)",
    justifyContent: "center",
  },
  modalCard: {
    marginHorizontal: 24,
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 24,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: "outfit-bold",
    color: "#065f46",
    textAlign: "center",
    marginBottom: 20,
  },
  modalField: { marginBottom: 14 },
  modalLabel: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#047857",
    marginBottom: 6,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: "#a7f3d0",
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 15,
    fontFamily: "outfit",
    color: "#065f46",
    backgroundColor: "#fff",
  },
  readonlyInput: { backgroundColor: "#dcfce7", justifyContent: "center" },
  saveBtn: {
    backgroundColor: "#10b981",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
    elevation: 4,
  },
  saveBtnText: { color: "#fff", fontSize: 16, fontFamily: "outfit-bold" },
});
