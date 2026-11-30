const express = require("express");
const pool = require("../db/pool");
const { requireAuth, requireRole } = require("../middleware/auth");

const router = express.Router();

// The browser keeps whole records with fields the relational tables do not
// model (blocks, assignedIds, UI state). `data` preserves them so reading a
// row back returns exactly what was written. IDs are row IDs, so two users
// adding different records cannot overwrite each other.

function rowData(row) {
  if (row.data) return row.data;
  // Older rows created through the entity endpoints before `data` existed.
  return {
    id: row.id, title: row.title, name: row.name, description: row.description,
    deadline: row.deadline, priority: row.priority, grade: row.grade
  };
}

router.get("/entities", requireAuth, async (req, res, next) => {
  try {
    const [courses, tasks, submissions, grades] = await Promise.all([
      pool.query("SELECT * FROM courses ORDER BY id"),
      pool.query("SELECT * FROM tasks ORDER BY id"),
      pool.query("SELECT * FROM task_submissions ORDER BY id"),
      pool.query("SELECT * FROM grades")
    ]);
    const isStudent = req.user.role === "Student";
    res.json({
      courses: courses.rows.map(rowData),
      tasks: tasks.rows.map(rowData),
      submissions: submissions.rows
        .filter(s => !isStudent || Number(s.student_id) === Number(req.user.id))
        .map(s => Object.assign({ id: s.task_id + "-" + s.student_id }, rowData(s))),
      grades: grades.rows.map(g => Object.assign({ id: g.student_id + "-" + g.course_id }, rowData(g)))
    });
  } catch (err) { next(err); }
});

router.put("/entities", requireAuth, async (req, res, next) => {
  try {
    const body = req.body || {};
    const courses = Array.isArray(body.courses) ? body.courses : [];
    const tasks = Array.isArray(body.tasks) ? body.tasks : [];
    const submissions = Array.isArray(body.submissions) ? body.submissions : [];
    const grades = Array.isArray(body.grades) ? body.grades : [];

    if (courses.length || tasks.length || grades.length) {
      if (req.user.role !== "Teacher" && req.user.role !== "Admin") {
        return res.status(403).json({ error: "Only teachers and admins may write course data" });
      }
    }

    for (const c of courses) {
      if (!c || !c.id) continue;
      await pool.query(
        `INSERT INTO courses
          (id, name, description, teacher_id, data, subject_name, group_name,
           semester_start, semester_length_days, course_length_days)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name, description = EXCLUDED.description,
           teacher_id = EXCLUDED.teacher_id, data = EXCLUDED.data,
           subject_name = EXCLUDED.subject_name, group_name = EXCLUDED.group_name,
           semester_start = EXCLUDED.semester_start,
           semester_length_days = EXCLUDED.semester_length_days,
           course_length_days = EXCLUDED.course_length_days`,
        [c.id, c.name || "", c.description || null, c.teacherId || null,
          JSON.stringify(c), c.subjectName || null, c.groupName || null,
          c.semesterStart || null, c.semesterLengthDays || null, c.courseLengthDays || null]
      );
    }
    if (courses.length) {
      await pool.query("SELECT setval(pg_get_serial_sequence('courses','id'), GREATEST((SELECT COALESCE(MAX(id),1) FROM courses), 1))");
    }

    for (const t of tasks) {
      if (!t || !t.id) continue;
      await pool.query(
        `INSERT INTO tasks
          (id, title, type, description, deadline, priority, course_id, created_by, files, data)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET
           title = EXCLUDED.title, type = EXCLUDED.type,
           description = EXCLUDED.description, deadline = EXCLUDED.deadline,
           priority = EXCLUDED.priority, course_id = EXCLUDED.course_id,
           created_by = EXCLUDED.created_by, files = EXCLUDED.files,
           data = EXCLUDED.data`,
        [t.id, t.title || "", t.type || "homework", t.description || null,
          t.deadline || new Date().toISOString().slice(0, 10), t.priority || "medium", t.courseId || null,
          t.teacherId || t.createdBy || null, JSON.stringify(t.files || []), JSON.stringify(t)]
      );
    }
    if (tasks.length) {
      await pool.query("SELECT setval(pg_get_serial_sequence('tasks','id'), GREATEST((SELECT COALESCE(MAX(id),1) FROM tasks), 1))");
    }

    for (const s of submissions) {
      if (!s || !s.id) continue;
      const parts = String(s.id).split("-");
      const taskId = Number(parts[0] || s.taskId);
      const studentId = Number(parts[1] || s.studentId);
      if (!taskId || !studentId) continue;
      if (req.user.role === "Student" && studentId !== Number(req.user.id)) {
        return res.status(403).json({ error: "A student may only submit their own work" });
      }
      await pool.query(
        `INSERT INTO task_submissions
          (task_id, student_id, answer, files, grade, feedback, submitted_at, data)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
         ON CONFLICT (task_id, student_id) DO UPDATE SET
           answer = EXCLUDED.answer, files = EXCLUDED.files,
           grade = EXCLUDED.grade, feedback = EXCLUDED.feedback,
           submitted_at = EXCLUDED.submitted_at, data = EXCLUDED.data`,
        [taskId, studentId, s.answer || null, JSON.stringify(s.files || []),
          s.grade === undefined || s.grade === null ? null : s.grade,
          s.feedback || null, s.submittedAt || new Date().toISOString(), JSON.stringify(s)]
      );
    }

    for (const g of grades) {
      if (!g || !g.id) continue;
      const parts = String(g.id).split("-");
      const studentId = Number(parts[0] || g.studentId);
      const courseId = Number(parts[1] || g.courseId);
      if (!studentId || !courseId) continue;
      await pool.query(
        `INSERT INTO grades (student_id, course_id, grade, data)
         VALUES ($1,$2,$3,$4)
         ON CONFLICT (student_id, course_id) DO UPDATE SET
           grade = EXCLUDED.grade, data = EXCLUDED.data, updated_at = NOW()`,
        [studentId, courseId, Number(g.grade) || 0, JSON.stringify(g)]
      );
    }

    res.json({ ok: true, courses: courses.length, tasks: tasks.length, submissions: submissions.length, grades: grades.length });
  } catch (err) { next(err); }
});

module.exports = router;
