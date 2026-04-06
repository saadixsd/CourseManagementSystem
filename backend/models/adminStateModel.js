const { all, get } = require("../db/db");
const templateModel = require("./templateModel");
const adminAssignmentModel = require("./adminAssignmentModel");

function parseOptionalNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeCourseAverage(taskRows) {
  let weightedSum = 0;
  let totalWeight = 0;
  let unweightedSum = 0;
  let unweightedCount = 0;

  taskRows.forEach(function (row) {
    let grade = parseOptionalNumber(row.grade);
    const earned = parseOptionalNumber(row.earned_marks);
    const total = parseOptionalNumber(row.total_marks);

    if (grade === null && earned !== null && total !== null && total > 0) {
      grade = (earned / total) * 100;
    }

    if (grade === null || grade < 0 || grade > 100) {
      return;
    }

    const weight = parseOptionalNumber(row.weight);
    if (weight !== null && weight >= 0 && weight <= 100) {
      weightedSum += grade * weight;
      totalWeight += weight;
      return;
    }

    unweightedSum += grade;
    unweightedCount += 1;
  });

  if (totalWeight > 0) {
    return weightedSum / totalWeight;
  }
  if (unweightedCount > 0) {
    return unweightedSum / unweightedCount;
  }
  return null;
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

async function getState() {
  const templates = await templateModel.listAllTemplates();
  const assignments = await adminAssignmentModel.listAllAssignmentsWithStats();
  return {
    templates,
    assignments
  };
}

async function replaceState(payload, adminId) {
  await templateModel.replaceAllTemplates(
    Array.isArray(payload && payload.templates) ? payload.templates : [],
    adminId
  );
  await adminAssignmentModel.replaceAllAssignments(
    Array.isArray(payload && payload.assignments) ? payload.assignments : [],
    adminId
  );
}

async function getStats() {
  const templates = await all(
    "SELECT * FROM course_templates WHERE enabled = 1 ORDER BY course_year DESC, course_term DESC, created_at DESC"
  );

  const termRank = { winter: 1, summer: 2, fall: 3 };
  const termLabel = { winter: "Winter", summer: "Summer", fall: "Fall" };

  const rows = [];
  for (const template of templates) {
    const enrolled = await get("SELECT COUNT(*) AS count FROM student_courses WHERE template_id = ?", [template.id]);
    const studentCourses = await all("SELECT id FROM student_courses WHERE template_id = ?", [template.id]);
    const assessmentTotals = await get(
      "SELECT COUNT(*) AS total, SUM(CASE WHEN a.completed = 1 THEN 1 ELSE 0 END) AS completed FROM assessments a JOIN student_courses c ON c.id = a.course_id WHERE c.template_id = ? AND a.enabled = 1",
      [template.id]
    );

    let gradeSum = 0;
    let gradedCount = 0;

    for (const course of studentCourses) {
      const tasks = await all(
        "SELECT grade, earned_marks, total_marks, weight FROM assessments WHERE course_id = ?",
        [course.id]
      );
      const average = computeCourseAverage(tasks);
      if (average !== null) {
        gradeSum += average;
        gradedCount += 1;
      }
    }

    rows.push({
      courseLabel:
        template.course_code +
        " " +
        (termLabel[template.course_term] || "Winter") +
        " " +
        template.course_year,
      students: enrolled ? Number(enrolled.count) : 0,
      classAverage: gradedCount > 0 ? gradeSum / gradedCount : null,
      completedAssessments: assessmentTotals ? Number(assessmentTotals.completed) || 0 : 0,
      totalAssessments: assessmentTotals ? Number(assessmentTotals.total) || 0 : 0,
      completionPercent:
        assessmentTotals && Number(assessmentTotals.total) > 0
          ? ((Number(assessmentTotals.completed) || 0) / Number(assessmentTotals.total)) * 100
          : null,
      _year: Number(template.course_year),
      _term: termRank[template.course_term] || 0
    });
  }

  rows.sort(function (left, right) {
    if (right._year !== left._year) {
      return right._year - left._year;
    }
    if (right._term !== left._term) {
      return right._term - left._term;
    }
    return left.courseLabel.localeCompare(right.courseLabel);
  });

  return {
    courseInfo: rows.map(function (row) {
      return {
        courseLabel: row.courseLabel,
        students: row.students,
        classAverage: row.classAverage,
        completedAssessments: row.completedAssessments,
        totalAssessments: row.totalAssessments,
        completionPercent: row.completionPercent
      };
    })
  };
}

module.exports = {
  getState,
  replaceState,
  getStats,
  mapTemplateRow
};
