'use strict';
// End-to-end API smoke test that needs no installed database: starts the API
// in embedded (pglite) mode, then exercises health, login against the hashed
// seeds, a protected list route, and the shared demo state.
const { spawn } = require('child_process');
const path = require('path');

const PORT = Number(process.env.SMOKE_PORT || 3999);
const BASE = 'http://127.0.0.1:' + PORT;

const server = spawn(process.execPath, [path.join(__dirname, '..', 'src', 'server.js')], {
  env: { ...process.env, PORT: String(PORT), NODE_ENV: 'test', JWT_SECRET: 'smoke-secret' },
  stdio: 'ignore'
});

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function request(route, options) {
  const response = await fetch(BASE + route, Object.assign({ headers: { 'Content-Type': 'application/json' } }, options));
  const text = await response.text();
  let body = {};
  try { body = text ? JSON.parse(text) : {}; } catch (e) { /* keep raw */ }
  if (!response.ok) throw new Error(route + ' -> ' + response.status + ' ' + text);
  return body;
}

(async () => {
  let up = false;
  for (let i = 0; i < 80; i++) {
    try {
      const r = await fetch(BASE + '/api/health');
      if (r.ok) { up = true; break; }
    } catch (e) { /* still starting */ }
    await sleep(500);
  }
  if (!up) throw new Error('API did not start');

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@nokj.com', password: 'admin123' })
  });
  if (!login.token || !login.user) throw new Error('login did not return a token and user');

  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + login.token };
  const courses = await request('/api/courses', { headers });
  if (!Array.isArray(courses.courses)) throw new Error('courses list missing');

  await request('/api/state', {
    method: 'PUT',
    headers,
    body: JSON.stringify({ state: { 'nokj-smoke': 'yes' } })
  });
  const state = await request('/api/state', { headers });
  if (state.state['nokj-smoke'] !== 'yes') throw new Error('shared state did not round trip');

  console.log('API smoke passed: health, login, courses, shared state');
  server.kill();
  process.exit(0);
})().catch(err => {
  console.error('API smoke failed:', err.message);
  server.kill();
  process.exit(1);
});
