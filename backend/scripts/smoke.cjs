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

  // Row-level entity storage: a teacher writes a course, homework and grade,
  // a student writes their own submission, and each row survives a read-back.
  const entityCourseId = 9001;
  const entityTaskId = 9002;
  await request('/api/entities', {
    method: 'PUT', headers,
    body: JSON.stringify({
      courses: [{ id: entityCourseId, name: 'Entity smoke course', teacherId: login.user.id, groupName: 'A' }],
      tasks: [{ id: entityTaskId, title: 'Entity homework', type: 'homework', courseId: entityCourseId }],
      grades: [{ id: student.user.id + '-' + entityCourseId, studentId: student.user.id, courseId: entityCourseId, grade: 88 }]
    })
  });
  await request('/api/entities', {
    method: 'PUT', headers: studentHeaders,
    body: JSON.stringify({ submissions: [{
      id: entityTaskId + '-' + student.user.id, answer: 'done', studentId: student.user.id, taskId: entityTaskId
    }] })
  });
  const entities = await request('/api/entities', { headers: studentHeaders });
  if (!entities.courses.some(c => c.id === entityCourseId) ||
      !entities.tasks.some(t => t.id === entityTaskId) ||
      !entities.submissions.some(s => s.id === entityTaskId + '-' + student.user.id) ||
      !entities.grades.some(g => g.id === student.user.id + '-' + entityCourseId)) {
    throw new Error('entity rows did not round trip');
  }

  // Teacher approval: a teacher applies, and only an admin can approve.
  const applicationId = 'smoke-teacher-1';
  await request('/api/register-teacher', {
    method: 'POST',
    body: JSON.stringify({ id: applicationId, name: 'Smoke Teacher', email: 'smoke-teacher@nokj.com', password: 'password123' })
  });
  const pending = await request('/api/pending-teachers', { headers });
  if (!pending.pending.some(p => p.id === applicationId)) throw new Error('teacher application missing');
  const approved = await request('/api/pending-teachers/' + applicationId + '/approve', { method: 'POST', headers });
  if (approved.user.role !== 'Teacher') throw new Error('admin could not approve the teacher');
  const teacherLogin = await request('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ email: 'smoke-teacher@nokj.com', password: 'password123' })
  });
  if (!teacherLogin.token) throw new Error('approved teacher could not sign in');

  // Password change and admin-set recovery.
  await request('/api/auth/change-password', {
    method: 'POST', headers: studentHeaders,
    body: JSON.stringify({ currentPassword: 'password123', newPassword: 'newpass123' })
  });
  const changedLogin = await request('/api/auth/login', {
    method: 'POST', body: JSON.stringify({ email: 'student@nokj.com', password: 'newpass123' })
  });
  if (!changedLogin.token) throw new Error('changed password did not work');
  await request('/api/users/' + student.user.id + '/password', {
    method: 'POST', headers, body: JSON.stringify({ password: 'password123' })
  });

  console.log('API smoke passed: health, login, courses, state, rules, entities, approval, passwords');
  server.kill();
  process.exit(0);
})().catch(err => {
  console.error('API smoke failed:', err.message);
  server.kill();
  process.exit(1);
});
