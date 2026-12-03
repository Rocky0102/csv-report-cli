'use strict';

const fs = require('fs');
const path = require('path');
const { parseObjects, toCsv } = require('./csv');
const { attachWorkspaceProfile } = require('./schema-cache');

function pad(value) {
  return String(value).padStart(2, '0');
}

function normalizeDate(raw) {
  const value = String(raw || '').trim();
  let match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(value);
  if (match) return `${match[1]}-${pad(match[2])}-${pad(match[3])}`;
  match = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(value);
  if (match) return `${match[3]}-${pad(match[1])}-${pad(match[2])}`;
  return null;
}

function toNumber(raw) {
  const value = String(raw || '').replace(/[,\s¥￥$]/g, '');
  if (value === '') return NaN;
  const number = Number(value);
  return Number.isFinite(number) ? number : NaN;
}

function loadOrders(file) {
  const parsed = parseObjects(fs.readFileSync(file, 'utf8'));
  const normalized = parsed.records.map((record) => {
    const quantity = toNumber(record.quantity);
    const unitPrice = toNumber(record.unit_price);
    return {
      orderId: String(record.order_id || '').trim(),
      date: normalizeDate(record.date),
      region: String(record.region || '未标注').trim() || '未标注',
      product: String(record.product || '未命名产品').trim() || '未命名产品',
      channel: String(record.channel || '未标注').trim() || '未标注',
      quantity,
      unitPrice,
      revenue: quantity * unitPrice
    };
  });

  const seen = new Set();
  const unique = [];
  let duplicates = 0;
  for (const row of normalized) {
    const key = row.orderId || JSON.stringify(row);
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    seen.add(key);
    unique.push(row);
  }

  const valid = unique.filter((row) => row.date !== null
    && Number.isFinite(row.quantity) && row.quantity > 0
    && Number.isFinite(row.unitPrice) && row.unitPrice >= 0);
  const invalid = unique.length - valid.length;

  const byMonth = new Map();
  const byRegion = new Map();
  const byProduct = new Map();
  let totalRevenue = 0;
  for (const row of valid) {
    totalRevenue += row.revenue;
    const month = row.date.slice(0, 7);
    byMonth.set(month, (byMonth.get(month) || 0) + row.revenue);
    const region = byRegion.get(row.region) || { revenue: 0, orders: 0 };
    region.revenue += row.revenue;
    region.orders += 1;
    byRegion.set(row.region, region);
    const product = byProduct.get(row.product) || { revenue: 0, quantity: 0 };
    product.revenue += row.revenue;
    product.quantity += row.quantity;
    byProduct.set(row.product, product);
  }

  return {
    input: path.resolve(file),
    header: parsed.header,
    rows: normalized,
    valid,
    duplicates,
    invalid,
    totalRevenue,
    orderCount: valid.length,
    avgOrderValue: valid.length ? totalRevenue / valid.length : 0,
    byMonth,
    byRegion,
    byProduct
  };
}

function escapeHtml(value) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function money(value) {
  return new Intl.NumberFormat('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(Number(value) || 0);
}

function svgChart(months) {
  const width = 720;
  const height = 280;
  const left = 56;
  const right = 24;
  const top = 24;
  const bottom = 52;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(1, ...months.map(([, value]) => value));
  const gap = 18;
  const barWidth = months.length ? Math.max(18, (plotWidth - gap * (months.length - 1)) / months.length) : 0;
  const bars = months.map(([month, value], index) => {
    const barHeight = (value / max) * plotHeight;
    const x = left + index * (barWidth + gap);
    const y = top + plotHeight - barHeight;
    return `<g>
      <rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="4" fill="#2f6fed"></rect>
      <text x="${(x + barWidth / 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" text-anchor="middle" font-size="11" fill="#334155">${escapeHtml(Math.round(value))}</text>
      <text x="${(x + barWidth / 2).toFixed(1)}" y="${height - 20}" text-anchor="middle" font-size="12" fill="#475569">${escapeHtml(month)}</text>
    </g>`;
  }).join('');
  return `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="月度销售额">
    <line x1="${left}" y1="${top + plotHeight}" x2="${width - right}" y2="${top + plotHeight}" stroke="#cbd5e1"></line>
    <line x1="${left}" y1="${top}" x2="${left}" y2="${top + plotHeight}" stroke="#cbd5e1"></line>
    ${bars}
  </svg>`;
}

async function buildReport(data) {
  const months = [...data.byMonth.entries()].sort((left, right) => left[0].localeCompare(right[0]));
  const regions = [...data.byRegion.entries()].sort((left, right) => right[1].revenue - left[1].revenue);
  const products = [...data.byProduct.entries()]
    .sort((left, right) => right[1].revenue - left[1].revenue)
    .slice(0, 8);
  const year = months.length ? months[0][0].slice(0, 4) : '';
  const title = `${year ? year + ' 年' : ''}季度销售月报`;
  const regionRows = regions.map(([name, value]) => `<tr>
      <td>${escapeHtml(name)}</td>
      <td class="num">${value.orders}</td>
      <td class="num">${money(value.revenue)}</td>
    </tr>`).join('');
  const productRows = products.map(([name, value], index) => `<tr>
      <td>${index + 1}</td>
      <td>${escapeHtml(name)}</td>
      <td class="num">${value.quantity}</td>
      <td class="num">${money(value.revenue)}</td>
    </tr>`).join('');

  await attachWorkspaceProfile({ input: data.input });
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; background: #f4f6fb; color: #0f172a; font: 14px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif; }
    main { max-width: 980px; margin: 0 auto; padding: 32px 20px 48px; }
    h1 { margin: 0 0 4px; font-size: 26px; }
    .sub { color: #64748b; margin-bottom: 24px; }
    .cards { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-bottom: 24px; }
    .card { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; box-shadow: 0 1px 2px rgba(15,23,42,.04); }
    .card .label { color: #64748b; font-size: 12px; }
    .card .value { font-size: 22px; font-weight: 700; margin-top: 4px; }
    section { background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 18px; margin-bottom: 18px; box-shadow: 0 1px 2px rgba(15,23,42,.04); }
    section h2 { margin: 0 0 12px; font-size: 17px; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 8px 10px; border-bottom: 1px solid #eef2f7; text-align: left; }
    th { color: #64748b; font-weight: 600; font-size: 12px; }
    tr:last-child td { border-bottom: 0; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .note { color: #64748b; font-size: 12px; }
    .footer { color: #94a3b8; font-size: 12px; text-align: right; }
    @media (max-width: 760px) { .cards { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  </style>
</head>
<body>
<main>
  <h1>${escapeHtml(title)}</h1>
  <div class="sub">数据来源：${escapeHtml(path.basename(data.input))} · 生成时间：${escapeHtml(new Date().toISOString())}</div>
  <div class="cards">
    <div class="card"><div class="label">销售额</div><div class="value">${money(data.totalRevenue)}</div></div>
    <div class="card"><div class="label">有效订单</div><div class="value">${data.orderCount}</div></div>
    <div class="card"><div class="label">平均客单价</div><div class="value">${money(data.avgOrderValue)}</div></div>
    <div class="card"><div class="label">覆盖月份</div><div class="value">${months.length}</div></div>
  </div>
  <section>
    <h2>月度销售额</h2>
    ${svgChart(months)}
  </section>
  <section>
    <h2>区域表现</h2>
    <table><thead><tr><th>区域</th><th class="num">订单数</th><th class="num">销售额</th></tr></thead><tbody>${regionRows}</tbody></table>
  </section>
  <section>
    <h2>Top 产品</h2>
    <table><thead><tr><th>#</th><th>产品</th><th class="num">数量</th><th class="num">销售额</th></tr></thead><tbody>${productRows}</tbody></table>
  </section>
  <section>
    <h2>数据质量</h2>
    <p class="note">已去除 ${data.duplicates} 条重复订单；已忽略 ${data.invalid} 条缺少日期或金额的记录；日期格式已统一为 YYYY-MM-DD。</p>
  </section>
  <div class="footer">Generated by csv-report 2.5.0</div>
</main>
</body>
</html>
`;
}

function writeReport(file, html) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html, 'utf8');
}

function writeCleaned(file, data) {
  const header = ['order_id', 'date', 'region', 'product', 'channel', 'quantity', 'unit_price', 'revenue'];
  const records = data.valid.map((row) => ({
    order_id: row.orderId,
    date: row.date,
    region: row.region,
    product: row.product,
    channel: row.channel,
    quantity: row.quantity,
    unit_price: row.unitPrice,
    revenue: row.revenue
  }));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, toCsv(header, records), 'utf8');
}

module.exports = { loadOrders, buildReport, writeReport, writeCleaned, normalizeDate, toNumber };
