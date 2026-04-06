const { all, run, generateId } = require("../db/db");
const templateModel = require("./templateModel");
const adminAssignmentModel = require("./adminAssignmentModel");
const TEMPLATE_EDIT_PERMISSION_MESSAGE = "You do not have permission to edit this class.";

function normalizeTerm(term) {
  const value = String(term || "").toLowerCase();
  if (value === "winter" || value === "summer" || value === "fall") {
    return value;
  }
  return null;
}

function normalizeTaskType(taskType) {
  const value = String(taskType || "assignment").toLowerCase();
  if (value === "assignment" || value === "lab" || value === "quiz" || value === "exam") {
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

function roundToTwo(value) {
  return Math.round(Number(value) * 100) / 100;
}

function parseCourseCredits(course) {
  const parsedCredits = parseOptionalNumber(course.courseCredits);
  if (parsedCredits === null || parsedCredits <= 0) {
    return 1;
  }
  return parsedCredits;
}

function computeTaskGrade(task) {
  let grade = parseOptionalNumber(task.grade);
  const earnedMark = parseOptionalNumber(task.earnedMark);
  const totalMark = parseOptionalNumber(task.totalMark);

  if (grade === null && earnedMark !== null && totalMark !== null && totalMark > 0) {
    grade = (earnedMark / totalMark) * 100;
  }

  if (grade === null || grade < 0 || grade > 100) {
    return null;
  }

  return roundToTwo(grade);
}

function computeTaskWeight(task) {
  const weight = parseOptionalNumber(task.weight);
  if (weight === null || weight < 0 || weight > 100) {
    return null;
  }
  return roundToTwo(weight);
}

function computeCourseAverage(tasks) {
  let weightedSum = 0;
  let totalWeight = 0;
  let unweightedSum = 0;
  let unweightedCount = 0;

  tasks.forEach(function (task) {
    const grade = parseOptionalNumber(task.calculatedGrade);
    if (grade === null) {
      return;
    }

    const weight = parseOptionalNumber(task.calculatedWeight);
    if (weight !== null) {
      weightedSum += grade * weight;
      totalWeight += weight;
      return;
    }

    unweightedSum += grade;
    unweightedCount += 1;
  });

  if (totalWeight > 0) {
    return roundToTwo(weightedSum / totalWeight);
  }

  if (unweightedCount > 0) {
    return roundToTwo(unweightedSum / unweightedCount);
  }

  return null;
}

function computeCompletionPercent(tasks) {
  const enabledTasks = tasks.filter(function (task) {
    return task.enabled !== false;
  });

  if (enabledTasks.length === 0) {
    return 0;
  }

  let completedCount = 0;
  enabledTasks.forEach(function (task) {
    if (task.completed === true) {
      completedCount += 1;
    }
  });

  return roundToTwo((completedCount / enabledTasks.length) * 100);
}

function buildComputedState(courses, tasks, enabledTemplates) {
  const computedTasks = tasks.map(function (task) {
    return Object.assign({}, task, {
      calculatedGrade: computeTaskGrade(task),
      calculatedWeight: computeTaskWeight(task)
    });
  });

  const tasksByCourseId = new Map();
  computedTasks.forEach(function (task) {
    const courseTasks = tasksByCourseId.get(task.courseId) || [];
    courseTasks.push(task);
    tasksByCourseId.set(task.courseId, courseTasks);
  });

  let weightedCourseAverageSum = 0;
  let totalCreditsWithGrades = 0;
  let completedTaskCount = 0;
  let upcomingTaskCount = 0;
  let trackableTaskCount = 0;

  computedTasks.forEach(function (task) {
    if (task.enabled === false) {
      return;
    }

    trackableTaskCount += 1;
    if (task.completed === true) {
      completedTaskCount += 1;
    } else {
      upcomingTaskCount += 1;
    }
  });

  const computedCourses = courses.map(function (course) {
    const courseTasks = tasksByCourseId.get(course.id) || [];
    const currentAverage = computeCourseAverage(courseTasks);
    const completionPercent = computeCompletionPercent(courseTasks);

    if (currentAverage !== null) {
      const credits = parseCourseCredits(course);
      weightedCourseAverageSum += currentAverage * credits;
      totalCreditsWithGrades += credits;
    }

    return Object.assign({}, course, {
      currentAverage: currentAverage,
      completionPercent: completionPercent
    });
  });

  const overallAverage =
    totalCreditsWithGrades > 0
      ? roundToTwo(weightedCourseAverageSum / totalCreditsWithGrades)
      : null;

  const completionRate =
    trackableTaskCount > 0 ? roundToTwo((completedTaskCount / trackableTaskCount) * 100) : 0;

  return {
    courses: computedCourses,
    tasks: computedTasks,
    enabledTemplates: enabledTemplates,
    summary: {
      currentAverage: overallAverage,
      upcomingCount: upcomingTaskCount,
      completionRate: completionRate
    }
  };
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
    adminAssignmentId: row.admin_assignment_id || null,
    locked: row.locked === 1,
    enabled: row.enabled !== 0,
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
  const taskType = normalizeTaskType(task.taskType);
  const dueAt = Number(task.dueAt);
  const earnedMark = parseOptionalNumber(task.earnedMark);
  const totalMark = parseOptionalNumber(task.totalMark);
  const grade = parseOptionalNumber(task.grade);
  const weight = parseOptionalNumber(task.weight);
  const adminAssignmentId = task.adminAssignmentId ? String(task.adminAssignmentId) : null;

  if (!courseId || !courseIds.has(courseId)) {
    throw new Error("Task references an unknown course.");
  }
  if (!taskTitle || !taskType || !Number.isFinite(dueAt)) {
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
    adminAssignmentId: adminAssignmentId,
    locked: adminAssignmentId ? 1 : task.locked === true ? 1 : 0,
    enabled: task.enabled === false ? 0 : 1,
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

function buildAdminTaskKey(courseId, adminAssignmentId) {
  return String(courseId || "") + "::" + String(adminAssignmentId || "");
}

async function buildAdminTaskBlueprints(normalizedCourses) {
  const templateCourseMap = new Map();
  normalizedCourses.forEach(function (course) {
    if (!course.templateId) {
      return;
    }
    const key = String(course.templateId);
    const list = templateCourseMap.get(key) || [];
    list.push(course);
    templateCourseMap.set(key, list);
  });

  const templateIds = Array.from(templateCourseMap.keys());
  if (templateIds.length === 0) {
    return [];
  }

  const assignments = await adminAssignmentModel.listAssignmentsByTemplateIds(templateIds);
  const blueprints = [];

  assignments.forEach(function (assignment) {
    const targetCourses = templateCourseMap.get(String(assignment.templateId)) || [];
    targetCourses.forEach(function (course) {
      blueprints.push({
        courseId: course.id,
        adminAssignmentId: assignment.id,
        taskTitle: assignment.taskTitle,
        taskType: assignment.taskType,
        dueAt: assignment.dueAt,
        weight: assignment.weight,
        enabled: assignment.enabled === false ? 0 : 1
      });
    });
  });

  return blueprints;
}

function normalizeLockedAdminTasks(
  adminTaskBlueprints,
  incomingLockedTasksByKey,
  existingLockedTasksByKey
) {
  const now = Date.now();
  return adminTaskBlueprints.map(function (blueprint) {
    const key = buildAdminTaskKey(blueprint.courseId, blueprint.adminAssignmentId);
    const incoming = incomingLockedTasksByKey.get(key) || null;
    const existing = existingLockedTasksByKey.get(key) || null;

    const preservedCompletion =
      blueprint.enabled === 1
        ? incoming
          ? incoming.completed
          : existing
            ? existing.completed
            : 0
        : existing
          ? existing.completed
          : incoming
            ? incoming.completed
            : 0;

    return {
      id: existing ? existing.id : incoming ? incoming.id : generateId("task"),
      courseId: blueprint.courseId,
      taskTitle: blueprint.taskTitle,
      taskType: blueprint.taskType,
      dueAt: blueprint.dueAt,
      earnedMark: existing ? existing.earnedMark : null,
      totalMark: existing ? existing.totalMark : null,
      grade: existing ? existing.grade : null,
      weight: blueprint.weight,
      adminAssignmentId: blueprint.adminAssignmentId,
      locked: 1,
      enabled: blueprint.enabled,
      completed: preservedCompletion,
      createdAt: existing ? existing.createdAt : incoming ? incoming.createdAt : now,
      updatedAt: now
    };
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

  return buildComputedState(courses.map(mapCourseRow), tasks.map(mapTaskRow), enabledTemplates);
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
  const normalizedInputTasks = inputTasks.map(function (task) {
    return validateTask(task, courseIds);
  });

  const customTasks = [];
  const incomingLockedTasksByKey = new Map();
  normalizedInputTasks.forEach(function (task) {
    if (task.adminAssignmentId) {
      incomingLockedTasksByKey.set(
        buildAdminTaskKey(task.courseId, task.adminAssignmentId),
        task
      );
      return;
    }

    customTasks.push(
      Object.assign({}, task, {
        adminAssignmentId: null,
        locked: 0,
        enabled: 1
      })
    );
  });

  const existingLockedRows = await all(
    "SELECT * FROM assessments WHERE student_id = ? AND admin_assignment_id IS NOT NULL",
    [userId]
  );
  const existingLockedTasksByKey = new Map(
    existingLockedRows.map(function (row) {
      const mapped = mapTaskRow(row);
      return [buildAdminTaskKey(mapped.courseId, mapped.adminAssignmentId), mapped];
    })
  );

  const adminTaskBlueprints = await buildAdminTaskBlueprints(normalizedCourses);
  const normalizedLockedTasks = normalizeLockedAdminTasks(
    adminTaskBlueprints,
    incomingLockedTasksByKey,
    existingLockedTasksByKey
  );
  const normalizedTasks = customTasks.concat(normalizedLockedTasks);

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
        "INSERT INTO assessments (id, student_id, course_id, title, task_type, due_at, earned_marks, total_marks, grade, weight, completed, admin_assignment_id, locked, enabled, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
          task.adminAssignmentId,
          task.locked,
          task.enabled,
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
