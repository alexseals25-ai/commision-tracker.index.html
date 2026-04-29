import { useState, useEffect, useMemo } from "react";

// ============================================================================
// PAY PLAN CONSTANTS — Hyundai of Cumming
// ============================================================================
const ANNUAL_DRAW = 33000;
const MONTHLY_DRAW = ANNUAL_DRAW / 12;

const TIERS = [
  { label: "Tier 1", min: 1,  max: 9,  frontPct: 0.20, backPct: 0.00, mini: 150 },
  { label: "Tier 2", min: 10, max: 14, frontPct: 0.25, backPct: 0.04, mini: 200 },
  { label: "Tier 3", min: 15, max: 20, frontPct: 0.28, backPct: 0.05, mini: 250 },
  { label: "Tier 4", min: 21, max: Infinity, frontPct: 0.30, backPct: 0.06, mini: 300 },
];

const VOLUME_BONUSES = [
  { units: 12, bonus: 500  },
  { units: 15, bonus: 1000 },
  { units: 18, bonus: 1500 },
  { units: 20, bonus: 2000 },
  { units: 22, bonus: 2250 },
  { units: 25, bonus: 3000 },
  { units: 28, bonus: 3500 },
  { units: 30, bonus: 4500 },
];

const TIER_BREAKPOINTS = [10, 15, 21];
const ALL_BREAKPOINTS = [
  ...new Set([...TIER_BREAKPOINTS, ...VOLUME_BONUSES.map(v => v.units)])
].sort((a, b) => a - b);

// ============================================================================
// HELPERS
// ============================================================================
function getTier(units) {
  if (units < 1) return null;
  return TIERS.find(t => units >= t.min && units <= t.max);
}

function getVolumeBonus(units) {
  let bonus = 0;
  for (const v of VOLUME_BONUSES) if (units >= v.units) bonus = v.bonus;
  return bonus;
}

function getNextBreakpoint(units) {
  return ALL_BREAKPOINTS.find(b => b > units) ?? null;
}

function fmt(n) {
  return "$" + Math.round(n).toLocaleString("en-US");
}

function calc(inputs) {
  const { units, avgFrontGross, avgBackGross, pack, miniCount, csi, topOverall, topNew, topUsed } = inputs;

  if (units < 1) {
    return {
      frontComm: 0, backComm: 0, miniPay: 0, volumeBonus: 0, otherBonuses: 0,
      commissionTotal: 0, takeHome: MONTHLY_DRAW, draw: MONTHLY_DRAW,
      tier: null, adjFrontGross: avgFrontGross - pack,
      effectiveMinis: 0, percentageDeals: 0,
    };
  }

  const tier = getTier(units);
  const adjFrontGross = avgFrontGross - pack;

  // Cap mini count at total units
  const effectiveMinis = Math.min(Math.max(miniCount, 0), units);
  const percentageDeals = units - effectiveMinis;

  // Front commission: percentage on non-mini deals + flat mini on mini deals
  // If adjusted front is negative, that deal effectively can't earn % (and can't earn back either)
  const frontPercentEarned = percentageDeals * Math.max(adjFrontGross, 0) * tier.frontPct;
  const miniPay = effectiveMinis * tier.mini;
  const frontComm = frontPercentEarned;

  // Back commission: only on percentage deals where front is positive
  const backComm = adjFrontGross > 0
    ? percentageDeals * avgBackGross * tier.backPct
    : 0;

  // Volume bonus
  const volumeBonus = getVolumeBonus(units);

  // Other bonuses
  let otherBonuses = 0;
  if (csi === "above") otherBonuses += 500;
  if (csi === "below") otherBonuses -= 500;
  if (topOverall) otherBonuses += 500;
  if (topNew)     otherBonuses += 500;
  if (topUsed)    otherBonuses += 500;

  const commissionTotal = frontComm + backComm + miniPay + volumeBonus + otherBonuses;
  const takeHome = Math.max(commissionTotal, MONTHLY_DRAW);

  return {
    frontComm, backComm, miniPay, volumeBonus, otherBonuses,
    commissionTotal, takeHome, draw: MONTHLY_DRAW,
    tier, adjFrontGross, effectiveMinis, percentageDeals,
  };
}

// ============================================================================
// COMPONENT
// ============================================================================
const STORAGE_KEY = "hyundai-calc-v1";

const FONT_LINK = `
@import url('https://fonts.googleapis.com/css2?family=Saira+Condensed:wght@600;700;800;900&family=Outfit:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap');
`;

const styles = {
  page: {
    minHeight: "100vh",
    background: "radial-gradient(ellipse at top, #1a1612 0%, #0d0b09 50%, #0a0907 100%)",
    color: "#f5f0e8",
    fontFamily: "'Outfit', system-ui, sans-serif",
    padding: "1.25rem",
  },
  display: { fontFamily: "'Saira Condensed', sans-serif", letterSpacing: "-0.01em" },
  mono:    { fontFamily: "'JetBrains Mono', monospace" },
};

export default function CommissionCalculator() {
  const [units, setUnits] = useState(20);
  const [avgFrontGross, setAvgFrontGross] = useState(1500);
  const [avgBackGross, setAvgBackGross] = useState(1200);
  const [pack, setPack] = useState(750);
  const [miniCount, setMiniCount] = useState(0);
  const [csi, setCsi] = useState("none");
  const [topOverall, setTopOverall] = useState(false);
  const [topNew, setTopNew] = useState(false);
  const [topUsed, setTopUsed] = useState(false);
  const [snapshots, setSnapshots] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [snapName, setSnapName] = useState("");

  // Load persisted state
  useEffect(() => {
    (async () => {
      try {
        const r = await window.storage.get(STORAGE_KEY);
        if (r?.value) {
          const d = JSON.parse(r.value);
          if (d.units !== undefined) setUnits(d.units);
          if (d.avgFrontGross !== undefined) setAvgFrontGross(d.avgFrontGross);
          if (d.avgBackGross !== undefined) setAvgBackGross(d.avgBackGross);
          if (d.pack !== undefined) setPack(d.pack);
          if (d.miniCount !== undefined) setMiniCount(d.miniCount);
          if (d.csi !== undefined) setCsi(d.csi);
          if (d.topOverall !== undefined) setTopOverall(d.topOverall);
          if (d.topNew !== undefined) setTopNew(d.topNew);
          if (d.topUsed !== undefined) setTopUsed(d.topUsed);
        }
      } catch (e) {}
      try {
        const s = await window.storage.list("snap:");
        if (s?.keys) {
          const loaded = await Promise.all(
            s.keys.map(async k => {
              try {
                const v = await window.storage.get(k);
                return { key: k, ...JSON.parse(v.value) };
              } catch { return null; }
            })
          );
          setSnapshots(loaded.filter(Boolean).sort((a,b) => b.savedAt - a.savedAt));
        }
      } catch (e) {}
      setLoaded(true);
    })();
  }, []);

  // Persist inputs
  useEffect(() => {
    if (!loaded) return;
    const data = { units, avgFrontGross, avgBackGross, pack, miniCount, csi, topOverall, topNew, topUsed };
    window.storage.set(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [loaded, units, avgFrontGross, avgBackGross, pack, miniCount, csi, topOverall, topNew, topUsed]);

  const inputs = { units, avgFrontGross, avgBackGross, pack, miniCount, csi, topOverall, topNew, topUsed };
  const r = useMemo(() => calc(inputs), [units, avgFrontGross, avgBackGross, pack, miniCount, csi, topOverall, topNew, topUsed]);

  // Next-tier preview
  const nextBP = getNextBreakpoint(units);
  const nextR = nextBP ? calc({ ...inputs, units: nextBP }) : null;
  const nextDelta = nextR ? nextR.commissionTotal - r.commissionTotal : 0;

  async function saveSnapshot() {
    if (!snapName.trim()) return;
    const key = "snap:" + Date.now();
    const data = {
      name: snapName.trim(),
      savedAt: Date.now(),
      units, avgFrontGross, avgBackGross, pack, miniCount, csi,
      topOverall, topNew, topUsed,
      takeHome: r.takeHome, commissionTotal: r.commissionTotal,
    };
    try {
      await window.storage.set(key, JSON.stringify(data));
      setSnapshots([{ key, ...data }, ...snapshots]);
      setSnapName("");
      setShowSave(false);
    } catch (e) {}
  }

  async function deleteSnapshot(key) {
    try {
      await window.storage.delete(key);
      setSnapshots(snapshots.filter(s => s.key !== key));
    } catch (e) {}
  }

  function loadSnapshot(s) {
    setUnits(s.units);
    setAvgFrontGross(s.avgFrontGross);
    setAvgBackGross(s.avgBackGross);
    setPack(s.pack);
    setMiniCount(s.miniCount);
    setCsi(s.csi);
    setTopOverall(s.topOverall);
    setTopNew(s.topNew);
    setTopUsed(s.topUsed);
  }

  return (
    <div style={styles.page}>
      <style>{FONT_LINK}{`
        input[type="range"] {
          -webkit-appearance: none; appearance: none; height: 4px;
          background: #2a2724; border-radius: 2px; outline: none;
        }
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none; appearance: none;
          width: 22px; height: 22px; border-radius: 50%;
          background: #f5b800; cursor: pointer;
          box-shadow: 0 0 0 4px rgba(245, 184, 0, 0.15), 0 2px 8px rgba(0,0,0,0.4);
          transition: transform 0.1s;
        }
        input[type="range"]::-webkit-slider-thumb:hover { transform: scale(1.1); }
        input[type="range"]::-moz-range-thumb {
          width: 22px; height: 22px; border-radius: 50%;
          background: #f5b800; cursor: pointer; border: none;
          box-shadow: 0 0 0 4px rgba(245, 184, 0, 0.15);
        }
        .num-input {
          background: #14110e; border: 1px solid #2a2724; border-radius: 6px;
          color: #f5f0e8; padding: 0.5rem 0.75rem; width: 100%;
          font-family: 'JetBrains Mono', monospace; font-size: 0.95rem;
          transition: border-color 0.15s;
        }
        .num-input:focus { outline: none; border-color: #f5b800; }
        .seg-btn {
          flex: 1; padding: 0.5rem; background: #14110e; border: 1px solid #2a2724;
          color: #807a72; cursor: pointer; font-family: 'Outfit', sans-serif;
          font-size: 0.8rem; font-weight: 500; transition: all 0.15s;
          text-transform: uppercase; letter-spacing: 0.05em;
        }
        .seg-btn:hover { color: #f5f0e8; border-color: #3d3833; }
        .seg-btn.active-pos { background: #2d4a2a; border-color: #5fb878; color: #b5e3b8; }
        .seg-btn.active-neg { background: #4a2624; border-color: #d97757; color: #f0b8a8; }
        .seg-btn.active-neutral { background: #2a2724; color: #f5f0e8; border-color: #3d3833; }
        .toggle-pill {
          padding: 0.5rem 0.85rem; background: #14110e; border: 1px solid #2a2724;
          color: #807a72; cursor: pointer; border-radius: 999px;
          font-family: 'Outfit', sans-serif; font-size: 0.78rem; font-weight: 500;
          transition: all 0.15s; letter-spacing: 0.02em;
        }
        .toggle-pill.active { background: rgba(245,184,0,0.12); border-color: #f5b800; color: #f5b800; }
        .breakpoint-tick {
          position: absolute; width: 2px; height: 8px; background: #3d3833;
          top: 50%; transform: translateY(-50%); pointer-events: none;
        }
        .breakpoint-tick.passed { background: #f5b800; }
      `}</style>

      <div style={{ maxWidth: 540, margin: "0 auto" }}>
        {/* HEADER */}
        <div style={{ marginBottom: "1.5rem" }}>
          <div style={{ ...styles.mono, fontSize: "0.7rem", color: "#807a72", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.25rem" }}>
            Hyundai of Cumming · Sales
          </div>
          <h1 style={{ ...styles.display, fontSize: "2rem", fontWeight: 800, margin: 0, lineHeight: 1, textTransform: "uppercase" }}>
            Commission <span style={{ color: "#f5b800" }}>Calculator</span>
          </h1>
        </div>

        {/* HERO RESULT */}
        <div style={{
          background: "linear-gradient(135deg, #1a1612 0%, #14110e 100%)",
          border: "1px solid #2a2724", borderRadius: 12, padding: "1.5rem",
          marginBottom: "1rem", position: "relative", overflow: "hidden",
        }}>
          <div style={{
            position: "absolute", top: 0, right: 0, width: 200, height: 200,
            background: "radial-gradient(circle, rgba(245,184,0,0.08) 0%, transparent 70%)",
            pointerEvents: "none",
          }} />
          <div style={{ position: "relative" }}>
            <div style={{ fontSize: "0.7rem", color: "#807a72", letterSpacing: "0.15em", textTransform: "uppercase", marginBottom: "0.4rem" }}>
              Projected Take-Home
            </div>
            <div style={{ ...styles.display, fontSize: "3.5rem", fontWeight: 800, color: "#f5b800", lineHeight: 1, marginBottom: "0.5rem" }}>
              {fmt(r.takeHome)}
            </div>
            <div style={{ ...styles.mono, fontSize: "0.78rem", color: "#a8a098" }}>
              {units} units · {r.tier?.label ?? "—"} ·{" "}
              {r.commissionTotal > MONTHLY_DRAW
                ? <span style={{ color: "#5fb878" }}>commission beats draw</span>
                : <span style={{ color: "#d97757" }}>draw protects floor</span>}
            </div>
            {nextBP && nextDelta > 0 && (
              <div style={{
                marginTop: "1rem", paddingTop: "1rem", borderTop: "1px solid #2a2724",
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem",
              }}>
                <div>
                  <div style={{ fontSize: "0.7rem", color: "#807a72", textTransform: "uppercase", letterSpacing: "0.1em" }}>
                    Push to {nextBP} units
                  </div>
                  <div style={{ ...styles.mono, fontSize: "0.85rem", color: "#f5f0e8", marginTop: "0.15rem" }}>
                    +{nextBP - units} more {nextBP - units === 1 ? "unit" : "units"}
                  </div>
                </div>
                <div style={{ ...styles.display, fontSize: "1.4rem", fontWeight: 700, color: "#5fb878" }}>
                  +{fmt(nextDelta)}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* UNITS SLIDER */}
        <Card>
          <Label>Units this month</Label>
          <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", marginBottom: "0.85rem" }}>
            <div style={{ ...styles.display, fontSize: "2.75rem", fontWeight: 800, color: "#f5f0e8", lineHeight: 1 }}>
              {units}
            </div>
            <div style={{ ...styles.mono, fontSize: "0.75rem", color: "#807a72" }}>/ 35</div>
          </div>
          <div style={{ position: "relative" }}>
            <input
              type="range" min={0} max={35} value={units}
              onChange={e => setUnits(parseInt(e.target.value))}
              style={{ width: "100%" }}
            />
            <div style={{ position: "relative", height: 14, marginTop: 4 }}>
              {ALL_BREAKPOINTS.map(bp => (
                <div key={bp}
                  className={`breakpoint-tick ${units >= bp ? "passed" : ""}`}
                  style={{ left: `calc(${(bp / 35) * 100}% - 1px)` }}
                />
              ))}
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", ...styles.mono, fontSize: "0.7rem", color: "#807a72", marginTop: "0.25rem" }}>
            <span>0</span><span>10</span><span>15</span><span>21</span><span>30</span>
          </div>
        </Card>

        {/* DEAL ECONOMICS */}
        <Card>
          <Label>Deal economics (per unit avg)</Label>
          <Row label="Avg front gross" hint="Before pack">
            <DollarInput value={avgFrontGross} onChange={setAvgFrontGross} />
          </Row>
          <Row label="Pack" hint="Dealer fee taken off front">
            <DollarInput value={pack} onChange={setPack} />
          </Row>
          <Row label="Avg back gross" hint="F&I, warranties, etc.">
            <DollarInput value={avgBackGross} onChange={setAvgBackGross} />
          </Row>
          <div style={{
            marginTop: "0.5rem", padding: "0.65rem 0.85rem", background: "#0d0b09",
            borderRadius: 6, ...styles.mono, fontSize: "0.78rem",
            color: r.adjFrontGross >= 0 ? "#a8a098" : "#d97757",
          }}>
            Adjusted front (after pack): {fmt(r.adjFrontGross)}
            {r.adjFrontGross < 0 && " · negative front kills back %"}
          </div>
        </Card>

        {/* MINI DEALS */}
        <Card>
          <Label>Mini deals</Label>
          <div style={{ ...styles.mono, fontSize: "0.72rem", color: "#807a72", marginBottom: "0.6rem" }}>
            Deals where the % comes out lower than the mini and you take the flat
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <input
              type="number" min={0} max={units} value={miniCount}
              onChange={e => setMiniCount(Math.max(0, parseInt(e.target.value) || 0))}
              className="num-input" style={{ width: 80 }}
            />
            <div style={{ ...styles.mono, fontSize: "0.78rem", color: "#a8a098" }}>
              of {units} · {r.percentageDeals} on % · {fmt(r.tier?.mini ?? 0)} ea
            </div>
          </div>
        </Card>

        {/* BONUSES */}
        <Card>
          <Label>Monthly bonuses</Label>
          <div style={{ marginBottom: "0.85rem" }}>
            <div style={{ ...styles.mono, fontSize: "0.72rem", color: "#807a72", marginBottom: "0.4rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              CSI
            </div>
            <div style={{ display: "flex", gap: 0, borderRadius: 6, overflow: "hidden" }}>
              <button className={`seg-btn ${csi === "above" ? "active-pos" : ""}`} onClick={() => setCsi("above")}>
                Above (+$500)
              </button>
              <button className={`seg-btn ${csi === "none" ? "active-neutral" : ""}`} onClick={() => setCsi("none")}>
                Neutral
              </button>
              <button className={`seg-btn ${csi === "below" ? "active-neg" : ""}`} onClick={() => setCsi("below")}>
                Below (–$500)
              </button>
            </div>
          </div>
          <div>
            <div style={{ ...styles.mono, fontSize: "0.72rem", color: "#807a72", marginBottom: "0.4rem", textTransform: "uppercase", letterSpacing: "0.08em" }}>
              Top sales bonuses
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem" }}>
              <button className={`toggle-pill ${topOverall ? "active" : ""}`} onClick={() => setTopOverall(!topOverall)}>
                Top Overall +$500
              </button>
              <button className={`toggle-pill ${topNew ? "active" : ""}`} onClick={() => setTopNew(!topNew)}>
                Top New +$500
              </button>
              <button className={`toggle-pill ${topUsed ? "active" : ""}`} onClick={() => setTopUsed(!topUsed)}>
                Top Used +$500
              </button>
            </div>
          </div>
        </Card>

        {/* BREAKDOWN */}
        <Card>
          <Label>Earnings breakdown</Label>
          <BreakdownLine label="Front commission" sublabel={r.tier ? `${r.percentageDeals} × ${(r.tier.frontPct*100)}% × ${fmt(Math.max(r.adjFrontGross,0))}` : "—"} value={r.frontComm} />
          <BreakdownLine label="Back commission" sublabel={r.tier ? `${r.percentageDeals} × ${(r.tier.backPct*100)}% × ${fmt(avgBackGross)}` : "—"} value={r.backComm} />
          <BreakdownLine label="Mini deal pay" sublabel={`${r.effectiveMinis} × ${fmt(r.tier?.mini ?? 0)}`} value={r.miniPay} />
          <BreakdownLine label="Volume bonus" sublabel={r.volumeBonus > 0 ? `${units} units tier` : "Not earned"} value={r.volumeBonus} />
          <BreakdownLine label="Other bonuses" sublabel="CSI + top sales" value={r.otherBonuses} signed />
          <div style={{ borderTop: "1px solid #2a2724", marginTop: "0.65rem", paddingTop: "0.75rem", display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ ...styles.display, fontSize: "0.95rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Commission total
            </div>
            <div style={{ ...styles.mono, fontSize: "1.15rem", fontWeight: 700, color: "#f5f0e8" }}>
              {fmt(r.commissionTotal)}
            </div>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginTop: "0.4rem" }}>
            <div style={{ ...styles.mono, fontSize: "0.78rem", color: "#807a72" }}>
              Monthly draw floor
            </div>
            <div style={{ ...styles.mono, fontSize: "0.85rem", color: "#807a72" }}>
              {fmt(MONTHLY_DRAW)}
            </div>
          </div>
        </Card>

        {/* SAVE / TRACKER */}
        <Card>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: snapshots.length || showSave ? "0.85rem" : 0 }}>
            <Label noMargin>Saved months</Label>
            {!showSave && (
              <button onClick={() => setShowSave(true)} style={{
                background: "transparent", border: "1px solid #2a2724", color: "#f5b800",
                padding: "0.4rem 0.85rem", borderRadius: 999, cursor: "pointer",
                fontSize: "0.78rem", fontFamily: "'Outfit', sans-serif", fontWeight: 500,
              }}>
                + Save snapshot
              </button>
            )}
          </div>
          {showSave && (
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: snapshots.length ? "0.85rem" : 0 }}>
              <input
                value={snapName} onChange={e => setSnapName(e.target.value)}
                placeholder="e.g. April 2026"
                className="num-input" style={{ flex: 1, fontFamily: "'Outfit', sans-serif" }}
                onKeyDown={e => e.key === "Enter" && saveSnapshot()}
                autoFocus
              />
              <button onClick={saveSnapshot} style={{
                background: "#f5b800", border: "none", color: "#0d0b09",
                padding: "0 1rem", borderRadius: 6, cursor: "pointer",
                fontWeight: 600, fontFamily: "'Outfit', sans-serif", fontSize: "0.85rem",
              }}>
                Save
              </button>
              <button onClick={() => { setShowSave(false); setSnapName(""); }} style={{
                background: "transparent", border: "1px solid #2a2724", color: "#807a72",
                padding: "0 0.85rem", borderRadius: 6, cursor: "pointer", fontSize: "0.85rem",
              }}>
                ✕
              </button>
            </div>
          )}
          {snapshots.map(s => (
            <div key={s.key} style={{
              display: "flex", justifyContent: "space-between", alignItems: "center",
              padding: "0.65rem 0", borderBottom: "1px solid #1f1c19",
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: "0.9rem", fontWeight: 500, color: "#f5f0e8" }}>{s.name}</div>
                <div style={{ ...styles.mono, fontSize: "0.7rem", color: "#807a72" }}>
                  {s.units} units · {fmt(s.takeHome)}
                </div>
              </div>
              <button onClick={() => loadSnapshot(s)} style={{
                background: "transparent", border: "1px solid #2a2724", color: "#a8a098",
                padding: "0.3rem 0.7rem", borderRadius: 999, cursor: "pointer", fontSize: "0.72rem",
                marginRight: "0.4rem",
              }}>
                Load
              </button>
              <button onClick={() => deleteSnapshot(s.key)} style={{
                background: "transparent", border: "none", color: "#807a72",
                cursor: "pointer", fontSize: "1rem", padding: "0.3rem 0.4rem",
              }}>
                ×
              </button>
            </div>
          ))}
          {!snapshots.length && !showSave && (
            <div style={{ ...styles.mono, fontSize: "0.75rem", color: "#807a72", textAlign: "center", padding: "0.5rem 0" }}>
              No saved months yet
            </div>
          )}
        </Card>

        {/* FINE PRINT */}
        <div style={{ ...styles.mono, fontSize: "0.68rem", color: "#5d574f", lineHeight: 1.6, marginTop: "1.5rem", padding: "0 0.25rem" }}>
          Estimates only. Pack value is your input — confirm with your GM. Back % requires
          positive front per plan. Volume bonus is not stackable. Draw is treated as a floor;
          your store may treat it as recoverable.
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// SUB-COMPONENTS
// ============================================================================
function Card({ children }) {
  return (
    <div style={{
      background: "#14110e", border: "1px solid #2a2724", borderRadius: 12,
      padding: "1.1rem 1.15rem", marginBottom: "0.85rem",
    }}>
      {children}
    </div>
  );
}

function Label({ children, noMargin }) {
  return (
    <div style={{
      fontFamily: "'Saira Condensed', sans-serif", fontSize: "0.85rem", fontWeight: 700,
      textTransform: "uppercase", letterSpacing: "0.08em", color: "#a8a098",
      marginBottom: noMargin ? 0 : "0.75rem",
    }}>
      {children}
    </div>
  );
}

function Row({ label, hint, children }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.75rem", marginBottom: "0.65rem" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.88rem", color: "#f5f0e8" }}>{label}</div>
        {hint && <div style={{ fontSize: "0.7rem", color: "#807a72", marginTop: "0.1rem" }}>{hint}</div>}
      </div>
      <div style={{ width: 130 }}>{children}</div>
    </div>
  );
}

function DollarInput({ value, onChange }) {
  return (
    <div style={{ position: "relative" }}>
      <span style={{
        position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)",
        color: "#807a72", fontFamily: "'JetBrains Mono', monospace", fontSize: "0.9rem", pointerEvents: "none",
      }}>$</span>
      <input
        type="number" value={value}
        onChange={e => onChange(Math.max(0, parseInt(e.target.value) || 0))}
        className="num-input" style={{ paddingLeft: "1.6rem", textAlign: "right" }}
      />
    </div>
  );
}

function BreakdownLine({ label, sublabel, value, signed }) {
  const isZero = !value;
  const display = signed
    ? (value > 0 ? "+" + fmt(value) : value < 0 ? "–" + fmt(Math.abs(value)) : "$0")
    : fmt(value);
  const color = signed && value < 0 ? "#d97757" : isZero ? "#5d574f" : "#f5f0e8";
  return (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0.4rem 0" }}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: "0.85rem", color: isZero ? "#807a72" : "#f5f0e8" }}>{label}</div>
        <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.7rem", color: "#5d574f", marginTop: "0.1rem" }}>
          {sublabel}
        </div>
      </div>
      <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: "0.95rem", fontWeight: 500, color }}>
        {display}
      </div>
    </div>
  );
}
