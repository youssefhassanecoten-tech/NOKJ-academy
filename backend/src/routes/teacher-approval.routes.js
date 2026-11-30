const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, requireRole } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rate-limit");
const { audit } = require("../middleware/audit");

const router = express.Router();

router.post("/register-teacher", rateLimit(5, 60 * 60 * 1000), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.name || !body.email || !body.password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }
    if (String(body.name).trim().length < 2) {
      return res.status(400).json({ error: "Please enter your full name" });
    }
    if (String(body.password).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    const email = String(body.email).trim().toLowerCase();
    const existing = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (existing.rows[0]) return res.status(409).json({ error: "Email already registered" });

    const id = body.id || "t" + Date.now().toString(36);
    const hash = await bcrypt.hash(body.password, 10);
    const application = {
      id, name: body.name, email, role: "Teacher", status: "pending",
      appliedAt: new Date().toISOString(),
      createdAt: new Date().toISOString().slice(0, 10)
    };
    await pool.query(
      "INSERT INTO pending_teachers (id, name, email, password_hash, data) VALUES ($1,$2,$3,$4,$5) " +
      "ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, data = EXCLUDED.data",
      [id, body.name, email, hash, JSON.stringify(application)]
    );
    audit("teacher_applied", { id, email });
    return res.status(201).json({ pending: application });
  } catch (err) { next(err); }
});

router.get("/pending-teachers", requireAuth, requireRole("Admin"), async (req, res, next) => {
  try {
    const result = await pool.query("SELECT data FROM pending_teachers WHERE status = 'pending' ORDER BY applied_at");
    res.json({ pending: result.rows.map(r => r.data) });
  } catch (err) { next(err); }
});

router.post("/pending-teachers/:id/approve", requireAuth, requireRole("Admin"), async (req, res, next) => {
  try {
    const result = await pool.query("SELECT * FROM pending_teachers WHERE id = $1 AND status = 'pending'", [req.params.id]);
    const application = result.rows[0];
    if (!application) return res.status(404).json({ error: "Application not found" });
    const created = await pool.query(
      "INSERT INTO users (name, email, password, role, status) VALUES ($1,$2,$3,'Teacher','Active') RETURNING id, name, email, role",
      [application.name, application.email, application.password_hash]
    );
    await pool.query("UPDATE pending_teachers SET status = 'approved' WHERE id = $1", [req.params.id]);
    audit("teacher_approved", { id: req.params.id, by: req.user.id, userId: created.rows[0].id });
    res.json({ user: created.rows[0] });
  } catch (err) { next(err); }
});

router.post("/pending-teachers/:id/reject", requireAuth, requireRole("Admin"), async (req, res, next) => {
  try {
    const result = await pool.query("UPDATE pending_teachers SET status = 'rejected' WHERE id = $1 AND status = 'pending'", [req.params.id]);
    if (!result.rowCount) return res.status(404).json({ error: "Application not found" });
    audit("teacher_rejected", { id: req.params.id, by: req.user.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
