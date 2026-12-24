'use strict';
/* Citizen Science Portal Lab server — Node built-ins only.
   Serves the PWA-style UI and a read-only API over SYNTHETIC seed data.
   Exact coordinates of sensitive species never leave through this API:
   /api/observations returns core.publicView() and the CSV is fuzzed. */
const http = require('http');
const fs = require('fs');
const path = require('path');
const core = require('./src/core');

const PORT = process.env.PORT || 4194;
const PUBLIC = path.join(__dirname, 'public');
const observations = core.seedObservations();
const TYPES = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript',
  '.webmanifest':'application/manifest+json', '.svg':'image/svg+xml', '.json':'application/json' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1');
  const json = (code, obj) => { res.writeHead(code, { 'Content-Type':'application/json' }); res.end(JSON.stringify(obj)); };

  if (url.pathname === '/api/health') return json(200, { ok:true, synthetic:true, lab:'citizen-science-portal-lab' });
  if (url.pathname === '/api/observations')
    return json(200, { synthetic:true, observations: observations.map(o => core.publicView(o)) });
  if (url.pathname === '/api/leaderboard')
    return json(200, { synthetic:true, leaderboard: core.leaderboard(observations) });
  if (url.pathname === '/api/export.csv') {
    res.writeHead(200, { 'Content-Type':'text/csv; charset=utf-8',
      'Content-Disposition':'attachment; filename="research-grade-darwin-core-synthetic.csv"' });
    return res.end(core.darwinCoreCsv(observations));
  }
  if (url.pathname === '/core.js') {
    res.writeHead(200, { 'Content-Type':'text/javascript' });
    return res.end(fs.readFileSync(path.join(__dirname, 'src', 'core.js')));
  }

  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname.slice(1));
  const file = path.join(PUBLIC, rel);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404, { 'Content-Type':'text/plain' }); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
});

if (require.main === module) server.listen(PORT, '127.0.0.1',
  () => console.log('Citizen Science Portal Lab (synthetic data) → http://127.0.0.1:' + PORT));
module.exports = server;
