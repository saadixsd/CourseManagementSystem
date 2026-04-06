(async function () {
  // Student dashboard page logic (courses, assignments, filters, stats, and modals).
  var currentUser = await window.SCCApp.getCurrentUser();
  var ADMIN_VIEW_MODE_KEY = "scc_admin_view_mode";
  var adminInStudentMode =
    !!currentUser &&
    currentUser.role === "admin" &&
    localStorage.getItem(ADMIN_VIEW_MODE_KEY) === "student";

  if (!currentUser || (currentUser.role !== "student" && !adminInStudentMode)) {
    return;
  }

  var coursesGrid = document.getElementById("coursesGrid");
  var openCourseModalButton = document.getElementById("openCourseModal");
  var courseModal = document.getElementById("courseModal");
  var courseModalTitle = document.getElementById("courseModalTitle");
  var closeCourseModalButton = document.getElementById("closeCourseModal");
  var addCourseForm = document.getElementById("addCourseForm");
  var courseSubmitButton = document.getElementById("courseSubmitButton");
  var courseSourceInput = document.getElementById("courseSourceInput");
  var courseTemplateSelect = document.getElementById("courseTemplateSelect");
  var courseCodeInput = document.getElementById("courseCodeInput");
  var courseNameInput = document.getElementById("courseNameInput");
  var courseTermInput = document.getElementById("courseTermInput");
  var courseYearInput = document.getElementById("courseYearInput");
  var courseCreditsInput = document.getElementById("courseCreditsInput");
  var courseInstructorInput = document.getElementById("courseInstructorInput");
  var courseFormMessage = document.getElementById("courseFormMessage");
  var courseFilterButton = document.getElementById("courseFilterButton");
  var courseFilterMenu = document.getElementById("courseFilterMenu");
  var deleteCourseModal = document.getElementById("deleteCourseModal");
  var closeDeleteCourseModalButton = document.getElementById("closeDeleteCourseModal");
  var cancelDeleteCourseButton = document.getElementById("cancelDeleteCourse");
  var confirmDeleteCourseButton = document.getElementById("confirmDeleteCourse");
  var deleteCourseText = document.getElementById("deleteCourseText");

  var tasksList = document.getElementById("tasksList");
  var openTaskModalButton = document.getElementById("openTaskModal");
  var taskModal = document.getElementById("taskModal");
  var taskModalTitle = document.getElementById("taskModalTitle");
  var closeTaskModalButton = document.getElementById("closeTaskModal");
  var addTaskForm = document.getElementById("addTaskForm");
  var taskSubmitButton = document.getElementById("taskSubmitButton");
  var taskCourseCodeSelect = document.getElementById("taskCourseCodeSelect");
  var taskTypeSelect = document.getElementById("taskTypeSelect");
  var taskEarnedMarkInput = document.getElementById("taskEarnedMarkInput");
  var taskTotalMarkInput = document.getElementById("taskTotalMarkInput");
  var taskGradeInput = document.getElementById("taskGradeInput");
  var taskWeightInput = document.getElementById("taskWeightInput");
  var taskFormMessage = document.getElementById("taskFormMessage");
  var taskFilterButton = document.getElementById("taskFilterButton");
  var taskFilterMenu = document.getElementById("taskFilterMenu");
  var deleteTaskModal = document.getElementById("deleteTaskModal");
  var closeDeleteTaskModalButton = document.getElementById("closeDeleteTaskModal");
  var cancelDeleteTaskButton = document.getElementById("cancelDeleteTask");
  var confirmDeleteTaskButton = document.getElementById("confirmDeleteTask");
  var deleteTaskText = document.getElementById("deleteTaskText");
  var statsCurrentAverage = document.getElementById("statsCurrentAverage");
  var statsUpcomingCount = document.getElementById("statsUpcomingCount");
  var statsCompletionRate = document.getElementById("statsCompletionRate");
  var viewTranscriptButton = document.getElementById("viewTranscriptButton");
  var downloadTranscriptPdfButton = document.getElementById("downloadTranscriptPdfButton");
  var downloadTranscriptCsvButton = document.getElementById("downloadTranscriptCsvButton");
  var transcriptActionMessage = document.getElementById("transcriptActionMessage");
  var transcriptModal = document.getElementById("transcriptModal");
  var closeTranscriptModalButton = document.getElementById("closeTranscriptModal");
  var transcriptModalMessage = document.getElementById("transcriptModalMessage");
  var transcriptPreview = document.getElementById("transcriptPreview");

  if (
    !coursesGrid ||
    !openCourseModalButton ||
    !courseModal ||
    !courseModalTitle ||
    !closeCourseModalButton ||
    !addCourseForm ||
    !courseSubmitButton ||
    !courseSourceInput ||
    !courseTemplateSelect ||
    !courseCodeInput ||
    !courseNameInput ||
    !courseTermInput ||
    !courseYearInput ||
    !courseCreditsInput ||
    !courseInstructorInput ||
    !courseFormMessage ||
    !courseFilterButton ||
    !courseFilterMenu ||
    !deleteCourseModal ||
    !closeDeleteCourseModalButton ||
    !cancelDeleteCourseButton ||
    !confirmDeleteCourseButton ||
    !deleteCourseText ||
    !tasksList ||
    !openTaskModalButton ||
    !taskModal ||
    !taskModalTitle ||
    !closeTaskModalButton ||
    !addTaskForm ||
    !taskSubmitButton ||
    !taskCourseCodeSelect ||
    !taskTypeSelect ||
    !taskEarnedMarkInput ||
    !taskTotalMarkInput ||
    !taskGradeInput ||
    !taskWeightInput ||
    !taskFormMessage ||
    !taskFilterButton ||
    !taskFilterMenu ||
    !deleteTaskModal ||
    !closeDeleteTaskModalButton ||
    !cancelDeleteTaskButton ||
    !confirmDeleteTaskButton ||
    !deleteTaskText ||
    !statsCurrentAverage ||
    !statsUpcomingCount ||
    !statsCompletionRate ||
    !viewTranscriptButton ||
    !downloadTranscriptPdfButton ||
    !downloadTranscriptCsvButton ||
    !transcriptActionMessage ||
    !transcriptModal ||
    !closeTranscriptModalButton ||
    !transcriptModalMessage ||
    !transcriptPreview
  ) {
    return;
  }

  var termOrder = {
    winter: 1,
    summer: 2,
    fall: 3
  };

  var courses = [];
  var tasks = [];
  var enabledAdminCourseTemplates = [];
  var studentSummary = {
    currentAverage: null,
    upcomingCount: 0,
    completionRate: 0
  };
  var stateHydrated = false;
  var persistQueued = false;
  var persistRequestCounter = 0;
  var lastAppliedPersistRequest = 0;
  var latestTranscript = null;

  var courseIdPendingDelete = null;
  var courseIdPendingEdit = null;
  var taskIdPendingDelete = null;
  var taskIdPendingEdit = null;
  var courseModalMode = "create";
  var taskModalMode = "create";
  var currentTaskFilter = "due";
  var currentCourseFilter = "in-progress";
  var COURSE_EDIT_PERMISSION_MESSAGE = "You do not have permission to edit this class.";
  var TASK_EDIT_PERMISSION_MESSAGE = "You do not have permission to edit this assignment.";

  function saveCourses() {
    persistStudentState();
  }

  function saveTasks() {
    persistStudentState();
  }

  function loadEnabledAdminCourseTemplates() {
    return enabledAdminCourseTemplates.slice();
  }

  function normalizeStudentSummary(summary) {
    if (!summary || typeof summary !== "object") {
      return {
        currentAverage: null,
        upcomingCount: 0,
        completionRate: 0
      };
    }

    var currentAverage = parseNumberOrNull(summary.currentAverage);
    var upcomingCount = Number(summary.upcomingCount);
    var completionRate = Number(summary.completionRate);

    if (!Number.isFinite(upcomingCount) || upcomingCount < 0) {
      upcomingCount = 0;
    }

    if (!Number.isFinite(completionRate)) {
      completionRate = 0;
    } else if (completionRate < 0) {
      completionRate = 0;
    } else if (completionRate > 100) {
      completionRate = 100;
    }

    return {
      currentAverage: currentAverage,
      upcomingCount: Math.round(upcomingCount),
      completionRate: completionRate
    };
  }

  function applyServerStudentState(payload) {
    if (!payload || typeof payload !== "object") {
      return;
    }

    courses = Array.isArray(payload.courses) ? payload.courses : [];
    tasks = Array.isArray(payload.tasks) ? payload.tasks : [];
    enabledAdminCourseTemplates = Array.isArray(payload.enabledTemplates)
      ? payload.enabledTemplates
      : [];
    studentSummary = normalizeStudentSummary(payload.summary);
  }

  async function refreshEnabledTemplates() {
    try {
      var templatesPayload = await window.SCCApp.getEnabledAdminTemplates();
      enabledAdminCourseTemplates =
        templatesPayload && Array.isArray(templatesPayload.templates)
          ? templatesPayload.templates
          : [];
    } catch (error) {
      console.error("Could not refresh enabled templates:", error);
      enabledAdminCourseTemplates = [];
    }
  }

  function persistStudentState() {
    if (!stateHydrated || persistQueued) {
      return;
    }

    persistQueued = true;
    setTimeout(function () {
      persistQueued = false;
      var requestId = persistRequestCounter + 1;
      persistRequestCounter = requestId;
      window.SCCApp
        .saveStudentState({
          courses: courses,
          tasks: tasks
        })
        .then(function (response) {
          if (!response || !response.ok) {
            return;
          }

          if (requestId < lastAppliedPersistRequest) {
            return;
          }

          lastAppliedPersistRequest = requestId;
          applyServerStudentState(response);
          refreshTaskCourseOptions();
          renderCourses();
          renderTasks();
          renderStatistics();
        })
        .catch(function (error) {
          console.error("Could not save student state:", error);
        });
    }, 0);
  }

  function refreshCourseTemplateOptions(selectedTemplateId) {
    var templates = loadEnabledAdminCourseTemplates();
    courseTemplateSelect.innerHTML = "";

    if (templates.length === 0) {
      var noTemplateOption = document.createElement("option");
      noTemplateOption.value = "";
      noTemplateOption.textContent = "No enabled courses available";
      noTemplateOption.selected = true;
      noTemplateOption.disabled = true;
      courseTemplateSelect.appendChild(noTemplateOption);
      return false;
    }

    var chooseOption = document.createElement("option");
    chooseOption.value = "";
    chooseOption.textContent = "Select a course";
    chooseOption.selected = true;
    chooseOption.disabled = true;
    courseTemplateSelect.appendChild(chooseOption);

    templates.forEach(function (template) {
      var option = document.createElement("option");
      option.value = template.id;
      option.textContent =
        template.courseCode +
        " " +
        courseTermLabel(template.courseTerm) +
        " " +
        template.courseYear +
        " - " +
        template.courseName;

      if (selectedTemplateId && selectedTemplateId === template.id) {
        chooseOption.selected = false;
        option.selected = true;
      }

      courseTemplateSelect.appendChild(option);
    });

    return true;
  }

  function setManualCourseFieldsDisabled(disabled) {
    courseCodeInput.disabled = disabled;
    courseNameInput.disabled = disabled;
    courseTermInput.disabled = disabled;
    courseYearInput.disabled = disabled;
    courseCreditsInput.disabled = disabled;
    courseInstructorInput.disabled = disabled;
  }

  function syncCourseSourceMode() {
    var isTemplateMode = courseSourceInput.value === "template";
    var hasTemplates = refreshCourseTemplateOptions();

    setManualCourseFieldsDisabled(isTemplateMode);
    courseTemplateSelect.disabled = !isTemplateMode;
    courseTemplateSelect.required = isTemplateMode;

    if (isTemplateMode && !hasTemplates) {
      showCourseFormMessage("No enabled admin courses available. Create a custom course instead.");
      return;
    }

    hideCourseFormMessage();
  }

  function updateBodyModalState() {
    var hasOpenModal =
      !courseModal.hidden ||
      !deleteCourseModal.hidden ||
      !taskModal.hidden ||
      !deleteTaskModal.hidden ||
      !transcriptModal.hidden;
    if (hasOpenModal) {
      document.body.classList.add("modal-open");
      return;
    }
    document.body.classList.remove("modal-open");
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

  function getCourseFilterLabel(filterValue) {
    if (filterValue === "completed") {
      return "Completed";
    }
    if (filterValue === "all") {
      return "All";
    }
    return "In Progress";
  }

  // Filter logic for the Courses panel (In Progress / All / Completed).
  function courseMatchesCurrentFilter(course) {
    if (currentCourseFilter === "completed") {
      return course.completed === true;
    }

    if (currentCourseFilter === "all") {
      return true;
    }

    return course.completed !== true;
  }

  function isTemplateBackedCourse(course) {
    return !!(course && course.templateId);
  }

  function canEditCourse(course) {
    return !!course && !isTemplateBackedCourse(course);
  }

  function isAdminManagedTask(task) {
    return !!(task && task.adminAssignmentId);
  }

  function canEditTask(task) {
    return !!task && !isAdminManagedTask(task);
  }

  function canDeleteTask(task) {
    return !!task && !isAdminManagedTask(task);
  }

  function canToggleTaskCompletion(task) {
    return !!task && task.enabled !== false;
  }

  function showCourseEditPermissionError() {
    alert(COURSE_EDIT_PERMISSION_MESSAGE);
  }

  function showTaskEditPermissionError() {
    alert(TASK_EDIT_PERMISSION_MESSAGE);
  }

  // Used by task forms: new tasks should target in-progress courses by default.
  function getInProgressCourses() {
    return courses.filter(function (course) {
      return course.completed !== true;
    });
  }

  function getCourseCompletionPercent(course) {
    var completionPercent = Number(course && course.completionPercent);
    if (!Number.isFinite(completionPercent)) {
      return 0;
    }
    if (completionPercent < 0) {
      return 0;
    }
    if (completionPercent > 100) {
      return 100;
    }
    return completionPercent;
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

  function formatPercentage(value) {
    var rounded = Math.round(value * 100) / 100;
    return rounded.toFixed(2).replace(/\.?0+$/, "");
  }

  function getCourseCreditValue(course) {
    var parsedCredits = parseNumberOrNull(course && course.courseCredits);
    if (parsedCredits === null || parsedCredits <= 0) {
      return 1;
    }
    return parsedCredits;
  }

  function getCourseCurrentGrade(course) {
    var grade = parseNumberOrNull(course && course.currentAverage);
    if (grade === null || grade < 0 || grade > 100) {
      return null;
    }
    return grade;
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

  function getTaskGradeData(task) {
    var grade = parseNumberOrNull(task && task.calculatedGrade);
    if (grade === null || grade < 0 || grade > 100) {
      return null;
    }

    var weight = parseNumberOrNull(task && task.calculatedWeight);
    if (weight !== null && (weight < 0 || weight > 100)) {
      weight = null;
    }

    return {
      grade: grade,
      weight: weight
    };
  }

  function refreshTaskCourseOptions(selectedCourseId) {
    taskCourseCodeSelect.innerHTML = "";

    var availableCourses = getInProgressCourses().sort(compareCoursesByMostRecent);

    if (selectedCourseId) {
      var selectedCourse = null;
      for (var i = 0; i < courses.length; i += 1) {
        if (courses[i].id === selectedCourseId) {
          selectedCourse = courses[i];
          break;
        }
      }

      if (selectedCourse) {
        var selectedAlreadyIncluded = false;
        for (var j = 0; j < availableCourses.length; j += 1) {
          if (availableCourses[j].id === selectedCourse.id) {
            selectedAlreadyIncluded = true;
            break;
          }
        }

        if (!selectedAlreadyIncluded) {
          availableCourses.unshift(selectedCourse);
        }
      }
    }

    if (availableCourses.length === 0) {
      var noCoursesOption = document.createElement("option");
      noCoursesOption.value = "";
      noCoursesOption.textContent = "No in-progress courses";
      noCoursesOption.disabled = true;
      noCoursesOption.selected = true;
      taskCourseCodeSelect.appendChild(noCoursesOption);
      return false;
    }

    var chooseOption = document.createElement("option");
    chooseOption.value = "";
    chooseOption.textContent = "Select a course";
    chooseOption.disabled = true;
    chooseOption.selected = true;
    taskCourseCodeSelect.appendChild(chooseOption);

    availableCourses.forEach(function (course) {
      var option = document.createElement("option");
      option.value = course.id;
      option.textContent =
        course.courseCode +
        " " +
        courseTermLabel(course.courseTerm) +
        " " +
        course.courseYear +
        (course.completed === true ? " (Completed)" : "");
      if (selectedCourseId && selectedCourseId === course.id) {
        chooseOption.selected = false;
        option.selected = true;
      }
      taskCourseCodeSelect.appendChild(option);
    });

    return true;
  }

  // Render the Courses panel using the active course filter.
  function renderCourses() {
    coursesGrid.innerHTML = "";

    var orderedCourses = courses.slice().sort(compareCoursesByMostRecent);
    var visibleCourses = orderedCourses.filter(courseMatchesCurrentFilter);

    if (visibleCourses.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "course-empty-message";

      if (currentCourseFilter === "completed") {
        emptyMessage.textContent = "No completed courses.";
      } else if (currentCourseFilter === "all") {
        emptyMessage.textContent = "No courses yet. Click + Add Course to create one.";
      } else {
        emptyMessage.textContent = "No in-progress courses. Click + Add Course to create one.";
      }

      coursesGrid.appendChild(emptyMessage);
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

      var editButton = null;
      if (canEditCourse(course)) {
        editButton = document.createElement("button");
        editButton.className = "course-edit-btn";
        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.setAttribute("aria-label", "Edit course");
        editButton.addEventListener("click", function () {
          openEditCourseModal(course);
        });
      }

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
      courseCreditsText.textContent = "Credits: " + formatPercentage(getCourseCreditValue(course));

      var courseCurrentGrade = getCourseCurrentGrade(course);
      var courseGradeText = document.createElement("p");
      courseGradeText.className = "course-grade-text";
      if (courseCurrentGrade === null) {
        courseGradeText.textContent = "Current grade: N/A";
      } else {
        courseGradeText.textContent =
          "Current grade: " + formatPercentage(courseCurrentGrade) + "%";
      }

      var courseProgressPercent = getCourseCompletionPercent(course);

      var courseProgressText = document.createElement("p");
      courseProgressText.className = "course-progress-text";
      courseProgressText.textContent = "Tasks completed: " + courseProgressPercent + "%";

      var courseProgressBar = document.createElement("div");
      courseProgressBar.className = "course-progress-bar";

      var courseProgressFill = document.createElement("span");
      courseProgressFill.className = "course-progress-fill";
      courseProgressFill.style.width = courseProgressPercent + "%";

      courseProgressBar.appendChild(courseProgressFill);

      var courseStatusControl = document.createElement("label");
      courseStatusControl.className = "course-status-control";

      var courseStatusLabel = document.createElement("span");
      courseStatusLabel.className = "course-status-label";
      courseStatusLabel.textContent = "Completed";

      var courseCheckbox = document.createElement("input");
      courseCheckbox.className = "course-check checkbox checkbox-primary checkbox-sm";
      courseCheckbox.type = "checkbox";
      courseCheckbox.checked = course.completed === true;
      courseCheckbox.setAttribute("aria-label", "Mark course complete");
      courseCheckbox.addEventListener("change", function () {
        for (var i = 0; i < courses.length; i += 1) {
          if (courses[i].id === course.id) {
            courses[i].completed = courseCheckbox.checked;
            courses[i].updatedAt = Date.now();
            break;
          }
        }

        saveCourses();
        renderCourses();
        refreshTaskCourseOptions();
        renderStatistics();
      });

      courseStatusControl.appendChild(courseStatusLabel);
      courseStatusControl.appendChild(courseCheckbox);

      card.appendChild(deleteButton);
      if (editButton) {
        card.appendChild(editButton);
      }
      card.appendChild(courseCodeText);
      card.appendChild(courseNameText);
      card.appendChild(instructorText);
      card.appendChild(courseCreditsText);
      card.appendChild(courseGradeText);
      card.appendChild(courseProgressText);
      card.appendChild(courseProgressBar);
      card.appendChild(courseStatusControl);
      coursesGrid.appendChild(card);
    });
  }

  function getTaskFilterLabel(filterValue) {
    if (filterValue === "completed") {
      return "Completed";
    }
    if (filterValue === "all") {
      return "All";
    }
    return "Due";
  }

  function getTaskDueText(dueAt) {
    var diffMs = Number(dueAt) - Date.now();
    if (diffMs < 0) {
      diffMs = 0;
    }

    var totalMinutes = Math.floor(diffMs / (1000 * 60));
    var days = Math.floor(totalMinutes / (24 * 60));
    var hours = Math.floor((totalMinutes % (24 * 60)) / 60);
    var minutes = totalMinutes % 60;

    return "Due in " + days + " days, " + hours + " hours, and " + minutes + " minutes";
  }

  function compareTasksByDue(firstTask, secondTask) {
    var firstDueAt = Number(firstTask.dueAt) || 0;
    var secondDueAt = Number(secondTask.dueAt) || 0;

    if (firstDueAt !== secondDueAt) {
      return firstDueAt - secondDueAt;
    }

    return Number(firstTask.createdAt) - Number(secondTask.createdAt);
  }

  // Filter logic for the Assignments panel (Due / All / Completed).
  function taskMatchesCurrentFilter(task) {
    if (currentTaskFilter === "completed") {
      return task.completed === true;
    }

    if (currentTaskFilter === "all") {
      return true;
    }

    return task.completed !== true;
  }

  // Render the Assignments panel using the active task filter.
  function renderTasks() {
    tasksList.innerHTML = "";

    var orderedTasks = tasks.slice().sort(compareTasksByDue);
    var visibleTasks = orderedTasks.filter(taskMatchesCurrentFilter);

    if (visibleTasks.length === 0) {
      var emptyMessage = document.createElement("p");
      emptyMessage.className = "task-empty-message";
      emptyMessage.textContent = "No tasks in this view.";
      tasksList.appendChild(emptyMessage);
      return;
    }

    visibleTasks.forEach(function (task) {
      var taskItem = document.createElement("article");
      taskItem.className = "task-item";

      var taskDeleteButton = null;
      if (canDeleteTask(task)) {
        taskDeleteButton = document.createElement("button");
        taskDeleteButton.className = "task-delete-btn";
        taskDeleteButton.type = "button";
        taskDeleteButton.textContent = "X";
        taskDeleteButton.setAttribute("aria-label", "Delete assignment");
        taskDeleteButton.addEventListener("click", function () {
          openDeleteTaskModal(task);
        });
      }

      var taskInfo = document.createElement("div");
      taskInfo.className = "task-info";

      var taskMainText = document.createElement("p");
      taskMainText.className = "task-main-text";
      taskMainText.textContent =
        task.courseCode + " | " + getTaskTypeLabel(task.taskType) + ": " + task.taskTitle;
      if (isAdminManagedTask(task)) {
        taskMainText.textContent += " (Admin)";
      }

      var taskDueText = document.createElement("p");
      taskDueText.className = "task-due-text";
      taskDueText.textContent = getTaskDueText(task.dueAt);

      taskInfo.appendChild(taskMainText);
      taskInfo.appendChild(taskDueText);

      var earnedMark = parseNumberOrNull(task.earnedMark);
      var totalMark = parseNumberOrNull(task.totalMark);
      if (earnedMark !== null && totalMark !== null) {
        var taskMarksText = document.createElement("p");
        taskMarksText.className = "task-grade-text";
        taskMarksText.textContent =
          "Marks: " + formatPercentage(earnedMark) + "/" + formatPercentage(totalMark);
        taskInfo.appendChild(taskMarksText);
      }

      var taskGradeData = getTaskGradeData(task);
      if (taskGradeData) {
        var taskGradeText = document.createElement("p");
        taskGradeText.className = "task-grade-text";
        taskGradeText.textContent = "Grade: " + formatPercentage(taskGradeData.grade) + "%";
        if (taskGradeData.weight !== null) {
          taskGradeText.textContent += " | Weight: " + formatPercentage(taskGradeData.weight) + "%";
        }
        taskInfo.appendChild(taskGradeText);
      }

      var taskStatusControl = null;
      if (canToggleTaskCompletion(task)) {
        taskStatusControl = document.createElement("label");
        taskStatusControl.className = "task-status-control";

        var taskStatusLabel = document.createElement("span");
        taskStatusLabel.className = "task-status-label";
        taskStatusLabel.textContent = "Completed";

        var taskCheckbox = document.createElement("input");
        taskCheckbox.className = "task-check checkbox checkbox-primary checkbox-sm";
        taskCheckbox.type = "checkbox";
        taskCheckbox.checked = task.completed === true;
        taskCheckbox.setAttribute("aria-label", "Mark task complete");
        taskCheckbox.addEventListener("change", function () {
          for (var i = 0; i < tasks.length; i += 1) {
            if (tasks[i].id === task.id) {
              tasks[i].completed = taskCheckbox.checked;
              tasks[i].updatedAt = Date.now();
              break;
            }
          }
          saveTasks();
          renderTasks();
          renderCourses();
          renderStatistics();
        });

        taskStatusControl.appendChild(taskStatusLabel);
        taskStatusControl.appendChild(taskCheckbox);
      } else if (isAdminManagedTask(task)) {
        taskStatusControl = document.createElement("p");
        taskStatusControl.className = "task-status-label";
        taskStatusControl.textContent = "Submission closed";
      }

      var taskEditButton = null;
      if (canEditTask(task)) {
        taskEditButton = document.createElement("button");
        taskEditButton.className = "task-edit-btn";
        taskEditButton.type = "button";
        taskEditButton.textContent = "Edit";
        taskEditButton.setAttribute("aria-label", "Edit assignment");
        taskEditButton.addEventListener("click", function () {
          openEditTaskModal(task);
        });
      }

      var taskActions = document.createElement("div");
      taskActions.className = "task-actions";
      if (taskEditButton) {
        taskActions.appendChild(taskEditButton);
      }
      if (taskStatusControl) {
        taskActions.appendChild(taskStatusControl);
      }

      if (taskDeleteButton) {
        taskItem.appendChild(taskDeleteButton);
      }
      taskItem.appendChild(taskInfo);
      taskItem.appendChild(taskActions);
      tasksList.appendChild(taskItem);
    });
  }

  // Display server-computed summary metrics.
  function renderStatistics() {
    var summary = normalizeStudentSummary(studentSummary);
    studentSummary = summary;

    if (summary.currentAverage === null) {
      statsCurrentAverage.textContent = "N/A";
    } else {
      statsCurrentAverage.textContent = formatPercentage(summary.currentAverage) + "%";
    }

    statsUpcomingCount.textContent = String(summary.upcomingCount);
    statsCompletionRate.textContent = formatPercentage(summary.completionRate) + "%";
  }

  // Update selected course filter and refresh only the Courses panel.
  function setCourseFilter(nextFilter) {
    if (nextFilter !== "in-progress" && nextFilter !== "all" && nextFilter !== "completed") {
      return;
    }

    currentCourseFilter = nextFilter;
    courseFilterButton.textContent = getCourseFilterLabel(nextFilter);
    closeCourseFilterMenu();
    renderCourses();
  }

  function openCourseFilterMenu() {
    courseFilterMenu.hidden = false;
    courseFilterButton.setAttribute("aria-expanded", "true");
  }

  function closeCourseFilterMenu() {
    courseFilterMenu.hidden = true;
    courseFilterButton.setAttribute("aria-expanded", "false");
  }

  // Update selected task filter and refresh only the Assignments panel.
  function setTaskFilter(nextFilter) {
    if (nextFilter !== "due" && nextFilter !== "all" && nextFilter !== "completed") {
      return;
    }

    currentTaskFilter = nextFilter;
    taskFilterButton.textContent = getTaskFilterLabel(nextFilter);
    closeTaskFilterMenu();
    renderTasks();
  }

  function openTaskFilterMenu() {
    taskFilterMenu.hidden = false;
    taskFilterButton.setAttribute("aria-expanded", "true");
  }

  function closeTaskFilterMenu() {
    taskFilterMenu.hidden = true;
    taskFilterButton.setAttribute("aria-expanded", "false");
  }

  function showCourseFormMessage(message) {
    courseFormMessage.hidden = false;
    courseFormMessage.textContent = message;
  }

  function hideCourseFormMessage() {
    courseFormMessage.hidden = true;
    courseFormMessage.textContent = "";
  }

  function showTaskFormMessage(message) {
    taskFormMessage.hidden = false;
    taskFormMessage.textContent = message;
  }

  function hideTaskFormMessage() {
    taskFormMessage.hidden = true;
    taskFormMessage.textContent = "";
  }

  function setCourseModalCreateMode() {
    courseModalMode = "create";
    courseIdPendingEdit = null;
    courseModalTitle.textContent = "Add New Course";
    courseSubmitButton.textContent = "Create";
    courseSourceInput.disabled = false;
    courseTemplateSelect.disabled = courseSourceInput.value !== "template";
  }

  function setCourseModalEditMode(course) {
    courseModalMode = "edit";
    courseIdPendingEdit = course.id;
    courseModalTitle.textContent = "Edit Course";
    courseSubmitButton.textContent = "Save";
    courseSourceInput.value = "custom";
    courseSourceInput.disabled = true;
    courseTemplateSelect.disabled = true;
    courseTemplateSelect.required = false;
    setManualCourseFieldsDisabled(false);
  }

  function syncTaskWeightRequirement() {
    taskWeightInput.required = false;
    taskTotalMarkInput.required = addTaskForm.taskEarnedMark.value.trim() !== "";
  }

  function setTaskModalCreateMode() {
    taskModalMode = "create";
    taskIdPendingEdit = null;
    taskModalTitle.textContent = "Add New Task";
    taskSubmitButton.textContent = "Create";
  }

  function setTaskModalEditMode(taskId) {
    taskModalMode = "edit";
    taskIdPendingEdit = taskId;
    taskModalTitle.textContent = "Edit Assignment";
    taskSubmitButton.textContent = "Save";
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

  function formatTranscriptNumber(value) {
    var parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return "N/A";
    }
    return formatPercentage(parsed);
  }

  function formatTranscriptDate(timestamp) {
    var date = new Date(Number(timestamp));
    if (Number.isNaN(date.getTime())) {
      return "N/A";
    }
    return date.toLocaleString();
  }

  function setTranscriptActionMessage(message, isError) {
    transcriptActionMessage.hidden = false;
    transcriptActionMessage.textContent = message;
    transcriptActionMessage.classList.toggle("is-error", isError === true);
  }

  function clearTranscriptActionMessage() {
    transcriptActionMessage.hidden = true;
    transcriptActionMessage.textContent = "";
    transcriptActionMessage.classList.remove("is-error");
  }

  function setTranscriptModalMessage(message, isError) {
    transcriptModalMessage.hidden = false;
    transcriptModalMessage.textContent = message;
    transcriptModalMessage.classList.toggle("is-error", isError === true);
  }

  function clearTranscriptModalMessage() {
    transcriptModalMessage.hidden = true;
    transcriptModalMessage.textContent = "";
    transcriptModalMessage.classList.remove("is-error");
  }

  function clearTranscriptPreview() {
    transcriptPreview.innerHTML = "";
  }

  function triggerDownload(blob, fileName) {
    var downloadUrl = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = downloadUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(downloadUrl);
  }

  function createTranscriptSummaryItem(label, value) {
    var item = document.createElement("article");
    item.className = "transcript-summary-item";

    var itemLabel = document.createElement("p");
    itemLabel.className = "transcript-summary-label";
    itemLabel.textContent = label;

    var itemValue = document.createElement("p");
    itemValue.className = "transcript-summary-value";
    itemValue.textContent = value;

    item.appendChild(itemLabel);
    item.appendChild(itemValue);
    return item;
  }

  function appendTranscriptCell(row, value) {
    var cell = document.createElement("td");
    cell.textContent = value;
    row.appendChild(cell);
  }

  function renderTranscriptPreview(transcript) {
    clearTranscriptPreview();

    var studentLine = document.createElement("p");
    studentLine.className = "transcript-student-line";
    studentLine.textContent =
      "Student: " +
      (transcript.student && transcript.student.fullName ? transcript.student.fullName : "N/A") +
      " | Email: " +
      (transcript.student && transcript.student.email ? transcript.student.email : "N/A");
    transcriptPreview.appendChild(studentLine);

    var generatedLine = document.createElement("p");
    generatedLine.className = "transcript-student-line";
    generatedLine.textContent = "Generated: " + formatTranscriptDate(transcript.generatedAt);
    transcriptPreview.appendChild(generatedLine);

    var summaryGrid = document.createElement("div");
    summaryGrid.className = "transcript-summary-grid";
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Cumulative Average (%)",
        formatTranscriptNumber(transcript.summary && transcript.summary.cumulativeAverage)
      )
    );
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Estimated GPA (4.3)",
        formatTranscriptNumber(transcript.summary && transcript.summary.cumulativeGpa)
      )
    );
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Credits Completed",
        formatTranscriptNumber(transcript.summary && transcript.summary.creditsCompleted)
      )
    );
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Credits Attempted",
        formatTranscriptNumber(transcript.summary && transcript.summary.creditsAttempted)
      )
    );
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Completed Courses",
        String(transcript.summary && transcript.summary.completedCourses ? transcript.summary.completedCourses : 0)
      )
    );
    summaryGrid.appendChild(
      createTranscriptSummaryItem(
        "Total Courses",
        String(transcript.summary && transcript.summary.totalCourses ? transcript.summary.totalCourses : 0)
      )
    );
    transcriptPreview.appendChild(summaryGrid);

    if (!transcript.courses || transcript.courses.length === 0) {
      var emptyState = document.createElement("p");
      emptyState.className = "transcript-empty-state";
      emptyState.textContent = "No courses available for this transcript.";
      transcriptPreview.appendChild(emptyState);
      return;
    }

    var tableWrap = document.createElement("div");
    tableWrap.className = "transcript-table-wrap";

    var table = document.createElement("table");
    table.className = "transcript-table";

    var header = document.createElement("thead");
    var headerRow = document.createElement("tr");
    [
      "Course",
      "Term",
      "Year",
      "Instructor",
      "Credits",
      "Status",
      "Average (%)",
      "Letter",
      "GPA",
      "Assessments"
    ].forEach(function (label) {
      var headerCell = document.createElement("th");
      headerCell.textContent = label;
      headerRow.appendChild(headerCell);
    });
    header.appendChild(headerRow);
    table.appendChild(header);

    var body = document.createElement("tbody");
    transcript.courses.forEach(function (course) {
      var row = document.createElement("tr");
      appendTranscriptCell(row, (course.courseCode || "") + " - " + (course.courseName || ""));
      appendTranscriptCell(row, course.termLabel || course.term || "N/A");
      appendTranscriptCell(row, String(course.year || "N/A"));
      appendTranscriptCell(row, course.instructorName || "N/A");
      appendTranscriptCell(row, formatTranscriptNumber(course.credits));
      appendTranscriptCell(row, course.status || "N/A");
      appendTranscriptCell(row, formatTranscriptNumber(course.courseAverage));
      appendTranscriptCell(row, course.letterGrade || "N/A");
      appendTranscriptCell(row, formatTranscriptNumber(course.gpa));
      appendTranscriptCell(
        row,
        String(course.completedAssessments || 0) + "/" + String(course.assessmentsCount || 0)
      );
      body.appendChild(row);
    });
    table.appendChild(body);

    tableWrap.appendChild(table);
    transcriptPreview.appendChild(tableWrap);
  }

  function openTranscriptModal() {
    transcriptModal.hidden = false;
    updateBodyModalState();
  }

  function closeTranscriptModal() {
    transcriptModal.hidden = true;
    updateBodyModalState();
  }

  async function openTranscriptModalAndLoad() {
    openTranscriptModal();
    clearTranscriptPreview();
    setTranscriptModalMessage("Loading transcript...", false);

    try {
      var payload = await window.SCCApp.getStudentTranscript();
      if (!payload || !payload.ok || !payload.transcript) {
        throw new Error(payload && payload.message ? payload.message : "Could not load transcript.");
      }

      latestTranscript = payload.transcript;
      clearTranscriptModalMessage();
      renderTranscriptPreview(latestTranscript);
    } catch (error) {
      setTranscriptModalMessage(error && error.message ? error.message : "Could not load transcript.", true);
    }
  }

  async function downloadTranscript(format) {
    var formatLabel = format === "csv" ? "CSV" : "PDF";
    var button = format === "csv" ? downloadTranscriptCsvButton : downloadTranscriptPdfButton;
    var originalButtonText = button.textContent;
    clearTranscriptActionMessage();

    button.disabled = true;
    button.textContent = "Downloading...";

    try {
      var response =
        format === "csv"
          ? await window.SCCApp.downloadStudentTranscriptCsv()
          : await window.SCCApp.downloadStudentTranscriptPdf();

      if (!response || !response.ok || !response.blob) {
        throw new Error(response && response.message ? response.message : "Could not download transcript.");
      }

      var fileName = response.fileName || "unofficial-transcript." + format;
      triggerDownload(response.blob, fileName);
      setTranscriptActionMessage("Transcript downloaded (" + formatLabel + ").", false);
    } catch (error) {
      setTranscriptActionMessage(
        error && error.message ? error.message : "Could not download transcript.",
        true
      );
    }

    button.disabled = false;
    button.textContent = originalButtonText;
  }

  function openCourseModal() {
    addCourseForm.reset();
    setCourseModalCreateMode();
    courseSourceInput.value = "custom";
    refreshEnabledTemplates().finally(function () {
      syncCourseSourceMode();
    });
    courseModal.hidden = false;
    hideCourseFormMessage();
    updateBodyModalState();

    var firstInput = document.getElementById("courseCodeInput");
    if (firstInput) {
      firstInput.focus();
    }
  }

  function closeCourseModal() {
    courseModal.hidden = true;
    addCourseForm.reset();
    setCourseModalCreateMode();
    courseSourceInput.value = "custom";
    syncCourseSourceMode();
    hideCourseFormMessage();
    updateBodyModalState();
  }

  function openEditCourseModal(course) {
    if (!canEditCourse(course)) {
      showCourseEditPermissionError();
      return;
    }

    addCourseForm.reset();
    setCourseModalEditMode(course);
    courseCodeInput.value = course.courseCode || "";
    courseNameInput.value = course.courseName || "";
    courseTermInput.value = course.courseTerm || "winter";
    courseYearInput.value = course.courseYear || "";
    courseCreditsInput.value = course.courseCredits || "";
    courseInstructorInput.value = course.instructorName || "";
    hideCourseFormMessage();
    courseModal.hidden = false;
    updateBodyModalState();
    courseCodeInput.focus();
  }

  function openDeleteCourseModal(course) {
    courseIdPendingDelete = course.id;
    deleteCourseText.textContent =
      "Are you sure you want to delete " +
      course.courseCode +
      " " +
      courseTermLabel(course.courseTerm) +
      " " +
      course.courseYear +
      "? Everything related to this course will be deleted.";

    deleteCourseModal.hidden = false;
    updateBodyModalState();
  }

  function closeDeleteCourseModal() {
    deleteCourseModal.hidden = true;
    courseIdPendingDelete = null;
    updateBodyModalState();
  }

  function openTaskModal() {
    addTaskForm.reset();
    setTaskModalCreateMode();
    syncTaskWeightRequirement();
    taskModal.hidden = false;
    hideTaskFormMessage();
    updateBodyModalState();

    var hasCourses = refreshTaskCourseOptions();
    if (!hasCourses) {
      showTaskFormMessage("Please add an in-progress course first.");
    }

    taskCourseCodeSelect.focus();
  }

  function openEditTaskModal(task) {
    if (!canEditTask(task)) {
      showTaskEditPermissionError();
      return;
    }

    addTaskForm.reset();
    setTaskModalEditMode(task.id);
    taskModal.hidden = false;
    hideTaskFormMessage();
    updateBodyModalState();

    var hasCourses = refreshTaskCourseOptions(task.courseId);
    if (!hasCourses) {
      showTaskFormMessage("Please add an in-progress course first.");
    }

    addTaskForm.taskCourseCode.value = task.courseId || "";
    addTaskForm.taskType.value = task.taskType || "assignment";
    addTaskForm.taskTitle.value = task.taskTitle || "";
    addTaskForm.taskDueDate.value = toInputDateFromTimestamp(task.dueAt);
    addTaskForm.taskDueTime.value = toInputTimeFromTimestamp(task.dueAt);
    addTaskForm.taskEarnedMark.value =
      task.earnedMark === null || task.earnedMark === undefined ? "" : task.earnedMark;
    addTaskForm.taskTotalMark.value =
      task.totalMark === null || task.totalMark === undefined ? "" : task.totalMark;
    addTaskForm.taskGrade.value = task.grade === null || task.grade === undefined ? "" : task.grade;
    addTaskForm.taskWeight.value = task.weight === null || task.weight === undefined ? "" : task.weight;
    syncTaskWeightRequirement();
    taskCourseCodeSelect.focus();
  }

  function closeTaskModal() {
    taskModal.hidden = true;
    addTaskForm.reset();
    setTaskModalCreateMode();
    syncTaskWeightRequirement();
    hideTaskFormMessage();
    updateBodyModalState();
  }

  function openDeleteTaskModal(task) {
    if (!canDeleteTask(task)) {
      return;
    }

    taskIdPendingDelete = task.id;
    deleteTaskText.textContent =
      "Are you sure you want to delete " + task.courseCode + ": " + task.taskTitle + "?";
    deleteTaskModal.hidden = false;
    updateBodyModalState();
  }

  function closeDeleteTaskModal() {
    deleteTaskModal.hidden = true;
    taskIdPendingDelete = null;
    updateBodyModalState();
  }

  // General UI interactions for modals, delete actions, and quick controls.
  viewTranscriptButton.addEventListener("click", function () {
    openTranscriptModalAndLoad();
  });

  downloadTranscriptPdfButton.addEventListener("click", function () {
    downloadTranscript("pdf");
  });

  downloadTranscriptCsvButton.addEventListener("click", function () {
    downloadTranscript("csv");
  });

  closeTranscriptModalButton.addEventListener("click", function () {
    closeTranscriptModal();
  });

  transcriptModal.addEventListener("click", function (event) {
    if (event.target === transcriptModal) {
      closeTranscriptModal();
    }
  });

  openCourseModalButton.addEventListener("click", function () {
    openCourseModal();
  });

  courseSourceInput.addEventListener("change", function () {
    syncCourseSourceMode();
  });

  closeCourseModalButton.addEventListener("click", function () {
    closeCourseModal();
  });

  courseModal.addEventListener("click", function (event) {
    if (event.target === courseModal) {
      closeCourseModal();
    }
  });

  closeDeleteCourseModalButton.addEventListener("click", function () {
    closeDeleteCourseModal();
  });

  cancelDeleteCourseButton.addEventListener("click", function () {
    closeDeleteCourseModal();
  });

  confirmDeleteCourseButton.addEventListener("click", function () {
    if (!courseIdPendingDelete) {
      closeDeleteCourseModal();
      return;
    }

    var deletedCourse = null;
    for (var i = 0; i < courses.length; i += 1) {
      if (courses[i].id === courseIdPendingDelete) {
        deletedCourse = courses[i];
        break;
      }
    }

    courses = courses.filter(function (course) {
      return course.id !== courseIdPendingDelete;
    });

    if (deletedCourse) {
      tasks = tasks.filter(function (task) {
        if (task.courseId && task.courseId === deletedCourse.id) {
          return false;
        }

        if (!task.courseId && task.courseCode === deletedCourse.courseCode) {
          return false;
        }

        return true;
      });
    }

    saveCourses();
    saveTasks();
    renderCourses();
    renderTasks();
    refreshTaskCourseOptions();
    renderStatistics();
    closeDeleteCourseModal();
  });

  deleteCourseModal.addEventListener("click", function (event) {
    if (event.target === deleteCourseModal) {
      closeDeleteCourseModal();
    }
  });

  openTaskModalButton.addEventListener("click", function () {
    openTaskModal();
  });

  taskGradeInput.addEventListener("input", function () {
    syncTaskWeightRequirement();
  });

  taskEarnedMarkInput.addEventListener("input", function () {
    syncTaskWeightRequirement();
  });

  addTaskForm.taskDueDate.addEventListener("focus", function () {
    openNativePicker(addTaskForm.taskDueDate);
  });

  addTaskForm.taskDueDate.addEventListener("click", function () {
    openNativePicker(addTaskForm.taskDueDate);
  });

  addTaskForm.taskDueTime.addEventListener("focus", function () {
    openNativePicker(addTaskForm.taskDueTime);
  });

  addTaskForm.taskDueTime.addEventListener("click", function () {
    openNativePicker(addTaskForm.taskDueTime);
  });

  closeTaskModalButton.addEventListener("click", function () {
    closeTaskModal();
  });

  taskModal.addEventListener("click", function (event) {
    if (event.target === taskModal) {
      closeTaskModal();
    }
  });

  closeDeleteTaskModalButton.addEventListener("click", function () {
    closeDeleteTaskModal();
  });

  cancelDeleteTaskButton.addEventListener("click", function () {
    closeDeleteTaskModal();
  });

  confirmDeleteTaskButton.addEventListener("click", function () {
    if (!taskIdPendingDelete) {
      closeDeleteTaskModal();
      return;
    }

    tasks = tasks.filter(function (task) {
      return task.id !== taskIdPendingDelete;
    });

    saveTasks();
    renderTasks();
    renderCourses();
    renderStatistics();
    closeDeleteTaskModal();
  });

  deleteTaskModal.addEventListener("click", function (event) {
    if (event.target === deleteTaskModal) {
      closeDeleteTaskModal();
    }
  });

  // Course filter dropdown interactions.
  courseFilterButton.addEventListener("click", function (event) {
    event.stopPropagation();
    if (courseFilterMenu.hidden) {
      openCourseFilterMenu();
      return;
    }
    closeCourseFilterMenu();
  });

  courseFilterMenu.addEventListener("click", function (event) {
    event.stopPropagation();
    var target = event.target;
    if (!target || !target.hasAttribute("data-course-filter-option")) {
      return;
    }

    var nextFilter = target.getAttribute("data-course-filter-option");
    setCourseFilter(nextFilter);
  });

  // Task filter dropdown interactions.
  taskFilterButton.addEventListener("click", function (event) {
    event.stopPropagation();
    if (taskFilterMenu.hidden) {
      openTaskFilterMenu();
      return;
    }
    closeTaskFilterMenu();
  });

  taskFilterMenu.addEventListener("click", function (event) {
    event.stopPropagation();
    var target = event.target;
    if (!target || !target.hasAttribute("data-task-filter-option")) {
      return;
    }

    var nextFilter = target.getAttribute("data-task-filter-option");
    setTaskFilter(nextFilter);
  });

  document.addEventListener("click", function () {
    closeTaskFilterMenu();
    closeCourseFilterMenu();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !transcriptModal.hidden) {
      closeTranscriptModal();
      return;
    }

    if (event.key === "Escape" && !deleteTaskModal.hidden) {
      closeDeleteTaskModal();
      return;
    }

    if (event.key === "Escape" && !deleteCourseModal.hidden) {
      closeDeleteCourseModal();
      return;
    }

    if (event.key === "Escape" && !courseModal.hidden) {
      closeCourseModal();
      return;
    }

    if (event.key === "Escape" && !taskModal.hidden) {
      closeTaskModal();
      return;
    }

    if (event.key === "Escape" && !taskFilterMenu.hidden) {
      closeTaskFilterMenu();
      return;
    }

    if (event.key === "Escape" && !courseFilterMenu.hidden) {
      closeCourseFilterMenu();
    }
  });

  // Course creation flow: either from admin template or custom input.
  addCourseForm.addEventListener("submit", function (event) {
    event.preventDefault();

    var sourceMode = courseModalMode === "edit" ? "custom" : addCourseForm.courseSource.value;
    var courseCode = "";
    var courseName = "";
    var courseTerm = "";
    var courseYear = 0;
    var courseCredits = 0;
    var instructorName = "";
    var templateId = null;

    if (sourceMode === "template") {
      var selectedTemplateId = addCourseForm.courseTemplate.value;
      if (!selectedTemplateId) {
        showCourseFormMessage("Please select a course.");
        return;
      }

      var templates = loadEnabledAdminCourseTemplates();
      var selectedTemplate = null;
      for (var i = 0; i < templates.length; i += 1) {
        if (templates[i].id === selectedTemplateId) {
          selectedTemplate = templates[i];
          break;
        }
      }

      if (!selectedTemplate) {
        showCourseFormMessage("Selected course is unavailable. Try again.");
        syncCourseSourceMode();
        return;
      }

      templateId = selectedTemplate.id;
      courseCode = (selectedTemplate.courseCode || "").trim();
      courseName = (selectedTemplate.courseName || "").trim();
      courseTerm = selectedTemplate.courseTerm || "winter";
      courseYear = Number(selectedTemplate.courseYear);
      courseCredits = Number(selectedTemplate.courseCredits);
      instructorName = (selectedTemplate.instructorName || "").trim();
    } else {
      courseCode = addCourseForm.courseCode.value.trim();
      courseName = addCourseForm.courseName.value.trim();
      courseTerm = addCourseForm.courseTerm.value;
      courseYear = Number(addCourseForm.courseYear.value);
      courseCredits = Number(addCourseForm.courseCredits.value);
      instructorName = addCourseForm.courseInstructor.value.trim();
    }

    if (!courseCode || !courseName || !courseTerm || !courseYear || Number.isNaN(courseCredits) || !instructorName) {
      showCourseFormMessage("Please complete all fields.");
      return;
    }

    if (courseYear < 2000 || courseYear > 2100) {
      showCourseFormMessage("Please enter a valid year.");
      return;
    }

    if (courseCredits <= 0) {
      showCourseFormMessage("Please enter valid course credits.");
      return;
    }

    if (courseModalMode === "edit" && courseIdPendingEdit) {
      var editedCourse = null;
      for (var i = 0; i < courses.length; i += 1) {
        if (courses[i].id === courseIdPendingEdit) {
          editedCourse = courses[i];
          break;
        }
      }

      if (!editedCourse) {
        showCourseFormMessage("Could not edit this course. Please try again.");
        return;
      }

      if (!canEditCourse(editedCourse)) {
        showCourseFormMessage(COURSE_EDIT_PERMISSION_MESSAGE);
        showCourseEditPermissionError();
        return;
      }

      var oldCourseCode = editedCourse.courseCode;
      editedCourse.courseCode = courseCode;
      editedCourse.courseName = courseName;
      editedCourse.courseTerm = courseTerm;
      editedCourse.courseYear = courseYear;
      editedCourse.courseCredits = courseCredits;
      editedCourse.instructorName = instructorName;
      editedCourse.updatedAt = Date.now();

      tasks.forEach(function (task) {
        if (task.courseId === editedCourse.id || (!task.courseId && task.courseCode === oldCourseCode)) {
          task.courseId = editedCourse.id;
          task.courseCode = editedCourse.courseCode;
          task.updatedAt = Date.now();
        }
      });

      saveCourses();
      saveTasks();
      renderCourses();
      renderTasks();
      refreshTaskCourseOptions(editedCourse.id);
      renderStatistics();
      closeCourseModal();
      return;
    }

    var newCourse = {
      id: "course-" + Date.now(),
      courseCode: courseCode,
      courseName: courseName,
      courseTerm: courseTerm,
      courseYear: courseYear,
      courseCredits: courseCredits,
      instructorName: instructorName,
      templateId: templateId,
      completed: false,
      createdAt: Date.now()
    };

    courses.push(newCourse);
    saveCourses();
    renderCourses();
    refreshTaskCourseOptions(newCourse.id);
    renderStatistics();
    closeCourseModal();
  });

  // Task creation/edit flow with validation and optional grade weighting.
  addTaskForm.addEventListener("submit", function (event) {
    event.preventDefault();

    var selectedCourseId = addTaskForm.taskCourseCode.value;
    var taskType = addTaskForm.taskType.value;
    var taskTitle = addTaskForm.taskTitle.value.trim();
    var taskDueDate = addTaskForm.taskDueDate.value;
    var taskDueTime = addTaskForm.taskDueTime.value;
    var taskEarnedMarkText = addTaskForm.taskEarnedMark.value.trim();
    var taskTotalMarkText = addTaskForm.taskTotalMark.value.trim();
    var taskGradeText = addTaskForm.taskGrade.value.trim();
    var taskWeightText = addTaskForm.taskWeight.value.trim();

    if (!selectedCourseId || !taskType || !taskTitle || !taskDueDate || !taskDueTime) {
      showTaskFormMessage("Please complete all fields.");
      return;
    }

    var selectedCourse = null;
    var allowCompletedCourses = taskModalMode === "edit";
    for (var i = 0; i < courses.length; i += 1) {
      if (courses[i].id !== selectedCourseId) {
        continue;
      }

      if (allowCompletedCourses || courses[i].completed !== true) {
        selectedCourse = courses[i];
      }
      break;
    }

    if (!selectedCourse) {
      if (taskModalMode === "edit") {
        showTaskFormMessage("Please select a valid course.");
        refreshTaskCourseOptions(selectedCourseId);
      } else {
        showTaskFormMessage("Please select an in-progress course.");
        refreshTaskCourseOptions();
      }
      return;
    }

    var dueAt = new Date(taskDueDate + "T" + taskDueTime).getTime();
    if (Number.isNaN(dueAt)) {
      showTaskFormMessage("Please enter a valid due date and time.");
      return;
    }

    var taskEarnedMark = parseNumberOrNull(taskEarnedMarkText);
    var taskTotalMark = parseNumberOrNull(taskTotalMarkText);
    var taskGrade = parseNumberOrNull(taskGradeText);
    var taskWeight = parseNumberOrNull(taskWeightText);

    if (taskEarnedMark === null && taskTotalMark !== null) {
      showTaskFormMessage("Please add earned marks when adding total marks.");
      return;
    }

    if (taskEarnedMark !== null && taskTotalMark === null) {
      showTaskFormMessage("Total marks are required when earned marks are entered.");
      return;
    }

    if (taskEarnedMark !== null && taskEarnedMark < 0) {
      showTaskFormMessage("Earned marks must be 0 or greater.");
      return;
    }

    if (taskTotalMark !== null && taskTotalMark <= 0) {
      showTaskFormMessage("Total marks must be greater than 0.");
      return;
    }

    if (taskEarnedMark !== null && taskTotalMark !== null && taskEarnedMark > taskTotalMark) {
      showTaskFormMessage("Earned marks cannot be greater than total marks.");
      return;
    }

    if (taskGrade !== null && (taskGrade < 0 || taskGrade > 100)) {
      showTaskFormMessage("Grade must be between 0 and 100.");
      return;
    }

    if (taskWeight !== null && (taskWeight < 0 || taskWeight > 100)) {
      showTaskFormMessage("Weight must be between 0 and 100.");
      return;
    }

    if (taskModalMode === "edit" && taskIdPendingEdit) {
      var updatedTask = false;
      for (var j = 0; j < tasks.length; j += 1) {
        if (tasks[j].id === taskIdPendingEdit) {
          if (!canEditTask(tasks[j])) {
            showTaskFormMessage(TASK_EDIT_PERMISSION_MESSAGE);
            return;
          }

          tasks[j].courseId = selectedCourse.id;
          tasks[j].courseCode = selectedCourse.courseCode;
          tasks[j].taskType = taskType;
          tasks[j].taskTitle = taskTitle;
          tasks[j].dueAt = dueAt;
          tasks[j].earnedMark = taskEarnedMark;
          tasks[j].totalMark = taskTotalMark;
          tasks[j].grade = taskGrade;
          tasks[j].weight = taskWeight;
          tasks[j].updatedAt = Date.now();
          updatedTask = true;
          break;
        }
      }

      if (!updatedTask) {
        showTaskFormMessage("Could not update this assignment. Please try again.");
        return;
      }
    } else {
      var newTask = {
        id: "task-" + Date.now(),
        courseId: selectedCourse.id,
        courseCode: selectedCourse.courseCode,
        taskType: taskType,
        taskTitle: taskTitle,
        dueAt: dueAt,
        completed: false,
        earnedMark: taskEarnedMark,
        totalMark: taskTotalMark,
        grade: taskGrade,
        weight: taskWeight,
        createdAt: Date.now()
      };

      tasks.push(newTask);
    }

    saveTasks();
    renderTasks();
    renderCourses();
    renderStatistics();
    closeTaskModal();
  });

  async function initializeDashboard() {
    try {
      var studentState = await window.SCCApp.getStudentState();
      applyServerStudentState(studentState);
    } catch (error) {
      console.error("Could not load student state:", error);
      courses = [];
      tasks = [];
      enabledAdminCourseTemplates = [];
      studentSummary = normalizeStudentSummary(null);
    }

    stateHydrated = true;
    setCourseModalCreateMode();
    setTaskModalCreateMode();
    syncTaskWeightRequirement();
    syncCourseSourceMode();
    setCourseFilter("in-progress");
    setTaskFilter("due");
    refreshTaskCourseOptions();
    renderCourses();
    renderTasks();
    renderStatistics();
    clearTranscriptActionMessage();
    clearTranscriptModalMessage();
    clearTranscriptPreview();
    transcriptModal.hidden = true;
    updateBodyModalState();
  }

  initializeDashboard();
})();
