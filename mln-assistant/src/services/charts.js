const { createCanvas } = require('@napi-rs/canvas');
const { Chart, registerables } = require('chart.js');
Chart.register(...registerables);

const COLORS = ['#FFD400', '#22C55E', '#3B82F6', '#EF4444', '#A855F7', '#F97316', '#14B8A6', '#E5E7EB'];
const BG = '#0B0B0B';

const bgPlugin = {
  id: 'mlnBackground',
  beforeDraw(chart) { const { ctx, width, height } = chart; ctx.save(); ctx.fillStyle = BG; ctx.fillRect(0, 0, width, height); ctx.restore(); },
};

async function render(config, width = 900, height = 450) {
  const canvas = createCanvas(width, height);
  const chart = new Chart(canvas.getContext('2d'), {
    ...config,
    options: {
      responsive: false, animation: false, devicePixelRatio: 1,
      plugins: {
        legend: { labels: { color: '#FFFFFF', font: { size: 14 } }, display: config.type === 'doughnut' },
        title: { display: !!config.title, text: config.title, color: '#FFD400', font: { size: 20, weight: 'bold' } },
      },
      scales: config.type === 'doughnut' ? {} : {
        x: { ticks: { color: '#D1D5DB' }, grid: { color: '#262626' } },
        y: { ticks: { color: '#D1D5DB', precision: 0, callback: config.money ? (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }) : undefined }, grid: { color: '#262626' }, beginAtZero: true },
      },
      ...(config.options || {}),
    },
    plugins: [bgPlugin],
  });
  const buf = await canvas.encode('png');
  chart.destroy();
  return buf;
}

const fmtBucket = (d, unit) => {
  const dt = new Date(d);
  const dd = String(dt.getUTCDate()).padStart(2, '0'), mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  return unit === 'month' ? `${mm}/${dt.getUTCFullYear()}` : `${dd}/${mm}`;
};

function lineRevenue(series, title, unit = 'day') {
  return render({
    type: 'line', title, money: true,
    data: { labels: series.map((s) => fmtBucket(s.bucket, unit)), datasets: [{ label: 'Faturamento (R$)', data: series.map((s) => s.revenue / 100), borderColor: '#FFD400', backgroundColor: 'rgba(255,212,0,0.2)', fill: true, tension: 0.25, pointRadius: 3 }] },
  });
}
function barCount(series, title, unit = 'day') {
  return render({
    type: 'bar', title,
    data: { labels: series.map((s) => fmtBucket(s.bucket, unit)), datasets: [{ label: 'Vendas', data: series.map((s) => s.count), backgroundColor: '#FFD400', borderRadius: 6 }] },
  });
}
function doughnut(items, title) {
  const data = items.length ? items : [{ label: 'Sem vendas no período', value: 1 }];
  return render({
    type: 'doughnut', title,
    data: { labels: data.map((i) => i.label), datasets: [{ data: data.map((i) => i.value), backgroundColor: COLORS, borderColor: BG, borderWidth: 3 }] },
  }, 900, 500);
}

module.exports = { render, lineRevenue, barCount, doughnut };
