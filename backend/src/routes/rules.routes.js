const express = require("express");
const pool = require("../db/pool");
const { requireAuth, requireRole } = require("../middleware/auth");
const { audit } = require("../middleware/audit");

const router = express.Router();

// Frontend uses camelCase; the database uses snake_case. These two helpers keep
// the mapping in one place so the API returns exactly what the browser expects.
function outcomeFromRow(r) {
  return {
    id: r.id, studentId: r.student_id, courseId: r.course_id,
    status: r.status, reason: r.reason, flaggedAt: r.flagged_at,
    failedAt: r.failed_at, autoFailed: r.auto_failed,
    confirmedBy: r.confirmed_by, confirmedAt: r.confirmed_at,
    resolvedBy: r.resolved_by, resolvedAt: r.resolved_at,
    retainUntil: r.retain_until
  };
}

function pauseFromRow(r) {
  return {
    id: r.id, studentId: r.student_id, courseId: r.course_id,
    from: r.from_date, to: r.to_date, note: r.note, status: r.status,
    requestedAt: r.requested_at, decidedBy: r.decided_by,
    decidedAt: r.decided_at, resumedAt: r.resumed_at, newGroupId: r.resume_group_id
  };
}

async function upsertOutcome(o) {
  if (!o || !o.id || !o.courseId || !o.studentId) return;
  await pool.query(
    `INSERT INTO homework_outcomes
      (id, course_id, student_id, status, reason, flagged_at, failed_at, auto_failed,
       confirmed_by, confirmed_at, resolved_by, resolved_at, retain_until)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status, reason = EXCLUDED.reason,
       flagged_at = EXCLUDED.flagged_at, failed_at = EXCLUDED.failed_at,
       auto_failed = EXCLUDED.auto_failed, confirmed_by = EXCLUDED.confirmed_by,
       confirmed_at = EXCLUDED.confirmed_at, resolved_by = EXCLUDED.resolved_by,
       resolved_at = EXCLUDED.resolved_at, retain_until = EXCLUDED.retain_until,
       updated_at = NOW()`,
    [o.id, o.courseId, o.studentId, o.status || 'flagged', o.reason || null,
      o.flaggedAt || null, o.failedAt || null, !!o.autoFailed,
      o.confirmedBy || null, o.confirmedAt || null, o.resolvedBy || null,
      o.resolvedAt || null, o.retainUntil || null]
  );
}

async function upsertPause(p) {
  if (!p || !p.id || !p.courseId || !p.studentId) return;
  await pool.query(
    `INSERT INTO pause_requests
      (id, course_id, group_id, student_id, status, from_date, to_date, note,
       requested_at, decided_at, decided_by, resumed_at, resume_group_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
     ON CONFLICT (id) DO UPDATE SET
       status = EXCLUDED.status, from_date = EXCLUDED.from_date,
       to_date = EXCLUDED.to_date, note = EXCLUDED.note,
       decided_at = EXCLUDED.decided_at, decided_by = EXCLUDED.decided_by,
       resumed_at = EXCLUDED.resumed_at, resume_group_id = EXCLUDED.resume_group_id`,
    [p.id, p.courseId, p.groupId || null, p.studentId, p.status || 'pending',
      p.from || null, p.to || null, p.note || null, p.requestedAt || new Date().toISOString(),
      p.decidedAt || null, p.decidedBy || null, p.resumedAt || null, p.newGroupId || null]
  );
}

router.get("/outcomes", requireAuth, async (req, res, next) => {
  try {
    let sql = "SELECT * FROM homework_outcomes";
    const where = [];
    const values = [];
    if (req.user.role === "Student") {
      values.push(req.user.id);
      where.push("student_id = $" + values.length);
    } else if (req.query.studentId) {
      values.push(req.query.studentId);
      where.push("student_id = $" + values.length);
    }
    if (req.query.courseId) {
      values.push(req.query.courseId);
      where.push("course_id = $" + values.length);
    }
    if (req.query.status) {
      values.push(req.query.status);
      where.push("status = $" + values.length);
    }
    if (where.length) sql += " WHERE " + where.join(" AND ");
    sql += " ORDER BY updated_at";
    const result = await pool.query(sql, values);
    res.json({ outcomes: result.rows.map(outcomeFromRow) });
  } catch (err) { next(err); }
});

router.get("/pauses", requireAuth, async (req, res, next) => {
  try {
    let sql = "SELECT * FROM pause_requests";
    const where = [];
    const values = [];
    if (req.user.role === "Student") {
      values.push(req.user.id);
      where.push("student_id = $" + values.length);
    } else if (req.query.studentId) {
      values.push(req.query.studentId);
      where.push("student_id = $" + values.length);
    }
    if (req.query.courseId) {
      values.push(req.query.courseId);
      where.push("course_id = $" + values.length);
    }
    if (where.length) sql += " WHERE " + where.join(" AND ");
    sql += " ORDER BY requested_at";
    const result = await pool.query(sql, values);
    res.json({ pauses: result.rows.map(pauseFromRow) });
  } catch (err) { next(err); }
});

// Row-level upsert from the browser. Students may only write their own pause
// requests; outcomes are teacher/admin data.
router.put("/rules", requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const outcomes = Array.isArray(body.outcomes) ? body.outcomes : [];
    const pauses = Array.isArray(body.pauses) ? body.pauses : [];
    if (req.user.role === "Teacher" || req.user.role === "Admin") {
      for (const o of outcomes) await upsertOutcome(o);
    }
    for (const p of pauses) {
      if (req.user.role === "Student" && Number(p.studentId) !== Number(req.user.id)) {
        return res.status(403).json({ error: "A student may only write their own pause request" });
      }
      await upsertPause(p);
    }
    res.json({ ok: true, outcomes: outcomes.length, pauses: pauses.length });
  } catch (err) { next(err); }
});

router.post("/outcomes/:id/confirm", requireAuth, requireRole("Teacher", "Admin"), async (req, res, next) => {
  try {
    const at = new Date().toISOString();
    const result = await pool.query(
      `UPDATE homework_outcomes SET status = 'failed', failed_at = $2, confirmed_by = $3,
         confirmed_at = $2, retain_until = $4, updated_at = NOW()
       WHERE id = $1 AND status = 'flagged' RETURNING *`,
      [req.params.id, at, req.user.id, new Date(Date.now() + 30 * 864e5).toISOString()]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Flagged outcome not found" });
    audit("outcome_confirmed", { id: req.params.id, by: req.user.id });
    res.json({ outcome: outcomeFromRow(result.rows[0]) });
  } catch (err) { next(err); }
});

router.post("/outcomes/:id/dismiss", requireAuth, requireRole("Teacher", "Admin"), async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE homework_outcomes SET status = 'dismissed', confirmed_by = $2,
         confirmed_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND status = 'flagged' RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Flagged outcome not found" });
    audit("outcome_dismissed", { id: req.params.id, by: req.user.id });
    res.json({ outcome: outcomeFromRow(result.rows[0]) });
  } catch (err) { next(err); }
});

router.post("/outcomes/:id/restore", requireAuth, requireRole("Admin"), async (req, res, next) => {
  try {
    const result = await pool.query(
      `UPDATE homework_outcomes SET status = 'passed', resolved_by = $2,
         resolved_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND status = 'failed' RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Failed outcome not found" });
    audit("outcome_restored", { id: req.params.id, by: req.user.id });
    res.json({ outcome: outcomeFromRow(result.rows[0]) });
  } catch (err) { next(err); }
});

router.post("/pauses/:id/decide", requireAuth, requireRole("Teacher", "Admin"), async (req, res, next) => {
  try {
    const accept = !!(req.body && req.body.accept);
    const result = await pool.query(
      `UPDATE pause_requests SET status = $2, decided_by = $3, decided_at = NOW()
       WHERE id = $1 AND status = 'pending' RETURNING *`,
      [req.params.id, accept ? "accepted" : "declined", req.user.id]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Pending pause not found" });
    audit("pause_decided", { id: req.params.id, accept, by: req.user.id });
    res.json({ pause: pauseFromRow(result.rows[0]) });
  } catch (err) { next(err); }
});

router.post("/pauses/:id/resume", requireAuth, requireRole("Teacher", "Admin"), async (req, res, next) => {
  try {
    const newGroupId = (req.body && req.body.newGroupId) || null;
    const at = new Date().toISOString();
    const result = await pool.query(
      `UPDATE pause_requests SET status = 'resumed', resumed_at = $2,
         resume_group_id = COALESCE($3, resume_group_id)
       WHERE id = $1 AND status = 'accepted' RETURNING *`,
      [req.params.id, at, newGroupId]
    );
    if (!result.rows[0]) return res.status(404).json({ error: "Accepted pause not found" });
    res.json({ pause: pauseFromRow(result.rows[0]) });
  } catch (err) { next(err); }
});

module.exports = router;
