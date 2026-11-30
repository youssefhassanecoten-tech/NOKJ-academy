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

  // Course rules: one flagged outcome, confirmed by a teacher, restored by an
  // admin, plus a pause requested by a student and accepted by the teacher.
  const student = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'student@nokj.com', password: 'password123' })
  });
  const studentHeaders = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + student.token };
  const courseId = courses.courses[0].id;
  const outcomeId = 'smoke-outcome-1';
  const pauseId = 'smoke-pause-1';

  await request('/api/rules', {
    method: 'PUT', headers,
    body: JSON.stringify({ outcomes: [{
      id: outcomeId, courseId, studentId: student.user.id, status: 'flagged',
      reason: 'no-homework', flaggedAt: new Date().toISOString()
    }] })
  });
  await request('/api/rules', {
    method: 'PUT', headers: studentHeaders,
    body: JSON.stringify({ pauses: [{
      id: pauseId, courseId, studentId: student.user.id, status: 'pending',
      from: new Date().toISOString().slice(0, 10), note: 'smoke'
    }] })
  });

  const outcomes = await request('/api/outcomes', { headers: studentHeaders });
  if (!outcomes.outcomes.some(o => o.id === outcomeId)) throw new Error('outcome not visible to student');
  const confirmed = await request('/api/outcomes/' + outcomeId + '/confirm', { method: 'POST', headers });
  if (confirmed.outcome.status !== 'failed') throw new Error('teacher could not confirm the fail');
  const restored = await request('/api/outcomes/' + outcomeId + '/restore', { method: 'POST', headers });
  if (restored.outcome.status !== 'passed') throw new Error('admin could not restore the outcome');

  const decided = await request('/api/pauses/' + pauseId + '/decide', {
    method: 'POST', headers, body: JSON.stringify({ accept: true })
  });
  if (decided.pause.status !== 'accepted') throw new Error('teacher could not accept the pause');

  console.log('API smoke passed: health, login, courses, shared state, course rules');
  server.kill();
  process.exit(0);
})().catch(err => {
  console.error('API smoke failed:', err.message);
  server.kill();
  process.exit(1);
});
