// @ts-nocheck
import { useState } from "react";
import { LS } from "../utils/storage";
import { fmt, fmtDate } from "../utils/format";

const DASHBOARD_RESET_KEY = "pos_dashboard_history_reset_v1";

const getTxnTime = (txn) => {
  const numericTime = Number(txn?.timestamp);
  if (Number.isFinite(numericTime)) return numericTime;

  const parsed = Date.parse(txn?.timestamp);
  return Number.isFinite(parsed) ? parsed : 0;
};

export const DashboardScreen = ({ settings }) => {
  const cur = settings.currency || "\u20a6";
  const [, setResetToken] = useState(() => {
    if (!LS.get(DASHBOARD_RESET_KEY, false)) {
      LS.set("pos_transactions", []);
      LS.set(DASHBOARD_RESET_KEY, true);
      return 1;
    }

    return 0;
  });

  const clearDashboardHistory = () => {
    LS.set("pos_transactions", []);
    LS.set(DASHBOARD_RESET_KEY, true);
    setResetToken((value) => value + 1);
  };

  const txns = LS.get("pos_transactions", []).sort(
    (a, b) => getTxnTime(b) - getTxnTime(a)
  );
  const products = LS.get("pos_products", []);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const sevenDaysStart = new Date(today);
  sevenDaysStart.setDate(sevenDaysStart.getDate() - 6);

  const todayTxns = txns.filter((txn) => getTxnTime(txn) >= today.getTime());
  const monthTxns = txns.filter((txn) => getTxnTime(txn) >= monthStart.getTime());
  const recentTxns = txns.filter((txn) => getTxnTime(txn) >= sevenDaysStart.getTime());

  const todayRevenue = todayTxns.reduce((sum, txn) => sum + (txn.total || 0), 0);
  const todayCost = todayTxns.reduce(
    (sum, txn) =>
      sum +
      (txn.items || []).reduce(
        (itemSum, item) => itemSum + (item.cost || 0) * (item.qty || 0),
        0
      ),
    0
  );
  const monthRevenue = monthTxns.reduce((sum, txn) => sum + (txn.total || 0), 0);

  const lowStockItems = products.filter(
    (product) => product.stock > 0 && product.stock <= product.minStock
  );
  const outStockItems = products.filter((product) => product.stock === 0);
  const stockAlerts = [...outStockItems, ...lowStockItems].sort(
    (a, b) => a.stock - b.stock
  );

  const salesMap = {};
  txns.forEach((txn) => {
    (txn.items || []).forEach((item) => {
      salesMap[item.name] = (salesMap[item.name] || 0) + (item.qty || 0);
    });
  });

  const topProducts = Object.entries(salesMap)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);

  const daily = Array.from({ length: 7 }, (_, index) => {
    const start = new Date();
    start.setDate(start.getDate() - (6 - index));
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setHours(23, 59, 59, 999);

    const value = txns
      .filter((txn) => {
        const time = getTxnTime(txn);
        return time >= start.getTime() && time <= end.getTime();
      })
      .reduce((sum, txn) => sum + (txn.total || 0), 0);

    return {
      label: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][start.getDay()],
      value,
    };
  });

  const maxDaily = Math.max(...daily.map((day) => day.value), 1);

  const stats = [
    {
      label: "Today's Revenue",
      value: fmt(todayRevenue, cur),
      sub: `${todayTxns.length} transactions`,
      tone: "success",
      icon: "NGN",
    },
    {
      label: "Today's Profit",
      value: fmt(todayRevenue - todayCost, cur),
      sub: "After product cost",
      tone: "info",
      icon: "PRO",
    },
    {
      label: "Monthly Revenue",
      value: fmt(monthRevenue, cur),
      sub: `${monthTxns.length} transactions`,
      tone: "accent",
      icon: "MON",
    },
    {
      label: "Stock Alerts",
      value: stockAlerts.length,
      sub: `${outStockItems.length} out, ${lowStockItems.length} low`,
      tone: "warning",
      icon: "STK",
    },
  ];

  return (
    <main className="dashboard-page">
      <section className="dashboard-container">
        <header className="dashboard-header">
          <div>
            <p className="dashboard-eyebrow">Overview</p>
            <h2 className="dashboard-heading">Dashboard</h2>
          </div>
          <div className="dashboard-header-actions">
            <button
              className="dashboard-clear-button"
              onClick={clearDashboardHistory}
              type="button"
            >
              Clear Dashboard
            </button>
            <div className="dashboard-date">{fmtDate(Date.now())}</div>
          </div>
        </header>

        <section className="dashboard-stats" aria-label="Dashboard summary">
          {stats.map((stat) => (
            <article className="dashboard-card dashboard-stat-card" key={stat.label}>
              <div className={`dashboard-stat-icon dashboard-tone-${stat.tone}`}>
                {stat.icon}
              </div>
              <div className="dashboard-stat-copy">
                <p>{stat.label}</p>
                <strong className={`dashboard-tone-text-${stat.tone}`}>
                  {stat.value}
                </strong>
                <span>{stat.sub}</span>
              </div>
            </article>
          ))}
        </section>

        <section className="dashboard-grid">
          <article className="dashboard-card">
            <div className="dashboard-card-title">Last 7 Days Revenue</div>
            <div className="dashboard-chart" aria-label="Last 7 days revenue chart">
              {daily.map((day) => (
                <div className="dashboard-chart-day" key={day.label}>
                  <div
                    className="dashboard-chart-bar"
                    style={{ height: `${Math.max((day.value / maxDaily) * 100, 3)}%` }}
                    title={`${day.label}: ${fmt(day.value, cur)}`}
                  />
                  <span>{day.label}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="dashboard-card">
            <div className="dashboard-card-title">Top Selling Products</div>
            {topProducts.length === 0 ? (
              <p className="dashboard-empty">No sales yet</p>
            ) : (
              <div className="dashboard-list">
                {topProducts.map(([name, qty], index) => (
                  <div className="dashboard-product-row" key={name}>
                    <span className="dashboard-rank">{index + 1}</span>
                    <div>
                      <div className="dashboard-row-title">{name}</div>
                      <div className="dashboard-progress">
                        <span style={{ width: `${(qty / topProducts[0][1]) * 100}%` }} />
                      </div>
                    </div>
                    <strong>{qty} sold</strong>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="dashboard-card">
            <div className="dashboard-card-title">Stock Alerts</div>
            {stockAlerts.length === 0 ? (
              <p className="dashboard-empty">All products are stocked</p>
            ) : (
              <div className="dashboard-list">
                {stockAlerts.map((product) => (
                  <div className="stock-alert-row" key={product.id}>
                    <div>
                      <div className="dashboard-row-title">{product.name}</div>
                      <span>{product.category} | Min: {product.minStock}</span>
                    </div>
                    <strong className={product.stock === 0 ? "is-danger" : "is-warning"}>
                      {product.stock} remaining
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </article>

          <article className="dashboard-card dashboard-wide-card">
            <div className="dashboard-card-title">Recent Transactions</div>
            {recentTxns.length === 0 ? (
              <p className="dashboard-empty">No transactions in the last 7 days</p>
            ) : (
              <div className="dashboard-list">
                {recentTxns.map((txn) => (
                  <div className="transaction-row" key={txn.id}>
                    <div className="dashboard-transaction-icon">TX</div>
                    <div>
                      <div className="dashboard-row-title">{txn.id}</div>
                      <span>
                        {fmtDate(txn.timestamp)} | {txn.cashierName} | {txn.method}
                      </span>
                    </div>
                    <strong>{fmt(txn.total, cur)}</strong>
                    <span className="dashboard-status">{txn.status || "paid"}</span>
                  </div>
                ))}
              </div>
            )}
          </article>
        </section>
      </section>
    </main>
  );
};
