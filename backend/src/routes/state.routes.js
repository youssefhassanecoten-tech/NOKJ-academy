const express = require("express");
const pool = require("../db/pool");
const { requireAuth } = require("../middleware/auth");

const router = express.Router();

// Reads the shared demo state. Values are stored as JSON strings so the client
// gets back exactly the strings it wrote into localStorage.
router.get("/state", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query("SELECT key, value FROM app_state");
    const state = {};
    result.rows.forEach(row => { state[row.key] = row.value; });
    res.json({ state });
  } catch (err) {
    next(err);
  }
});

// Writes the shared demo state. Keys are merged, not replaced, so a client that
// only changed one collection does not erase the others.
router.put("/state", requireAuth, async (req, res, next) => {
  try {
    const incoming = (req.body && req.body.state) || {};
    const keys = Object.keys(incoming).filter(key => /^nokj-/.test(key));
    for (const key of keys) {
      await pool.query(
        "INSERT INTO app_state (key, value) VALUES ($1, $2::jsonb) " +
        "ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()",
        [key, JSON.stringify(incoming[key])]
      );
    }
    res.json({ ok: true, keys: keys.length });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
