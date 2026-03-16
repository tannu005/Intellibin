/*
 * =====================================================
 *  INTELLIBIN — Backend API Server
 *  Node.js + Express
 * =====================================================
 *  Endpoints:
 *    GET  /api/bins          — All bins latest data
 *    GET  /api/bins/:id      — Single bin data
 *    GET  /api/bins/:id/history — 24h fill history
 *    POST /api/alert         — Receive hardware alert
 *    GET  /api/alerts        — Get all alerts log
 *  
 *  In production: replace mock data with real
 *  ThingSpeak API calls using your channel IDs
 * =====================================================
 */

const express    = require('express');
const cors       = require('cors');
const axios      = require('axios');
const app        = express();
const PORT       = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static('website')); // Serve the website

// ===== In-memory alert log =====
const alertLog = [];

// ===== Mock bin data (replace with ThingSpeak API in production) =====
const BIN_CHANNELS = {
  'BIN-001': { channelId: '0000001', readKey: 'YOUR_READ_KEY', zone: 'Zone A', location: 'Sector 4, Block B' },
  'BIN-002': { channelId: '0000002', readKey: 'YOUR_READ_KEY', zone: 'Zone A', location: 'Sector 4, Block C' },
  // ... add all your bin channels here
};

function getMockFill(binId) {
  // Simulate realistic fill patterns
  const base = { 'BIN-001':85, 'BIN-002':62, 'BIN-003':78 };
  const b = base[binId] || 40;
  return Math.max(5, Math.min(99, b + (Math.random()-0.4)*5));
}

// ===== GET /api/bins — All bins =====
app.get('/api/bins', async (req, res) => {
  try {
    const bins = Object.keys(BIN_CHANNELS).map(id => {
      const cfg = BIN_CHANNELS[id];
      const fill = Math.round(getMockFill(id));
      return {
        id,
        zone: cfg.zone,
        location: cfg.location,
        fill,
        status: fill >= 90 ? 'critical' : fill >= 80 ? 'warning' : 'ok',
        temp: (25 + Math.random()*8).toFixed(1),
        updatedAt: new Date().toISOString(),
      };
    });
    res.json({ success: true, count: bins.length, data: bins });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ===== GET /api/bins/:id — Single bin =====
app.get('/api/bins/:id', async (req, res) => {
  const id = req.params.id.toUpperCase();
  const cfg = BIN_CHANNELS[id];
  if (!cfg) return res.status(404).json({ success: false, error: 'Bin not found' });

  /*
   * PRODUCTION — Uncomment this block to use real ThingSpeak data:
   *
   * const url = `https://api.thingspeak.com/channels/${cfg.channelId}/feeds/last.json?api_key=${cfg.readKey}`;
   * const response = await axios.get(url);
   * const data = response.data;
   * return res.json({ success:true, data: {
   *   id, zone: cfg.zone, location: cfg.location,
   *   fill: parseInt(data.field1),
   *   temp: parseFloat(data.field2),
   *   updatedAt: data.created_at
   * }});
   */

  const fill = Math.round(getMockFill(id));
  res.json({
    success: true,
    data: {
      id, zone: cfg.zone, location: cfg.location,
      fill,
      status: fill >= 90 ? 'critical' : fill >= 80 ? 'warning' : 'ok',
      temp: (25 + Math.random()*8).toFixed(1),
      updatedAt: new Date().toISOString(),
    }
  });
});

// ===== GET /api/bins/:id/history — 24h fill history =====
app.get('/api/bins/:id/history', (req, res) => {
  const id = req.params.id.toUpperCase();
  // Generate realistic fill history
  let fill = 10;
  const history = Array.from({ length: 24 }, (_, i) => {
    fill = Math.min(95, fill + Math.random() * 5);
    const date = new Date(Date.now() - (23-i)*3600000);
    return { time: date.toISOString(), fill: Math.round(fill), hour: date.getHours() };
  });
  res.json({ success: true, bin: id, data: history });
});

// ===== POST /api/alert — Receive alert from ESP32 hardware =====
app.post('/api/alert', (req, res) => {
  const { bin_id, zone, fill, critical, timestamp } = req.body;
  if (!bin_id || fill === undefined) {
    return res.status(400).json({ success: false, error: 'Missing bin_id or fill' });
  }
  const alert = {
    id: Date.now(),
    binId: bin_id,
    zone: zone || 'Unknown',
    fill,
    critical: !!critical,
    type: critical ? 'critical' : 'warning',
    message: critical
      ? `BIN ${bin_id} is ${fill}% full — URGENT collection required`
      : `BIN ${bin_id} has crossed 80% fill threshold — schedule collection`,
    receivedAt: new Date().toISOString(),
    resolved: false,
  };
  alertLog.unshift(alert);
  console.log(`[ALERT] ${alert.type.toUpperCase()}: ${alert.message}`);

  // In production: send SMS/email via Twilio/SendGrid here
  // await sendSMSAlert(alert);
  // await sendEmailAlert(alert);

  res.json({ success: true, alert });
});

// ===== GET /api/alerts — List all alerts =====
app.get('/api/alerts', (req, res) => {
  const type = req.query.type;
  const data = type ? alertLog.filter(a => a.type === type) : alertLog;
  res.json({ success: true, count: data.length, data });
});

// ===== PATCH /api/alerts/:id/resolve =====
app.patch('/api/alerts/:id/resolve', (req, res) => {
  const alert = alertLog.find(a => a.id === parseInt(req.params.id));
  if (!alert) return res.status(404).json({ success: false, error: 'Alert not found' });
  alert.resolved = true;
  alert.resolvedAt = new Date().toISOString();
  res.json({ success: true, alert });
});

// ===== Health check =====
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '2.1.3', uptime: process.uptime() });
});

// ===== Start Server =====
app.listen(PORT, () => {
  console.log(`\n🗑️  Intellibin API Server running on http://localhost:${PORT}`);
  console.log(`📊 Dashboard: http://localhost:${PORT}/index.html`);
  console.log(`🔌 API Docs: http://localhost:${PORT}/api/health\n`);
});

module.exports = app;
