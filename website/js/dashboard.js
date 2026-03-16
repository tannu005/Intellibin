// ===== INTELLIBIN DASHBOARD JS =====
// Simulates ThingSpeak API data for the online prototype

const BINS = [
  { id: 'BIN-001', zone: 'Zone A', location: 'Sector 4, Block B', fill: 91, status: 'critical' },
  { id: 'BIN-002', zone: 'Zone A', location: 'Sector 4, Block C', fill: 67, status: 'good' },
  { id: 'BIN-003', zone: 'Zone B', location: 'Market Street', fill: 82, status: 'warning' },
  { id: 'BIN-004', zone: 'Zone B', location: 'Park Entrance', fill: 35, status: 'good' },
  { id: 'BIN-005', zone: 'Zone B', location: 'Bus Stand', fill: 78, status: 'warning' },
  { id: 'BIN-006', zone: 'Zone C', location: 'School Gate', fill: 20, status: 'good' },
  { id: 'BIN-007', zone: 'Zone C', location: 'Hospital Road', fill: 55, status: 'good' },
  { id: 'BIN-008', zone: 'Zone C', location: 'Residential Block 5', fill: 44, status: 'good' },
  { id: 'BIN-009', zone: 'Zone D', location: 'Railway Station', fill: 85, status: 'warning' },
  { id: 'BIN-010', zone: 'Zone D', location: 'City Mall Exit', fill: 72, status: 'good' },
  { id: 'BIN-011', zone: 'Zone D', location: 'Metro Plaza', fill: 60, status: 'good' },
  { id: 'BIN-012', zone: 'Zone A', location: 'Sector 2, Park', fill: 15, status: 'good' },
];

function getBarColor(fill) {
  if (fill >= 90) return 'red';
  if (fill >= 75) return 'yellow';
  return 'green';
}
function getTileClass(fill) {
  if (fill >= 90) return 'critical';
  if (fill >= 75) return 'warning';
  return 'good';
}
function getDotClass(fill) {
  if (fill >= 90) return 'red';
  if (fill >= 75) return 'yellow';
  return 'green';
}
function timeAgo() {
  const mins = Math.floor(Math.random() * 10) + 1;
  return mins === 1 ? '1 min ago' : `${mins} mins ago`;
}

function renderBins() {
  const grid = document.getElementById('binsGrid');
  if (!grid) return;
  grid.innerHTML = '';
  let totalFill = 0, alertCount = 0, criticalCount = 0;
  BINS.forEach(bin => {
    totalFill += bin.fill;
    if (bin.fill >= 80) alertCount++;
    if (bin.fill >= 90) criticalCount++;
    const bar = getBarColor(bin.fill);
    const dot = getDotClass(bin.fill);
    const tile = getTileClass(bin.fill);
    const div = document.createElement('div');
    div.className = `bin-tile ${tile}`;
    div.innerHTML = `
      <div class="bin-tile-header">
        <span class="bin-id">${bin.id}</span>
        <span class="bin-status-dot ${dot}"></span>
      </div>
      <div class="bin-pct" style="color:${bar==='red'?'var(--red)':bar==='yellow'?'var(--yellow)':'var(--green)'}">${bin.fill}%</div>
      <div class="bin-bar-wrap"><div class="bin-bar ${bar}" style="width:${bin.fill}%"></div></div>
      <div class="bin-location">📍 ${bin.location}</div>
      <div style="font-size:0.72rem;color:var(--text3);margin-top:0.25rem;">${bin.zone}</div>
      <div class="bin-time">Updated ${timeAgo()}</div>
    `;
    grid.appendChild(div);
  });
  // Update KPIs
  const avg = Math.round(totalFill / BINS.length);
  document.getElementById('kpiAvg').textContent = avg + '%';
  document.getElementById('kpiAlert').textContent = alertCount;
  document.getElementById('kpiCritical').textContent = criticalCount;
  document.getElementById('lastUpdated').textContent = 'Updated ' + new Date().toLocaleTimeString();
}

// Simulate fill changes every 5s
function simulateFillChanges() {
  BINS.forEach(bin => {
    const delta = (Math.random() - 0.4) * 3;
    bin.fill = Math.max(5, Math.min(99, bin.fill + delta));
    bin.fill = Math.round(bin.fill);
  });
  renderBins();
  renderTelemetryLog();
}

// Charts
function initCharts() {
  // Fill history chart
  const hours = Array.from({length: 24}, (_, i) => `${i}:00`);
  const fillData = [12,15,18,22,28,35,42,51,59,63,67,71,74,78,80,83,86,89,91,88,85,80,75,70];
  const ctx1 = document.getElementById('fillChart');
  if (ctx1) {
    new Chart(ctx1, {
      type: 'line',
      data: {
        labels: hours,
        datasets: [{
          label: 'Fill Level (%)',
          data: fillData,
          borderColor: '#00e5a0',
          backgroundColor: 'rgba(0,229,160,0.08)',
          fill: true,
          tension: 0.4,
          pointRadius: 2,
          pointBackgroundColor: '#00e5a0',
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: 'rgba(255,255,255,0.04)' }, ticks: { color: '#5c6b8a', font: { size: 10 } } },
          y: {
            min: 0, max: 100,
            grid: { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#5c6b8a', callback: v => v + '%' }
          }
        }
      }
    });
  }

  // Zone donut chart
  const ctx2 = document.getElementById('zoneChart');
  if (ctx2) {
    const zoneFills = {};
    BINS.forEach(b => {
      if (!zoneFills[b.zone]) zoneFills[b.zone] = [];
      zoneFills[b.zone].push(b.fill);
    });
    const labels = Object.keys(zoneFills);
    const data = labels.map(z => Math.round(zoneFills[z].reduce((a,b)=>a+b,0)/zoneFills[z].length));
    new Chart(ctx2, {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: ['#00e5a0','#4a90e2','#ffd32a','#ff6b35'],
          borderColor: '#151b2e', borderWidth: 3,
        }]
      },
      options: {
        responsive: true,
        plugins: {
          legend: { labels: { color: '#9aa5c0', font: { size: 11 } } },
          tooltip: { callbacks: { label: ctx => ` Avg ${ctx.raw}%` } }
        }
      }
    });
  }
}

// Telemetry log
const TELEMETRY_EVENTS = [
  { bin: 'BIN-001', msg: 'Fill level reached 91% — alert dispatched to Zone A municipal team', type: 'critical' },
  { bin: 'BIN-003', msg: 'Lid opened via IR trigger — object detected at 4cm', type: 'info' },
  { bin: 'BIN-009', msg: 'Fill level crossed 80% threshold — collection scheduled', type: 'warning' },
  { bin: 'BIN-005', msg: 'Heartbeat OK — WiFi signal strong (-62 dBm)', type: 'info' },
  { bin: 'BIN-012', msg: 'Bin emptied and reset — fill level now 15%', type: 'success' },
  { bin: 'BIN-007', msg: 'Temperature sensor reading: 28°C — within normal range', type: 'info' },
  { bin: 'BIN-002', msg: 'Data push to ThingSpeak successful — channel updated', type: 'info' },
  { bin: 'BIN-004', msg: 'Low battery warning — 18% remaining', type: 'warning' },
];

function renderTelemetryLog() {
  const el = document.getElementById('telemetryLog');
  if (!el) return;
  const shuffled = [...TELEMETRY_EVENTS].sort(() => Math.random() - 0.5).slice(0, 6);
  el.innerHTML = shuffled.map((e, i) => {
    const icons = { critical: '🔴', warning: '🟡', info: '🔵', success: '🟢' };
    const tags = { critical: 'CRITICAL', warning: 'WARNING', info: 'INFO', success: 'OK' };
    const time = new Date(Date.now() - i * 47000).toLocaleTimeString();
    return `
      <div class="alert-item ${e.type === 'success' ? 'resolved' : e.type}" style="font-size:0.88rem;">
        <span style="font-size:1.2rem;">${icons[e.type]}</span>
        <div style="flex:1;">
          <div style="font-weight:600;margin-bottom:2px;">${e.bin} — ${e.msg}</div>
          <div style="font-size:0.75rem;color:var(--text3);">${time}</div>
        </div>
        <span class="alert-tag ${e.type === 'success' ? 'resolved' : e.type}">${tags[e.type]}</span>
      </div>`;
  }).join('');
}

// Init
renderBins();
initCharts();
renderTelemetryLog();
setInterval(simulateFillChanges, 5000);
