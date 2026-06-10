import { Ionicons } from "@expo/vector-icons";
import auth from "@react-native-firebase/auth";
import firestore from "@react-native-firebase/firestore";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { formatCurrency } from "../../utils/formatting";

type Stats = {
  todaySales: number;
  todayRevenue: number;
  todayProduced: number;
  todayExpenses: number;
  outstandingDebt: number;
};

export default function Dashboard() {
  const user = auth().currentUser;
  const router = useRouter();

  const [stats, setStats] = useState<Stats | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const firstName = user?.displayName?.split(" ")[0] ?? "there";

  const fetchStats = async () => {
    if (!user) return;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    // Firestore queries are batched
    const [txSnap, prodSnap, expSnap] = await Promise.all([
      firestore()
        .collection("transactions")
        .where("userId", "==", user.uid)
        .where("timestamp", ">=", todayStart.toISOString())
        .get(),
      firestore()
        .collection("productions")
        .where("userId", "==", user.uid)
        .where("date", ">=", todayStart.toISOString())
        .get(),
      firestore()
        .collection("expenses")
        .where("userId", "==", user.uid)
        .where("date", ">=", todayStart.toISOString())
        .get(),
    ]);

    let todayRevenue = 0,
      outstandingDebt = 0;
    txSnap.forEach((d) => {
      todayRevenue += Number(d.data().amountPaid) || 0;
      outstandingDebt += Number(d.data().outstandingBalance) || 0;
    });

    let todayProduced = 0;
    prodSnap.forEach((d) => {
      todayProduced += Number(d.data().quantityProduced) || 0;
    });

    let todayExpenses = 0;
    expSnap.forEach((d) => {
      todayExpenses += Number(d.data().totalAmount) || 0;
    });

    setStats({
      todaySales: txSnap.size,
      todayRevenue,
      todayProduced,
      todayExpenses,
      outstandingDebt,
    });
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchStats();
    setRefreshing(false);
  };

  const STAT_CARDS = stats
    ? [
        {
          label: "Revenue today",
          value: formatCurrency(stats.todayRevenue),
          icon: "cash-outline",
          color: "#dcfce7",
          textColor: "#166534",
        },
        {
          label: "Sales today",
          value: String(stats.todaySales),
          icon: "receipt-outline",
          color: "#ccfbf1",
          textColor: "#115e59",
        },
        {
          label: "Produced today",
          value: `${stats.todayProduced} L`,
          icon: "beaker-outline",
          color: "#fef3c7",
          textColor: "#78350f",
        },
        {
          label: "Expenses today",
          value: formatCurrency(stats.todayExpenses),
          icon: "wallet-outline",
          color: "#ffe4e6",
          textColor: "#9f1239",
        },
        {
          label: "Outstanding",
          value: formatCurrency(stats.outstandingDebt),
          icon: "time-outline",
          color: "#faf5ff",
          textColor: "#6b21a8",
        },
      ]
    : [];

  const QUICK_ACTIONS = [
    {
      label: "New Sale",
      icon: "add-circle",
      route: "/sales/new-sale",
      bg: "#0d9488",
    },
    {
      label: "New Batch",
      icon: "beaker",
      route: "/production/new-batch",
      bg: "#d97706",
    },
    {
      label: "Log Expense",
      icon: "wallet",
      route: "/expenses/new-expense",
      bg: "#dc2626",
    },
    { label: "All Sales", icon: "list", route: "/sales", bg: "#7ab85c" },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome Here,</Text>
            <Text style={styles.name}>{firstName} 👋</Text>
          </View>
          <TouchableOpacity
            style={styles.notifBtn}
            onPress={() => router.push("/profile/notifications")}
          >
            <Ionicons name="notifications-outline" size={24} color="#3e4e3e" />
          </TouchableOpacity>
        </View>

        {/* Stats */}
        {stats === null ? (
          <ActivityIndicator
            size="large"
            color="#a8cf45"
            style={{ marginVertical: 32 }}
          />
        ) : (
          <View style={styles.statsGrid}>
            {STAT_CARDS.map((c) => (
              <View
                key={c.label}
                style={[styles.statCard, { backgroundColor: c.color }]}
              >
                <Ionicons name={c.icon as any} size={20} color={c.textColor} />
                <Text style={[styles.statValue, { color: c.textColor }]}>
                  {c.value}
                </Text>
                <Text style={[styles.statLabel, { color: c.textColor }]}>
                  {c.label}
                </Text>
              </View>
            ))}
          </View>
        )}

        {/* Quick actions */}
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.actionsRow}>
          {QUICK_ACTIONS.map((a) => (
            <TouchableOpacity
              key={a.route}
              style={[styles.actionBtn, { backgroundColor: a.bg }]}
              onPress={() => router.push(a.route as any)}
              activeOpacity={0.85}
            >
              <Ionicons name={a.icon as any} size={26} color="#fff" />
              <Text style={styles.actionLabel}>{a.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f5f3" },
  scroll: { padding: 20, paddingBottom: 32 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
  },
  greeting: { fontSize: 14, fontFamily: "outfit", color: "#6b7a58" },
  name: { fontSize: 24, fontFamily: "outfit-bold", color: "#3e4e3e" },
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 28,
  },
  statCard: {
    width: "47%",
    borderRadius: 16,
    padding: 16,
    gap: 6,
    elevation: 1,
  },
  statValue: { fontSize: 20, fontFamily: "outfit-bold" },
  statLabel: { fontSize: 12, fontFamily: "outfit-medium" },
  sectionTitle: {
    fontSize: 17,
    fontFamily: "outfit-bold",
    color: "#3e4e3e",
    marginBottom: 14,
  },
  actionsRow: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  actionBtn: {
    width: "47%",
    borderRadius: 16,
    padding: 18,
    alignItems: "center",
    gap: 8,
    elevation: 3,
  },
  actionLabel: {
    color: "#fff",
    fontFamily: "outfit-bold",
    fontSize: 13,
    textAlign: "center",
  },
});
