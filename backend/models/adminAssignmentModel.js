const { all, run, generateId } = require("../db/db");

function parseOptionalNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeTaskType(taskType) {
  const value = String(taskType || "assignment").toLowerCase();
  if (value === "assignment" || value === "lab" || value === "quiz" || value === "exam") {
    return value;
  }
  return null;
}

function mapAssignmentRow(row) {
  return {
    id: row.id,
    templateId: row.template_id,
    taskTitle: row.title,
    taskType: row.task_type || "assignment",
    dueAt: Number(row.due_at),
    weight: row.weight === null || row.weight === undefined ? null : Number(row.weight),
    enabled: row.enabled !== 0,
    createdBy: row.created_by,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    courseCode: row.course_code || "",
    courseName: row.course_name || "",
    courseTerm: row.course_term || "winter",
    courseYear: row.course_year === null || row.course_year === undefined ? null : Number(row.course_year)
  };
}

function validateAssignment(input, validTemplateIds, adminUserId) {
  const templateId = String(input && input.templateId ? input.templateId : "");
  const taskTitle = String(input && input.taskTitle ? input.taskTitle : "").trim();
  const taskType = normalizeTaskType(input && input.taskType);
  const dueAt = Number(input && input.dueAt);
  const weight = parseOptionalNumber(input && input.weight);

  if (!templateId || !validTemplateIds.has(templateId)) {
    throw new Error("Assignment references an unknown course.");
  }
  if (!taskTitle || !taskType || !Number.isFinite(dueAt)) {
    throw new Error("Invalid assignment fields.");
  }
  if (weight !== null && (weight < 0 || weight > 100)) {
    throw new Error("Assignment weight must be between 0 and 100.");
  }

  return {
    id: String(input && input.id ? input.id : generateId("admin-assignment")),
    templateId: templateId,
    taskTitle: taskTitle,
    taskType: taskType,
    dueAt: dueAt,
    weight: weight,
    enabled: input && input.enabled === false ? 0 : 1,
    createdBy: String(input && input.createdBy ? input.createdBy : adminUserId),
    createdAt: Number(input && input.createdAt) || Date.now(),
    updatedAt: Number(input && input.updatedAt) || Date.now()
  };
}

function buildIdPlaceholders(values) {
  return values.map(function () {
    return "?";
  }).join(", ");
}

async function listAssignmentsByTemplateIds(templateIds) {
  const uniqueTemplateIds = Array.from(
    new Set(
      (Array.isArray(templateIds) ? templateIds : [])
        .map(function (id) {
          return String(id || "").trim();
        })
        .filter(function (id) {
          return !!id;
        })
    )
  );

  if (uniqueTemplateIds.length === 0) {
    return [];
  }

  const placeholders = buildIdPlaceholders(uniqueTemplateIds);
  const rows = await all(
    "SELECT * FROM admin_assignments WHERE template_id IN (" +
      placeholders +
      ") ORDER BY due_at ASC, created_at ASC",
    uniqueTemplateIds
  );

  return rows.map(mapAssignmentRow);
}

async function listAllAssignmentsWithStats() {
  const assignmentRows = await all(
    "SELECT a.*, c.course_code, c.course_name, c.course_term, c.course_year FROM admin_assignments a JOIN course_templates c ON c.id = a.template_id ORDER BY a.due_at ASC, a.created_at ASC"
  );

  const studentCountRows = await all(
    "SELECT template_id, COUNT(*) AS count FROM student_courses GROUP BY template_id"
  );
  const completionRows = await all(
    "SELECT admin_assignment_id, COUNT(*) AS count FROM assessments WHERE admin_assignment_id IS NOT NULL AND completed = 1 GROUP BY admin_assignment_id"
  );

  const studentCountByTemplateId = new Map(
    studentCountRows.map(function (row) {
      return [String(row.template_id || ""), Number(row.count) || 0];
    })
  );
  const completionCountByAssignmentId = new Map(
    completionRows.map(function (row) {
      return [String(row.admin_assignment_id || ""), Number(row.count) || 0];
    })
  );

  return assignmentRows.map(function (row) {
    const assignment = mapAssignmentRow(row);
    return Object.assign({}, assignment, {
      studentCount: studentCountByTemplateId.get(String(assignment.templateId)) || 0,
      completedCount: completionCountByAssignmentId.get(String(assignment.id)) || 0
    });
  });
}

async function syncAssignmentToStudentAssessments(assignment) {
  const now = Date.now();
  const enrolledCourses = await all(
    "SELECT id, student_id FROM student_courses WHERE template_id = ?",
    [assignment.templateId]
  );
  const existingRows = await all(
    "SELECT id, student_id, course_id FROM assessments WHERE admin_assignment_id = ?",
    [assignment.id]
  );

  const enrolledKeys = new Set(
    enrolledCourses.map(function (course) {
      return String(course.student_id) + "::" + String(course.id);
    })
  );
  const existingByKey = new Map(
    existingRows.map(function (row) {
      return [String(row.student_id) + "::" + String(row.course_id), row];
    })
  );

  for (const existing of existingRows) {
    const key = String(existing.student_id) + "::" + String(existing.course_id);
    if (enrolledKeys.has(key)) {
      continue;
    }
    await run("DELETE FROM assessments WHERE id = ?", [existing.id]);
  }

  for (const course of enrolledCourses) {
    const key = String(course.student_id) + "::" + String(course.id);
    const existing = existingByKey.get(key) || null;
    if (existing) {
      await run(
        "UPDATE assessments SET title = ?, task_type = ?, due_at = ?, weight = ?, enabled = ?, locked = 1, updated_at = ? WHERE id = ?",
        [
          assignment.taskTitle,
          assignment.taskType,
          assignment.dueAt,
          assignment.weight,
          assignment.enabled,
          now,
          existing.id
        ]
      );
      continue;
    }

    await run(
      "INSERT INTO assessments (id, student_id, course_id, title, task_type, due_at, earned_marks, total_marks, grade, weight, completed, admin_assignment_id, locked, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)",
      [
        generateId("task"),
        course.student_id,
        course.id,
        assignment.taskTitle,
        assignment.taskType,
        assignment.dueAt,
        null,
        null,
        null,
        assignment.weight,
        0,
        assignment.id,
        assignment.enabled,
        now,
        now
      ]
    );
  }
}

async function replaceAllAssignments(assignments, adminUserId) {
  const templateRows = await all("SELECT id FROM course_templates");
  const validTemplateIds = new Set(
    templateRows.map(function (row) {
      return String(row.id);
    })
  );

  const normalized = (Array.isArray(assignments) ? assignments : []).map(function (assignment) {
    return validateAssignment(assignment, validTemplateIds, adminUserId);
  });

  const seenIds = new Set();
  normalized.forEach(function (assignment) {
    if (seenIds.has(assignment.id)) {
      throw new Error("Duplicate assignment IDs are not allowed.");
    }
    seenIds.add(assignment.id);
  });

  const existingRows = await all("SELECT id FROM admin_assignments");
  const existingIds = new Set(
    existingRows.map(function (row) {
      return String(row.id);
    })
  );
  const incomingIds = new Set(
    normalized.map(function (assignment) {
      return String(assignment.id);
    })
  );

  await run("BEGIN TRANSACTION");
  try {
    for (const assignment of normalized) {
      if (existingIds.has(String(assignment.id))) {
        await run(
          "UPDATE admin_assignments SET template_id = ?, title = ?, task_type = ?, due_at = ?, weight = ?, enabled = ?, created_by = ?, created_at = ?, updated_at = ? WHERE id = ?",
          [
            assignment.templateId,
            assignment.taskTitle,
            assignment.taskType,
            assignment.dueAt,
            assignment.weight,
            assignment.enabled,
            assignment.createdBy,
            assignment.createdAt,
            assignment.updatedAt,
            assignment.id
          ]
        );
      } else {
        await run(
          "INSERT INTO admin_assignments (id, template_id, title, task_type, due_at, weight, enabled, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          [
            assignment.id,
            assignment.templateId,
            assignment.taskTitle,
            assignment.taskType,
            assignment.dueAt,
            assignment.weight,
            assignment.enabled,
            assignment.createdBy,
            assignment.createdAt,
            assignment.updatedAt
          ]
        );
      }

      await syncAssignmentToStudentAssessments(assignment);
    }

    for (const existing of existingRows) {
      if (incomingIds.has(String(existing.id))) {
        continue;
      }
      await run("DELETE FROM assessments WHERE admin_assignment_id = ?", [existing.id]);
      await run("DELETE FROM admin_assignments WHERE id = ?", [existing.id]);
    }

    await run("COMMIT");
  } catch (error) {
    await run("ROLLBACK");
    throw error;
  }
}

module.exports = {
  listAssignmentsByTemplateIds,
  listAllAssignmentsWithStats,
  replaceAllAssignments
};
