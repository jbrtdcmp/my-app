// Week 11 performance and load test for the non-functional requirements in the Week 10 report.
//   NFR1: a booking request is answered within 3 seconds in at least 95% of attempts under normal load.
//   NFR2: 100 simulated users at once cause no failed requests, and booking still meets NFR1.
// Runs ONLY against the local server. It snapshots the test data first, creates 100 test passengers
// (+639997000001…), and always restores the database at the end, even if a step fails.
// Booking calls the public OSRM router only on a route-cache miss and at most once per second
// (claimExternalSlot), and the test reuses five routes, so outside services get only a few requests.
// Usage: node scripts/perf/load-test.mjs [apiBase] [outDir]
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const API = process.argv[2] || 'http://localhost/PASAKJA-main/api';
const OUT = process.argv[3] || 'docs/evaluation';
if (!/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(API)) throw new Error('This test may only run against the local server.');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PHP = process.env.PHP_BIN || 'C:/xampp/php/php.exe';
const USERS = 100;
const CYCLES = 3; // bookings per simulated user in the load test
const LIMIT_MS = 3000;
const password = randomBytes(12).toString('base64url');

function php(...args) {
  const run = spawnSync(PHP, args, { cwd: ROOT, encoding: 'utf8', env: { ...process.env, PERF_PASSWORD: password } });
  if (run.status !== 0) throw new Error(`php ${args.join(' ')} failed: ${run.stderr || run.stdout}`);
  return run.stdout.trim();
}

// Five routes, one inside each town (pickup at the town center, destination about 0.8 km away).
const TOWNS = { Carrascal: [9.3703, 125.9492], Cantilan: [9.3333, 125.9667], Madrid: [9.2624, 125.9635], Carmen: [9.2260, 126.0170], Lanuza: [9.2350, 126.0640] };
const ROUTES = Object.entries(TOWNS).map(([town, [lat, lng]]) => ({
  pickup: `${town} town center (load test)`, destination: `${town} destination (load test)`,
  pickupPosition: { lat, lng }, destinationPosition: { lat: +(lat + 0.006).toFixed(4), lng: +(lng + 0.004).toFixed(4) },
  rideType: 'regular', discount: 'none', municipality: town, destinationMunicipality: town,
}));

const samples = [];
async function call(phase, name, method, url, token, body) {
  const started = performance.now();
  let status = 0;
  let json = null;
  try {
    const response = await fetch(API + url, {
      method,
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    status = response.status;
    json = await response.json().catch(() => null);
  } catch {
    status = 0; // network error
  }
  const ms = performance.now() - started;
  samples.push({ phase, name, ms, status, ok: status >= 200 && status < 300 });
  return { status, json, ms };
}

const percentile = (values, p) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
};
function summarize(phase) {
  const rows = samples.filter(s => s.phase === phase);
  const names = [...new Set(rows.map(s => s.name))];
  return names.map(name => {
    const of = rows.filter(s => s.name === name);
    const ms = of.map(s => s.ms);
    return {
      request: name, count: of.length, failed: of.filter(s => !s.ok).length,
      avg_ms: Math.round(ms.reduce((a, b) => a + b, 0) / ms.length), p95_ms: Math.round(percentile(ms, 95)), max_ms: Math.round(Math.max(...ms)),
      within_3s_pct: +((100 * of.filter(s => s.ms <= LIMIT_MS).length) / of.length).toFixed(1),
      statuses: [...new Set(of.map(s => s.status))].join(','),
    };
  });
}

async function main() {
  const log = [];
  const note = line => { log.push(line); console.log(line); };
  note(`PASAKJA performance and load test, ${new Date().toLocaleString('en-PH', { timeZone: 'Asia/Manila' })} (Philippine time)`);
  note(`Server: local XAMPP (${php('scripts/perf/load-users.php', 'info')}), API ${API}`);
  note(`Computer: ${os.cpus()[0].model.trim()}, ${os.cpus().length} logical processors, ${Math.round(os.totalmem() / 2 ** 30)} GB RAM, ${os.type()} ${os.release()}; client Node ${process.version}`);

  note(php('scripts/uat/test-data.php', 'snapshot'));
  try {
    note(php('scripts/perf/load-users.php', 'create', String(USERS)));
    const users = Array.from({ length: USERS }, (_, i) => ({ phone: `+63999700${String(i + 1).padStart(4, '0')}`, route: ROUTES[i % ROUTES.length] }));

    // Setup (not measured): sign every user in and check that one booking works.
    for (const user of users) {
      const { status, json } = await call('setup', 'login', 'POST', '/auth/login', null, { identifier: user.phone, password });
      if (status !== 200 || !json?.token) throw new Error(`sign-in failed for a test user (HTTP ${status})`);
      user.token = json.token;
    }
    const probe = await call('setup', 'book', 'POST', '/rides', users[0].token, users[0].route);
    if (probe.status !== 201) throw new Error(`test booking failed (HTTP ${probe.status}): ${JSON.stringify(probe.json)}`);
    await call('setup', 'cancel', 'POST', `/rides/${probe.json.ride.id}/cancel`, users[0].token);
    note('Setup: 100 test passengers signed in; a test booking and cancellation worked.');

    // NFR1, normal load: one booking at a time, 100 attempts (each user books once, then cancels).
    const normalStart = performance.now();
    for (const user of users) {
      const booked = await call('normal', 'book', 'POST', '/rides', user.token, user.route);
      if (booked.status === 201) await call('normal', 'cancel', 'POST', `/rides/${booked.json.ride.id}/cancel`, user.token);
    }
    const normalSeconds = (performance.now() - normalStart) / 1000;

    // NFR2, load: all 100 users start at the same moment and send their requests back to back,
    // with no pause between steps (heavier than real use): sign in, fare estimate, then three times
    // book, check the ride twice, and cancel.
    const loadStart = performance.now();
    await Promise.all(users.map(async user => {
      const login = await call('load', 'login', 'POST', '/auth/login', null, { identifier: user.phone, password });
      const token = login.json?.token || user.token;
      await call('load', 'fare estimate', 'POST', '/fares/estimate', token, user.route);
      for (let c = 0; c < CYCLES; c++) {
        const booked = await call('load', 'book', 'POST', '/rides', token, user.route);
        if (booked.status !== 201) continue;
        const id = booked.json.ride.id;
        await call('load', 'check ride', 'GET', `/rides/${id}`, token);
        await call('load', 'check ride', 'GET', `/rides/${id}`, token);
        await call('load', 'cancel', 'POST', `/rides/${id}/cancel`, token);
      }
    }));
    const loadSeconds = (performance.now() - loadStart) / 1000;

    const normal = summarize('normal');
    const load = summarize('load');
    const normalBook = normal.find(r => r.request === 'book');
    const loadBook = load.find(r => r.request === 'book');
    const loadRequests = samples.filter(s => s.phase === 'load');
    const loadFailed = loadRequests.filter(s => !s.ok).length;
    const nfr1 = normalBook.within_3s_pct >= 95 && normalBook.failed === 0;
    const nfr2 = loadFailed === 0 && loadBook.within_3s_pct >= 95;

    note('');
    note(`NFR1 normal load: ${normalBook.count} bookings one at a time in ${normalSeconds.toFixed(1)} s`);
    note(`  booking: average ${normalBook.avg_ms} ms, 95th percentile ${normalBook.p95_ms} ms, slowest ${normalBook.max_ms} ms, within 3 s ${normalBook.within_3s_pct}%, failed ${normalBook.failed}`);
    note(`  NFR1 ${nfr1 ? 'MET' : 'NOT MET'}`);
    note('');
    note(`NFR2 load: ${USERS} simulated users at once, ${loadRequests.length} requests in ${loadSeconds.toFixed(1)} s (${(loadRequests.length / loadSeconds).toFixed(1)} requests per second)`);
    for (const r of load) note(`  ${r.request}: ${r.count} requests, average ${r.avg_ms} ms, 95th percentile ${r.p95_ms} ms, slowest ${r.max_ms} ms, within 3 s ${r.within_3s_pct}%, failed ${r.failed} (HTTP ${r.statuses})`);
    note(`  failed requests in total: ${loadFailed}`);
    note(`  NFR2 ${nfr2 ? 'MET' : 'NOT MET'}`);

    mkdirSync(path.resolve(ROOT, OUT), { recursive: true });
    writeFileSync(path.resolve(ROOT, OUT, 'performance-results.json'), JSON.stringify({
      finished: new Date().toISOString(), api: API, users: USERS, cycles: CYCLES,
      normal: { seconds: +normalSeconds.toFixed(1), requests: normal, nfr1_met: nfr1 },
      load: { seconds: +loadSeconds.toFixed(1), total_requests: loadRequests.length, failed: loadFailed, requests: load, nfr2_met: nfr2 },
    }, null, 2));
    return log;
  } finally {
    const restored = php('scripts/uat/test-data.php', 'restore');
    note('');
    note('Cleanup: ' + restored.split('\n')[0]);
    note(php('scripts/uat/leftover-check.php').split('\n').slice(0, 1).join(' '));
    mkdirSync(path.resolve(ROOT, OUT), { recursive: true });
    writeFileSync(path.resolve(ROOT, OUT, 'performance-test-log.txt'), log.join('\n') + '\n');
  }
}

main().catch(error => {
  console.error('Load test stopped:', error.message);
  process.exitCode = 1;
});
