import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import auth from "@react-native-firebase/auth";
import firestore from "@react-native-firebase/firestore";
import { useRouter } from "expo-router";
import { useState } from "react";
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

function genBatchId() {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `B${now.getFullYear().toString().slice(-2)}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${Math.floor(
    Math.random() * 1000,
  )
    .toString()
    .padStart(3, "0")}`;
}

export default function NewBatch() {
  const router = useRouter();
  const user = auth().currentUser;

  const [batchId, setBatchId] = useState(genBatchId());
  const [cartons, setCartons] = useState("");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(false);

  const operatorName = user?.displayName ?? user?.email ?? "";

  const handleSubmit = async () => {
    const qty = parseFloat(cartons);
    if (!cartons || isNaN(qty) || qty <= 0) {
      Alert.alert("Invalid Quantity", "Enter a valid number of cartons.");
      return;
    }
    if (!batchId.trim()) {
      Alert.alert("Missing Batch ID", "Please enter or generate a batch ID.");
      return;
    }
    if (!user) {
      Alert.alert("Not signed in");
      return;
    }

    setLoading(true);

    const payload = {
      batchId: batchId.trim().toUpperCase(),
      quantityProduced: qty,
      unit: "cartons",
      operatorName,
      date: new Date().toISOString(),
      notes: notes.trim() || null,
      userId: user.uid,
    };

    try {
      const net = await NetInfo.fetch();

      if (net.isConnected) {
        await firestore()
          .collection("productions")
          .add({
            ...payload,
            timestamp: firestore.FieldValue.serverTimestamp(),
          });

        Alert.alert(
          "Batch Recorded",
          `${qty.toLocaleString()} cartons saved under batch ${payload.batchId}.`,
          [{ text: "OK", onPress: () => router.replace("/(main)/production") }],
        );
      } else {
        const raw = await AsyncStorage.getItem("offline_productions");
        const queue = raw ? JSON.parse(raw) : [];
        queue.push(payload);
        await AsyncStorage.setItem(
          "offline_productions",
          JSON.stringify(queue),
        );

        Alert.alert(
          "Saved Offline",
          `Batch ${payload.batchId} queued — will sync when back online.`,
          [{ text: "OK", onPress: () => router.replace("/(main)/production") }],
        );
      }
    } catch (e) {
      console.error("Batch save error:", e);
      Alert.alert("Error", "Failed to save batch. Please try again.");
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
          showsVerticalScrollIndicator={false}
        >
          {/* Back */}
          <TouchableOpacity onPress={() => router.back()} style={styles.back}>
            <Ionicons name="arrow-back" size={22} color="#3e4e3e" />
            <Text style={styles.backText}>Production</Text>
          </TouchableOpacity>

          <Text style={styles.title}>Record New Batch</Text>

          {/* ── Batch ID ── */}
          <Text style={styles.fieldLabel}>Batch ID</Text>
          <View style={styles.inputRow}>
            <View style={[styles.inputBox, { flex: 1 }]}>
              <Ionicons
                name="barcode-outline"
                size={18}
                color="#6b7a58"
                style={styles.inputIcon}
              />
              <TextInput
                style={styles.input}
                value={batchId}
                onChangeText={(v) => setBatchId(v.toUpperCase())}
                autoCapitalize="characters"
                placeholder="e.g. B2504-001"
                placeholderTextColor="#a0aa94"
              />
            </View>
            <TouchableOpacity
              onPress={() => setBatchId(genBatchId())}
              style={styles.refreshBtn}
            >
              <Ionicons name="refresh" size={18} color="#d97706" />
            </TouchableOpacity>
          </View>

          {/* ── Operator (read-only) ── */}
          <Text style={styles.fieldLabel}>Operator</Text>
          <View style={[styles.inputBox, styles.readonlyBox]}>
            <Ionicons
              name="person-circle-outline"
              size={18}
              color="#6b7a58"
              style={styles.inputIcon}
            />
            <Text style={styles.readonlyText}>{operatorName}</Text>
          </View>

          {/* ── Cartons ── */}
          <Text style={styles.fieldLabel}>Cartons Produced</Text>
          <View style={styles.inputBox}>
            <Ionicons
              name="cube-outline"
              size={18}
              color="#6b7a58"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="0"
              placeholderTextColor="#a0aa94"
              keyboardType="numeric"
              value={cartons}
              onChangeText={setCartons}
            />
            <View style={styles.unitBadge}>
              <Text style={styles.unitText}>cartons</Text>
            </View>
          </View>

          {/* ── Date (read-only) ── */}
          <Text style={styles.fieldLabel}>Date</Text>
          <View style={[styles.inputBox, styles.readonlyBox]}>
            <Ionicons
              name="calendar-outline"
              size={18}
              color="#6b7a58"
              style={styles.inputIcon}
            />
            <Text style={styles.readonlyText}>{new Date().toDateString()}</Text>
          </View>

          {/* ── Notes ── */}
          <Text style={styles.fieldLabel}>Notes (optional)</Text>
          <TextInput
            style={styles.textarea}
            placeholder="e.g. New flavour batch, equipment notes..."
            placeholderTextColor="#a0aa94"
            multiline
            numberOfLines={3}
            value={notes}
            onChangeText={setNotes}
            textAlignVertical="top"
          />

          {/* ── Preview card ── */}
          {cartons &&
            !isNaN(parseFloat(cartons)) &&
            parseFloat(cartons) > 0 && (
              <View style={styles.previewCard}>
                <Ionicons name="checkmark-circle" size={18} color="#d97706" />
                <Text style={styles.previewText}>
                  Recording{" "}
                  <Text style={styles.previewBold}>
                    {parseFloat(cartons).toLocaleString()} cartons
                  </Text>{" "}
                  under batch <Text style={styles.previewBold}>{batchId}</Text>
                </Text>
              </View>
            )}

          {/* ── Submit ── */}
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
                <Text style={styles.submitText}>Record Batch</Text>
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
    marginBottom: 28,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#4e5c46",
    marginBottom: 7,
  },
  inputRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
    alignItems: "center",
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dde5d0",
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 16,
    elevation: 1,
  },
  inputIcon: { marginRight: 9 },
  input: { flex: 1, fontSize: 15, fontFamily: "outfit", color: "#3e4e3e" },
  readonlyBox: { backgroundColor: "#f0f4ea", marginBottom: 16 },
  readonlyText: { fontSize: 15, fontFamily: "outfit", color: "#6b7a58" },
  refreshBtn: {
    width: 52,
    height: 52,
    backgroundColor: "#fef3c7",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#fcd34d",
  },
  unitBadge: {
    backgroundColor: "#fef3c7",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginLeft: 6,
  },
  unitText: { fontSize: 12, fontFamily: "outfit-bold", color: "#78350f" },
  textarea: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#dde5d0",
    padding: 14,
    fontSize: 14,
    fontFamily: "outfit",
    color: "#3e4e3e",
    height: 90,
    marginBottom: 20,
  },
  previewCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    backgroundColor: "#fef3c7",
    borderRadius: 14,
    padding: 14,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#fcd34d",
  },
  previewText: {
    flex: 1,
    fontSize: 14,
    fontFamily: "outfit",
    color: "#78350f",
    lineHeight: 20,
  },
  previewBold: { fontFamily: "outfit-bold", color: "#78350f" },
  submitBtn: {
    backgroundColor: "#d97706",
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
