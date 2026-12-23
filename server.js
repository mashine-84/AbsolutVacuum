// Absolut Vacuum, Mock: ein Deck zum Ausprobieren auf Fernseher und Handys. Node.js ohne Abhängigkeiten.
// Fernseher: /tv · Handys: / · Regeln: public/spiel.js
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { Spiel } = require('./public/spiel.js'), ablage = require('./ablage.js');
const PORT = Number(process.env.PORT) || 3200;   // QuizAbend nutzt 3000, Party 3100
const ORDNER = path.join(__dirname, 'public');
const ARTEN = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

const zuschauer = new Set();
let geplant = false;
// Das Bergungsschiff des Trupps überlebt jeden Neustart. Schlägt das Speichern fehl, läuft das Spiel trotzdem weiter.
const KAMPAGNE = process.env.KAMPAGNE || path.join(__dirname, 'kampagne.json');
const speichere = b => { try { ablage.schreiben(KAMPAGNE, JSON.stringify(b, null, 1)); } catch (e) { console.error('Das Schiff ließ sich nicht speichern:', e.message); } };
const spiel = new Spiel({ basis: ablage.laden(KAMPAGNE), speichere, tempo: Number(process.env.TEMPO) || 1, beiAenderung: () => {
  if (geplant) return; geplant = true;             // mehrere Änderungen im selben Moment nur einmal senden
  setImmediate(() => { geplant = false; zuschauer.forEach(schicke); });
} });
function schicke(z) { z.res.write('data: ' + JSON.stringify(z.tv ? spiel.ansichtTV() : spiel.ansichtHandy(z.id)) + '\n\n'); }

function lanIp() {                                  // wie bei QuizAbend: echtes Heimnetz vor virtuellen Adaptern
  if (process.env.HOST_IP) return process.env.HOST_IP;
  const alle = [];
  for (const [name, liste] of Object.entries(os.networkInterfaces())) for (const i of liste || []) {
    if (i.family !== 'IPv4' || i.internal) continue;
    let rang = i.address.startsWith('192.168.') ? 0 : i.address.startsWith('10.') ? 1 : /^172\.(1[6-9]|2\d|3[01])\./.test(i.address) ? 2 : 3;
    if (/vmnet|vbox|virtual|docker|veth|utun|tailscale|zerotier|hyper-v|vethernet/i.test(name)) rang += 10;
    alle.push([rang, i.address]);
  }
  return alle.length ? alle.sort((a, b) => a[0] - b[0])[0][1] : 'localhost';
}
const adresse = () => `http://${lanIp()}:${PORT}/`;
const json = (res, code, daten) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(daten)); };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x'), p = url.pathname;
  if (req.method === 'GET' && p === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
    res.write('retry: 1500\n\n');
    const z = { res, tv: url.searchParams.get('rolle') === 'tv', id: url.searchParams.get('id') };
    zuschauer.add(z); schicke(z);
    const puls = setInterval(() => res.write(': ping\n\n'), 15000);
    req.on('close', () => { clearInterval(puls); zuschauer.delete(z); });
    return;
  }
  if (req.method === 'GET' && p === '/api/adresse') return json(res, 200, { adresse: adresse() });
  if (req.method === 'POST' && p === '/api/befehl') {
    let text = '';
    req.on('data', d => { text += d; if (text.length > 5000) req.destroy(); });
    req.on('end', () => {
      let b; try { b = JSON.parse(text); } catch (_) { return json(res, 400, { fehler: 'Unlesbarer Befehl.' }); }
      if (!b || typeof b !== 'object') return json(res, 400, { fehler: 'Unlesbarer Befehl.' });
      json(res, 200, spiel.befehl(b.id, { ...b, neueId: crypto.randomUUID() }));
    });
    return;
  }
  if (req.method !== 'GET') { res.writeHead(405); return res.end(); }
  const datei = path.join(ORDNER, p === '/' ? 'handy.html' : p === '/tv' ? 'tv.html' : p === '/demo' ? 'index.html' : path.normalize(p));
  if (!datei.startsWith(ORDNER + path.sep)) { res.writeHead(404); return res.end(); }
  fs.readFile(datei, (e, inhalt) => {
    if (e) { res.writeHead(404); return res.end('Nicht gefunden'); }
    res.writeHead(200, { 'Content-Type': ARTEN[path.extname(datei)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(inhalt);
  });
});
server.on('error', e => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} ist belegt. Läuft das Spiel schon in einem anderen Fenster?` : e.message); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => console.log(`\n  Absolut Vacuum (Mock)\n\n  Fernseher:  http://localhost:${PORT}/tv\n  Handys:     ${adresse()}  (oder QR-Code am Fernseher)\n`));
