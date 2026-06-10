import { Ionicons } from "@expo/vector-icons";
import firestore from "@react-native-firebase/firestore";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatCurrency } from "../../../utils/formatting";
import { PaymentMethod } from "../../../utils/offlineQueue";

type Transaction = {
  clientName: string;
  operatorName: string;
  quantity: number;
  unitPrice: number;
  amountPaid: number;
  outstandingBalance: number;
  paymentMethod?: PaymentMethod;
};

const METHODS: { key: PaymentMethod; label: string; color: string }[] = [
  { key: "cash", label: "Cash", color: "#16a34a" },
  { key: "mobile_money", label: "Mobile Money", color: "#1d4ed8" },
];

export default function UpdatePayment() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [tx, setTx] = useState<Transaction | null>(null);
  const [amountPaid, setAmountPaid] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [fetching, setFetching] = useState(true);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      try {
        const doc = await firestore().collection("transactions").doc(id).get();
        if (!doc.exists) {
          Alert.alert("Error", "Transaction not found.");
          router.back();
          return;
        }
        const data = doc.data() as Transaction;
        setTx(data);
        // Pre-fill with current amountPaid so user can see starting point
        setAmountPaid(String(data.amountPaid ?? 0));
        setMethod(data.paymentMethod ?? "cash");
      } catch (err) {
        console.error("Fetch tx error:", err);
        Alert.alert("Error", "Failed to fetch transaction.");
        router.back();
      } finally {
        setFetching(false);
      }
    })();
  }, [id]);

  if (fetching) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#0d9488" />
      </View>
    );
  }

  if (!tx) return null;

  const total = tx.quantity * tx.unitPrice;
  const paid = parseFloat(amountPaid) || 0;
  const newBalance = Math.max(total - paid, 0);

  const handleSubmit = async () => {
    if (isNaN(paid) || paid < 0) {
      Alert.alert("Invalid Amount", "Please enter a valid amount paid.");
      return;
    }

    setLoading(true);
    try {
      await firestore()
        .collection("transactions")
        .doc(id!)
        .update({
          amountPaid: paid,
          outstandingBalance: newBalance,
          paymentMethod: method,
          paymentStatus: newBalance <= 0 ? "Completed" : "Pending",
        });

      Alert.alert(
        "Payment Updated",
        "Transaction has been updated successfully.",
        [{ text: "OK", onPress: () => router.replace("/(main)/sales") }],
      );
    } catch (err) {
      console.error("Update error:", err);
      Alert.alert("Error", "Failed to update payment. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
        >
          {/* Back */}
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color="#3e4e3e" />
            <Text style={styles.backText}>Sales</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Collect Payment</Text>

          {/* Transaction summary */}
          <View style={styles.summaryCard}>
            <Text style={styles.clientName}>{tx.clientName}</Text>
            <View style={styles.summaryRow}>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Quantity</Text>
                <Text style={styles.summaryValue}>
                  {Number(tx.quantity).toLocaleString()}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Unit Price</Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(tx.unitPrice)}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Total</Text>
                <Text style={styles.summaryValue}>{formatCurrency(total)}</Text>
              </View>
            </View>
          </View>

          {/* Payment method */}
          <Text style={styles.fieldLabel}>Payment Method</Text>
          <View style={styles.methodRow}>
            {METHODS.map((m) => (
              <TouchableOpacity
                key={m.key}
                style={[
                  styles.methodBtn,
                  method === m.key && {
                    backgroundColor: m.color,
                    borderColor: m.color,
                  },
                ]}
                onPress={() => setMethod(m.key)}
              >
                <Text
                  style={[
                    styles.methodText,
                    method === m.key && { color: "#fff" },
                  ]}
                >
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Amount paid input */}
          <Text style={styles.fieldLabel}>Amount Paid (UGX)</Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="cash-outline"
              size={20}
              color="#0d9488"
              style={{ marginRight: 10 }}
            />
            <TextInput
              style={styles.input}
              keyboardType="numeric"
              value={amountPaid}
              onChangeText={setAmountPaid}
              placeholder="Enter amount collected"
              placeholderTextColor="#a0aa94"
              editable={!loading}
            />
          </View>

          {/* Remaining balance */}
          <View
            style={[
              styles.balanceBox,
              { backgroundColor: newBalance > 0 ? "#fee2e2" : "#dcfce7" },
            ]}
          >
            <Text style={styles.balanceLabel}>Remaining Balance</Text>
            <Text
              style={[
                styles.balanceValue,
                { color: newBalance > 0 ? "#dc2626" : "#16a34a" },
              ]}
            >
              {formatCurrency(newBalance)}
            </Text>
          </View>

          {/* Submit */}
          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.submitText}>Save Payment</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f5f3" },
  centered: { flex: 1, justifyContent: "center", alignItems: "center" },
  scroll: { padding: 20, paddingBottom: 48 },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 20,
  },
  backText: { fontSize: 15, fontFamily: "outfit-medium", color: "#3e4e3e" },
  title: {
    fontSize: 26,
    fontFamily: "outfit-bold",
    color: "#3e4e3e",
    textAlign: "center",
    marginBottom: 24,
  },
  summaryCard: {
    backgroundColor: "#ccfbf1",
    borderRadius: 16,
    padding: 18,
    marginBottom: 24,
  },
  clientName: {
    fontSize: 18,
    fontFamily: "outfit-bold",
    color: "#134e4a",
    marginBottom: 12,
  },
  summaryRow: { flexDirection: "row", justifyContent: "space-between" },
  summaryItem: { alignItems: "center" },
  summaryLabel: {
    fontSize: 11,
    fontFamily: "outfit",
    color: "#0f766e",
    marginBottom: 2,
  },
  summaryValue: { fontSize: 15, fontFamily: "outfit-bold", color: "#134e4a" },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#4e5c46",
    marginBottom: 8,
  },
  methodRow: { flexDirection: "row", gap: 12, marginBottom: 20 },
  methodBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#dde5d0",
    backgroundColor: "#fff",
  },
  methodText: { fontFamily: "outfit-bold", color: "#3e4e3e", fontSize: 14 },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dde5d0",
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 20,
    elevation: 1,
  },
  input: { flex: 1, fontSize: 16, fontFamily: "outfit", color: "#3e4e3e" },
  balanceBox: {
    borderRadius: 14,
    padding: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 28,
  },
  balanceLabel: { fontSize: 14, fontFamily: "outfit-medium", color: "#374151" },
  balanceValue: { fontSize: 22, fontFamily: "outfit-bold" },
  submitBtn: {
    backgroundColor: "#0d9488",
    borderRadius: 16,
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    elevation: 3,
  },
  submitText: { color: "#fff", fontSize: 17, fontFamily: "outfit-bold" },
});
