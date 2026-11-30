'use strict';
// Lightweight load probe: sign in once, then fire N protected requests at the
// API concurrently and report latency. Needs a running API.
//   NOKJ_API_URL=http://localhost:3000 node tests/load-test.cjs [requests]
const BASE = (process.env.NOKJ_API_URL || 'http://localhost:3000').replace(/\/+$/, '');
const COUNT = Number(process.argv[2] || 25);

async function main() {
  const login = await fetch(BASE + '/api/auth/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@nokj.com', password: 'admin123' })
  }).then(r => r.json());
  if (!login.token) throw new Error('login failed');

  const headers = { Authorization: 'Bearer ' + login.token };
  const times = [];
  let failures = 0;

  await Promise.all(Array.from({ length: COUNT }, async () => {
    const start = Date.now();
    try {
      const response = await fetch(BASE + '/api/courses', { headers });
      if (!response.ok) failures += 1;
    } catch (e) {
      failures += 1;
    }
    times.push(Date.now() - start);
  }));

  times.sort((a, b) => a - b);
  const p50 = times[Math.floor(times.length * 0.5)];
  const p95 = times[Math.floor(times.length * 0.95)];
  console.log('requests: ' + COUNT + ' | failures: ' + failures +
    ' | p50: ' + p50 + 'ms | p95: ' + p95 + 'ms | max: ' + times[times.length - 1] + 'ms');
  if (failures) process.exit(1);
}

main().catch(e => { console.error('load test failed:', e.message); process.exit(1); });
