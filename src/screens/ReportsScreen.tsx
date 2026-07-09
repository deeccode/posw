// @ts-nocheck
import { useState } from "react";
import { LS } from "../utils/storage";
import { fmt } from "../utils/format";

const getTxnTime = (txn) => {
  const numericTime = Number(txn?.timestamp);
  if (Number.isFinite(numericTime)) return numericTime;

  const parsed = Date.parse(txn?.timestamp);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const ReportsScreen = ({ settings }) => {
  const cur = settings.currency || "\u20a6";
  const [period, setPeriod] = useState("week");

  const txns = LS.get("pos_transactions", []);
  const now = Date.now();

  const ranges = {
    day: 86400000,
    week: 604800000,
    month: 2592000000,
    year: 31536000000,
  };

  const filtered = txns.filter((txn) => {
    const time = getTxnTime(txn);
    return txn.status !== "refunded" && time > 0 && now - time <= ranges[period];
  });

  const revenue = filtered.reduce((sum, txn) => sum + (txn.total || 0), 0);
  const cost = filtered.reduce(
    (sum, txn) =>
      sum +
      (txn.items || []).reduce(
        (itemSum, item) => itemSum + (item.cost || 0) * (item.qty || 0),
        0
      ),
    0
  );
  const profit = revenue - cost;
  const margin = revenue > 0 ? ((profit / revenue) * 100).toFixed(1) : "0.0";
  const txnCount = filtered.length;
  const avgOrder = txnCount > 0 ? revenue / txnCount : 0;

  const categoryMap = {};
  filtered.forEach((txn) => {
    (txn.items || []).forEach((item) => {
      const category = item.category || "Uncategorized";
      categoryMap[category] =
        (categoryMap[category] || 0) + (item.price || 0) * (item.qty || 0);
    });
  });

  const categories = Object.entries(categoryMap).sort((a, b) => b[1] - a[1]);

  const methodMap = {};
  filtered.forEach((txn) => {
    const method = txn.method || "other";
    methodMap[method] = (methodMap[method] || 0) + 1;
  });

  const kpis = [
    { label: "Revenue", value: fmt(revenue, cur), tone: "success", icon: "NGN" },
    { label: "Profit", value: fmt(profit, cur), tone: "info", icon: "PRO" },
    { label: "Margin", value: `${margin}%`, tone: "accent", icon: "%" },
    { label: "Transactions", value: txnCount, tone: "warning", icon: "TX" },
    { label: "Avg Order", value: fmt(avgOrder, cur), tone: "cyan", icon: "AVG" },
  ];

  const inventoryStats = [
    { label: "Total Products", value: 0 },
    { label: "Total Stock Value", value: fmt(0, cur) },
    { label: "Retail Value", value: fmt(0, cur) },
    { label: "Potential Profit", value: fmt(0, cur) },
  ];

  return (
    <main className="reports-page">
      <section className="reports-container">
        <header className="reports-header">
          <div>
            <p className="reports-eyebrow">Reports</p>
            <h2>Sales Reports</h2>
          </div>
          <div className="reports-periods" aria-label="Report period">
            {["day", "week", "month", "year"].map((item) => (
              <button
                className={period === item ? "is-active" : ""}
                key={item}
                onClick={() => setPeriod(item)}
                type="button"
              >
                {item}
              </button>
            ))}
          </div>
        </header>

        <section className="reports-kpis" aria-label="Report summary">
          {kpis.map((kpi) => (
            <article className="reports-card reports-kpi-card" key={kpi.label}>
              <span className={`reports-kpi-icon reports-tone-${kpi.tone}`}>{kpi.icon}</span>
              <p>{kpi.label}</p>
              <strong className={`reports-tone-text-${kpi.tone}`}>{kpi.value}</strong>
            </article>
          ))}
        </section>

        <section className="reports-grid">
          <article className="reports-card">
            <h3>Revenue by Category</h3>
            {categories.length === 0 ? (
              <p className="reports-empty">No data for this period</p>
            ) : (
              <div className="reports-list">
                {categories.map(([category, value]) => (
                  <div className="reports-breakdown-row" key={category}>
                    <div className="reports-row-heading">
                      <span>{category}</span>
                      <strong>{fmt(value, cur)}</strong>
                    </div>
                    <div className="reports-progress">
                      <span style={{ width: `${(value / categories[0][1]) * 100}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="reports-card">
            <h3>Payment Methods</h3>
            {Object.entries(methodMap).length === 0 ? (
              <p className="reports-empty">No data for this period</p>
            ) : (
              <div className="reports-list">
                {Object.entries(methodMap).map(([method, count]) => (
                  <div className="reports-method-row" key={method}>
                    <span className="reports-method-icon">{method.slice(0, 2).toUpperCase()}</span>
                    <div>
                      <div className="reports-method-name">{method}</div>
                      <span>{count} transactions</span>
                    </div>
                    <strong>{txnCount ? ((count / txnCount) * 100).toFixed(0) : 0}%</strong>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="reports-card reports-wide-card">
            <h3>Inventory Summary</h3>
            <div className="reports-inventory-grid">
              {inventoryStats.map((stat) => (
                <div className="reports-inventory-item" key={stat.label}>
                  <span>{stat.label}</span>
                  <strong>{stat.value}</strong>
                </div>
              ))}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
};
