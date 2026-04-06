﻿const adminStateModel = require("../models/adminStateModel");

async function getState(_req, res) {
  try {
    const state = await adminStateModel.getState();
    res.json({
      ok: true,
      templates: state.templates,
      assignments: state.assignments
    });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not load admin state." });
  }
}

async function saveState(req, res) {
  try {
    await adminStateModel.replaceState(req.body || {}, req.auth.userId);
    res.json({ ok: true });
  } catch (error) {
    res.status(400).json({ ok: false, message: error.message || "Could not save admin state." });
  }
}

async function getStats(_req, res) {
  try {
    const stats = await adminStateModel.getStats();
    res.json({ ok: true, courseInfo: stats.courseInfo });
  } catch (error) {
    res.status(500).json({ ok: false, message: "Could not load admin stats." });
  }
}

module.exports = {
  getState,
  saveState,
  getStats
};
