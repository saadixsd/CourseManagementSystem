const { all, run, generateId } = require("../db/db");
const templateModel = require("./templateModel");
const TEMPLATE_EDIT_PERMISSION_MESSAGE = "You do not have permission to edit this class.";

function normalizeTerm(term) {
  const value = String(term || "").toLowerCase();
  if (value === "winter" || value === "summer" || value === "fall") {
    return value;
  }
  return null;
}

function parseOptionalNumber(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function mapCourseRow(row) {
  return {
    id: row.id,
    templateId: row.template_id || null,
    courseCode: row.course_code,
    courseName: row.course_name,
    instructorName: row.instructor_name,
    courseTerm: row.course_term,
    courseYear: Number(row.course_year),
    courseCredits: Number(row.course_credits),
    completed: row.completed === 1,
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function mapTaskRow(row) {
  return {
    id: row.id,
    courseId: row.course_id,
    courseCode: row.course_code || "",
    taskType: row.task_type || "assignment",
    taskTitle: row.title,
    dueAt: Number(row.due_at),
    completed: row.completed === 1,
    earnedMark: row.earned_marks === null || row.earned_marks === undefined ? null : Number(row.earned_marks),
    totalMark: row.total_marks === null || row.total_marks === undefined ? null : Number(row.total_marks),
    grade: row.grade === null || row.grade === undefined ? null : Number(row.grade),
    weight: row.weight === null || row.weight === undefined ? null : Number(row.weight),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at)
  };
}

function validateCourse(course) {
  const id = String(course.id || generateId("course"));
  const courseCode = String(course.courseCode || "").trim();
  const courseName = String(course.courseName || "").trim();
  const instructorName = String(course.instructorName || "").trim();
  const courseTerm = normalizeTerm(course.courseTerm);
  const courseYear = Number(course.courseYear);
  const courseCredits = Number(course.courseCredits);

  if (!courseCode || !courseName || !instructorName || !courseTerm) {
    throw new Error("Invalid course fields.");
  }
  if (!Number.isFinite(courseYear) || courseYear < 2000 || courseYear > 2100) {
    throw new Error("Invalid course year.");
  }
  if (!Number.isFinite(courseCredits) || courseCredits <= 0) {
    throw new Error("Invalid course credits.");
  }

  return {
    id,
    templateId: course.templateId ? String(course.templateId) : null,
    courseCode,
    courseName,
    instructorName,
    courseTerm,
    courseYear,
    courseCredits,
    completed: course.completed === true ? 1 : 0,
    createdAt: Number(course.createdAt) || Date.now(),
    updatedAt: Number(course.updatedAt) || Date.now()
  };
}

function validateTask(task, courseIds) {
  const id = String(task.id || generateId("task"));
  const courseId = String(task.courseId || "");
  const taskTitle = String(task.taskTitle || "").trim();
  const taskType = String(task.taskType || "assignment").toLowerCase();
  const dueAt = Number(task.dueAt);
  const earnedMark = parseOptionalNumber(task.earnedMark);
  const totalMark = parseOptionalNumber(task.totalMark);
  const grade = parseOptionalNumber(task.grade);
  const weight = parseOptionalNumber(task.weight);

  if (!courseId || !courseIds.has(courseId)) {
    throw new Error("Task references an unknown course.");
  }
  if (!taskTitle || !Number.isFinite(dueAt)) {
    throw new Error("Invalid task fields.");
  }
  if ((earnedMark === null) !== (totalMark === null)) {
    throw new Error("Earned and total marks must be entered together.");
  }
  if (earnedMark !== null && totalMark !== null && earnedMark > totalMark) {
    throw new Error("Earned marks cannot exceed total marks.");
  }
  if (grade !== null && (grade < 0 || grade > 100)) {
    throw new Error("Task grade must be between 0 and 100.");
  }
  if (weight !== null && (weight < 0 || weight > 100)) {
    throw new Error("Task weight must be between 0 and 100.");
  }

  return {
    id,
    courseId,
    taskTitle,
    taskType,
    dueAt,
    earnedMark,
    totalMark,
    grade,
    weight,
    completed: task.completed === true ? 1 : 0,
    createdAt: Number(task.createdAt) || Date.now(),
    updatedAt: Number(task.updatedAt) || Date.now()
  };
}

function normalizeText(value) {
  return String(value || "").trim();
}

function courseMatchesTemplateFields(course, template) {
  if (!course || !template) {
    return false;
  }

  return (
    String(template.id || "") === String(course.templateId || "") &&
    normalizeText(template.courseCode) === normalizeText(course.courseCode) &&
    normalizeText(template.courseName) === normalizeText(course.courseName) &&
    normalizeText(template.instructorName) === normalizeText(course.instructorName) &&
    normalizeTerm(template.courseTerm) === normalizeTerm(course.courseTerm) &&
    Number(template.courseYear) === Number(course.courseYear) &&
    Number(template.courseCredits) === Number(course.courseCredits)
  );
}

function templateCourseFieldsUnchanged(nextCourse, existingCourse) {
  if (!nextCourse || !existingCourse) {
    return false;
  }

  return (
    String(existingCourse.templateId || "") === String(nextCourse.templateId || "") &&
    normalizeText(existingCourse.courseCode) === normalizeText(nextCourse.courseCode) &&
    normalizeText(existingCourse.courseName) === normalizeText(nextCourse.courseName) &&
    normalizeText(existingCourse.instructorName) === normalizeText(nextCourse.instructorName) &&
    normalizeTerm(existingCourse.courseTerm) === normalizeTerm(nextCourse.courseTerm) &&
    Number(existingCourse.courseYear) === Number(nextCourse.courseYear) &&
    Number(existingCourse.courseCredits) === Number(nextCourse.courseCredits)
  );
}

async function enforceTemplateCoursePermissions(userId, normalizedCourses) {
  const existingCourseRows = await all("SELECT * FROM student_courses WHERE student_id = ?", [userId]);
  const existingCoursesById = new Map(
    existingCourseRows.map(function (row) {
      const course = mapCourseRow(row);
      return [course.id, course];
    })
  );

  const templates = await templateModel.listAllTemplates();
  const templatesById = new Map(
    templates.map(function (template) {
      return [String(template.id), template];
    })
  );

  normalizedCourses.forEach(function (course) {
    if (!course.templateId) {
      return;
    }

    const existingCourse = existingCoursesById.get(course.id);
    if (existingCourse) {
      if (!existingCourse.templateId || !templateCourseFieldsUnchanged(course, existingCourse)) {
        throw new Error(TEMPLATE_EDIT_PERMISSION_MESSAGE);
      }
      return;
    }

    const template = templatesById.get(String(course.templateId));
    if (!template || !courseMatchesTemplateFields(course, template)) {
      throw new Error(TEMPLATE_EDIT_PERMISSION_MESSAGE);
    }
  });
}

async function getStateForUser(userId) {
  const courses = await all(
    "SELECT * FROM student_courses WHERE student_id = ? ORDER BY course_year DESC, course_term DESC, created_at DESC",
    [userId]
  );

  const tasks = await all(
    "SELECT a.*, c.course_code FROM assessments a JOIN student_courses c ON c.id = a.course_id WHERE a.student_id = ? ORDER BY a.due_at ASC, a.created_at ASC",
    [userId]
  );

  const enabledTemplates = await templateModel.listEnabledTemplates();

  return {
    courses: courses.map(mapCourseRow),
    tasks: tasks.map(mapTaskRow),
    enabledTemplates
  };
}

async function replaceStateForUser(userId, payload, options) {
  const inputCourses = Array.isArray(payload && payload.courses) ? payload.courses : null;
  const inputTasks = Array.isArray(payload && payload.tasks) ? payload.tasks : null;
  const actorRole = options && options.actorRole ? String(options.actorRole) : "student";

  if (!inputCourses || !inputTasks) {
    throw new Error("Courses and tasks arrays are required.");
  }

  const normalizedCourses = inputCourses.map(validateCourse);
  if (actorRole === "student") {
    await enforceTemplateCoursePermissions(userId, normalizedCourses);
  }

  const courseIds = new Set(normalizedCourses.map(function (course) {
    return course.id;
  }));
  const normalizedTasks = inputTasks.map(function (task) {
    return validateTask(task, courseIds);
  });

  await run("BEGIN TRANSACTION");
  try {
    await run("DELETE FROM assessments WHERE student_id = ?", [userId]);
    await run("DELETE FROM student_courses WHERE student_id = ?", [userId]);

    for (const course of normalizedCourses) {
      await run(
        "INSERT INTO student_courses (id, student_id, template_id, course_code, course_name, instructor_name, course_term, course_year, course_credits, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          course.id,
          userId,
          course.templateId,
          course.courseCode,
          course.courseName,
          course.instructorName,
          course.courseTerm,
          course.courseYear,
          course.courseCredits,
          course.completed,
          course.createdAt,
          course.updatedAt
        ]
      );
    }

    for (const task of normalizedTasks) {
      await run(
        "INSERT INTO assessments (id, student_id, course_id, title, task_type, due_at, earned_marks, total_marks, grade, weight, completed, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [
          task.id,
          userId,
          task.courseId,
          task.taskTitle,
          task.taskType,
          task.dueAt,
          task.earnedMark,
          task.totalMark,
          task.grade,
          task.weight,
          task.completed,
          task.createdAt,
          task.updatedAt
        ]
      );
    }

    await run("COMMIT");
  } catch (error) {
    await run("ROLLBACK");
    throw error;
  }
}

module.exports = {
  getStateForUser,
  replaceStateForUser
};
