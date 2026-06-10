import { Ionicons } from "@expo/vector-icons";
import auth from "@react-native-firebase/auth";
import firestore from "@react-native-firebase/firestore";
import { Canvas, Circle, Line, Path, Skia } from "@shopify/react-native-skia";
import { startOfWeek } from "date-fns";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateRangePicker, {
  DateRange,
  getPresets,
} from "../../components/DateRangePicker";
import MonthSelector, {
  MonthYear,
  currentMonth,
  monthLabel,
  monthRange,
} from "../../components/MonthSelector";
import { formatCurrency, formatDate } from "../../utils/formatting";
import { generateAndSharePDF } from "../../utils/reportPdf";

const W = Dimensions.get("window").width - 40;

// ── Online thresholds ─────────────────────────────────────────────────────────
const ONLINE_MS = 3 * 60 * 1000;
const RECENT_MS = 30 * 60 * 1000;

// ── Skia line chart ───────────────────────────────────────────────────────────
function SkiaLineChart({
  data,
  height = 150,
}: {
  data: number[];
  height?: number;
}) {
  const pts = data.length < 2 ? [...data, 0] : data;
  const stepX = W / (pts.length - 1);
  const maxY = Math.max(...pts, 1);
  const minY = Math.min(...pts, 0);
  const toY = (v: number) =>
    height - ((v - minY) / (maxY - minY)) * height * 0.85;
  const path = Skia.Path.Make();
  pts.forEach((v, i) => {
    const x = i * stepX,
      y = toY(v);
    if (i === 0) path.moveTo(x, y);
    else {
      const px = (i - 1) * stepX,
        py = toY(pts[i - 1]);
      path.quadTo((px + x) / 2, (py + y) / 2, x, y);
    }
  });
  return (
    <View style={{ borderRadius: 14, overflow: "hidden" }}>
      <LinearGradient
        colors={["#e0f7e9", "#d1f2e8"]}
        style={{ width: W, height, borderRadius: 14 }}
      >
        <Canvas style={{ width: W, height }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Line
              key={i}
              p1={{ x: 0, y: (i * height) / 4 }}
              p2={{ x: W, y: (i * height) / 4 }}
              color="#c8f0dc"
              style="stroke"
              strokeWidth={1}
            />
          ))}
          <Path
            path={path}
            style="stroke"
            strokeWidth={2.5}
            color="rgba(5,150,105,1)"
          />
          {pts.map((v, i) => (
            <Circle
              key={i}
              cx={i * stepX}
              cy={toY(v)}
              r={4}
              color="#a7f3d0"
              style="fill"
            >
              <Circle
                cx={i * stepX}
                cy={toY(v)}
                r={4}
                color="#10b981"
                style="stroke"
                strokeWidth={2}
              />
            </Circle>
          ))}
        </Canvas>
      </LinearGradient>
    </View>
  );
}

// ── Types ─────────────────────────────────────────────────────────────────────
type UserStatus = "online" | "recent" | "offline";
type AppUser = {
  uid: string;
  displayName: string;
  email: string;
  role: string;
  lastSeen?: Date;
  status: UserStatus;
};
type DayActivity = {
  dateKey: string;
  label: string;
  sales: number;
  revenue: number;
  expenses: number;
  cartons: number;
};
type MonthlyPL = {
  revenue: number;
  expenses: number;
  debt: number;
  cartons: number;
  txCount: number;
  profit: number;
};
type ReportData = {
  revenue: number;
  expenses: number;
  debt: number;
  cartons: number;
  txCount: number;
  profit: number;
  byOperator: Record<string, { count: number; amount: number }>;
  byExpCat: Record<string, number>;
  byMethod: Record<string, { count: number; amount: number }>;
  periodLabel: string;
  periodStart: string;
  periodEnd: string;
};

// ── Helpers ───────────────────────────────────────────────────────────────────
function getUserStatus(online?: boolean, lastSeen?: Date): UserStatus {
  if (!lastSeen) return "offline";
  const ago = Date.now() - lastSeen.getTime();
  if (online && ago < ONLINE_MS) return "online";
  if (ago < RECENT_MS) return "recent";
  return "offline";
}
function statusColor(s: UserStatus) {
  return s === "online" ? "#22c55e" : s === "recent" ? "#f59e0b" : "#d1d5db";
}
function timeAgo(d?: Date) {
  if (!d) return "never";
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
function initials(n: string) {
  return (
    n
      .split(" ")
      .map((w) => w[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "?"
  );
}
const AVC = ["#0d9488", "#7ab85c", "#d97706", "#7c3aed", "#db2777", "#2563eb"];
function avc(uid: string) {
  return AVC[
    uid.split("").reduce((a, c) => a + c.charCodeAt(0), 0) % AVC.length
  ];
}
function tsDate(ts: any): Date | null {
  if (!ts) return null;
  if (typeof ts.toDate === "function") return ts.toDate();
  if (typeof ts === "string") return new Date(ts);
  return null;
}
function dayKey(d: Date) {
  return d.toISOString().slice(0, 10);
}
function dayLabel(d: Date) {
  return d.toLocaleDateString("en-UG", { weekday: "short", day: "numeric" });
}

// ─────────────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const router = useRouter();
  const userName = auth().currentUser?.displayName ?? "Admin";

  const [dropdown, setDropdown] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [weeklyTx, setWeeklyTx] = useState<number[]>(Array(7).fill(0));
  const [weeklyExp, setWeeklyExp] = useState<number[]>(Array(7).fill(0));
  const [selMonth, setSelMonth] = useState<MonthYear>(currentMonth());
  const [monthlyPL, setMonthlyPL] = useState<MonthlyPL | null>(null);
  const [dailyActivity, setDailyActivity] = useState<DayActivity[]>([]);
  const [showReport, setShowReport] = useState(false);
  const [reportRange, setReportRange] = useState<DateRange>(getPresets()[2]);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [showAllUsers, setShowAllUsers] = useState(false);

  // ── Master fetch ─────────────────────────────────────────────────────────
  const fetchAll = async () => {
    const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
    const { start: mStart, end: mEnd } = monthRange(selMonth);

    const [txSnap, expSnap, prodSnap, usersSnap] = await Promise.all([
      firestore().collection("transactions").get(),
      firestore().collection("expenses").get(),
      firestore().collection("productions").get(),
      firestore().collection("users").get(),
    ]);

    const perDay = Array(7).fill(0);
    const expDay = Array(7).fill(0);
    const dayMap: Record<string, DayActivity> = {};
    let mRev = 0,
      mExp = 0,
      mDebt = 0,
      mCtn = 0,
      mTx = 0;

    txSnap.forEach((d) => {
      const data = d.data(),
        ts = tsDate(data.timestamp);
      const paid = Number(data.amountPaid) || 0,
        debt = Number(data.outstandingBalance) || 0;
      if (ts) {
        const diff = Math.floor(
          (ts.getTime() - weekStart.getTime()) / 86400000,
        );
        if (diff >= 0 && diff < 7) perDay[diff]++;
        if (ts >= mStart && ts <= mEnd) {
          mRev += paid;
          mDebt += debt;
          mTx++;
          const dk = dayKey(ts);
          if (!dayMap[dk])
            dayMap[dk] = {
              dateKey: dk,
              label: dayLabel(ts),
              sales: 0,
              revenue: 0,
              expenses: 0,
              cartons: 0,
            };
          dayMap[dk].sales++;
          dayMap[dk].revenue += paid;
        }
      }
    });
    setWeeklyTx([...perDay]);

    expSnap.forEach((d) => {
      const data = d.data(),
        ts = tsDate(data.timestamp) ?? (data.date ? new Date(data.date) : null);
      const amt = Number(data.totalAmount) || 0;
      if (ts) {
        const diff = Math.floor(
          (ts.getTime() - weekStart.getTime()) / 86400000,
        );
        if (diff >= 0 && diff < 7) expDay[diff] += amt;
        if (ts >= mStart && ts <= mEnd) {
          mExp += amt;
          const dk = dayKey(ts);
          if (!dayMap[dk])
            dayMap[dk] = {
              dateKey: dk,
              label: dayLabel(ts),
              sales: 0,
              revenue: 0,
              expenses: 0,
              cartons: 0,
            };
          dayMap[dk].expenses += amt;
        }
      }
    });
    setWeeklyExp([...expDay]);

    prodSnap.forEach((d) => {
      const data = d.data(),
        ts = tsDate(data.timestamp) ?? (data.date ? new Date(data.date) : null);
      const qty = Number(data.quantityProduced) || 0;
      if (ts && ts >= mStart && ts <= mEnd) {
        mCtn += qty;
        const dk = dayKey(ts);
        if (!dayMap[dk])
          dayMap[dk] = {
            dateKey: dk,
            label: dayLabel(ts),
            sales: 0,
            revenue: 0,
            expenses: 0,
            cartons: 0,
          };
        dayMap[dk].cartons += qty;
      }
    });

    setMonthlyPL({
      revenue: mRev,
      expenses: mExp,
      debt: mDebt,
      cartons: mCtn,
      txCount: mTx,
      profit: mRev - mExp,
    });
    setDailyActivity(
      Object.values(dayMap).sort((a, b) => b.dateKey.localeCompare(a.dateKey)),
    );

    const appUsers: AppUser[] = usersSnap.docs.map((d) => {
      const data = d.data(),
        lastSeen = data.lastSeen?.toDate?.() as Date | undefined;
      return {
        uid: d.id,
        displayName: data.displayName ?? data.email ?? "Unknown",
        email: data.email ?? "",
        role: data.role ?? "user",
        lastSeen,
        status: getUserStatus(data.isOnline, lastSeen),
      };
    });
    appUsers.sort((a, b) => {
      const o = { online: 0, recent: 1, offline: 2 };
      return o[a.status] !== o[b.status]
        ? o[a.status] - o[b.status]
        : a.displayName.localeCompare(b.displayName);
    });
    setUsers(appUsers);
  };

  useEffect(() => {
    fetchAll();
  }, [selMonth]);
  useEffect(() => {
    const id = setInterval(fetchAll, 30_000);
    return () => clearInterval(id);
  }, [selMonth]);
  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
  };

  // ── Report generator ─────────────────────────────────────────────────────
  const generateReport = async () => {
    setReportLoading(true);
    const { start, end } = reportRange;
    try {
      const [txSnap, expSnap, prodSnap] = await Promise.all([
        firestore().collection("transactions").get(),
        firestore().collection("expenses").get(),
        firestore().collection("productions").get(),
      ]);
      let revenue = 0,
        debt = 0,
        cartons = 0,
        txCount = 0;
      const byOperator: Record<string, { count: number; amount: number }> = {};
      const byMethod: Record<string, { count: number; amount: number }> = {};
      txSnap.forEach((d) => {
        const data = d.data(),
          ts = tsDate(data.timestamp);
        if (!ts || ts < start || ts > end) return;
        const paid = Number(data.amountPaid) || 0;
        revenue += paid;
        debt += Number(data.outstandingBalance) || 0;
        txCount++;
        const op = data.operatorName || "Unknown";
        if (!byOperator[op]) byOperator[op] = { count: 0, amount: 0 };
        byOperator[op].count++;
        byOperator[op].amount += paid;
        const m = data.paymentMethod || "pending";
        if (!byMethod[m]) byMethod[m] = { count: 0, amount: 0 };
        byMethod[m].count++;
        byMethod[m].amount += paid;
      });
      let expenses = 0;
      const byExpCat: Record<string, number> = {};
      expSnap.forEach((d) => {
        const data = d.data(),
          ts =
            tsDate(data.timestamp) ?? (data.date ? new Date(data.date) : null);
        if (!ts || ts < start || ts > end) return;
        const amt = Number(data.totalAmount) || 0;
        expenses += amt;
        byExpCat[data.category || "Other"] =
          (byExpCat[data.category || "Other"] || 0) + amt;
      });
      prodSnap.forEach((d) => {
        const data = d.data(),
          ts =
            tsDate(data.timestamp) ?? (data.date ? new Date(data.date) : null);
        if (!ts || ts < start || ts > end) return;
        cartons += Number(data.quantityProduced) || 0;
      });
      setReportData({
        revenue,
        expenses,
        debt,
        cartons,
        txCount,
        profit: revenue - expenses,
        byOperator,
        byExpCat,
        byMethod,
        periodLabel: reportRange.label,
        periodStart: formatDate(start),
        periodEnd: formatDate(end),
      });
    } finally {
      setReportLoading(false);
    }
  };

  // ── PDF download ─────────────────────────────────────────────────────────
  const handleDownloadPDF = async () => {
    if (!reportData) return;
    setPdfLoading(true);
    try {
      await generateAndSharePDF(reportData);
    } catch (e: any) {
      Alert.alert("PDF Error", e.message ?? "Could not generate PDF.");
    } finally {
      setPdfLoading(false);
    }
  };

  // ── Derived ───────────────────────────────────────────────────────────────
  const sellers = users.filter((u) => u.role !== "admin");
  const onlineCount = sellers.filter((u) => u.status === "online").length;
  const recentCount = sellers.filter((u) => u.status === "recent").length;
  const offlineCount = sellers.length - onlineCount - recentCount;
  const displayUsers = showAllUsers ? sellers : sellers.slice(0, 5);
  const pl = monthlyPL;

  return (
    <SafeAreaView style={styles.safe}>
      {/* ── Header ── */}
      <LinearGradient colors={["#10b981", "#34d399"]} style={styles.gradHeader}>
        <View>
          <Text style={styles.welcome}>Welcome back,</Text>
          <Text style={styles.headerName}>{userName}</Text>
        </View>
        <View style={styles.headerRight}>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>{onlineCount} online</Text>
          </View>
          <TouchableOpacity
            onPress={() => setDropdown(true)}
            style={styles.avatarBtn}
          >
            <Ionicons name="people" size={26} color="rgba(255,255,255,0.9)" />
          </TouchableOpacity>
        </View>
      </LinearGradient>

      {/* ── Dropdown ── */}
      <Modal
        visible={dropdown}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdown(false)}
      >
        <Pressable
          style={styles.modalOverlay}
          onPress={() => setDropdown(false)}
        >
          <View style={styles.dropdown}>
            {[
              {
                label: "All Transactions",
                icon: "clipboard-outline",
                color: "#10b981",
                route: "/admin/records",
              },
              {
                label: "Productions",
                icon: "beaker-outline",
                color: "#d97706",
                route: "/admin/productions",
              },
              {
                label: "Expenses",
                icon: "wallet-outline",
                color: "#dc2626",
                route: "/admin/expenses",
              },
            ].map((item) => (
              <TouchableOpacity
                key={item.route}
                style={styles.dropdownItem}
                onPress={() => {
                  setDropdown(false);
                  router.push(item.route as any);
                }}
              >
                <Ionicons
                  name={item.icon as any}
                  size={20}
                  color={item.color}
                  style={{ marginRight: 12 }}
                />
                <Text style={[styles.dropdownText, { color: "#065f46" }]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
            <View style={styles.dropdownDivider} />
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={async () => {
                await auth().signOut();
                router.replace("/admin/login");
              }}
            >
              <Ionicons
                name="power-outline"
                size={20}
                color="#ef4444"
                style={{ marginRight: 12 }}
              />
              <Text style={[styles.dropdownText, { color: "#ef4444" }]}>
                Logout
              </Text>
            </TouchableOpacity>
          </View>
        </Pressable>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* ═══════════════════════════════════════════════════════════════
            1 — MONTHLY P&L
        ═══════════════════════════════════════════════════════════════ */}
        <View style={styles.secRow}>
          <Text style={styles.secTitle}>Monthly P&L</Text>
          <MonthSelector
            value={selMonth}
            onChange={setSelMonth}
            accentColor="#10b981"
          />
        </View>

        {pl && (
          <>
            <View
              style={[
                styles.profitCard,
                { backgroundColor: pl.profit >= 0 ? "#065f46" : "#991b1b" },
              ]}
            >
              <View>
                <Text style={styles.profitLabel}>
                  {pl.profit >= 0 ? "Net Profit" : "Net Loss"}
                </Text>
                <Text style={styles.profitValue}>
                  {formatCurrency(Math.abs(pl.profit))}
                </Text>
                <Text style={styles.profitSub}>{monthLabel(selMonth)}</Text>
              </View>
              <Ionicons
                name={pl.profit >= 0 ? "trending-up" : "trending-down"}
                size={36}
                color="rgba(255,255,255,0.6)"
              />
            </View>

            <View style={styles.kpiGrid}>
              {[
                {
                  l: "Revenue",
                  v: formatCurrency(pl.revenue),
                  bg: "#d1fae5",
                  fg: "#065f46",
                },
                {
                  l: "Expenses",
                  v: formatCurrency(pl.expenses),
                  bg: "#fee2e2",
                  fg: "#991b1b",
                },
                {
                  l: "Debt",
                  v: formatCurrency(pl.debt),
                  bg: "#fef3c7",
                  fg: "#78350f",
                },
                {
                  l: "Produced",
                  v: `${pl.cartons.toLocaleString()} ctn`,
                  bg: "#ede9fe",
                  fg: "#4c1d95",
                },
                {
                  l: "Sales",
                  v: String(pl.txCount),
                  bg: "#ccfbf1",
                  fg: "#134e4a",
                },
                {
                  l: "Margin",
                  v:
                    pl.revenue > 0
                      ? `${((pl.profit / pl.revenue) * 100).toFixed(1)}%`
                      : "—",
                  bg: pl.profit >= 0 ? "#dcfce7" : "#fee2e2",
                  fg: pl.profit >= 0 ? "#166534" : "#991b1b",
                },
              ].map((k) => (
                <View
                  key={k.l}
                  style={[styles.kpiCard, { backgroundColor: k.bg }]}
                >
                  <Text style={[styles.kpiVal, { color: k.fg }]}>{k.v}</Text>
                  <Text style={[styles.kpiLbl, { color: k.fg }]}>{k.l}</Text>
                </View>
              ))}
            </View>
          </>
        )}

        {/* Daily activity */}
        {dailyActivity.length > 0 && (
          <>
            <Text style={styles.subTitle}>
              Daily Activity — {monthLabel(selMonth)}
            </Text>
            {dailyActivity.map((day) => (
              <View key={day.dateKey} style={styles.dayRow}>
                <View style={styles.dayLabelBox}>
                  <Text style={styles.dayLabel}>{day.label}</Text>
                </View>
                <View style={styles.dayStats}>
                  {day.sales > 0 && (
                    <View style={styles.dayStat}>
                      <Ionicons
                        name="receipt-outline"
                        size={12}
                        color="#0d9488"
                      />
                      <Text style={[styles.dayStatTxt, { color: "#0d9488" }]}>
                        {day.sales} sales · {formatCurrency(day.revenue)}
                      </Text>
                    </View>
                  )}
                  {day.expenses > 0 && (
                    <View style={styles.dayStat}>
                      <Ionicons
                        name="wallet-outline"
                        size={12}
                        color="#dc2626"
                      />
                      <Text style={[styles.dayStatTxt, { color: "#dc2626" }]}>
                        {formatCurrency(day.expenses)} expenses
                      </Text>
                    </View>
                  )}
                  {day.cartons > 0 && (
                    <View style={styles.dayStat}>
                      <Ionicons name="cube-outline" size={12} color="#d97706" />
                      <Text style={[styles.dayStatTxt, { color: "#d97706" }]}>
                        {day.cartons} cartons
                      </Text>
                    </View>
                  )}
                </View>
                <Text
                  style={[
                    styles.dayNet,
                    {
                      color:
                        day.revenue - day.expenses >= 0 ? "#065f46" : "#dc2626",
                    },
                  ]}
                >
                  {day.revenue - day.expenses >= 0 ? "+" : ""}
                  {formatCurrency(day.revenue - day.expenses)}
                </Text>
              </View>
            ))}
          </>
        )}
        {dailyActivity.length === 0 && pl && (
          <View style={styles.emptyDay}>
            <Text style={styles.emptyTxt}>
              No activity in {monthLabel(selMonth)}
            </Text>
          </View>
        )}

        {/* ═══════════════════════════════════════════════════════════════
            2 — REPORT GENERATOR
        ═══════════════════════════════════════════════════════════════ */}
        <View style={styles.reportBox}>
          <View style={styles.secRow}>
            <Text style={styles.secTitle}>Generate Report</Text>
            <DateRangePicker
              selected={reportRange}
              onChange={(r) => {
                setReportRange(r);
                setReportData(null);
              }}
              accentColor="#7c3aed"
            />
          </View>
          <TouchableOpacity
            style={[styles.generateBtn, reportLoading && { opacity: 0.7 }]}
            onPress={() => {
              generateReport();
              setShowReport(true);
            }}
            disabled={reportLoading}
          >
            <Ionicons name="bar-chart-outline" size={18} color="#fff" />
            <Text style={styles.generateBtnText}>
              {reportLoading
                ? "Generating…"
                : `View Report · ${reportRange.label}`}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ═══════════════════════════════════════════════════════════════
            3 — ACTIVE USERS
        ═══════════════════════════════════════════════════════════════ */}
        <View style={styles.usersPanel}>
          <View style={styles.secRow}>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 7 }}
            >
              <Ionicons name="people" size={17} color="#065f46" />
              <Text style={styles.secTitle}>Field Sellers</Text>
              <View style={styles.totalBadge}>
                <Text style={styles.totalBadgeTxt}>{sellers.length}</Text>
              </View>
            </View>
            <View style={styles.chips}>
              {[
                { color: "#22c55e", count: onlineCount },
                { color: "#f59e0b", count: recentCount },
                { color: "#9ca3af", count: offlineCount },
              ].map(({ color, count }, i) => (
                <View
                  key={i}
                  style={[styles.chip, { borderColor: color + "55" }]}
                >
                  <View style={[styles.chipDot, { backgroundColor: color }]} />
                  <Text style={[styles.chipTxt, { color }]}>{count}</Text>
                </View>
              ))}
            </View>
          </View>
          <View style={styles.panelDivider} />
          {sellers.length === 0 ? (
            <Text style={styles.emptyTxt}>No field sellers yet.</Text>
          ) : (
            displayUsers.map((u, idx) => (
              <View
                key={u.uid}
                style={[
                  styles.userRow,
                  idx < displayUsers.length - 1 && styles.userRowBorder,
                ]}
              >
                <View style={styles.avatarWrap}>
                  <View
                    style={[styles.avatar, { backgroundColor: avc(u.uid) }]}
                  >
                    <Text style={styles.avatarTxt}>
                      {initials(u.displayName)}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.onlineBadge,
                      { backgroundColor: statusColor(u.status) },
                    ]}
                  />
                </View>
                <View style={styles.userInfo}>
                  <Text style={styles.userDN} numberOfLines={1}>
                    {u.displayName}
                  </Text>
                  <Text style={styles.userEmail} numberOfLines={1}>
                    {u.email}
                  </Text>
                </View>
                <View style={styles.userRight}>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: statusColor(u.status) + "22" },
                    ]}
                  >
                    <View
                      style={[
                        styles.statusPillDot,
                        { backgroundColor: statusColor(u.status) },
                      ]}
                    />
                    <Text
                      style={[
                        styles.statusPillTxt,
                        { color: statusColor(u.status) },
                      ]}
                    >
                      {u.status === "online"
                        ? "Online"
                        : u.status === "recent"
                          ? "Recent"
                          : "Offline"}
                    </Text>
                  </View>
                  <Text style={styles.lastSeen}>{timeAgo(u.lastSeen)}</Text>
                </View>
              </View>
            ))
          )}
          {sellers.length > 5 && (
            <TouchableOpacity
              style={styles.showMoreBtn}
              onPress={() => setShowAllUsers((p) => !p)}
            >
              <Text style={styles.showMoreTxt}>
                {showAllUsers
                  ? "Show less"
                  : `View all ${sellers.length} sellers`}
              </Text>
              <Ionicons
                name={showAllUsers ? "chevron-up" : "chevron-down"}
                size={14}
                color="#0d9488"
              />
            </TouchableOpacity>
          )}
        </View>

        {/* ═══════════════════════════════════════════════════════════════
            4 — WEEKLY CHARTS
        ═══════════════════════════════════════════════════════════════ */}
        <Text style={styles.secTitle}>This Week — Transactions</Text>
        <View style={styles.xLabels}>
          {["M", "T", "W", "T", "F", "S", "S"].map((l, i) => (
            <Text key={i} style={styles.xLabel}>
              {l}
            </Text>
          ))}
        </View>
        <SkiaLineChart data={weeklyTx} />

        <Text style={[styles.secTitle, { marginTop: 20 }]}>
          This Week — Expenses
        </Text>
        <View style={styles.xLabels}>
          {["M", "T", "W", "T", "F", "S", "S"].map((l, i) => (
            <Text key={i} style={styles.xLabel}>
              {l}
            </Text>
          ))}
        </View>
        <SkiaLineChart data={weeklyExp} />
      </ScrollView>

      {/* ═══════════════════════════════════════════════════════════════
          REPORT MODAL
      ═══════════════════════════════════════════════════════════════ */}
      <Modal
        visible={showReport}
        transparent
        animationType="slide"
        onRequestClose={() => setShowReport(false)}
      >
        <View style={styles.reportModalBg}>
          <View style={styles.reportSheet}>
            {/* Modal header */}
            <View style={styles.reportHeader}>
              <View>
                <Text style={styles.reportTitle}>Business Report</Text>
                <Text style={styles.periodBadge}>{reportRange.label}</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowReport(false)}
                style={styles.closeBtn}
              >
                <Ionicons name="close" size={20} color="#374151" />
              </TouchableOpacity>
            </View>

            {reportLoading && (
              <View style={{ padding: 48, alignItems: "center" }}>
                <Text
                  style={{
                    fontFamily: "outfit-medium",
                    color: "#9ca3af",
                    fontSize: 14,
                  }}
                >
                  Generating report…
                </Text>
              </View>
            )}

            {!reportLoading && reportData && (
              <>
                {/* ── Download PDF button ── */}
                <TouchableOpacity
                  style={[styles.pdfBtn, pdfLoading && { opacity: 0.7 }]}
                  onPress={handleDownloadPDF}
                  disabled={pdfLoading}
                >
                  {pdfLoading ? (
                    <Text style={styles.pdfBtnText}>Preparing PDF…</Text>
                  ) : (
                    <>
                      <Ionicons
                        name="download-outline"
                        size={18}
                        color="#fff"
                      />
                      <Text style={styles.pdfBtnText}>Download PDF</Text>
                    </>
                  )}
                </TouchableOpacity>

                <ScrollView
                  showsVerticalScrollIndicator={false}
                  style={{ marginTop: 4 }}
                >
                  {/* Profit hero */}
                  <View
                    style={[
                      styles.profitCard,
                      {
                        backgroundColor:
                          reportData.profit >= 0 ? "#065f46" : "#991b1b",
                        marginBottom: 16,
                      },
                    ]}
                  >
                    <View>
                      <Text style={styles.profitLabel}>
                        {reportData.profit >= 0 ? "Net Profit" : "Net Loss"}
                      </Text>
                      <Text style={styles.profitValue}>
                        {formatCurrency(Math.abs(reportData.profit))}
                      </Text>
                      <Text style={styles.profitSub}>
                        {reportData.periodStart} – {reportData.periodEnd}
                      </Text>
                    </View>
                    <Ionicons
                      name={
                        reportData.profit >= 0 ? "trending-up" : "trending-down"
                      }
                      size={36}
                      color="rgba(255,255,255,0.6)"
                    />
                  </View>

                  {/* KPIs */}
                  <View style={styles.kpiGrid}>
                    {[
                      {
                        l: "Revenue",
                        v: formatCurrency(reportData.revenue),
                        bg: "#d1fae5",
                        fg: "#065f46",
                      },
                      {
                        l: "Expenses",
                        v: formatCurrency(reportData.expenses),
                        bg: "#fee2e2",
                        fg: "#991b1b",
                      },
                      {
                        l: "Debt",
                        v: formatCurrency(reportData.debt),
                        bg: "#fef3c7",
                        fg: "#78350f",
                      },
                      {
                        l: "Produced",
                        v: `${reportData.cartons} ctn`,
                        bg: "#ede9fe",
                        fg: "#4c1d95",
                      },
                      {
                        l: "Transactions",
                        v: String(reportData.txCount),
                        bg: "#ccfbf1",
                        fg: "#134e4a",
                      },
                      {
                        l: "Margin",
                        v:
                          reportData.revenue > 0
                            ? `${((reportData.profit / reportData.revenue) * 100).toFixed(1)}%`
                            : "—",
                        bg: reportData.profit >= 0 ? "#dcfce7" : "#fee2e2",
                        fg: reportData.profit >= 0 ? "#166534" : "#991b1b",
                      },
                    ].map((k) => (
                      <View
                        key={k.l}
                        style={[styles.kpiCard, { backgroundColor: k.bg }]}
                      >
                        <Text style={[styles.kpiVal, { color: k.fg }]}>
                          {k.v}
                        </Text>
                        <Text style={[styles.kpiLbl, { color: k.fg }]}>
                          {k.l}
                        </Text>
                      </View>
                    ))}
                  </View>

                  {/* By operator */}
                  <Text style={styles.bHead}>Sales by Operator</Text>
                  {Object.entries(reportData.byOperator)
                    .sort(([, a], [, b]) => b.amount - a.amount)
                    .map(([op, d]) => (
                      <View key={op} style={styles.bRow}>
                        <View
                          style={[styles.bDot, { backgroundColor: "#0d9488" }]}
                        />
                        <Text
                          style={[styles.bName, { flex: 1 }]}
                          numberOfLines={1}
                        >
                          {op}
                        </Text>
                        <Text style={styles.bCount}>{d.count} sales</Text>
                        <Text style={[styles.bAmt, { color: "#0d9488" }]}>
                          {formatCurrency(d.amount)}
                        </Text>
                      </View>
                    ))}

                  {/* Expenses by category */}
                  <Text style={styles.bHead}>Expenses by Category</Text>
                  {Object.entries(reportData.byExpCat)
                    .sort(([, a], [, b]) => b - a)
                    .map(([cat, amt]) => (
                      <View key={cat} style={styles.bRow}>
                        <View
                          style={[styles.bDot, { backgroundColor: "#dc2626" }]}
                        />
                        <Text style={[styles.bName, { flex: 1 }]}>{cat}</Text>
                        <Text style={[styles.bAmt, { color: "#dc2626" }]}>
                          {formatCurrency(amt)}
                        </Text>
                      </View>
                    ))}

                  {/* Payment methods */}
                  <Text style={styles.bHead}>Payment Methods</Text>
                  {Object.entries(reportData.byMethod).map(([m, d]) => (
                    <View key={m} style={styles.bRow}>
                      <View
                        style={[styles.bDot, { backgroundColor: "#7c3aed" }]}
                      />
                      <Text style={[styles.bName, { flex: 1 }]}>
                        {m.replace("_", " ")}
                      </Text>
                      <Text style={styles.bCount}>{d.count}</Text>
                      <Text style={[styles.bAmt, { color: "#7c3aed" }]}>
                        {formatCurrency(d.amount)}
                      </Text>
                    </View>
                  ))}
                  <View style={{ height: 32 }} />
                </ScrollView>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f0fdf4" },
  gradHeader: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    elevation: 6,
  },
  welcome: {
    fontSize: 13,
    fontFamily: "outfit",
    color: "rgba(255,255,255,0.8)",
  },
  headerName: { fontSize: 20, fontFamily: "outfit-bold", color: "#fff" },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#a7f3d0" },
  liveText: { fontSize: 12, fontFamily: "outfit-bold", color: "#fff" },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.15)",
    justifyContent: "flex-start",
    alignItems: "flex-end",
    paddingTop: 72,
    paddingRight: 16,
  },
  dropdown: {
    backgroundColor: "#fff",
    borderRadius: 16,
    width: 200,
    paddingVertical: 8,
    elevation: 8,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  dropdownText: { fontSize: 14, fontFamily: "outfit-semibold" },
  dropdownDivider: { height: 1, backgroundColor: "#f3f4f6", marginVertical: 4 },
  scroll: { padding: 20, paddingBottom: 48 },
  secRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  secTitle: { fontSize: 16, fontFamily: "outfit-bold", color: "#065f46" },
  subTitle: {
    fontSize: 14,
    fontFamily: "outfit-bold",
    color: "#374151",
    marginTop: 16,
    marginBottom: 10,
  },
  profitCard: {
    borderRadius: 20,
    padding: 20,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    elevation: 3,
  },
  profitLabel: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "rgba(255,255,255,0.8)",
    marginBottom: 4,
  },
  profitValue: { fontSize: 28, fontFamily: "outfit-bold", color: "#fff" },
  profitSub: {
    fontSize: 12,
    fontFamily: "outfit",
    color: "rgba(255,255,255,0.6)",
    marginTop: 4,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  kpiCard: { width: "47%", borderRadius: 14, padding: 14 },
  kpiVal: { fontSize: 18, fontFamily: "outfit-bold", marginBottom: 3 },
  kpiLbl: { fontSize: 11, fontFamily: "outfit-medium" },
  dayRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#f0fdf4",
    gap: 10,
  },
  dayLabelBox: { width: 60 },
  dayLabel: { fontSize: 12, fontFamily: "outfit-bold", color: "#374151" },
  dayStats: { flex: 1, gap: 3 },
  dayStat: { flexDirection: "row", alignItems: "center", gap: 4 },
  dayStatTxt: { fontSize: 12, fontFamily: "outfit-medium" },
  dayNet: {
    fontSize: 13,
    fontFamily: "outfit-bold",
    minWidth: 80,
    textAlign: "right",
  },
  emptyDay: { paddingVertical: 24, alignItems: "center" },
  emptyTxt: { fontSize: 14, fontFamily: "outfit", color: "#9ca3af" },
  reportBox: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 16,
    marginVertical: 16,
    borderWidth: 1,
    borderColor: "#e9ecee",
  },
  generateBtn: {
    backgroundColor: "#7c3aed",
    borderRadius: 14,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
    elevation: 2,
  },
  generateBtnText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 14 },
  usersPanel: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
    marginBottom: 20,
    elevation: 2,
    borderWidth: 1,
    borderColor: "#d1fae5",
  },
  totalBadge: {
    backgroundColor: "#d1fae5",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  totalBadgeTxt: { fontSize: 12, fontFamily: "outfit-bold", color: "#065f46" },
  chips: { flexDirection: "row", gap: 6 },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  chipTxt: { fontSize: 12, fontFamily: "outfit-bold" },
  panelDivider: { height: 1, backgroundColor: "#f3f4f6", marginBottom: 4 },
  userRow: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  userRowBorder: { borderBottomWidth: 1, borderBottomColor: "#f9fafb" },
  avatarWrap: { position: "relative", marginRight: 12 },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTxt: { fontSize: 15, fontFamily: "outfit-bold", color: "#fff" },
  onlineBadge: {
    position: "absolute",
    bottom: 1,
    right: 1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: "#fff",
  },
  userInfo: { flex: 1 },
  userDN: { fontSize: 14, fontFamily: "outfit-bold", color: "#1f2937" },
  userEmail: {
    fontSize: 11,
    fontFamily: "outfit",
    color: "#9ca3af",
    marginTop: 1,
  },
  userRight: { alignItems: "flex-end", gap: 4 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusPillDot: { width: 5, height: 5, borderRadius: 3 },
  statusPillTxt: { fontSize: 10, fontFamily: "outfit-bold" },
  lastSeen: { fontSize: 10, fontFamily: "outfit", color: "#9ca3af" },
  showMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  showMoreTxt: { fontSize: 13, fontFamily: "outfit-bold", color: "#0d9488" },
  xLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    marginBottom: 4,
  },
  xLabel: {
    fontSize: 11,
    fontFamily: "outfit-medium",
    color: "#9ca3af",
    width: W / 7,
    textAlign: "center",
  },
  reportModalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  reportSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: "92%",
  },
  reportHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  reportTitle: { fontSize: 20, fontFamily: "outfit-bold", color: "#065f46" },
  periodBadge: {
    fontSize: 12,
    fontFamily: "outfit-medium",
    color: "#7c3aed",
    marginTop: 4,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
    alignItems: "center",
    justifyContent: "center",
  },
  pdfBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#065f46",
    borderRadius: 14,
    paddingVertical: 13,
    marginBottom: 16,
    elevation: 2,
  },
  pdfBtnText: { color: "#fff", fontFamily: "outfit-bold", fontSize: 15 },
  bHead: {
    fontSize: 15,
    fontFamily: "outfit-bold",
    color: "#1f2937",
    marginTop: 16,
    marginBottom: 8,
  },
  bRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f9fafb",
    gap: 8,
  },
  bDot: { width: 7, height: 7, borderRadius: 4 },
  bName: {
    fontSize: 13,
    fontFamily: "outfit-medium",
    color: "#374151",
    minWidth: 90,
  },
  bCount: {
    fontSize: 12,
    fontFamily: "outfit",
    color: "#9ca3af",
    minWidth: 55,
    textAlign: "center",
  },
  bAmt: {
    fontSize: 14,
    fontFamily: "outfit-bold",
    minWidth: 80,
    textAlign: "right",
  },
});
