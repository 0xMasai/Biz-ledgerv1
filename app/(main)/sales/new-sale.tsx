import { Ionicons } from "@expo/vector-icons";
import auth from "@react-native-firebase/auth";
import * as Location from "expo-location";
import { useRouter } from "expo-router";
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
import { useOffline } from "../../../context/OfflineContext";
import { PaymentMethod, SalePayload } from "../../../utils/offlineQueue";

const PAYMENT_METHODS: {
  key: PaymentMethod;
  label: string;
  icon: string;
  color: string;
}[] = [
  { key: "cash", label: "Cash", icon: "cash-outline", color: "#16a34a" },
  {
    key: "mobile_money",
    label: "Mobile Money",
    icon: "phone-portrait-outline",
    color: "#1d4ed8",
  },
  { key: "pending", label: "Pending", icon: "time-outline", color: "#d97706" },
];

export default function NewSale() {
  const router = useRouter();
  const user = auth().currentUser;
  const { saveSale, isOffline } = useOffline();

  const [clientName, setClientName] = useState("");
  const [location, setLocation] = useState("");
  const [contactDigits, setContactDigits] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitPrice, setUnitPrice] = useState("");
  const [amountPaid, setAmountPaid] = useState("");
  //const [expenses, setExpenses] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("cash");
  const [loading, setLoading] = useState(false);

  const operatorName = user?.displayName ?? user?.email ?? "";

  // Auto-zero amountPaid when switching to Pending
  useEffect(() => {
    if (paymentMethod === "pending") setAmountPaid("0");
  }, [paymentMethod]);

  // Derived balance
  const qty = parseFloat(quantity) || 0;
  const price = parseFloat(unitPrice) || 0;
  const paid = parseFloat(amountPaid) || 0;
  const balance = Math.max(qty * price - paid, 0);

  // Contact handling (strip leading 256)
  const handleContactChange = (val: string) => {
    let digits = val.replace(/\D/g, "");
    while (digits.startsWith("256")) digits = digits.slice(3);
    setContactDigits(digits.slice(0, 9));
  };

  const getLocation = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied");
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      const geocode = await Location.reverseGeocodeAsync(loc.coords);
      if (geocode[0]) {
        const a = geocode[0];
        setLocation(
          `${a.name ?? ""}, ${a.city ?? ""}, ${a.region ?? ""}`.replace(
            /^, |, $/g,
            "",
          ),
        );
      }
    } catch {
      Alert.alert("Error", "Could not get location.");
    }
  };

  const handleSubmit = async () => {
    if (
      !clientName.trim() ||
      !contactDigits ||
      !quantity ||
      !unitPrice ||
      !amountPaid
    ) {
      Alert.alert("Missing Fields", "Fill in all required fields.");
      return;
    }
    if (!user) {
      Alert.alert("Not signed in");
      return;
    }

    setLoading(true);
    try {
      const payload: SalePayload = {
        clientName: clientName.trim(),
        operatorName,
        location: location || "Not specified",
        clientContact: `+256${contactDigits}`,
        quantity,
        unitPrice,
        amountPaid,
        outstandingBalance: balance.toFixed(2),
        paymentStatus: balance <= 0 ? "Completed" : "Pending",
        paymentMethod,
        timestamp: new Date().toISOString(),
        //expenses: expenses || undefined,
        userId: user.uid,
        email: user.email ?? "",
      };

      await saveSale(payload);

      Alert.alert(
        isOffline ? "Saved Offline" : "Sale Recorded",
        isOffline
          ? "Will sync and send SMS when connected."
          : "Sale saved and SMS sent to client.",
        [{ text: "OK", onPress: () => router.replace("/sales") }],
      );
    } catch (e) {
      Alert.alert("Error", "Failed to save sale.");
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
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color="#3e4e3e" />
            <Text style={styles.backText}>Sales</Text>
          </TouchableOpacity>
          <Text style={styles.title}>New Sale</Text>

          {/* ── Payment method selector ── */}
          <Text style={styles.sectionLabel}>Payment Method</Text>
          <View style={styles.methodRow}>
            {PAYMENT_METHODS.map((m) => (
              <TouchableOpacity
                key={m.key}
                style={[
                  styles.methodBtn,
                  paymentMethod === m.key && {
                    backgroundColor: m.color,
                    borderColor: m.color,
                  },
                ]}
                onPress={() => setPaymentMethod(m.key)}
              >
                <Ionicons
                  name={m.icon as any}
                  size={18}
                  color={paymentMethod === m.key ? "#fff" : m.color}
                />
                <Text
                  style={[
                    styles.methodBtnText,
                    paymentMethod === m.key && { color: "#fff" },
                  ]}
                >
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* ── Client name ── */}
          <Field label="Client Name" icon="person-outline">
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor="#a0aa94"
              value={clientName}
              onChangeText={setClientName}
            />
          </Field>

          {/* ── Contact ── */}
          <Field label="Client Contact" icon="call-outline">
            <View style={styles.contactRow}>
              <Text style={styles.prefix}>+256</Text>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                placeholder="777 000 000"
                placeholderTextColor="#a0aa94"
                keyboardType="number-pad"
                maxLength={9}
                value={contactDigits}
                onChangeText={handleContactChange}
              />
            </View>
          </Field>

          {/* ── Quantity / Unit price / Amount paid ── */}
          {[
            {
              label: "Quantity (units)",
              icon: "layers-outline",
              val: quantity,
              set: setQuantity,
            },
            {
              label: "Unit Price (UGX)",
              icon: "pricetag-outline",
              val: unitPrice,
              set: setUnitPrice,
            },
          ].map(({ label, icon, val, set }) => (
            <Field key={label} label={label} icon={icon}>
              <TextInput
                style={styles.input}
                placeholder="0"
                placeholderTextColor="#a0aa94"
                keyboardType="numeric"
                value={val}
                onChangeText={set}
              />
            </Field>
          ))}

          <Field label="Amount Paid (UGX)" icon="cash-outline">
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#a0aa94"
              keyboardType="numeric"
              value={amountPaid}
              onChangeText={setAmountPaid}
              editable={paymentMethod !== "pending"}
            />
          </Field>

          {/* ── Location ── */}
          <Field label="Location" icon="location-outline">
            <TextInput
              style={[styles.input, { flex: 1 }]}
              placeholder="Tap below to auto-detect"
              placeholderTextColor="#a0aa94"
              value={location}
              onChangeText={setLocation}
            />
          </Field>
          <TouchableOpacity style={styles.locBtn} onPress={getLocation}>
            <Ionicons name="locate" size={16} color="#fff" />
            <Text style={styles.locText}>Use Current Location</Text>
          </TouchableOpacity>

          {/* ── Expenses (optional) ── */}
          {/* <Field label="Expenses for this run (optional)" icon="wallet-outline">
            <TextInput
              style={styles.input}
              placeholder="e.g. 5000"
              placeholderTextColor="#a0aa94"
              keyboardType="numeric"
              value={expenses}
              onChangeText={setExpenses}
            />
          </Field> */}

          {/* ── Balance summary ── */}
          <View style={styles.balanceBox}>
            <Text style={styles.balanceLabel}>Outstanding Balance</Text>
            <Text
              style={[styles.balanceValue, balance > 0 && { color: "#dc2626" }]}
            >
              UGX {balance.toLocaleString()}
            </Text>
          </View>

          {/* ── Operator / Timestamp ── */}
          <View style={styles.infoRow}>
            <Ionicons name="person-circle-outline" size={16} color="#9ca3af" />
            <Text style={styles.infoText}>{operatorName}</Text>
            <Text style={styles.infoText}>·</Text>
            <Text style={styles.infoText}>{new Date().toLocaleString()}</Text>
          </View>

          <TouchableOpacity
            style={[styles.submitBtn, loading && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color="#fff" />
                <Text style={styles.submitText}>
                  {isOffline ? "Save Offline" : "Record Sale"}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({
  label,
  icon,
  children,
}: {
  label: string;
  icon: string;
  children: React.ReactNode;
}) {
  return (
    <View style={field.group}>
      <Text style={field.label}>{label}</Text>
      <View style={field.box}>
        <Ionicons
          name={icon as any}
          size={18}
          color="#6b7a58"
          style={field.icon}
        />
        {children}
      </View>
    </View>
  );
}

const field = StyleSheet.create({
  group: { marginBottom: 16 },
  label: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#4e5c46",
    marginBottom: 6,
  },
  box: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dde5d0",
    paddingHorizontal: 12,
    height: 50,
    elevation: 1,
  },
  icon: { marginRight: 8 },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f5f3" },
  scroll: { padding: 20, paddingBottom: 40 },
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
  sectionLabel: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#4e5c46",
    marginBottom: 10,
  },
  methodRow: { flexDirection: "row", gap: 10, marginBottom: 24 },
  methodBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: "#dde5d0",
    backgroundColor: "#fff",
  },
  methodBtnText: { fontSize: 12, fontFamily: "outfit-bold", color: "#3e4e3e" },
  input: {
    flex: 1,
    fontSize: 15,
    fontFamily: "outfit",
    color: "#3e4e3e",
    height: "100%",
  },
  contactRow: { flexDirection: "row", alignItems: "center", flex: 1 },
  prefix: {
    fontSize: 15,
    fontFamily: "outfit-bold",
    color: "#3e4e3e",
    marginRight: 6,
  },
  locBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: "#7ab85c",
    borderRadius: 12,
    paddingVertical: 10,
    marginBottom: 20,
    marginTop: -10,
  },
  locText: { color: "#fff", fontFamily: "outfit-medium", fontSize: 13 },
  balanceBox: {
    backgroundColor: "#fff7ed",
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  balanceLabel: { fontSize: 14, fontFamily: "outfit-medium", color: "#92400e" },
  balanceValue: { fontSize: 20, fontFamily: "outfit-bold", color: "#166534" },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 24,
    justifyContent: "center",
  },
  infoText: { fontSize: 12, fontFamily: "outfit", color: "#9ca3af" },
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
