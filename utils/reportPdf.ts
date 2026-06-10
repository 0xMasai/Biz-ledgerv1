import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { formatCurrency } from "./formatting";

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

function row(label: string, value: string, color = "#1f2937", bold = false) {
  return `
    <tr>
      <td style="padding:10px 14px; border-bottom:1px solid #f3f4f6; font-size:13px; color:#6b7280;">${label}</td>
      <td style="padding:10px 14px; border-bottom:1px solid #f3f4f6; text-align:right; font-size:13px;
                 color:${color}; font-weight:${bold ? "700" : "500"};">${value}</td>
    </tr>`;
}

function sectionTitle(title: string) {
  return `<h3 style="font-size:14px; font-weight:700; color:#065f46; margin:24px 0 8px;
                      border-left:4px solid #10b981; padding-left:10px;">${title}</h3>`;
}

export async function generateAndSharePDF(data: ReportData): Promise<void> {
  const profitColor = data.profit >= 0 ? "#065f46" : "#991b1b";
  const profitBg = data.profit >= 0 ? "#d1fae5" : "#fee2e2";
  const margin =
    data.revenue > 0
      ? `${((data.profit / data.revenue) * 100).toFixed(1)}%`
      : "—";

  const operatorRows = Object.entries(data.byOperator)
    .sort(([, a], [, b]) => b.amount - a.amount)
    .map(([op, d]) =>
      row(op, `${formatCurrency(d.amount)} (${d.count} sales)`, "#0d9488"),
    )
    .join("");

  const expCatRows = Object.entries(data.byExpCat)
    .sort(([, a], [, b]) => b - a)
    .map(([cat, amt]) => row(cat, formatCurrency(amt), "#dc2626"))
    .join("");

  const methodRows = Object.entries(data.byMethod)
    .map(([m, d]) =>
      row(
        m.replace("_", " "),
        `${formatCurrency(d.amount)} (${d.count})`,
        "#7c3aed",
      ),
    )
    .join("");

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1"/>
  <title>Business Report — ${data.periodLabel}</title>
  <style>
    * { margin:0; padding:0; box-sizing:border-box; }
    body { font-family: -apple-system, Helvetica, Arial, sans-serif;
           background:#fff; color:#1f2937; padding:32px 28px; font-size:13px; }
    h1  { font-size:22px; font-weight:800; color:#065f46; margin-bottom:4px; }
    h2  { font-size:13px; font-weight:500; color:#6b7280; margin-bottom:28px; }
    .hero { background:${profitBg}; border-radius:14px; padding:20px 24px;
            display:flex; justify-content:space-between; align-items:center;
            margin-bottom:20px; }
    .hero-label { font-size:12px; color:${profitColor}; opacity:0.8; margin-bottom:4px; }
    .hero-value { font-size:32px; font-weight:800; color:${profitColor}; }
    .hero-sub   { font-size:11px; color:${profitColor}; opacity:0.6; margin-top:4px; }
    .kpi-grid { display:grid; grid-template-columns:repeat(3,1fr); gap:12px; margin-bottom:8px; }
    .kpi { border-radius:10px; padding:14px 16px; }
    .kpi-val { font-size:16px; font-weight:700; margin-bottom:3px; }
    .kpi-lbl { font-size:10px; font-weight:600; text-transform:uppercase; letter-spacing:0.5px; opacity:0.75; }
    table { width:100%; border-collapse:collapse; }
    .footer { margin-top:36px; text-align:center; font-size:11px; color:#9ca3af; border-top:1px solid #f3f4f6; padding-top:16px; }
  </style>
</head>
<body>
  <h1>Business Report</h1>
  <h2>${data.periodLabel} &nbsp;·&nbsp; ${data.periodStart} – ${data.periodEnd} &nbsp;·&nbsp; Akamwanyi Drink / Bijami Company SMC LTD</h2>

  <!-- Profit hero -->
  <div class="hero">
    <div>
      <div class="hero-label">${data.profit >= 0 ? "Net Profit" : "Net Loss"}</div>
      <div class="hero-value">${formatCurrency(Math.abs(data.profit))}</div>
      <div class="hero-sub">Margin: ${margin}</div>
    </div>
    <div style="font-size:48px;">${data.profit >= 0 ? "📈" : "📉"}</div>
  </div>

  <!-- KPI grid -->
  <div class="kpi-grid">
    <div class="kpi" style="background:#d1fae5">
      <div class="kpi-val" style="color:#065f46">${formatCurrency(data.revenue)}</div>
      <div class="kpi-lbl" style="color:#065f46">Revenue</div>
    </div>
    <div class="kpi" style="background:#fee2e2">
      <div class="kpi-val" style="color:#991b1b">${formatCurrency(data.expenses)}</div>
      <div class="kpi-lbl" style="color:#991b1b">Expenses</div>
    </div>
    <div class="kpi" style="background:#fef3c7">
      <div class="kpi-val" style="color:#78350f">${formatCurrency(data.debt)}</div>
      <div class="kpi-lbl" style="color:#78350f">Debt</div>
    </div>
    <div class="kpi" style="background:#ede9fe">
      <div class="kpi-val" style="color:#4c1d95">${data.cartons.toLocaleString()} ctn</div>
      <div class="kpi-lbl" style="color:#4c1d95">Produced</div>
    </div>
    <div class="kpi" style="background:#ccfbf1">
      <div class="kpi-val" style="color:#134e4a">${data.txCount}</div>
      <div class="kpi-lbl" style="color:#134e4a">Transactions</div>
    </div>
    <div class="kpi" style="background:${data.profit >= 0 ? "#dcfce7" : "#fee2e2"}">
      <div class="kpi-val" style="color:${data.profit >= 0 ? "#166534" : "#991b1b"}">${margin}</div>
      <div class="kpi-lbl" style="color:${data.profit >= 0 ? "#166534" : "#991b1b"}">Margin</div>
    </div>
  </div>

  ${sectionTitle("Sales by Operator")}
  <table>${operatorRows || row("No data", "—")}</table>

  ${sectionTitle("Expenses by Category")}
  <table>${expCatRows || row("No data", "—")}</table>

  ${sectionTitle("Payment Methods")}
  <table>${methodRows || row("No data", "—")}</table>

  <div class="footer">
    Generated on ${new Date().toLocaleString()} &nbsp;·&nbsp; Akamwanyi Drink &nbsp;·&nbsp; Bijami Company SMC LTD
  </div>
</body>
</html>`;

  try {
    const { uri } = await Print.printToFileAsync({ html, base64: false });

    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(uri, {
        mimeType: "application/pdf",
        dialogTitle: `Report — ${data.periodLabel}`,
        UTI: "com.adobe.pdf",
      });
    } else {
      throw new Error("Sharing is not available on this device.");
    }
  } catch (e: any) {
    throw new Error(e.message ?? "Failed to generate PDF.");
  }
}
