import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Svg, Polyline } from "react-native-svg";
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useApp } from "@/context/AppContext";
import type { ExerciseType } from "@/types/exercise";

const MONO = Platform.select({ ios: "Courier New", android: "monospace", default: "monospace" });

const C = {
  bg: "#020617",
  surface: "#0f172a",
  elevated: "#1e293b",
  border: "#1e293b",
  borderMid: "#334155",
  text: "#f1f5f9",
  muted: "#94a3b8",
  dim: "#64748b",
  accent: "#10b981",
  up: "#10b981",
  down: "#ef4444",
  amber: "#f59e0b",
  blue: "#3b82f6",
};

type Group = "UPPER" | "LOWER" | "CORE";
type Filter = "ALL" | Group;

interface TickerDef {
  type: ExerciseType;
  ticker: string;
  name: string;
  group: Group;
  unit: string;
  color: string;
}

const TICKERS: TickerDef[] = [
  { type: "pushups",      ticker: "PUSH", name: "Push-ups",      group: "UPPER", unit: "reps", color: C.accent },
  { type: "pullups",      ticker: "PULL", name: "Pull-ups",      group: "UPPER", unit: "reps", color: C.accent },
  { type: "pikepushups",  ticker: "PIKE", name: "Pike Push-ups", group: "UPPER", unit: "reps", color: C.accent },
  { type: "squats",       ticker: "SQTS", name: "Squats",        group: "LOWER", unit: "reps", color: C.amber },
  { type: "glutebridges", ticker: "GLUT", name: "Glute Bridges", group: "LOWER", unit: "reps", color: C.amber },
  { type: "lunges",       ticker: "LNGE", name: "Lunges",        group: "LOWER", unit: "reps", color: C.amber },
  { type: "planks",       ticker: "PLNK", name: "Plank",         group: "CORE",  unit: "sec",  color: C.blue },
  { type: "legraises",    ticker: "LEGR", name: "Leg Raises",    group: "CORE",  unit: "reps", color: C.blue },
  { type: "deadbug",      ticker: "DBUG", name: "Dead Bug",      group: "CORE",  unit: "reps", color: C.blue },
];

const GROUP_COLORS: Record<Group, string> = {
  UPPER: C.accent,
  LOWER: C.amber,
  CORE: C.blue,
};

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

function fmtDate(d: Date) {
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}
function fmtTime(d: Date) {
  return `${String(d.getHours()).padStart(2,"0")}:${String(d.getMinutes()).padStart(2,"0")}`;
}
function pctChange(today: number, yesterday: number): number {
  if (yesterday === 0) return today > 0 ? 100 : 0;
  return Math.round(((today - yesterday) / yesterday) * 100);
}
function avg7(data: Record<string, number>): number {
  const vals = Object.values(data);
  if (!vals.length) return 0;
  return Math.round(vals.reduce((a, b) => a + b, 0) / 7);
}
function sortedVals(data: Record<string, number>): number[] {
  return Object.entries(data).sort(([a],[b]) => a.localeCompare(b)).map(([,v]) => v);
}

function Sparkline({ values, color, width = 56, height = 22 }: { values: number[]; color: string; width?: number; height?: number }) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const min = Math.min(...values);
  const max = Math.max(...values, min + 1);
  const range = max - min;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - 2 - ((v - min) / range) * (height - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");
  return (
    <Svg width={width} height={height}>
      <Polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export default function MarketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { totals, yesterdayTotals, get7DayTotals } = useApp();

  const [sevenDay, setSevenDay] = useState<Record<string, Record<string, number>>>({});
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());
  const [filter, setFilter] = useState<Filter>("ALL");
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.15, duration: 900, useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: Platform.OS !== "web" }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      const results = await Promise.all(TICKERS.map((t) => get7DayTotals(t.type)));
      if (!alive) return;
      const map: Record<string, Record<string, number>> = {};
      TICKERS.forEach((t, i) => { map[t.type] = results[i]; });
      setSevenDay(map);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [get7DayTotals]);

  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const botPad = Platform.OS === "web" ? 34 : 0;

  // ── Metrics ──
  const totalVol = TICKERS.reduce((s, t) => s + (totals[t.type] ?? 0), 0);
  const advancing = TICKERS.filter((t) => (totals[t.type] ?? 0) > (yesterdayTotals[t.type] ?? 0)).length;
  const declining = TICKERS.filter((t) => (totals[t.type] ?? 0) < (yesterdayTotals[t.type] ?? 0)).length;
  const avg7All = loading ? 0 : Math.round(
    TICKERS.reduce((s, t) => s + avg7(sevenDay[t.type] ?? {}), 0) / TICKERS.length
  );

  // ── Portfolio allocation ──
  const groupTotals: Record<Group, number> = {
    UPPER: (totals["pushups"] ?? 0) + (totals["pullups"] ?? 0) + (totals["pikepushups"] ?? 0),
    LOWER: (totals["squats"] ?? 0) + (totals["glutebridges"] ?? 0) + (totals["lunges"] ?? 0),
    CORE:  (totals["planks"] ?? 0) + (totals["legraises"] ?? 0) + (totals["deadbug"] ?? 0),
  };
  const portTotal = Object.values(groupTotals).reduce((a, b) => a + b, 0) || 1;

  // ── Alert — biggest loser ──
  const alertTicker = TICKERS.reduce((worst, t) => {
    const p = pctChange(totals[t.type] ?? 0, yesterdayTotals[t.type] ?? 0);
    const wp = pctChange(totals[worst.type] ?? 0, yesterdayTotals[worst.type] ?? 0);
    return p < wp ? t : worst;
  }, TICKERS[0]);
  const alertPct = pctChange(totals[alertTicker.type] ?? 0, yesterdayTotals[alertTicker.type] ?? 0);

  // ── Top movers ──
  const byPct = [...TICKERS].sort((a, b) =>
    pctChange(totals[b.type] ?? 0, yesterdayTotals[b.type] ?? 0) -
    pctChange(totals[a.type] ?? 0, yesterdayTotals[a.type] ?? 0)
  );
  const topGainer = byPct[0];
  const topLoser  = byPct[byPct.length - 1];

  // ── Filter ──
  const visibleTickers = filter === "ALL" ? TICKERS : TICKERS.filter((t) => t.group === filter);

  function getSignal(t: TickerDef): { label: string; color: string; bg: string } {
    const today = totals[t.type] ?? 0;
    const yest  = yesterdayTotals[t.type] ?? 0;
    const p     = pctChange(today, yest);
    const a7    = avg7(sevenDay[t.type] ?? {});
    if (p < -15)              return { label: "BUY",  color: C.down,  bg: "rgba(239,68,68,0.12)"   };
    if (a7 > 0 && today < a7 * 0.8) return { label: "ADD",  color: C.amber, bg: "rgba(245,158,11,0.12)"  };
    return                           { label: "HOLD", color: C.dim,   bg: "rgba(100,116,139,0.12)" };
  }

  return (
    <View style={[styles.container, { paddingTop: topPad }]}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />

      {/* ─── HEADER ─── */}
      <View style={styles.header}>
        <View>
          <View style={styles.headerTop}>
            <Text style={styles.appTitle}>Rep Market</Text>
            <View style={styles.liveBadge}>
              <Animated.View style={[styles.liveDot, { opacity: pulse }]} />
              <Text style={styles.liveLabel}>LIVE</Text>
            </View>
          </View>
          <Text style={styles.marketStatus}>Body Market — Open</Text>
        </View>
        <View style={styles.headerRight}>
          <Text style={[styles.headerDate, { fontFamily: MONO }]}>{fmtDate(now)}</Text>
          <Text style={[styles.headerTime, { fontFamily: MONO }]}>{fmtTime(now)}</Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: botPad + 100 }]} showsVerticalScrollIndicator={false}>

        {/* ─── MARKET SUMMARY ─── */}
        <View style={styles.summaryRow}>
          {[
            { label: "Today's Vol", value: totalVol.toString(),               unit: "reps",                 color: C.text  },
            { label: "Advancing",   value: advancing.toString(),               unit: `/ ${TICKERS.length}`,  color: C.up    },
            { label: "Declining",   value: declining.toString(),               unit: `/ ${TICKERS.length}`,  color: C.down  },
            { label: "7D Avg",      value: loading ? "—" : avg7All.toString(), unit: "reps",                 color: C.muted },
          ].map((m) => (
            <View key={m.label} style={styles.metricCard}>
              <Text style={styles.metricLabel}>{m.label}</Text>
              <Text style={[styles.metricValue, { fontFamily: MONO, color: m.color }]}>{m.value}</Text>
              <Text style={styles.metricUnit}>{m.unit}</Text>
            </View>
          ))}
        </View>

        {/* ─── PORTFOLIO ALLOCATION ─── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Portfolio Allocation</Text>
          <View style={styles.allocBar}>
            {(["UPPER","LOWER","CORE"] as Group[]).map((g) => {
              const flex = (groupTotals[g] / portTotal) * 100;
              return flex > 0 ? (
                <View key={g} style={[styles.allocSegment, { flex, backgroundColor: GROUP_COLORS[g] }]} />
              ) : null;
            })}
          </View>
          <View style={styles.allocLegend}>
            {(["UPPER","LOWER","CORE"] as Group[]).map((g) => (
              <View key={g} style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: GROUP_COLORS[g] }]} />
                <Text style={styles.legendLabel}>{g}</Text>
                <Text style={[styles.legendPct, { fontFamily: MONO }]}>
                  {Math.round((groupTotals[g] / portTotal) * 100)}%
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* ─── MARKET ALERT ─── */}
        {alertPct < 0 && (
          <Pressable
            style={styles.alertBanner}
            onPress={() => router.push({ pathname: "/detail", params: { type: alertTicker.type } })}
          >
            <Feather name="alert-triangle" size={14} color={C.down} style={{ flexShrink: 0 }} />
            <Text style={styles.alertText} numberOfLines={2}>
              <Text style={{ fontFamily: MONO }}>
                <Text style={{ color: C.accent }}>$</Text>
                <Text style={{ color: C.text }}>{alertTicker.ticker}</Text>
              </Text>
              {" "}<Text style={{ color: C.muted }}>{alertTicker.name}</Text>
              <Text style={{ color: C.down }}> is down {Math.abs(alertPct)}% vs yesterday</Text>
              <Text style={{ color: C.dim }}> — consider investing more reps today.</Text>
            </Text>
            <Feather name="chevron-right" size={14} color={C.dim} style={{ flexShrink: 0 }} />
          </Pressable>
        )}

        {/* ─── TOP MOVERS ─── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Top Movers</Text>
          <View style={styles.moversRow}>
            {([topGainer, topLoser] as TickerDef[]).map((t, idx) => {
              const today = totals[t.type] ?? 0;
              const yest  = yesterdayTotals[t.type] ?? 0;
              const p     = pctChange(today, yest);
              const isUp  = p >= 0;
              const vals  = sortedVals(sevenDay[t.type] ?? {});
              return (
                <Pressable
                  key={t.type}
                  style={[styles.moverCard, idx === 0 && { borderRightWidth: 1, borderRightColor: C.border }]}
                  onPress={() => router.push({ pathname: "/detail", params: { type: t.type } })}
                >
                  <View style={styles.moverTop}>
                    <Text style={[styles.moverTicker, { fontFamily: MONO }]}>
                      <Text style={{ color: C.accent }}>$</Text>
                      <Text style={{ color: C.text }}>{t.ticker}</Text>
                    </Text>
                    <View style={[styles.pctBadge, { backgroundColor: isUp ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)" }]}>
                      <Text style={[styles.pctText, { fontFamily: MONO, color: isUp ? C.up : C.down }]}>
                        {p > 0 ? "+" : ""}{p}%
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.moverName}>{t.name}</Text>
                  <Text style={[styles.moverTotal, { fontFamily: MONO, color: t.color }]}>
                    {today}
                    <Text style={styles.moverUnit}> {t.unit}</Text>
                  </Text>
                  <View style={styles.moverBottom}>
                    {loading ? <Text style={styles.dimText}>—</Text> : <Sparkline values={vals} color={isUp ? C.up : C.down} width={72} height={26} />}
                    <Text style={[styles.moverBadgeLabel, { color: isUp ? C.up : C.down }]}>
                      {idx === 0 ? "▲ GAINER" : "▼ LOSER"}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* ─── ALL TICKERS ─── */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>All Tickers</Text>

          <View style={styles.filterRow}>
            {(["ALL","UPPER","LOWER","CORE"] as Filter[]).map((f) => (
              <Pressable
                key={f}
                style={[styles.filterChip, filter === f && styles.filterChipActive]}
                onPress={() => setFilter(f)}
              >
                <Text style={[styles.filterText, filter === f && styles.filterTextActive]}>{f}</Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.tableHead}>
            <Text style={[styles.th, { flex: 2.2 }]}>TICKER</Text>
            <Text style={[styles.th, { flex: 1.2, textAlign: "right" }]}>TODAY</Text>
            <Text style={[styles.th, { flex: 1.2, textAlign: "right" }]}>7D AVG</Text>
            <Text style={[styles.th, { flex: 1.5, textAlign: "right" }]}>VS YD</Text>
            <Text style={[styles.th, { flex: 2, textAlign: "center" }]}>7D</Text>
            <Text style={[styles.th, { flex: 1.5, textAlign: "right" }]}>SIG</Text>
          </View>

          {visibleTickers.map((t, i) => {
            const today = totals[t.type] ?? 0;
            const yest  = yesterdayTotals[t.type] ?? 0;
            const p     = pctChange(today, yest);
            const isUp  = p >= 0;
            const a7    = avg7(sevenDay[t.type] ?? {});
            const vals  = sortedVals(sevenDay[t.type] ?? {});
            const sig   = getSignal(t);
            return (
              <Pressable
                key={t.type}
                style={[styles.tableRow, i % 2 === 1 && styles.tableRowAlt]}
                onPress={() => router.push({ pathname: "/detail", params: { type: t.type } })}
              >
                <View style={{ flex: 2.2 }}>
                  <Text style={[styles.tickerCell, { fontFamily: MONO }]}>
                    <Text style={{ color: C.accent }}>$</Text>
                    <Text style={{ color: C.text }}>{t.ticker}</Text>
                  </Text>
                  <Text style={styles.tickerName}>{t.name}</Text>
                </View>
                <Text style={[styles.td, { flex: 1.2, color: t.color, fontFamily: MONO }]}>{today}</Text>
                <Text style={[styles.td, { flex: 1.2, fontFamily: MONO }]}>{loading ? "—" : a7}</Text>
                <Text style={[styles.td, { flex: 1.5, color: isUp ? C.up : C.down, fontFamily: MONO }]}>
                  {p > 0 ? "+" : ""}{p}%
                </Text>
                <View style={{ flex: 2, alignItems: "center", justifyContent: "center" }}>
                  {loading ? <Text style={styles.dimText}>—</Text> : <Sparkline values={vals} color={isUp ? C.up : C.down} width={52} height={20} />}
                </View>
                <View style={{ flex: 1.5, alignItems: "flex-end" }}>
                  <View style={[styles.sigBadge, { backgroundColor: sig.bg }]}>
                    <Text style={[styles.sigText, { fontFamily: MONO, color: sig.color }]}>{sig.label}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingTop: 12 },

  // Header
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  headerTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  appTitle: { color: C.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  liveBadge: { flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: "rgba(239,68,68,0.12)", paddingHorizontal: 7, paddingVertical: 3, borderRadius: 8 },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.down },
  liveLabel: { color: C.down, fontSize: 10, fontWeight: "700", letterSpacing: 0.8 },
  marketStatus: { color: C.dim, fontSize: 12, marginTop: 2 },
  headerRight: { alignItems: "flex-end" },
  headerDate: { color: C.dim, fontSize: 11 },
  headerTime: { color: C.accent, fontSize: 14, fontWeight: "700", marginTop: 1 },

  // Summary row
  summaryRow: { flexDirection: "row", paddingHorizontal: 12, gap: 8, marginBottom: 12 },
  metricCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  metricLabel: { color: C.dim, fontSize: 9, fontWeight: "600", letterSpacing: 0.6, textTransform: "uppercase", marginBottom: 4 },
  metricValue: { color: C.text, fontSize: 18, fontWeight: "700" },
  metricUnit: { color: C.dim, fontSize: 9, marginTop: 2 },

  // Cards
  card: {
    backgroundColor: C.surface,
    marginHorizontal: 12,
    marginBottom: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: "hidden",
  },
  cardTitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    textTransform: "uppercase",
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },

  // Portfolio allocation
  allocBar: { flexDirection: "row", height: 8, margin: 14, borderRadius: 4, overflow: "hidden", backgroundColor: C.elevated },
  allocSegment: { height: "100%" },
  allocLegend: { flexDirection: "row", justifyContent: "space-around", paddingHorizontal: 14, paddingBottom: 14 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendLabel: { color: C.muted, fontSize: 11, fontWeight: "600" },
  legendPct: { color: C.text, fontSize: 11, fontWeight: "700" },

  // Alert banner
  alertBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 12,
    marginBottom: 12,
    backgroundColor: "rgba(239,68,68,0.08)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(239,68,68,0.25)",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  alertText: { flex: 1, fontSize: 12, lineHeight: 18 },

  // Top movers
  moversRow: { flexDirection: "row" },
  moverCard: { flex: 1, padding: 14 },
  moverTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  moverTicker: { fontSize: 15, fontWeight: "700" },
  moverName: { color: C.dim, fontSize: 11, marginBottom: 6 },
  moverTotal: { fontSize: 20, fontWeight: "800" },
  moverUnit: { fontSize: 12, fontWeight: "400", color: C.muted },
  moverBottom: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 8 },
  moverBadgeLabel: { fontSize: 10, fontWeight: "700", letterSpacing: 0.5 },
  pctBadge: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  pctText: { fontSize: 12, fontWeight: "700" },

  // All tickers
  filterRow: { flexDirection: "row", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.border },
  filterChip: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 16, backgroundColor: C.elevated, borderWidth: 1, borderColor: C.border },
  filterChipActive: { backgroundColor: C.accent, borderColor: C.accent },
  filterText: { color: C.dim, fontSize: 11, fontWeight: "600" },
  filterTextActive: { color: "#020617" },

  tableHead: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: C.border },
  th: { color: C.dim, fontSize: 9, fontWeight: "700", letterSpacing: 0.8, textTransform: "uppercase" },

  tableRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 10 },
  tableRowAlt: { backgroundColor: "rgba(255,255,255,0.02)" },

  tickerCell: { fontSize: 13, fontWeight: "700" },
  tickerName: { color: C.dim, fontSize: 10, marginTop: 1 },
  td: { color: C.muted, fontSize: 12, textAlign: "right" },

  sigBadge: { paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6 },
  sigText: { fontSize: 10, fontWeight: "700" },

  dimText: { color: C.dim, fontSize: 12 },
});
