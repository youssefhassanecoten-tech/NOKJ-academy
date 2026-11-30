// ============================================================
//  API CLIENT
//
//  Optional. When window.NOKJ_API_BASE is set, accounts are checked by the
//  backend and the session is a JWT instead of a localStorage record. Course,
//  homework and grade data is still local: wiring those endpoints is the next
//  step (see README, "Current status"). With no base set every call here is
//  unused and the app behaves exactly as before.
// ============================================================

function apiBase() {
  return String(window.NOKJ_API_BASE || '').replace(/\/+$/, '');
}

function apiEnabled() {
  return apiBase() !== '';
}

function apiToken() {
  try { return localStorage.getItem('nokj-token') || ''; } catch (e) { return ''; }
}

function apiSetToken(token) {
  try {
    if (token) localStorage.setItem('nokj-token', token);
    else localStorage.removeItem('nokj-token');
  } catch (e) { /* storage unavailable */ }
}

// Performs one JSON request. Rejects with an Error carrying `status` and the
// server's message so callers can tell a rejected password from an unreachable
// server.
function apiRequest(path, options) {
  options = options || {};
  var headers = { 'Content-Type': 'application/json' };
  var token = apiToken();
  if (token) headers.Authorization = 'Bearer ' + token;
  if (options.headers) {
    for (var key in options.headers) {
      if (Object.prototype.hasOwnProperty.call(options.headers, key)) headers[key] = options.headers[key];
    }
  }
  return fetch(apiBase() + path, {
    method: options.method || 'GET',
    headers: headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body)
  }).then(function (response) {
    return response.text().then(function (raw) {
      var data = {};
      if (raw) {
        try { data = JSON.parse(raw); } catch (e) { data = {}; }
      }
      if (!response.ok) {
        var error = new Error(data.error || ('Request failed (' + response.status + ')'));
        error.status = response.status;
        error.data = data;
        throw error;
      }
      return data;
    });
  });
}

function apiLogin(email, password) {
  return apiRequest('/api/auth/login', {
    method: 'POST',
    body: { email: email, password: password }
  }).then(function (data) {
    apiSetToken(data.token);
    return data.user;
  });
}

function apiRegister(payload) {
  return apiRequest('/api/auth/register', { method: 'POST', body: payload })
    .then(function (data) { return data.user; });
}

function apiMe() {
  return apiRequest('/api/auth/me').then(function (data) { return data.user; });
}

// ------------------------------------------------------------
// Shared demo state
//
// The quickest way to let two browsers work on the same demo: the whole local
// database is stored server-side as JSON. This is last-write-wins, not a real
// data layer - the entity endpoints in docs/API.md are the long-term path.
// ------------------------------------------------------------

var apiSyncPaused = false;
function apiPauseSync(value) { apiSyncPaused = !!value; }
function apiSyncIsPaused() { return apiSyncPaused; }

function apiGetState() {
  return apiRequest('/api/state').then(function (data) { return data.state || {}; });
}

function apiPutState(state) {
  return apiRequest('/api/state', { method: 'PUT', body: { state: state } });
}

function apiApplyState(state) {
  Object.keys(state).forEach(function (key) {
    if (!/^nokj-/.test(key) || state[key] === undefined || state[key] === null) return;
    try { localStorage.setItem(key, state[key]); } catch (e) { /* storage unavailable */ }
  });
}

// ------------------------------------------------------------
// Course rules: outcomes and pauses are stored as rows, so two students
// working at the same time cannot overwrite each other's records.
// ------------------------------------------------------------

function apiGetRuleData() {
  return Promise.all([apiRequest('/api/outcomes'), apiRequest('/api/pauses')])
    .then(function (results) {
      return { outcomes: results[0].outcomes || [], pauses: results[1].pauses || [] };
    });
}

function apiPutRules(payload) {
  return apiRequest('/api/rules', { method: 'PUT', body: payload });
}

function apiRuleAction(path, body) {
  return apiRequest(path, { method: 'POST', body: body || {} });
}

// Courses, homework, submissions and grades are upserted by row ID. Fetching
// them on sign-in replaces the four localStorage collections with server rows.
function apiGetEntities() {
  return apiRequest('/api/entities').then(function (data) {
    return {
      courses: data.courses || [],
      tasks: data.tasks || [],
      submissions: data.submissions || [],
      grades: data.grades || []
    };
  });
}

function apiPutEntities(payload) {
  return apiRequest('/api/entities', { method: 'PUT', body: payload });
}

// Teacher sign-up is an application until an administrator approves it.
function apiRegisterTeacher(payload) {
  return apiRequest('/api/register-teacher', { method: 'POST', body: payload });
}
function apiGetPendingTeachers() {
  return apiRequest('/api/pending-teachers').then(function (data) { return data.pending || []; });
}
function apiApproveTeacher(id) {
  return apiRequest('/api/pending-teachers/' + encodeURIComponent(id) + '/approve', { method: 'POST', body: {} });
}
function apiRejectTeacher(id) {
  return apiRequest('/api/pending-teachers/' + encodeURIComponent(id) + '/reject', { method: 'POST', body: {} });
}
