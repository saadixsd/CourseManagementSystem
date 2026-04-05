const { all, get, run, generateId } = require("../db/db");

function normalizeTerm(term) {
  const value = String(term || "").toLowerCase();
  if (value === "winter" || value === "summer" || value === "fall") {
    return value;
  }
  return null;
}

function termLabel(term) {
  if (term === "fall") {
    return "Fall";
  }
  if (term === "summer") {
    return "Summer";
  }
  return "Winter";
}

function mapTemplateRow(row) {
  return {
    id: row.id,
    courseCode: row.course_code,
    courseName: row.course_name,
    instructorName: row.instructor_name,
    courseTerm: row.course_term,
    courseYear: Number(row.course_year),
    courseCredits: Number(row.course_credits),
    enabled: row.enabled === 1,
    createdBy: row.created_by,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function validateTemplate(template) {
  const courseCode = String(template.courseCode || "").trim();
  const courseName = String(template.courseName || "").trim();
  const instructorName = String(template.instructorName || "").trim();
  const courseTerm = normalizeTerm(template.courseTerm);
  const courseYear = Number(template.courseYear);
  const courseCredits = Number(template.courseCredits);

  if (!courseCode || !courseName || !instructorName || !courseTerm) {
    throw new Error("Invalid template fields.");
  }
  if (!Number.isFinite(courseYear) || courseYear < 2000 || courseYear > 2100) {
    throw new Error("Invalid template year.");
  }
  if (!Number.isFinite(courseCredits) || courseCredits <= 0) {
    throw new Error("Invalid template credits.");
  }

  return {
    id: String(template.id || generateId("template")),
    courseCode,
    courseName,
    instructorName,
    courseTerm,
    courseYear,
    courseCredits,
    enabled: template.enabled === false ? 0 : 1,
    createdBy: String(template.createdBy || ""),
    createdAt: Number(template.createdAt) || Date.now(),
    updatedAt: Number(template.updatedAt) || Date.now()
  };
}

async function listEnabledTemplates() {
  const rows = await all(
    "SELECT * FROM course_templates WHERE enabled = 1 ORDER BY course_year DESC, course_term DESC, created_at DESC"
  );
  return rows.map(mapTemplateRow);
}

async function listAllTemplates() {
  const rows = await all("SELECT * FROM course_templates ORDER BY course_year DESC, course_term DESC, created_at DESC");
  return rows.map(mapTemplateRow);
}

async function syncTemplateIntoStudentCourses(template) {
  await run(
    "UPDATE student_courses SET course_code = ?, course_name = ?, instructor_name = ?, course_term = ?, course_year = ?, course_credits = ?, updated_at = ? WHERE template_id = ?",
    [
      template.courseCode,
      template.courseName,
      template.instructorName,
      template.courseTerm,
      template.courseYear,
      template.courseCredits,
      Date.now(),
      template.id
    ]
  );
}

async function replaceAllTemplates(templates, adminUserId) {
  const normalized = (Array.isArray(templates) ? templates : []).map(function (template) {
    const prepared = validateTemplate(template);
    if (!prepared.createdBy) {
      prepared.createdBy = adminUserId;
    }
    return prepared;
  });

  const existingRows = await all("SELECT id, course_code, course_term, course_year FROM course_templates");
  const existingIds = new Set(
    existingRows.map(function (row) {
      return String(row.id);
    })
  );
  const incomingIds = new Set(
    normalized.map(function (template) {
      return String(template.id);
    })
  );

  await run("BEGIN TRANSACTION");
  try {
    for (const template of normalized) {
      if (existingIds.has(String(template.id))) {
        await run(
          "UPDATE course_templates SET course_code = ?, course_name = ?, instructor_name = ?, course_term = ?, course_year = ?, course_credits = ?, enabled = ?, created_by = ?, created_at = ?, updated_at = ? WHERE id = ?",
          [
            template.courseCode,
            template.courseName,
            template.instructorName,
            template.courseTerm,
            template.courseYear,
            template.courseCredits,
            template.enabled,
            template.createdBy,
            template.createdAt,
            template.updatedAt,
            template.id
          ]
        );
        await syncTemplateIntoStudentCourses(template);
        continue;
      }

      await run(
        "INSERT INTO course_templates (id, course_code, course_name, instructor_name, course_term, course_year, course_credits, enabled, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          template.id,
          template.courseCode,
          template.courseName,
          template.instructorName,
          template.courseTerm,
          template.courseYear,
          template.courseCredits,
          template.enabled,
          template.createdBy,
          template.createdAt,
          template.updatedAt
        ]
      );
      await syncTemplateIntoStudentCourses(template);
    }

    for (const existingRow of existingRows) {
      if (incomingIds.has(String(existingRow.id))) {
        continue;
      }

      const referenceCount = await get(
        "SELECT COUNT(*) AS count FROM student_courses WHERE template_id = ?",
        [existingRow.id]
      );

      if (referenceCount && Number(referenceCount.count) > 0) {
        throw new Error(
          "Cannot delete " +
            existingRow.course_code +
            " " +
            termLabel(existingRow.course_term) +
            " " +
            String(existingRow.course_year) +
            " because students are enrolled. Disable it instead."
        );
      }

      await run("DELETE FROM course_templates WHERE id = ?", [existingRow.id]);
    }

    await run("COMMIT");
  } catch (error) {
    await run("ROLLBACK");
    throw error;
  }
}

module.exports = {
  listEnabledTemplates,
  listAllTemplates,
  replaceAllTemplates
};
