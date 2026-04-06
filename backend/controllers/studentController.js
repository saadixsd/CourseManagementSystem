const PDFDocument = require("pdfkit");
const studentStateModel = require("../models/studentStateModel");
const templateModel = require("../models/templateModel");
const transcriptModel = require("../models/transcriptModel");

function buildTranscriptFileBaseName() {
  const now = new Date();
  const year = String(now.getFullYear());
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return "unofficial-transcript-" + year + "-" + month + "-" + day;
}

function ensurePageSpace(doc, minimumSpace) {
  if (doc.y + minimumSpace > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }
}

function writeSummaryLine(doc, label, value) {
  doc.font("Helvetica-Bold").text(label + ": ", { continued: true });
  doc.font("Helvetica").text(value);
}

function writeTranscriptPdf(doc, transcript) {
  doc.fontSize(18).font("Helvetica-Bold").text("Unofficial Transcript");
  doc.moveDown(0.6);
  doc.fontSize(10).font("Helvetica").text("Generated: " + new Date(transcript.generatedAt).toLocaleString());
  doc.moveDown(0.8);

  doc.fontSize(12).font("Helvetica-Bold").text("Student Information");
  doc.moveDown(0.3);
  writeSummaryLine(doc, "Name", transcript.student.fullName);
  writeSummaryLine(doc, "Email", transcript.student.email);
  doc.moveDown(0.8);

  doc.fontSize(12).font("Helvetica-Bold").text("Academic Summary");
  doc.moveDown(0.3);
  writeSummaryLine(doc, "Total Courses", String(transcript.summary.totalCourses));
  writeSummaryLine(doc, "Completed Courses", String(transcript.summary.completedCourses));
  writeSummaryLine(
    doc,
    "Credits Attempted",
    transcriptModel.formatNumber(transcript.summary.creditsAttempted)
  );
  writeSummaryLine(
    doc,
    "Credits Completed",
    transcriptModel.formatNumber(transcript.summary.creditsCompleted)
  );
  writeSummaryLine(
    doc,
    "Cumulative Average (%)",
    transcriptModel.formatNumber(transcript.summary.cumulativeAverage)
  );
  writeSummaryLine(
    doc,
    "Estimated GPA (4.3)",
    transcriptModel.formatNumber(transcript.summary.cumulativeGpa)
  );
  doc.moveDown(0.9);

  doc.fontSize(12).font("Helvetica-Bold").text("Course Results");
  doc.moveDown(0.4);

  if (transcript.courses.length === 0) {
    doc.fontSize(10).font("Helvetica").text("No courses found.");
    return;
  }

  transcript.courses.forEach(function (course, index) {
    ensurePageSpace(doc, 80);
    doc.fontSize(10).font("Helvetica-Bold").text(
      String(index + 1) +
        ". " +
        course.courseCode +
        " " +
        course.termLabel +
        " " +
        course.year +
        " - " +
        course.courseName
    );
    doc.fontSize(9).font("Helvetica").text("Instructor: " + course.instructorName);
    doc.text(
      "Credits: " +
        transcriptModel.formatNumber(course.credits) +
        " | Status: " +
        course.status
    );
    doc.text(
      "Average: " +
        transcriptModel.formatNumber(course.courseAverage) +
        "% | Letter Grade: " +
        course.letterGrade +
        " | GPA: " +
        transcriptModel.formatNumber(course.gpa)
    );
    doc.text(
      "Assessments: " +
        String(course.completedAssessments) +
        "/" +
        String(course.assessmentsCount) +
        " completed"
    );
    doc.moveDown(0.5);
  });
}

async function getState(req, res) {
  try {
    const state = await studentStateModel.getStateForUser(req.auth.userId);
    res.json({
      ok: true,
      courses: state.courses,
      tasks: state.tasks,
      enabledTemplates: state.enabledTemplates,
      summary: state.summary
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not load student state." });
  }
}

async function saveState(req, res) {
  try {
    await studentStateModel.replaceStateForUser(req.auth.userId, req.body || {}, {
      actorRole: req.auth.role
    });
    const state = await studentStateModel.getStateForUser(req.auth.userId);
    res.json({
      ok: true,
      courses: state.courses,
      tasks: state.tasks,
      enabledTemplates: state.enabledTemplates,
      summary: state.summary
    });
  } catch (error) {
    res.status(400).json({ ok: false, message: error.message || "Could not save student state." });
  }
}

async function getTemplates(_req, res) {
  try {
    const templates = await templateModel.listEnabledTemplates();
    res.json({ ok: true, templates });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not load enabled templates." });
  }
}

async function getTranscript(req, res) {
  try {
    const transcript = await transcriptModel.buildTranscript(req.auth.userId);
    res.json({ ok: true, transcript });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not load transcript." });
  }
}

async function downloadTranscriptCsv(req, res) {
  try {
    const transcript = await transcriptModel.buildTranscript(req.auth.userId);
    const csv = transcriptModel.buildTranscriptCsv(transcript);
    const filename = buildTranscriptFileBaseName() + ".csv";

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", "attachment; filename=\"" + filename + "\"");
    res.send(csv);
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not download transcript CSV." });
  }
}

async function downloadTranscriptPdf(req, res) {
  try {
    const transcript = await transcriptModel.buildTranscript(req.auth.userId);
    const filename = buildTranscriptFileBaseName() + ".pdf";

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", "attachment; filename=\"" + filename + "\"");

    const doc = new PDFDocument({
      margin: 46,
      size: "A4"
    });

    doc.pipe(res);
    writeTranscriptPdf(doc, transcript);
    doc.end();
  } catch (error) {
    if (res.headersSent) {
      return;
    }
    res.status(500).json({ ok: false, message: "Could not download transcript PDF." });
  }
}

async function uploadFile(req, res) {
  try {
    if (!req.file) {
      res.status(400).json({ ok: false, message: "No file uploaded." });
      return;
    }

    res.status(201).json({
      ok: true,
      file: {
        fieldName: req.file.fieldname,
        originalName: req.file.originalname,
        storedName: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        url: "/uploads/" + req.file.filename
      }
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not upload file." });
  }
}

module.exports = {
  getState,
  saveState,
  getTemplates,
  getTranscript,
  downloadTranscriptCsv,
  downloadTranscriptPdf,
  uploadFile
};
