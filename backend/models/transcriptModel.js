const { all } = require("../db/db");
const userModel = require("./userModel");

const TERM_LABELS = {
  winter: "Winter",
  summer: "Summer",
  fall: "Fall"
};

const TERM_RANK = {
  winter: 1,
  summer: 2,
  fall: 3
};

function parseOptionalNumber(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function computeTaskGrade(taskRow) {
  let grade = parseOptionalNumber(taskRow.grade);
  const earned = parseOptionalNumber(taskRow.earned_marks);
  const total = parseOptionalNumber(taskRow.total_marks);

  if (grade === null && earned !== null && total !== null && total > 0) {
    grade = (earned / total) * 100;
  }

  if (grade === null || grade < 0 || grade > 100) {
    return null;
  }

  return grade;
}

function computeCourseAverage(taskRows) {
  let weightedSum = 0;
  let totalWeight = 0;
  let unweightedSum = 0;
  let unweightedCount = 0;

  for (const task of taskRows) {
    const grade = computeTaskGrade(task);
    if (grade === null) {
      continue;
    }

    const weight = parseOptionalNumber(task.weight);
    if (weight !== null && weight >= 0 && weight <= 100) {
      weightedSum += grade * weight;
      totalWeight += weight;
      continue;
    }

    unweightedSum += grade;
    unweightedCount += 1;
  }

  if (totalWeight > 0) {
    return weightedSum / totalWeight;
  }

  if (unweightedCount > 0) {
    return unweightedSum / unweightedCount;
  }

  return null;
}

function toLetterGrade(grade) {
  if (grade === null || grade === undefined) {
    return "N/A";
  }
  if (grade >= 90) {
    return "A+";
  }
  if (grade >= 85) {
    return "A";
  }
  if (grade >= 80) {
    return "A-";
  }
  if (grade >= 77) {
    return "B+";
  }
  if (grade >= 73) {
    return "B";
  }
  if (grade >= 70) {
    return "B-";
  }
  if (grade >= 67) {
    return "C+";
  }
  if (grade >= 63) {
    return "C";
  }
  if (grade >= 60) {
    return "C-";
  }
  if (grade >= 57) {
    return "D+";
  }
  if (grade >= 53) {
    return "D";
  }
  if (grade >= 50) {
    return "D-";
  }
  return "F";
}

function toFourPointGpa(grade) {
  if (grade === null || grade === undefined) {
    return null;
  }
  if (grade >= 90) {
    return 4.3;
  }
  if (grade >= 85) {
    return 4.0;
  }
  if (grade >= 80) {
    return 3.7;
  }
  if (grade >= 77) {
    return 3.3;
  }
  if (grade >= 73) {
    return 3.0;
  }
  if (grade >= 70) {
    return 2.7;
  }
  if (grade >= 67) {
    return 2.3;
  }
  if (grade >= 63) {
    return 2.0;
  }
  if (grade >= 60) {
    return 1.7;
  }
  if (grade >= 57) {
    return 1.3;
  }
  if (grade >= 53) {
    return 1.0;
  }
  if (grade >= 50) {
    return 0.7;
  }
  return 0.0;
}

function toFixedNumber(value) {
  return Math.round(Number(value) * 100) / 100;
}

function formatNumber(value) {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) {
    return "N/A";
  }
  return toFixedNumber(value).toFixed(2);
}

function escapeCsvValue(value) {
  const text = String(value === null || value === undefined ? "" : value);
  if (text.indexOf(",") === -1 && text.indexOf("\"") === -1 && text.indexOf("\n") === -1) {
    return text;
  }
  return "\"" + text.replace(/"/g, "\"\"") + "\"";
}

function formatGeneratedDate(timestamp) {
  const date = new Date(Number(timestamp));
  if (Number.isNaN(date.getTime())) {
    return "";
  }
  return date.toISOString();
}

function compareCoursesByRecentTerm(left, right) {
  const yearDiff = Number(right.year) - Number(left.year);
  if (yearDiff !== 0) {
    return yearDiff;
  }

  const leftTerm = TERM_RANK[left.term] || 0;
  const rightTerm = TERM_RANK[right.term] || 0;
  if (rightTerm !== leftTerm) {
    return rightTerm - leftTerm;
  }

  return String(left.courseCode).localeCompare(String(right.courseCode));
}

async function buildTranscript(userId) {
  const userRow = await userModel.findById(userId);
  if (!userRow) {
    throw new Error("Student account not found.");
  }

  const courseRows = await all(
    "SELECT id, course_code, course_name, instructor_name, course_term, course_year, course_credits, completed, created_at FROM student_courses WHERE student_id = ?",
    [userId]
  );
  const assessmentRows = await all(
    "SELECT id, course_id, completed, grade, earned_marks, total_marks, weight FROM assessments WHERE student_id = ?",
    [userId]
  );

  const tasksByCourseId = new Map();
  for (const assessment of assessmentRows) {
    const key = assessment.course_id;
    if (!tasksByCourseId.has(key)) {
      tasksByCourseId.set(key, []);
    }
    tasksByCourseId.get(key).push(assessment);
  }

  let gradedCredits = 0;
  let weightedAverageSum = 0;
  let gpaCredits = 0;
  let weightedGpaSum = 0;
  let creditsAttempted = 0;
  let creditsCompleted = 0;

  const courses = courseRows.map(function (courseRow) {
    const courseTasks = tasksByCourseId.get(courseRow.id) || [];
    const courseAverage = computeCourseAverage(courseTasks);
    const credits = Math.max(0, parseOptionalNumber(courseRow.course_credits) || 0);
    const completedAssessments = courseTasks.filter(function (taskRow) {
      return Number(taskRow.completed) === 1;
    }).length;
    const gpa = toFourPointGpa(courseAverage);

    creditsAttempted += credits;
    if (Number(courseRow.completed) === 1) {
      creditsCompleted += credits;
    }

    if (courseAverage !== null && credits > 0) {
      gradedCredits += credits;
      weightedAverageSum += courseAverage * credits;
    }

    if (gpa !== null && credits > 0) {
      gpaCredits += credits;
      weightedGpaSum += gpa * credits;
    }

    return {
      id: courseRow.id,
      courseCode: courseRow.course_code,
      courseName: courseRow.course_name,
      instructorName: courseRow.instructor_name,
      term: courseRow.course_term,
      termLabel: TERM_LABELS[courseRow.course_term] || "Winter",
      year: Number(courseRow.course_year),
      credits: credits,
      completed: Number(courseRow.completed) === 1,
      status: Number(courseRow.completed) === 1 ? "Completed" : "In Progress",
      courseAverage: courseAverage === null ? null : toFixedNumber(courseAverage),
      letterGrade: toLetterGrade(courseAverage),
      gpa: gpa === null ? null : toFixedNumber(gpa),
      assessmentsCount: courseTasks.length,
      completedAssessments: completedAssessments,
      createdAt: Number(courseRow.created_at)
    };
  });

  courses.sort(compareCoursesByRecentTerm);

  const generatedAt = Date.now();
  const cumulativeAverage =
    gradedCredits > 0 ? toFixedNumber(weightedAverageSum / gradedCredits) : null;
  const cumulativeGpa = gpaCredits > 0 ? toFixedNumber(weightedGpaSum / gpaCredits) : null;

  return {
    generatedAt: generatedAt,
    student: {
      id: userRow.id,
      fullName: userRow.full_name,
      email: userRow.email
    },
    summary: {
      totalCourses: courses.length,
      completedCourses: courses.filter(function (course) {
        return course.completed;
      }).length,
      creditsAttempted: toFixedNumber(creditsAttempted),
      creditsCompleted: toFixedNumber(creditsCompleted),
      cumulativeAverage: cumulativeAverage,
      cumulativeGpa: cumulativeGpa
    },
    courses: courses
  };
}

function buildTranscriptCsv(transcript) {
  const lines = [];

  lines.push("Unofficial Transcript");
  lines.push(
    "Generated At," + escapeCsvValue(formatGeneratedDate(transcript.generatedAt))
  );
  lines.push("Student Name," + escapeCsvValue(transcript.student.fullName));
  lines.push("Student Email," + escapeCsvValue(transcript.student.email));
  lines.push(
    "Total Courses," + escapeCsvValue(transcript.summary.totalCourses)
  );
  lines.push(
    "Completed Courses," + escapeCsvValue(transcript.summary.completedCourses)
  );
  lines.push(
    "Credits Attempted," + escapeCsvValue(formatNumber(transcript.summary.creditsAttempted))
  );
  lines.push(
    "Credits Completed," + escapeCsvValue(formatNumber(transcript.summary.creditsCompleted))
  );
  lines.push(
    "Cumulative Average (%)," +
      escapeCsvValue(formatNumber(transcript.summary.cumulativeAverage))
  );
  lines.push(
    "Estimated GPA (4.3)," + escapeCsvValue(formatNumber(transcript.summary.cumulativeGpa))
  );
  lines.push("");

  lines.push(
    [
      "Course Code",
      "Course Name",
      "Term",
      "Year",
      "Instructor",
      "Credits",
      "Status",
      "Average (%)",
      "Letter Grade",
      "GPA (4.3)",
      "Assessments Completed",
      "Assessments Total"
    ].join(",")
  );

  transcript.courses.forEach(function (course) {
    lines.push(
      [
        escapeCsvValue(course.courseCode),
        escapeCsvValue(course.courseName),
        escapeCsvValue(course.termLabel),
        escapeCsvValue(course.year),
        escapeCsvValue(course.instructorName),
        escapeCsvValue(formatNumber(course.credits)),
        escapeCsvValue(course.status),
        escapeCsvValue(formatNumber(course.courseAverage)),
        escapeCsvValue(course.letterGrade),
        escapeCsvValue(formatNumber(course.gpa)),
        escapeCsvValue(course.completedAssessments),
        escapeCsvValue(course.assessmentsCount)
      ].join(",")
    );
  });

  return lines.join("\n");
}

module.exports = {
  buildTranscript,
  buildTranscriptCsv,
  formatNumber
};
