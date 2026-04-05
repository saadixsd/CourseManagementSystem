(async function () {
  // Admin dashboard page logic (course templates, filters, stats, and modals).
  var currentUser = await window.SCCApp.getCurrentUser();

  if (!currentUser || currentUser.role !== "admin") {
    return;
  }

  var adminCoursesGrid = document.getElementById("adminCoursesGrid");
  var adminCourseFilterButton = document.getElementById("adminCourseFilterButton");
  var adminCourseFilterMenu = document.getElementById("adminCourseFilterMenu");
  var openAdminCourseModalButton = document.getElementById("openAdminCourseModal");
  var adminCourseModal = document.getElementById("adminCourseModal");
  var adminCourseModalTitle = document.getElementById("adminCourseModalTitle");
  var closeAdminCourseModalButton = document.getElementById("closeAdminCourseModal");
  var adminCourseForm = document.getElementById("adminCourseForm");
  var adminCourseSubmitButton = adminCourseForm ? adminCourseForm.querySelector("button[type='submit']") : null;
  var adminCourseFormMessage = document.getElementById("adminCourseFormMessage");
  var deleteAdminCourseModal = document.getElementById("deleteAdminCourseModal");
  var closeDeleteAdminCourseModalButton = document.getElementById("closeDeleteAdminCourseModal");
  var cancelDeleteAdminCourseButton = document.getElementById("cancelDeleteAdminCourse");
  var confirmDeleteAdminCourseButton = document.getElementById("confirmDeleteAdminCourse");
  var deleteAdminCourseText = document.getElementById("deleteAdminCourseText");
  var adminEnabledCount = document.getElementById("adminEnabledCount");
  var adminDisabledCount = document.getElementById("adminDisabledCount");
  var adminCourseInfoList = document.getElementById("adminCourseInfoList");

  if (
    !adminCoursesGrid ||
    !adminCourseFilterButton ||
    !adminCourseFilterMenu ||
    !openAdminCourseModalButton ||
    !adminCourseModal ||
    !adminCourseModalTitle ||
    !closeAdminCourseModalButton ||
    !adminCourseForm ||
    !adminCourseSubmitButton ||
    !adminCourseFormMessage ||
    !deleteAdminCourseModal ||
    !closeDeleteAdminCourseModalButton ||
    !cancelDeleteAdminCourseButton ||
    !confirmDeleteAdminCourseButton ||
    !deleteAdminCourseText ||
    !adminEnabledCount ||
    !adminDisabledCount ||
    !adminCourseInfoList
  ) {
    return;
  }

  var termOrder = {
    winter: 1,
    summer: 2,
    fall: 3
  };

  var adminCourses = [];
  var currentFilter = "enabled";
  var courseIdPendingDelete = null;
  var courseIdPendingEdit = null;
  var courseModalMode = "create";
  var stateHydrated = false;
  var persistQueued = false;

  function saveAdminCourses() {
    if (!stateHydrated || persistQueued) {
      return;
    }

    persistQueued = true;
    setTimeout(function () {
      persistQueued = false;
      window.SCCApp
        .saveAdminState({
          templates: adminCourses
        })
        .catch(function (error) {
          console.error("Could not save admin state:", error);
        });
    }, 0);
  }

  function formatPercentage(value) {
    var rounded = Math.round(value * 100) / 100;
    return rounded.toFixed(2).replace(/\.?0+$/, "");
  }

  function parseNumberOrNull(rawValue) {
    if (rawValue === null || rawValue === undefined) {
      return null;
    }

    var trimmedValue = String(rawValue).trim();
    if (!trimmedValue) {
      return null;
    }

    var parsedValue = Number(trimmedValue);
    if (Number.isNaN(parsedValue)) {
      return null;
    }

    return parsedValue;
  }

  function normalizeText(value) {
    return String(value || "").trim().toLowerCase();
  }

  function courseMatchesTemplate(course, template) {
    if (!course || !template) {
      return false;
    }

    if (course.templateId && template.id && course.templateId === template.id) {
      return true;
    }

    var sameCode = normalizeText(course.courseCode) === normalizeText(template.courseCode);
    if (!sameCode) {
      return false;
    }

    var courseTerm = normalizeText(course.courseTerm);
    var templateTerm = normalizeText(template.courseTerm);
    var courseYear = Number(course.courseYear);
    var templateYear = Number(template.courseYear);

    if (courseTerm && templateTerm && courseYear && templateYear) {
      return courseTerm === templateTerm && courseYear === templateYear;
    }

    var sameName = normalizeText(course.courseName) === normalizeText(template.courseName);
    if (sameName) {
      return true;
    }

    // Fallback for legacy data that only stores course code.
    return true;
  }

  function getTaskGradeData(task) {
    var grade = parseNumberOrNull(task.grade);
    if (grade === null) {
      var earned = parseNumberOrNull(task.earnedMark);
      if (earned === null) {
        earned = parseNumberOrNull(task.earnedMarks);
      }

      var total = parseNumberOrNull(task.totalMark);
      if (total === null) {
        total = parseNumberOrNull(task.totalMarks);
      }

      if (earned !== null && total !== null && total > 0) {
        grade = (earned / total) * 100;
      }
    }

    if (grade === null || grade < 0 || grade > 100) {
      return null;
    }

    var weight = parseNumberOrNull(task.weight);
    if (weight === null) {
      weight = parseNumberOrNull(task.taskWeight);
    }

    if (weight !== null && (weight < 0 || weight > 100)) {
      weight = null;
    }

    return {
      grade: grade,
      weight: weight
    };
  }

  function getCourseCurrentGradeForStudent(course, tasks) {
    if (!course || !Array.isArray(tasks)) {
      return null;
    }

    var weightedSum = 0;
    var totalWeight = 0;
    var unweightedSum = 0;
    var unweightedCount = 0;

    for (var i = 0; i < tasks.length; i += 1) {
      var task = tasks[i];
      var belongsToCourse = false;

      if (task.courseId) {
        belongsToCourse = task.courseId === course.id;
      } else {
        belongsToCourse = normalizeText(task.courseCode) === normalizeText(course.courseCode);
      }

      if (!belongsToCourse) {
        continue;
      }

      var taskGradeData = getTaskGradeData(task);
      if (!taskGradeData) {
        continue;
      }

      if (taskGradeData.weight === null) {
        unweightedSum += taskGradeData.grade;
        unweightedCount += 1;
      } else {
        weightedSum += taskGradeData.grade * taskGradeData.weight;
        totalWeight += taskGradeData.weight;
      }
    }

    if (totalWeight > 0) {
      return weightedSum / totalWeight;
    }

    if (unweightedCount > 0) {
      return unweightedSum / unweightedCount;
    }

    return null;
  }

  function courseTermLabel(term) {
    if (term === "fall") {
      return "Fall";
    }
    if (term === "summer") {
      return "Summer";
    }
    return "Winter";
  }

  function compareCoursesByMostRecent(firstCourse, secondCourse) {
    var yearDifference = Number(secondCourse.courseYear) - Number(firstCourse.courseYear);
    if (yearDifference !== 0) {
      return yearDifference;
    }

    var secondTermRank = termOrder[secondCourse.courseTerm] || 0;
    var firstTermRank = termOrder[firstCourse.courseTerm] || 0;
    var termDifference = secondTermRank - firstTermRank;
    if (termDifference !== 0) {
      return termDifference;
    }

    return Number(secondCourse.createdAt) - Number(firstCourse.createdAt);
  }

  function updateBodyModalState() {
    var hasOpenModal = !adminCourseModal.hidden || !deleteAdminCourseModal.hidden;
    if (hasOpenModal) {
      document.body.classList.add("modal-open");
      return;
    }
    document.body.classList.remove("modal-open");
  }

  function getFilterLabel(filterValue) {
    if (filterValue === "disabled") {
      return "Disabled";
    }
    if (filterValue === "all") {
      return "All";
    }
    return "Enabled";
  }

  // Filter logic for admin course cards (Enabled / All / Disabled).
  function courseMatchesFilter(course) {
    if (currentFilter === "all") {
      return true;
    }
    if (currentFilter === "disabled") {
      return course.enabled === false;
    }
    return course.enabled !== false;
  }

  function showCourseFormMessage(message) {
    adminCourseFormMessage.hidden = false;
    adminCourseFormMessage.textContent = message;
  }

  function hideCourseFormMessage() {
    adminCourseFormMessage.hidden = true;
    adminCourseFormMessage.textContent = "";
  }

  function openCourseFilterMenu() {
    adminCourseFilterMenu.hidden = false;
    adminCourseFilterButton.setAttribute("aria-expanded", "true");
  }

  function closeCourseFilterMenu() {
    adminCourseFilterMenu.hidden = true;
    adminCourseFilterButton.setAttribute("aria-expanded", "false");
  }

  // Update active admin filter and re-render visible courses.
  function setCourseFilter(nextFilter) {
    if (nextFilter !== "enabled" && nextFilter !== "all" && nextFilter !== "disabled") {
      return;
    }

    currentFilter = nextFilter;
    adminCourseFilterButton.textContent = getFilterLabel(nextFilter);
    closeCourseFilterMenu();
    renderAdminCourses();
  }

  function setCourseModalCreateMode() {
    courseModalMode = "create";
    courseIdPendingEdit = null;
    adminCourseModalTitle.textContent = "Create Course";
    adminCourseSubmitButton.textContent = "Create";
  }

  function setCourseModalEditMode(courseId) {
    courseModalMode = "edit";
    courseIdPendingEdit = courseId;
    adminCourseModalTitle.textContent = "Edit Course";
    adminCourseSubmitButton.textContent = "Save";
  }

  function openCourseModal() {
    adminCourseModal.hidden = false;
    adminCourseForm.reset();
    setCourseModalCreateMode();
    adminCourseForm.courseEnabled.value = "enabled";
    hideCourseFormMessage();
    updateBodyModalState();

    if (adminCourseForm.courseCode) {
      adminCourseForm.courseCode.focus();
    }
  }

  function closeCourseModal() {
    adminCourseModal.hidden = true;
    adminCourseForm.reset();
    setCourseModalCreateMode();
    hideCourseFormMessage();
    updateBodyModalState();
  }

  function openEditCourseModal(course) {
    if (!course) {
      return;
    }

    adminCourseModal.hidden = false;
    adminCourseForm.reset();
    setCourseModalEditMode(course.id);

    adminCourseForm.courseCode.value = course.courseCode || "";
    adminCourseForm.courseName.value = course.courseName || "";
    adminCourseForm.courseInstructor.value = course.instructorName || "";
    adminCourseForm.courseTerm.value = course.courseTerm || "winter";
    adminCourseForm.courseYear.value = course.courseYear || "";
    adminCourseForm.courseCredits.value = course.courseCredits || "";
    adminCourseForm.courseEnabled.value = course.enabled === false ? "disabled" : "enabled";

    hideCourseFormMessage();
    updateBodyModalState();

    if (adminCourseForm.courseCode) {
      adminCourseForm.courseCode.focus();
    }
  }

  function openDeleteCourseModal(course) {
    courseIdPendingDelete = course.id;
    deleteAdminCourseText.textContent =
      "Are you sure you want to delete " +
      course.courseCode +
      " " +
      courseTermLabel(course.courseTerm) +
      " " +
      course.courseYear +
      "?";
    deleteAdminCourseModal.hidden = false;
    updateBodyModalState();
  }

  function closeDeleteCourseModal() {
    deleteAdminCourseModal.hidden = true;
    courseIdPendingDelete = null;
    updateBodyModalState();
  }

  // Render the admin course grid using the active admin filter.
  function renderAdminCourses() {
    adminCoursesGrid.innerHTML = "";

    var orderedCourses = adminCourses.slice().sort(compareCoursesByMostRecent);
    var visibleCourses = orderedCourses.filter(courseMatchesFilter);

    if (visibleCourses.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "course-empty-message";

      if (currentFilter === "all") {
        emptyMessage.textContent = "No courses yet. Click + Add Course to create one.";
      } else if (currentFilter === "disabled") {
        emptyMessage.textContent = "No disabled courses.";
      } else {
        emptyMessage.textContent = "No enabled courses.";
      }

      adminCoursesGrid.appendChild(emptyMessage);
      return;
    }

    visibleCourses.forEach(function (course) {
      var card = document.createElement("article");
      card.className = "course-card";

      var deleteButton = document.createElement("button");
      deleteButton.className = "course-delete-btn";
      deleteButton.type = "button";
      deleteButton.textContent = "X";
      deleteButton.setAttribute("aria-label", "Delete course");
      deleteButton.addEventListener("click", function () {
        openDeleteCourseModal(course);
      });

      var editButton = document.createElement("button");
      editButton.className = "course-edit-btn";
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.setAttribute("aria-label", "Edit course");
      editButton.addEventListener("click", function () {
        openEditCourseModal(course);
      });

      var courseCodeText = document.createElement("p");
      courseCodeText.className = "course-code";
      courseCodeText.textContent =
        course.courseCode + " " + courseTermLabel(course.courseTerm) + " " + course.courseYear;

      var courseNameText = document.createElement("p");
      courseNameText.className = "course-name";
      courseNameText.textContent = course.courseName;

      var instructorText = document.createElement("p");
      instructorText.className = "course-instructor";
      instructorText.textContent = "Instructor: " + course.instructorName;

      var courseCreditsText = document.createElement("p");
      courseCreditsText.className = "course-credits";
      courseCreditsText.textContent = "Credits: " + formatPercentage(Number(course.courseCredits) || 0);

      var statusText = document.createElement("p");
      statusText.className = "course-grade-text";
      statusText.textContent = "Status: " + (course.enabled === false ? "Disabled" : "Enabled");

      var enabledCheckbox = document.createElement("input");
      enabledCheckbox.className = "course-check checkbox checkbox-primary checkbox-sm";
      enabledCheckbox.type = "checkbox";
      enabledCheckbox.checked = course.enabled !== false;
      enabledCheckbox.setAttribute("aria-label", "Enable course");
      enabledCheckbox.addEventListener("change", function () {
        for (var i = 0; i < adminCourses.length; i += 1) {
          if (adminCourses[i].id === course.id) {
            adminCourses[i].enabled = enabledCheckbox.checked;
            adminCourses[i].updatedAt = Date.now();
            break;
          }
        }
        saveAdminCourses();
        renderAdminCourses();
        renderAdminStats();
      });

      var courseStatusControl = document.createElement("label");
      courseStatusControl.className = "course-status-control";

      var courseStatusLabel = document.createElement("span");
      courseStatusLabel.className = "course-status-label";
      courseStatusLabel.textContent = "Status";

      courseStatusControl.appendChild(courseStatusLabel);
      courseStatusControl.appendChild(enabledCheckbox);

      card.appendChild(deleteButton);
      card.appendChild(editButton);
      card.appendChild(courseCodeText);
      card.appendChild(courseNameText);
      card.appendChild(instructorText);
      card.appendChild(courseCreditsText);
      card.appendChild(statusText);
      card.appendChild(courseStatusControl);
      adminCoursesGrid.appendChild(card);
    });
  }

  // Compute and display top-level admin stats counters.
  function renderAdminStats() {
    var enabledCount = 0;
    var disabledCount = 0;
    for (var i = 0; i < adminCourses.length; i += 1) {
      if (adminCourses[i].enabled === false) {
        disabledCount += 1;
      } else {
        enabledCount += 1;
      }
    }

    adminEnabledCount.textContent = String(enabledCount);
    adminDisabledCount.textContent = String(disabledCount);

    window.SCCApp
      .getAdminStats()
      .then(function (statsPayload) {
        var rows = statsPayload && Array.isArray(statsPayload.courseInfo) ? statsPayload.courseInfo : [];
        renderCourseInformation(rows);
      })
      .catch(function (error) {
        console.error("Could not load admin stats:", error);
        renderCourseInformation([]);
      });
  }

  // Course info panel built from backend aggregation.
  function renderCourseInformation(courseInfoRows) {
    adminCourseInfoList.innerHTML = "";

    if (!Array.isArray(courseInfoRows) || courseInfoRows.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "course-empty-message";
      emptyMessage.textContent = "No enabled courses.";
      adminCourseInfoList.appendChild(emptyMessage);
      return;
    }

    courseInfoRows.forEach(function (courseInfo) {
      var row = document.createElement("article");
      row.className = "admin-course-info-row";

      var courseText = document.createElement("p");
      courseText.className = "admin-course-info-code";
      courseText.textContent = courseInfo.courseLabel;

      var enrolledText = document.createElement("p");
      enrolledText.className = "admin-course-info-stat";
      enrolledText.textContent = "Students: " + String(courseInfo.students || 0);

      var averageText = document.createElement("p");
      averageText.className = "admin-course-info-stat";
      if (courseInfo.classAverage === null || courseInfo.classAverage === undefined) {
        averageText.textContent = "Class Avg: N/A";
      } else {
        averageText.textContent = "Class Avg: " + formatPercentage(courseInfo.classAverage) + "%";
      }

      row.appendChild(courseText);
      row.appendChild(enrolledText);
      row.appendChild(averageText);
      adminCourseInfoList.appendChild(row);
    });
  }

  // Modal and delete interactions for admin course management.
  openAdminCourseModalButton.addEventListener("click", function () {
    openCourseModal();
  });

  closeAdminCourseModalButton.addEventListener("click", function () {
    closeCourseModal();
  });

  adminCourseModal.addEventListener("click", function (event) {
    if (event.target === adminCourseModal) {
      closeCourseModal();
    }
  });

  closeDeleteAdminCourseModalButton.addEventListener("click", function () {
    closeDeleteCourseModal();
  });

  cancelDeleteAdminCourseButton.addEventListener("click", function () {
    closeDeleteCourseModal();
  });

  confirmDeleteAdminCourseButton.addEventListener("click", function () {
    if (!courseIdPendingDelete) {
      closeDeleteCourseModal();
      return;
    }

    adminCourses = adminCourses.filter(function (course) {
      return course.id !== courseIdPendingDelete;
    });

    saveAdminCourses();
    renderAdminCourses();
    renderAdminStats();
    closeDeleteCourseModal();
  });

  deleteAdminCourseModal.addEventListener("click", function (event) {
    if (event.target === deleteAdminCourseModal) {
      closeDeleteCourseModal();
    }
  });

  // Admin course filter dropdown interactions.
  adminCourseFilterButton.addEventListener("click", function (event) {
    event.stopPropagation();
    if (adminCourseFilterMenu.hidden) {
      openCourseFilterMenu();
      return;
    }
    closeCourseFilterMenu();
  });

  adminCourseFilterMenu.addEventListener("click", function (event) {
    event.stopPropagation();
    var target = event.target;
    if (!target || !target.hasAttribute("data-admin-course-filter-option")) {
      return;
    }

    var nextFilter = target.getAttribute("data-admin-course-filter-option");
    setCourseFilter(nextFilter);
  });

  document.addEventListener("click", function () {
    closeCourseFilterMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !deleteAdminCourseModal.hidden) {
      closeDeleteCourseModal();
      return;
    }

    if (event.key === "Escape" && !adminCourseModal.hidden) {
      closeCourseModal();
      return;
    }

    if (event.key === "Escape" && !adminCourseFilterMenu.hidden) {
      closeCourseFilterMenu();
    }
  });

  // Admin course create/edit flow with validation.
  adminCourseForm.addEventListener("submit", function (event) {
    event.preventDefault();

    var courseCode = adminCourseForm.courseCode.value.trim();
    var courseName = adminCourseForm.courseName.value.trim();
    var instructorName = adminCourseForm.courseInstructor.value.trim();
    var courseTerm = adminCourseForm.courseTerm.value;
    var courseYear = Number(adminCourseForm.courseYear.value);
    var courseCredits = Number(adminCourseForm.courseCredits.value);
    var courseEnabled = adminCourseForm.courseEnabled.value === "enabled";

    if (
      !courseCode ||
      !courseName ||
      !instructorName ||
      !courseTerm ||
      !courseYear ||
      Number.isNaN(courseCredits)
    ) {
      showCourseFormMessage("Please complete all fields.");
      return;
    }

    if (courseYear < 2000 || courseYear > 2100) {
      showCourseFormMessage("Please enter a valid year.");
      return;
    }

    if (courseCredits <= 0) {
      showCourseFormMessage("Please enter valid credits.");
      return;
    }

    if (courseModalMode === "edit" && courseIdPendingEdit) {
      var existingCourse = null;
      for (var i = 0; i < adminCourses.length; i += 1) {
        if (adminCourses[i].id === courseIdPendingEdit) {
          existingCourse = adminCourses[i];
          break;
        }
      }

      if (!existingCourse) {
        showCourseFormMessage("Could not edit this course. Please try again.");
        return;
      }

      existingCourse.courseCode = courseCode;
      existingCourse.courseName = courseName;
      existingCourse.instructorName = instructorName;
      existingCourse.courseTerm = courseTerm;
      existingCourse.courseYear = courseYear;
      existingCourse.courseCredits = courseCredits;
      existingCourse.enabled = courseEnabled;
      existingCourse.updatedAt = Date.now();

      saveAdminCourses();
      renderAdminCourses();
      renderAdminStats();
      closeCourseModal();
      return;
    }

    var newCourse = {
      id: "admin-course-" + Date.now(),
      courseCode: courseCode,
      courseName: courseName,
      instructorName: instructorName,
      courseTerm: courseTerm,
      courseYear: courseYear,
      courseCredits: courseCredits,
      enabled: courseEnabled,
      createdBy: currentUser.id,
      createdAt: Date.now()
    };

    adminCourses.push(newCourse);
    saveAdminCourses();
    renderAdminCourses();
    renderAdminStats();
    closeCourseModal();
  });

  async function initializeAdminDashboard() {
    try {
      var adminState = await window.SCCApp.getAdminState();
      adminCourses = Array.isArray(adminState.templates) ? adminState.templates : [];
    } catch (error) {
      console.error("Could not load admin state:", error);
      adminCourses = [];
    }

    stateHydrated = true;
    setCourseFilter("enabled");
    renderAdminCourses();
    renderAdminStats();
  }

  initializeAdminDashboard();
})();
