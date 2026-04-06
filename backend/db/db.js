const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();
const bcrypt = require("bcryptjs");

const dataDir = path.join(__dirname, "..", "data");
const dbPath = path.join(dataDir, "smartcourse.db");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath);
db.serialize(function () {
  db.run("PRAGMA foreign_keys = ON");
});

function run(sql, params) {
  return new Promise(function (resolve, reject) {
    db.run(sql, params || [], function (error) {
      if (error) {
        reject(error);
        return;
      }
      resolve(this);
    });
  });
}

function get(sql, params) {
  return new Promise(function (resolve, reject) {
    db.get(sql, params || [], function (error, row) {
      if (error) {
        reject(error);
        return;
      }
      resolve(row || null);
    });
  });
}

function all(sql, params) {
  return new Promise(function (resolve, reject) {
    db.all(sql, params || [], function (error, rows) {
      if (error) {
        reject(error);
        return;
      }
      resolve(rows || []);
    });
  });
}

function generateId(prefix) {
  return String(prefix || "id") + "-" + Date.now() + "-" + Math.floor(Math.random() * 100000);
}

async function ensureColumn(tableName, columnName, columnDefinition) {
  const columns = await all("PRAGMA table_info(" + tableName + ")");
  const exists = columns.some(function (column) {
    return String(column.name) === String(columnName);
  });

  if (!exists) {
    await run(
      "ALTER TABLE " +
        tableName +
        " ADD COLUMN " +
        columnName +
        " " +
        columnDefinition
    );
  }
}

async function seedDefaults() {
  const now = Date.now();

  const adminEmail = "admin@scc.local";
  const studentEmail = "student@scc.local";

  const admin = await get("SELECT id FROM users WHERE email = ?", [adminEmail]);
  if (!admin) {
    await run(
      "INSERT INTO users (id, full_name, email, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, 'admin', ?, ?)",
      ["demo-admin-1", "Demo Admin", adminEmail, bcrypt.hashSync("admin123", 10), now, now]
    );
  }

  const student = await get("SELECT id FROM users WHERE email = ?", [studentEmail]);
  if (!student) {
    await run(
      "INSERT INTO users (id, full_name, email, password_hash, role, created_at, updated_at) VALUES (?, ?, ?, ?, 'student', ?, ?)",
      ["demo-student-1", "Demo Student", studentEmail, bcrypt.hashSync("student123", 10), now, now]
    );
  }

  const templateCount = await get("SELECT COUNT(*) AS count FROM course_templates");
  if (!templateCount || Number(templateCount.count) === 0) {
    await run(
      "INSERT INTO course_templates (id, course_code, course_name, instructor_name, course_term, course_year, course_credits, enabled, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)",
      [generateId("template"), "SOEN 287", "Web Programming", "Prof. Demo", "winter", 2026, 3, "demo-admin-1", now, now]
    );
  }
}

async function initializeDatabase() {
  await run(
    "CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, full_name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('student','admin')), created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)"
  );

  await run(
    "CREATE TABLE IF NOT EXISTS course_templates (id TEXT PRIMARY KEY, course_code TEXT NOT NULL, course_name TEXT NOT NULL, instructor_name TEXT NOT NULL, course_term TEXT NOT NULL, course_year INTEGER NOT NULL, course_credits REAL NOT NULL, enabled INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, FOREIGN KEY(created_by) REFERENCES users(id))"
  );

  await run(
    "CREATE TABLE IF NOT EXISTS student_courses (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, template_id TEXT, course_code TEXT NOT NULL, course_name TEXT NOT NULL, instructor_name TEXT NOT NULL, course_term TEXT NOT NULL, course_year INTEGER NOT NULL, course_credits REAL NOT NULL, completed INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, FOREIGN KEY(student_id) REFERENCES users(id), FOREIGN KEY(template_id) REFERENCES course_templates(id))"
  );

  await run(
    "CREATE TABLE IF NOT EXISTS admin_assignments (id TEXT PRIMARY KEY, template_id TEXT NOT NULL, title TEXT NOT NULL, task_type TEXT NOT NULL, due_at INTEGER NOT NULL, weight REAL, enabled INTEGER NOT NULL DEFAULT 1, created_by TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, FOREIGN KEY(template_id) REFERENCES course_templates(id) ON DELETE CASCADE, FOREIGN KEY(created_by) REFERENCES users(id))"
  );

  await run(
    "CREATE TABLE IF NOT EXISTS assessments (id TEXT PRIMARY KEY, student_id TEXT NOT NULL, course_id TEXT NOT NULL, title TEXT NOT NULL, task_type TEXT, due_at INTEGER NOT NULL, earned_marks REAL, total_marks REAL, grade REAL, weight REAL, completed INTEGER NOT NULL DEFAULT 0, admin_assignment_id TEXT, locked INTEGER NOT NULL DEFAULT 0, enabled INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, FOREIGN KEY(student_id) REFERENCES users(id), FOREIGN KEY(course_id) REFERENCES student_courses(id) ON DELETE CASCADE)"
  );

  await ensureColumn("assessments", "admin_assignment_id", "TEXT");
  await ensureColumn("assessments", "locked", "INTEGER NOT NULL DEFAULT 0");
  await ensureColumn("assessments", "enabled", "INTEGER NOT NULL DEFAULT 1");

  await run(
    "CREATE INDEX IF NOT EXISTS idx_student_courses_template_id ON student_courses(template_id)"
  );
  await run(
    "CREATE INDEX IF NOT EXISTS idx_admin_assignments_template_id ON admin_assignments(template_id)"
  );
  await run(
    "CREATE INDEX IF NOT EXISTS idx_assessments_admin_assignment_id ON assessments(admin_assignment_id)"
  );

  await seedDefaults();
}

module.exports = {
  db,
  run,
  get,
  all,
  generateId,
  initializeDatabase
};
