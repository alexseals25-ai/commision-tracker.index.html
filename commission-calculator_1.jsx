import React, { useState, useMemo } from "react";
import { Plus, Trash2, Car, DollarSign } from "lucide-react";

const TIERS = [
  { min: 0, max: 10, rate: 0.15, mini: 350, label: "0–10" },
  { min: 10.5, max: 15, rate: 0.16, mini: 400, label: "10.5–15" },
  { min: 15.5, max: 20, rate: 0.17, mini: 450, label: "15.5–20" },
  { min: 20.5, max: Infinity, rate: 0.18, mini: 500, label: "20.5+" },
];

const MAX_PER_CAR = 2000;
const DRAW = 2000;

function tierForUnitCount(n) {
  return TIERS.find((t) => n >= t.min && n <= t.max) || TIERS[TIERS.length - 1];
}

function currency(n) {
  return n.toLocaleString("en-US", { style: "currency", currency: "USD" });
}

let nextId = 1;
function makeDeal() {
  return { id: nextId++, dealNumber: "", customerName: "", dealDate: "", units: "1", gross: "" };
}

export default function CommissionTracker() {
  const [deals, setDeals] = useState([makeDeal()]);

  const totalUnits = deals.reduce((s, d) => {
    const gross = parseFloat(d.gross);
    if (isNaN(gross)) return s;
    return s + (parseFloat(d.units) || 0);
  }, 0);

  const rows = useMemo(() => {
    let running = 0;
    return deals.map((d) => {
      const gross = parseFloat(d.gross);
      const valid = !isNaN(gross);
      const unitVal = parseFloat(d.units) || 0;
      if (valid) running += unitVal;
      const tier = valid ? tierForUnitCount(running) : null;
      const cgp = valid ? gross : 0;
      const pctPay = valid ? cgp * tier.rate : 0;
      const basePay = valid ? Math.min(Math.max(pctPay, tier.mini), MAX_PER_CAR) : 0;
      const commission = valid ? basePay * unitVal : 0;
      const usedMini = valid && tier.mini > pctPay;
      return { ...d, valid, running, tier, cgp, commission, usedMini };
    });
  }, [deals]);

  const totalCommission = rows.reduce((s, r) => s + r.commission, 0);
  const payout = totalCommission;
  const netAfterDraw = payout - DRAW;

  function updateDeal(id, field, value) {
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
  }
  function addDeal() {
    setDeals((prev) => [...prev, makeDeal()]);
  }
  function removeDeal(id) {
    setDeals((prev) => (prev.length > 1 ? prev.filter((d) => d.id !== id) : prev));
  }

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        {/* Header */}
        <div style={styles.header}>
          <div>
            <div style={styles.eyebrow}>ALM KIA SOUTH · SALES ASSOCIATE PAY PLAN</div>
            <h1 style={styles.h1}>Commission Tracker</h1>
            <div style={styles.sub}>Effective Nov 2025 · Gross Profit → Commission, no pack deduction</div>
          </div>
        </div>

        {/* Hero commission total */}
        <div style={styles.hero}>
          <div style={styles.heroLabel}>Total commission earned this month</div>
          <div style={styles.heroNumber}>{currency(totalCommission)}</div>
          <div style={styles.heroSub}>
            across {totalUnits} {totalUnits === 1 ? "unit" : "units"}
          </div>
        </div>

        {/* Deals table */}
        <div style={styles.card}>
          <div style={styles.cardHeadRow}>
            <div style={styles.cardHeadTitle}>
              <Car size={16} style={{ marginRight: 8, verticalAlign: "-3px" }} />
              Deals this month
            </div>
            <button style={styles.addBtn} onClick={addDeal}>
              <Plus size={15} style={{ marginRight: 6, verticalAlign: "-3px" }} />
              Add deal
            </button>
          </div>

          {rows.map((r, i) => (
            <div key={r.id} style={styles.dealCard}>
              <div style={styles.dealCardTop}>
                <span style={styles.dealIndex}>Deal {i + 1}</span>
                <button style={styles.trashBtn} onClick={() => removeDeal(r.id)} aria-label="Remove deal">
                  <Trash2 size={15} />
                </button>
              </div>

              <div style={styles.fieldGrid}>
                <Field label="Deal number">
                  <input
                    style={styles.input}
                    placeholder="e.g. 48213"
                    value={r.dealNumber}
                    onChange={(e) => updateDeal(r.id, "dealNumber", e.target.value)}
                  />
                </Field>
                <Field label="Customer name">
                  <input
                    style={styles.input}
                    placeholder="e.g. J. Rivera"
                    value={r.customerName}
                    onChange={(e) => updateDeal(r.id, "customerName", e.target.value)}
                  />
                </Field>
                <Field label="Deal date">
                  <input
                    type="date"
                    style={styles.input}
                    value={r.dealDate}
                    onChange={(e) => updateDeal(r.id, "dealDate", e.target.value)}
                  />
                </Field>
                <Field label="Unit count">
                  <select
                    style={styles.input}
                    value={r.units}
                    onChange={(e) => updateDeal(r.id, "units", e.target.value)}
                  >
                    <option value="1">1</option>
                    <option value="0.5">0.5</option>
                  </select>
                </Field>
                <Field label="Gross profit">
                  <div style={styles.moneyInputWrap}>
                    <span style={styles.moneyPrefix}>$</span>
                    <input
                      style={styles.moneyInput}
                      placeholder="0"
                      inputMode="decimal"
                      value={r.gross}
                      onChange={(e) => updateDeal(r.id, "gross", e.target.value.replace(/[^0-9.]/g, ""))}
                    />
                  </div>
                </Field>
              </div>

              <div style={styles.dealResultRow}>
                {r.valid ? (
                  <span style={styles.tierPill}>
                    {r.tier.label} · {r.usedMini ? `$${r.tier.mini} min` : `${Math.round(r.tier.rate * 100)}%`}
                  </span>
                ) : (
                  <span style={styles.tierPillEmpty}>Enter gross to calculate</span>
                )}
                <span style={styles.dealCommission}>{r.valid ? currency(r.commission) : "—"}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <div style={styles.summaryGrid}>
          <SummaryCard icon={<Car size={16} />} label="Units this month" value={totalUnits} />
          <SummaryCard icon={<DollarSign size={16} />} label="Commission earned" value={currency(totalCommission)} />
          <SummaryCard
            icon={<DollarSign size={16} />}
            label="Payout"
            value={currency(payout)}
            highlight
          />
        </div>

        <div style={styles.reconcileCard}>
          <div style={styles.reconcileRow}>
            <span>Monthly draw (paid in advance, reconciled on the 15th)</span>
            <span>{currency(DRAW)}</span>
          </div>
          <div style={styles.reconcileRow}>
            <span>Commission / payout earned</span>
            <span>{currency(payout)}</span>
          </div>
          <div style={{ ...styles.reconcileRow, ...styles.reconcileTotal }}>
            <span>{netAfterDraw >= 0 ? "Commission check due" : "Deficit carried to next month"}</span>
            <span style={{ color: netAfterDraw >= 0 ? "#1a7f4e" : "#c0392b" }}>
              {currency(Math.abs(netAfterDraw))}
            </span>
          </div>
        </div>

        <div style={styles.footnote}>
          Max commission per car is capped at {currency(MAX_PER_CAR)}. Tier is based on cumulative units sold this
          month at the time each deal is entered — rate can move up mid-month as your count crosses a threshold. A
          0.5-unit deal pays half of what the same deal would pay as a full unit.
        </div>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={styles.fieldWrap}>
      <span style={styles.fieldLabel}>{label}</span>
      {children}
    </label>
  );
}

function SummaryCard({ icon, label, value, highlight }) {
  return (
    <div style={{ ...styles.summaryCard, ...(highlight ? styles.summaryCardHighlight : {}) }}>
      <div style={{ ...styles.summaryIcon, ...(highlight ? { color: "#d4a94a" } : {}) }}>{icon}</div>
      <div>
        <div style={{ ...styles.summaryLabel, ...(highlight ? { color: "#c9d3e6" } : {}) }}>{label}</div>
        <div style={{ ...styles.summaryValue, ...(highlight ? { color: "#fff" } : {}) }}>{value}</div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f4f6fa",
    fontFamily:
      "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
    padding: "32px 16px",
    boxSizing: "border-box",
  },
  wrap: { maxWidth: 880, margin: "0 auto" },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-end",
    flexWrap: "wrap",
    gap: 16,
    marginBottom: 20,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.08em",
    color: "#c0392b",
    marginBottom: 6,
  },
  h1: { fontSize: 30, fontWeight: 800, color: "#0f1b2d", margin: 0, letterSpacing: "-0.02em" },
  sub: { fontSize: 13.5, color: "#5b667a", marginTop: 4 },

  hero: {
    background: "#0f1b2d",
    borderRadius: 16,
    padding: "36px 32px 32px",
    marginBottom: 24,
    boxShadow: "0 6px 20px rgba(15,27,45,0.18)",
  },
  heroLabel: {
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    color: "#9fb0cc",
    textTransform: "uppercase",
  },
  heroNumber: {
    fontSize: 96,
    fontWeight: 800,
    color: "#fff",
    letterSpacing: "-0.03em",
    lineHeight: 1,
    marginTop: 10,
  },
  heroSub: {
    fontSize: 13.5,
    color: "#d4a94a",
    fontWeight: 600,
    marginTop: 8,
  },
  card: {
    background: "#fff",
    borderRadius: 14,
    border: "1px solid #e3e8f0",
    padding: 16,
    marginBottom: 16,
  },
  cardHeadRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  cardHeadTitle: { fontSize: 14.5, fontWeight: 700, color: "#0f1b2d" },
  addBtn: {
    display: "flex",
    alignItems: "center",
    background: "#0f1b2d",
    color: "#fff",
    border: "none",
    borderRadius: 8,
    padding: "8px 14px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
  },
  dealCard: {
    border: "1px solid #e3e8f0",
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  dealCardTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  dealIndex: { fontSize: 12, fontWeight: 700, color: "#8a94a6", letterSpacing: "0.03em" },
  fieldGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: 10,
  },
  fieldWrap: { display: "flex", flexDirection: "column", gap: 4 },
  fieldLabel: { fontSize: 11, fontWeight: 700, color: "#8a94a6", letterSpacing: "0.02em" },
  dealResultRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTop: "1px dashed #e3e8f0",
  },
  dealCommission: { fontSize: 15, fontWeight: 700, color: "#1a2740" },
  th: { fontSize: 11, fontWeight: 700, color: "#8a94a6", letterSpacing: "0.03em" },
  td: { fontSize: 13.5 },
  input: {
    width: "100%",
    border: "1px solid #e3e8f0",
    borderRadius: 7,
    padding: "7px 10px",
    fontSize: 13.5,
    boxSizing: "border-box",
    outline: "none",
    color: "#1a2740",
    background: "#fff",
  },
  moneyInputWrap: {
    display: "flex",
    alignItems: "center",
    border: "1px solid #e3e8f0",
    borderRadius: 7,
    padding: "0 10px",
  },
  moneyPrefix: { color: "#8a94a6", fontSize: 13.5, marginRight: 2 },
  moneyInput: {
    border: "none",
    outline: "none",
    padding: "7px 0",
    fontSize: 13.5,
    width: "100%",
    color: "#1a2740",
  },
  tierPill: {
    fontSize: 11.5,
    fontWeight: 600,
    color: "#0f1b2d",
    background: "#eef1f7",
    borderRadius: 20,
    padding: "3px 9px",
    whiteSpace: "nowrap",
  },
  tierPillEmpty: { color: "#c3cad8", fontSize: 13 },
  trashBtn: {
    background: "none",
    border: "none",
    color: "#c3cad8",
    cursor: "pointer",
    padding: 4,
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(3, 1fr)",
    gap: 10,
    marginBottom: 16,
  },
  summaryCard: {
    background: "#fff",
    border: "1px solid #e3e8f0",
    borderRadius: 12,
    padding: "14px 14px",
    display: "flex",
    gap: 10,
    alignItems: "flex-start",
  },
  summaryCardHighlight: {
    background: "#0f1b2d",
    borderColor: "#0f1b2d",
  },
  summaryIcon: { color: "#8a94a6", marginTop: 2 },
  summaryLabel: { fontSize: 11, color: "#8a94a6", fontWeight: 600 },
  summaryValue: { fontSize: 17, fontWeight: 800, color: "#0f1b2d", marginTop: 2 },

  reconcileCard: {
    background: "#fff",
    border: "1px solid #e3e8f0",
    borderRadius: 12,
    padding: "16px 18px",
    marginBottom: 12,
  },
  reconcileRow: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: 13.5,
    color: "#3a4356",
    padding: "6px 0",
  },
  reconcileTotal: {
    borderTop: "1px solid #e3e8f0",
    marginTop: 4,
    paddingTop: 10,
    fontWeight: 700,
    fontSize: 15,
  },

  footnote: { fontSize: 12, color: "#8a94a6", lineHeight: 1.5, padding: "0 4px 20px" },
};
