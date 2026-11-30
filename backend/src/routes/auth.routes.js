const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db/pool");
const config = require("../config");
const { requireAuth } = require("../middleware/auth");
const { rateLimit } = require("../middleware/rate-limit");
const { audit } = require("../middleware/audit");

const router = express.Router();

router.post("/login", rateLimit(10, 15 * 60 * 1000), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.email || !body.password) {
      return res.status(400).json({ error: "Email and password are required" });
    }
    const result = await pool.query("SELECT * FROM users WHERE email = $1", [body.email]);
    const user = result.rows[0];
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    let valid = false;
    try {
      valid = await bcrypt.compare(body.password, user.password);
    } catch (err) {
      valid = false;
    }
    if (!valid) {
      audit("login_failed", { email: body.email, ip: req.ip });
      return res.status(401).json({ error: "Invalid email or password" });
    }
    audit("login_success", { email: body.email, role: user.role, id: user.id });
    const token = jwt.sign(
      { id: user.id, role: user.role, email: user.email },
      config.jwt.secret,
      { expiresIn: config.jwt.expiresIn }
    );
    return res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role }
    });
  } catch (err) {
    return next(err);
  }
});

router.post("/register", rateLimit(5, 60 * 60 * 1000), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.name || !body.email || !body.password) {
      return res.status(400).json({ error: "Name, email and password are required" });
    }
    const roles = ["Admin", "Teacher", "Student"];
    const role = body.role || "Student";
    if (roles.indexOf(role) === -1) {
      return res.status(400).json({ error: "Invalid role" });
    }
    const hash = await bcrypt.hash(body.password, 10);
    const result = await pool.query(
      "INSERT INTO users (name, email, password, role, status) VALUES ($1, $2, $3, $4, 'Active') RETURNING id, name, email, role, status",
      [body.name, body.email, hash, role]
    );
    audit("register", { email: body.email, role: role, id: result.rows[0].id });
    return res.status(201).json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.get("/me", requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      "SELECT id, name, email, role, status, avatar, created_at, updated_at FROM users WHERE id = $1",
      [req.user.id]
    );
    if (!result.rows[0]) {
      return res.status(404).json({ error: "User not found" });
    }
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

router.post("/change-password", requireAuth, rateLimit(10, 15 * 60 * 1000), async (req, res, next) => {
  try {
    const body = req.body || {};
    if (!body.currentPassword || !body.newPassword) {
      return res.status(400).json({ error: "Current and new passwords are required" });
    }
    if (String(body.newPassword).length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters" });
    }
    const result = await pool.query("SELECT password FROM users WHERE id = $1", [req.user.id]);
    if (!result.rows[0]) return res.status(404).json({ error: "User not found" });
    const valid = await bcrypt.compare(body.currentPassword, result.rows[0].password).catch(function() { return false; });
    if (!valid) return res.status(401).json({ error: "Current password is incorrect" });
    const hash = await bcrypt.hash(body.newPassword, 10);
    await pool.query("UPDATE users SET password = $2 WHERE id = $1", [req.user.id, hash]);
    audit("password_changed", { id: req.user.id });
    return res.json({ ok: true });
  } catch (err) { next(err); }
});

module.exports = router;
