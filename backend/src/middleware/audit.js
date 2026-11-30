'use strict';
// Minimal audit trail: one JSON line per security-relevant event. Ship these
// logs to your monitoring tool if you have one.

function audit(action, detail) {
  try {
    console.log(JSON.stringify(Object.assign({ at: new Date().toISOString(), action: action }, detail || {})));
  } catch (e) { /* never break a request because logging failed */ }
}

module.exports = { audit };
