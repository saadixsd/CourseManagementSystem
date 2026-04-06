(async function () {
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
  var adminCourseSubmitButton = adminCourseForm
    ? adminCourseForm.querySelector("button[type='submit']")
    : null;
  var adminCourseFormMessage = document.getElementById("adminCourseFormMessage");
  var deleteAdminCourseModal = document.getElementById("deleteAdminCourseModal");
  var closeDeleteAdminCourseModalButton = document.getElementById("closeDeleteAdminCourseModal");
  var cancelDeleteAdminCourseButton = document.getElementById("cancelDeleteAdminCourse");
  var confirmDeleteAdminCourseButton = document.getElementById("confirmDeleteAdminCourse");
  var deleteAdminCourseText = document.getElementById("deleteAdminCourseText");

  var adminAssignmentsGrid = document.getElementById("adminAssignmentsGrid");
  var adminAssignmentFilterButton = document.getElementById("adminAssignmentFilterButton");
  var adminAssignmentFilterMenu = document.getElementById("adminAssignmentFilterMenu");
  var openAdminAssignmentModalButton = document.getElementById("openAdminAssignmentModal");
  var adminAssignmentModal = document.getElementById("adminAssignmentModal");
  var adminAssignmentModalTitle = document.getElementById("adminAssignmentModalTitle");
  var closeAdminAssignmentModalButton = document.getElementById("closeAdminAssignmentModal");
  var adminAssignmentForm = document.getElementById("adminAssignmentForm");
  var adminAssignmentSubmitButton = document.getElementById("adminAssignmentSubmitButton");
  var adminAssignmentFormMessage = document.getElementById("adminAssignmentFormMessage");
  var deleteAdminAssignmentModal = document.getElementById("deleteAdminAssignmentModal");
  var closeDeleteAdminAssignmentModalButton = document.getElementById(
    "closeDeleteAdminAssignmentModal"
  );
  var cancelDeleteAdminAssignmentButton = document.getElementById("cancelDeleteAdminAssignment");
  var confirmDeleteAdminAssignmentButton = document.getElementById("confirmDeleteAdminAssignment");
  var deleteAdminAssignmentText = document.getElementById("deleteAdminAssignmentText");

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
    !adminAssignmentsGrid ||
    !adminAssignmentFilterButton ||
    !adminAssignmentFilterMenu ||
    !openAdminAssignmentModalButton ||
    !adminAssignmentModal ||
    !adminAssignmentModalTitle ||
    !closeAdminAssignmentModalButton ||
    !adminAssignmentForm ||
    !adminAssignmentSubmitButton ||
    !adminAssignmentFormMessage ||
    !deleteAdminAssignmentModal ||
    !closeDeleteAdminAssignmentModalButton ||
    !cancelDeleteAdminAssignmentButton ||
    !confirmDeleteAdminAssignmentButton ||
    !deleteAdminAssignmentText ||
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
  var adminAssignments = [];
  var currentCourseFilter = "enabled";
  var currentAssignmentFilter = "active";
  var courseIdPendingDelete = null;
  var assignmentIdPendingDelete = null;
  var courseIdPendingEdit = null;
  var assignmentIdPendingEdit = null;
  var courseModalMode = "create";
  var assignmentModalMode = "create";
  var stateHydrated = false;
  var persistQueued = false;
  var persistRequestCounter = 0;
  var lastAppliedPersistRequest = 0;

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

  function courseTermLabel(term) {
    if (term === "fall") {
      return "Fall";
    }
    if (term === "summer") {
      return "Summer";
    }
    return "Winter";
  }

  function getTaskTypeLabel(taskType) {
    if (taskType === "lab") {
      return "Lab";
    }
    if (taskType === "quiz") {
      return "Quiz";
    }
    if (taskType === "exam") {
      return "Exam";
    }
    return "Assignment";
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

  function compareAssignmentsByDue(firstAssignment, secondAssignment) {
    var dueDifference = Number(firstAssignment.dueAt) - Number(secondAssignment.dueAt);
    if (dueDifference !== 0) {
      return dueDifference;
    }
    return Number(firstAssignment.createdAt) - Number(secondAssignment.createdAt);
  }

  function toInputDateFromTimestamp(timestamp) {
    var date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function toInputTimeFromTimestamp(timestamp) {
    var date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) {
      return "";
    }
    var hours = String(date.getHours()).padStart(2, "0");
    var minutes = String(date.getMinutes()).padStart(2, "0");
    return hours + ":" + minutes;
  }

  function openNativePicker(input) {
    if (!input || typeof input.showPicker !== "function") {
      return;
    }
    input.showPicker();
  }

  function getCourseByTemplateId(templateId) {
    for (var i = 0; i < adminCourses.length; i += 1) {
      if (String(adminCourses[i].id) === String(templateId)) {
        return adminCourses[i];
      }
    }
    return null;
  }

  function getAssignmentCourseLabel(assignment) {
    var matchedCourse = getCourseByTemplateId(assignment.templateId);
    var courseCode = matchedCourse ? matchedCourse.courseCode : assignment.courseCode;
    var courseTerm = matchedCourse ? matchedCourse.courseTerm : assignment.courseTerm;
    var courseYear = matchedCourse ? matchedCourse.courseYear : assignment.courseYear;
    if (!courseCode) {
      return "Unknown course";
    }
    return courseCode + " " + courseTermLabel(courseTerm || "winter") + " " + String(courseYear || "");
  }

  function formatDueDate(timestamp) {
    var date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) {
      return "N/A";
    }
    return date.toLocaleString();
  }

  function showCourseFormMessage(message) {
    adminCourseFormMessage.hidden = false;
    adminCourseFormMessage.textContent = message;
  }

  function hideCourseFormMessage() {
    adminCourseFormMessage.hidden = true;
    adminCourseFormMessage.textContent = "";
  }

  function showAssignmentFormMessage(message) {
    adminAssignmentFormMessage.hidden = false;
    adminAssignmentFormMessage.textContent = message;
  }

  function hideAssignmentFormMessage() {
    adminAssignmentFormMessage.hidden = true;
    adminAssignmentFormMessage.textContent = "";
  }

  function updateBodyModalState() {
    var hasOpenModal =
      !adminCourseModal.hidden ||
      !deleteAdminCourseModal.hidden ||
      !adminAssignmentModal.hidden ||
      !deleteAdminAssignmentModal.hidden;
    if (hasOpenModal) {
      document.body.classList.add("modal-open");
      return;
    }
    document.body.classList.remove("modal-open");
  }

  function getCourseFilterLabel(filterValue) {
    if (filterValue === "disabled") {
      return "Disabled";
    }
    if (filterValue === "all") {
      return "All";
    }
    return "Enabled";
  }

  function getAssignmentFilterLabel(filterValue) {
    if (filterValue === "inactive") {
      return "Inactive";
    }
    if (filterValue === "all") {
      return "All";
    }
    return "Active";
  }

  function courseMatchesFilter(course) {
    if (currentCourseFilter === "all") {
      return true;
    }
    if (currentCourseFilter === "disabled") {
      return course.enabled === false;
    }
    return course.enabled !== false;
  }

  function assignmentMatchesFilter(assignment) {
    if (currentAssignmentFilter === "all") {
      return true;
    }
    if (currentAssignmentFilter === "inactive") {
      return assignment.enabled === false;
    }
    return assignment.enabled !== false;
  }

  function openCourseFilterMenu() {
    adminCourseFilterMenu.hidden = false;
    adminCourseFilterButton.setAttribute("aria-expanded", "true");
  }

  function closeCourseFilterMenu() {
    adminCourseFilterMenu.hidden = true;
    adminCourseFilterButton.setAttribute("aria-expanded", "false");
  }

  function openAssignmentFilterMenu() {
    adminAssignmentFilterMenu.hidden = false;
    adminAssignmentFilterButton.setAttribute("aria-expanded", "true");
  }

  function closeAssignmentFilterMenu() {
    adminAssignmentFilterMenu.hidden = true;
    adminAssignmentFilterButton.setAttribute("aria-expanded", "false");
  }

  function setCourseFilter(nextFilter) {
    if (nextFilter !== "enabled" && nextFilter !== "all" && nextFilter !== "disabled") {
      return;
    }
    currentCourseFilter = nextFilter;
    adminCourseFilterButton.textContent = getCourseFilterLabel(nextFilter);
    closeCourseFilterMenu();
    renderAdminCourses();
  }

  function setAssignmentFilter(nextFilter) {
    if (nextFilter !== "active" && nextFilter !== "all" && nextFilter !== "inactive") {
      return;
    }
    currentAssignmentFilter = nextFilter;
    adminAssignmentFilterButton.textContent = getAssignmentFilterLabel(nextFilter);
    closeAssignmentFilterMenu();
    renderAdminAssignments();
  }

  function saveAdminState() {
    if (!stateHydrated || persistQueued) {
      return;
    }

    persistQueued = true;
    setTimeout(function () {
      persistQueued = false;
      var requestId = persistRequestCounter + 1;
      persistRequestCounter = requestId;

      window.SCCApp
        .saveAdminState({
          templates: adminCourses,
          assignments: adminAssignments
        })
        .then(function (response) {
          if (!response || !response.ok) {
            throw new Error(response && response.message ? response.message : "Could not save admin state.");
          }
          return window.SCCApp.getAdminState();
        })
        .then(function (stateResponse) {
          if (!stateResponse || !stateResponse.ok) {
            throw new Error(
              stateResponse && stateResponse.message
                ? stateResponse.message
                : "Could not refresh admin state."
            );
          }

          if (requestId < lastAppliedPersistRequest) {
            return;
          }
          lastAppliedPersistRequest = requestId;

          adminCourses = Array.isArray(stateResponse.templates) ? stateResponse.templates : [];
          adminAssignments = Array.isArray(stateResponse.assignments) ? stateResponse.assignments : [];

          renderAdminCourses();
          renderAdminAssignments();
          renderAdminStats();
          refreshAssignmentCourseOptions();
        })
        .catch(function (error) {
          console.error("Could not save admin state:", error);
        });
    }, 0);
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

  function setAssignmentModalCreateMode() {
    assignmentModalMode = "create";
    assignmentIdPendingEdit = null;
    adminAssignmentModalTitle.textContent = "Create Assignment";
    adminAssignmentSubmitButton.textContent = "Create";
  }

  function setAssignmentModalEditMode(assignmentId) {
    assignmentModalMode = "edit";
    assignmentIdPendingEdit = assignmentId;
    adminAssignmentModalTitle.textContent = "Edit Assignment";
    adminAssignmentSubmitButton.textContent = "Save";
  }

  function refreshAssignmentCourseOptions(selectedTemplateId) {
    adminAssignmentForm.templateId.innerHTML = "";
    var orderedCourses = adminCourses.slice().sort(compareCoursesByMostRecent);

    if (orderedCourses.length === 0) {
      var emptyOption = document.createElement("option");
      emptyOption.value = "";
      emptyOption.textContent = "No courses available";
      emptyOption.selected = true;
      emptyOption.disabled = true;
      adminAssignmentForm.templateId.appendChild(emptyOption);
      return false;
    }

    var chooseOption = document.createElement("option");
    chooseOption.value = "";
    chooseOption.textContent = "Select a course";
    chooseOption.selected = true;
    chooseOption.disabled = true;
    adminAssignmentForm.templateId.appendChild(chooseOption);

    orderedCourses.forEach(function (course) {
      var option = document.createElement("option");
      option.value = course.id;
      option.textContent =
        course.courseCode +
        " " +
        courseTermLabel(course.courseTerm) +
        " " +
        course.courseYear +
        (course.enabled === false ? " (Disabled)" : "");
      if (selectedTemplateId && String(selectedTemplateId) === String(course.id)) {
        chooseOption.selected = false;
        option.selected = true;
      }
      adminAssignmentForm.templateId.appendChild(option);
    });

    return true;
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

  function openAssignmentModal() {
    adminAssignmentModal.hidden = false;
    adminAssignmentForm.reset();
    setAssignmentModalCreateMode();
    adminAssignmentForm.assignmentEnabled.value = "active";
    hideAssignmentFormMessage();
    updateBodyModalState();

    var hasCourses = refreshAssignmentCourseOptions();
    if (!hasCourses) {
      showAssignmentFormMessage("Create a course first.");
      return;
    }

    adminAssignmentForm.templateId.focus();
  }

  function closeAssignmentModal() {
    adminAssignmentModal.hidden = true;
    adminAssignmentForm.reset();
    setAssignmentModalCreateMode();
    hideAssignmentFormMessage();
    updateBodyModalState();
  }

  function openEditAssignmentModal(assignment) {
    if (!assignment) {
      return;
    }

    adminAssignmentModal.hidden = false;
    adminAssignmentForm.reset();
    setAssignmentModalEditMode(assignment.id);

    var hasCourses = refreshAssignmentCourseOptions(assignment.templateId);
    if (!hasCourses) {
      showAssignmentFormMessage("Create a course first.");
      return;
    }

    adminAssignmentForm.taskType.value = assignment.taskType || "assignment";
    adminAssignmentForm.taskTitle.value = assignment.taskTitle || "";
    adminAssignmentForm.taskDueDate.value = toInputDateFromTimestamp(assignment.dueAt);
    adminAssignmentForm.taskDueTime.value = toInputTimeFromTimestamp(assignment.dueAt);
    adminAssignmentForm.taskWeight.value =
      assignment.weight === null || assignment.weight === undefined ? "" : assignment.weight;
    adminAssignmentForm.assignmentEnabled.value = assignment.enabled === false ? "inactive" : "active";

    hideAssignmentFormMessage();
    updateBodyModalState();
    adminAssignmentForm.taskTitle.focus();
  }

  function openDeleteAssignmentModal(assignment) {
    assignmentIdPendingDelete = assignment.id;
    deleteAdminAssignmentText.textContent =
      "Are you sure you want to delete " + getAssignmentCourseLabel(assignment) + ": " + assignment.taskTitle + "?";
    deleteAdminAssignmentModal.hidden = false;
    updateBodyModalState();
  }

  function closeDeleteAssignmentModal() {
    deleteAdminAssignmentModal.hidden = true;
    assignmentIdPendingDelete = null;
    updateBodyModalState();
  }

  function renderAdminCourses() {
    adminCoursesGrid.innerHTML = "";

    var orderedCourses = adminCourses.slice().sort(compareCoursesByMostRecent);
    var visibleCourses = orderedCourses.filter(courseMatchesFilter);

    if (visibleCourses.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "course-empty-message";

      if (currentCourseFilter === "all") {
        emptyMessage.textContent = "No courses yet. Click + Add Course to create one.";
      } else if (currentCourseFilter === "disabled") {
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
        saveAdminState();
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

  function renderAdminAssignments() {
    adminAssignmentsGrid.innerHTML = "";

    var orderedAssignments = adminAssignments.slice().sort(compareAssignmentsByDue);
    var visibleAssignments = orderedAssignments.filter(assignmentMatchesFilter);

    if (visibleAssignments.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "course-empty-message";
      if (currentAssignmentFilter === "all") {
        emptyMessage.textContent = "No assignments yet. Click + Add Assignment to create one.";
      } else if (currentAssignmentFilter === "inactive") {
        emptyMessage.textContent = "No inactive assignments.";
      } else {
        emptyMessage.textContent = "No active assignments.";
      }
      adminAssignmentsGrid.appendChild(emptyMessage);
      return;
    }

    visibleAssignments.forEach(function (assignment) {
      var card = document.createElement("article");
      card.className = "course-card";

      var deleteButton = document.createElement("button");
      deleteButton.className = "course-delete-btn";
      deleteButton.type = "button";
      deleteButton.textContent = "X";
      deleteButton.setAttribute("aria-label", "Delete assignment");
      deleteButton.addEventListener("click", function () {
        openDeleteAssignmentModal(assignment);
      });

      var editButton = document.createElement("button");
      editButton.className = "course-edit-btn";
      editButton.type = "button";
      editButton.textContent = "Edit";
      editButton.setAttribute("aria-label", "Edit assignment");
      editButton.addEventListener("click", function () {
        openEditAssignmentModal(assignment);
      });

      var courseCodeText = document.createElement("p");
      courseCodeText.className = "course-code";
      courseCodeText.textContent = getAssignmentCourseLabel(assignment);

      var assignmentTitleText = document.createElement("p");
      assignmentTitleText.className = "course-name";
      assignmentTitleText.textContent = getTaskTypeLabel(assignment.taskType) + ": " + assignment.taskTitle;

      var dueText = document.createElement("p");
      dueText.className = "course-instructor";
      dueText.textContent = "Due: " + formatDueDate(assignment.dueAt);

      var weightText = document.createElement("p");
      weightText.className = "course-credits";
      if (assignment.weight === null || assignment.weight === undefined) {
        weightText.textContent = "Weight: N/A";
      } else {
        weightText.textContent = "Weight: " + formatPercentage(Number(assignment.weight) || 0) + "%";
      }

      var completionText = document.createElement("p");
      completionText.className = "course-grade-text";
      completionText.textContent =
        "Completed: " +
        String(assignment.completedCount || 0) +
        "/" +
        String(assignment.studentCount || 0) +
        " students";

      var statusText = document.createElement("p");
      statusText.className = "course-grade-text";
      statusText.textContent = "Status: " + (assignment.enabled === false ? "Inactive" : "Active");

      var enabledCheckbox = document.createElement("input");
      enabledCheckbox.className = "course-check checkbox checkbox-primary checkbox-sm";
      enabledCheckbox.type = "checkbox";
      enabledCheckbox.checked = assignment.enabled !== false;
      enabledCheckbox.setAttribute("aria-label", "Activate assignment");
      enabledCheckbox.addEventListener("change", function () {
        for (var i = 0; i < adminAssignments.length; i += 1) {
          if (adminAssignments[i].id === assignment.id) {
            adminAssignments[i].enabled = enabledCheckbox.checked;
            adminAssignments[i].updatedAt = Date.now();
            break;
          }
        }
        saveAdminState();
        renderAdminAssignments();
      });

      var assignmentStatusControl = document.createElement("label");
      assignmentStatusControl.className = "course-status-control";

      var assignmentStatusLabel = document.createElement("span");
      assignmentStatusLabel.className = "course-status-label";
      assignmentStatusLabel.textContent = "Active";

      assignmentStatusControl.appendChild(assignmentStatusLabel);
      assignmentStatusControl.appendChild(enabledCheckbox);

      card.appendChild(deleteButton);
      card.appendChild(editButton);
      card.appendChild(courseCodeText);
      card.appendChild(assignmentTitleText);
      card.appendChild(dueText);
      card.appendChild(weightText);
      card.appendChild(completionText);
      card.appendChild(statusText);
      card.appendChild(assignmentStatusControl);
      adminAssignmentsGrid.appendChild(card);
    });
  }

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

      var completionText = document.createElement("p");
      completionText.className = "admin-course-info-stat";
      if (courseInfo.completionPercent === null || courseInfo.completionPercent === undefined) {
        completionText.textContent = "Assessment Completion: N/A";
      } else {
        completionText.textContent =
          "Assessment Completion: " +
          formatPercentage(courseInfo.completionPercent) +
          "% (" +
          String(courseInfo.completedAssessments || 0) +
          "/" +
          String(courseInfo.totalAssessments || 0) +
          ")";
      }

      row.appendChild(courseText);
      row.appendChild(enrolledText);
      row.appendChild(averageText);
      row.appendChild(completionText);
      adminCourseInfoList.appendChild(row);
    });
  }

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
    adminAssignments = adminAssignments.filter(function (assignment) {
      return String(assignment.templateId) !== String(courseIdPendingDelete);
    });

    saveAdminState();
    renderAdminCourses();
    renderAdminAssignments();
    renderAdminStats();
    closeDeleteCourseModal();
  });

  deleteAdminCourseModal.addEventListener("click", function (event) {
    if (event.target === deleteAdminCourseModal) {
      closeDeleteCourseModal();
    }
  });

  openAdminAssignmentModalButton.addEventListener("click", function () {
    openAssignmentModal();
  });

  closeAdminAssignmentModalButton.addEventListener("click", function () {
    closeAssignmentModal();
  });

  adminAssignmentModal.addEventListener("click", function (event) {
    if (event.target === adminAssignmentModal) {
      closeAssignmentModal();
    }
  });

  closeDeleteAdminAssignmentModalButton.addEventListener("click", function () {
    closeDeleteAssignmentModal();
  });

  cancelDeleteAdminAssignmentButton.addEventListener("click", function () {
    closeDeleteAssignmentModal();
  });

  confirmDeleteAdminAssignmentButton.addEventListener("click", function () {
    if (!assignmentIdPendingDelete) {
      closeDeleteAssignmentModal();
      return;
    }

    adminAssignments = adminAssignments.filter(function (assignment) {
      return assignment.id !== assignmentIdPendingDelete;
    });

    saveAdminState();
    renderAdminAssignments();
    closeDeleteAssignmentModal();
  });

  deleteAdminAssignmentModal.addEventListener("click", function (event) {
    if (event.target === deleteAdminAssignmentModal) {
      closeDeleteAssignmentModal();
    }
  });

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

  adminAssignmentFilterButton.addEventListener("click", function (event) {
    event.stopPropagation();
    if (adminAssignmentFilterMenu.hidden) {
      openAssignmentFilterMenu();
      return;
    }
    closeAssignmentFilterMenu();
  });

  adminAssignmentFilterMenu.addEventListener("click", function (event) {
    event.stopPropagation();
    var target = event.target;
    if (!target || !target.hasAttribute("data-admin-assignment-filter-option")) {
      return;
    }

    var nextFilter = target.getAttribute("data-admin-assignment-filter-option");
    setAssignmentFilter(nextFilter);
  });

  document.addEventListener("click", function () {
    closeCourseFilterMenu();
    closeAssignmentFilterMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !deleteAdminAssignmentModal.hidden) {
      closeDeleteAssignmentModal();
      return;
    }

    if (event.key === "Escape" && !adminAssignmentModal.hidden) {
      closeAssignmentModal();
      return;
    }

    if (event.key === "Escape" && !deleteAdminCourseModal.hidden) {
      closeDeleteCourseModal();
      return;
    }

    if (event.key === "Escape" && !adminCourseModal.hidden) {
      closeCourseModal();
      return;
    }

    if (event.key === "Escape" && !adminAssignmentFilterMenu.hidden) {
      closeAssignmentFilterMenu();
      return;
    }

    if (event.key === "Escape" && !adminCourseFilterMenu.hidden) {
      closeCourseFilterMenu();
    }
  });

  adminAssignmentForm.taskDueDate.addEventListener("focus", function () {
    openNativePicker(adminAssignmentForm.taskDueDate);
  });

  adminAssignmentForm.taskDueDate.addEventListener("click", function () {
    openNativePicker(adminAssignmentForm.taskDueDate);
  });

  adminAssignmentForm.taskDueTime.addEventListener("focus", function () {
    openNativePicker(adminAssignmentForm.taskDueTime);
  });

  adminAssignmentForm.taskDueTime.addEventListener("click", function () {
    openNativePicker(adminAssignmentForm.taskDueTime);
  });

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

      saveAdminState();
      renderAdminCourses();
      renderAdminAssignments();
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
    saveAdminState();
    renderAdminCourses();
    renderAdminStats();
    closeCourseModal();
  });

  adminAssignmentForm.addEventListener("submit", function (event) {
    event.preventDefault();

    var templateId = adminAssignmentForm.templateId.value;
    var taskType = adminAssignmentForm.taskType.value;
    var taskTitle = adminAssignmentForm.taskTitle.value.trim();
    var taskDueDate = adminAssignmentForm.taskDueDate.value;
    var taskDueTime = adminAssignmentForm.taskDueTime.value;
    var taskWeight = parseNumberOrNull(adminAssignmentForm.taskWeight.value.trim());
    var isActive = adminAssignmentForm.assignmentEnabled.value === "active";

    if (!templateId || !taskType || !taskTitle || !taskDueDate || !taskDueTime) {
      showAssignmentFormMessage("Please complete all required fields.");
      return;
    }

    var dueAt = new Date(taskDueDate + "T" + taskDueTime).getTime();
    if (Number.isNaN(dueAt)) {
      showAssignmentFormMessage("Please enter a valid due date and time.");
      return;
    }

    if (taskWeight !== null && (taskWeight < 0 || taskWeight > 100)) {
      showAssignmentFormMessage("Weight must be between 0 and 100.");
      return;
    }

    if (assignmentModalMode === "edit" && assignmentIdPendingEdit) {
      var existingAssignment = null;
      for (var i = 0; i < adminAssignments.length; i += 1) {
        if (adminAssignments[i].id === assignmentIdPendingEdit) {
          existingAssignment = adminAssignments[i];
          break;
        }
      }

      if (!existingAssignment) {
        showAssignmentFormMessage("Could not edit this assignment. Please try again.");
        return;
      }

      existingAssignment.templateId = templateId;
      existingAssignment.taskType = taskType;
      existingAssignment.taskTitle = taskTitle;
      existingAssignment.dueAt = dueAt;
      existingAssignment.weight = taskWeight;
      existingAssignment.enabled = isActive;
      existingAssignment.updatedAt = Date.now();

      saveAdminState();
      renderAdminAssignments();
      closeAssignmentModal();
      return;
    }

    var newAssignment = {
      id: "admin-assignment-" + Date.now(),
      templateId: templateId,
      taskType: taskType,
      taskTitle: taskTitle,
      dueAt: dueAt,
      weight: taskWeight,
      enabled: isActive,
      completedCount: 0,
      studentCount: 0,
      createdBy: currentUser.id,
      createdAt: Date.now()
    };

    adminAssignments.push(newAssignment);
    saveAdminState();
    renderAdminAssignments();
    closeAssignmentModal();
  });

  async function initializeAdminDashboard() {
    try {
      var adminState = await window.SCCApp.getAdminState();
      adminCourses = Array.isArray(adminState.templates) ? adminState.templates : [];
      adminAssignments = Array.isArray(adminState.assignments) ? adminState.assignments : [];
    } catch (error) {
      console.error("Could not load admin state:", error);
      adminCourses = [];
      adminAssignments = [];
    }

    stateHydrated = true;
    setCourseFilter("enabled");
    setAssignmentFilter("active");
    renderAdminCourses();
    renderAdminAssignments();
    renderAdminStats();
  }

  initializeAdminDashboard();
})();
