(async function () {
  var body = document.body;
  var requiredRole = body.getAttribute("data-required-role");
  var DASHBOARD_THEME_KEY = "scc_dashboard_theme";
  var ADMIN_VIEW_MODE_KEY = "scc_admin_view_mode";
  var themeToggleInputs = document.querySelectorAll("[data-theme-toggle]");
  var studentModeButtons = document.querySelectorAll("[data-student-mode-button]");
  var adminModeButtons = document.querySelectorAll("[data-admin-mode-button]");
  var currentUser = await window.SCCApp.getCurrentUser();

  function getAdminViewMode() {
    if (!currentUser || currentUser.role !== "admin") {
      localStorage.removeItem(ADMIN_VIEW_MODE_KEY);
      return "admin";
    }
    return localStorage.getItem(ADMIN_VIEW_MODE_KEY) === "student" ? "student" : "admin";
  }

  function setButtonsVisibility(buttons, visible) {
    buttons.forEach(function (button) {
      button.hidden = !visible;
    });
  }

  if (!currentUser) {
    window.location.href = "sign-in.html";
    return;
  }

  var adminViewMode = getAdminViewMode();
  var adminInStudentMode =
    !!currentUser && currentUser.role === "admin" && adminViewMode === "student";

  if (requiredRole && currentUser.role !== requiredRole) {
    var allowAdminStudentMode = requiredRole === "student" && adminInStudentMode;
    if (!allowAdminStudentMode) {
      if (currentUser.role === "admin") {
        window.location.href = "dashboard-admin.html";
      } else {
        window.location.href = "dashboard-student.html";
      }
      return;
    }
  }

  if (currentUser.role !== "admin") {
    localStorage.removeItem(ADMIN_VIEW_MODE_KEY);
  }

  if (requiredRole === "admin" && currentUser.role === "admin") {
    localStorage.setItem(ADMIN_VIEW_MODE_KEY, "admin");
  }

  if (requiredRole === "student" && currentUser.role === "admin") {
    localStorage.setItem(ADMIN_VIEW_MODE_KEY, "student");
  }

  setButtonsVisibility(studentModeButtons, currentUser.role === "admin");
  setButtonsVisibility(adminModeButtons, currentUser.role === "admin");

  studentModeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (currentUser.role !== "admin") {
        return;
      }
      localStorage.setItem(ADMIN_VIEW_MODE_KEY, "student");
      window.location.href = "dashboard-student.html";
    });
  });

  adminModeButtons.forEach(function (button) {
    button.addEventListener("click", function () {
      if (currentUser.role !== "admin") {
        return;
      }
      localStorage.setItem(ADMIN_VIEW_MODE_KEY, "admin");
      window.location.href = "dashboard-admin.html";
    });
  });

  function buildDisplayName(user) {
    var fullName = String(user.fullName || "").trim();
    if (fullName) {
      return fullName;
    }
    var firstName = user.firstName || "";
    var lastName = user.lastName || "";
    var fallbackName = (firstName + " " + lastName).trim();
    return fallbackName || user.email;
  }

  function buildInitials(user) {
    var firstInitial = user.firstName ? user.firstName.charAt(0) : "";
    var lastInitial = user.lastName ? user.lastName.charAt(0) : "";
    if (!firstInitial && !lastInitial && user.fullName) {
      var split = user.fullName.trim().split(/\s+/);
      firstInitial = split[0] ? split[0].charAt(0) : "";
      lastInitial = split[1] ? split[1].charAt(0) : "";
    }
    if (!firstInitial && !lastInitial && user.email) {
      firstInitial = user.email.charAt(0);
    }
    return (firstInitial + lastInitial).toUpperCase();
  }

  var displayName = buildDisplayName(currentUser);
  var initials = buildInitials(currentUser);
  var roleLabel = currentUser.role === "admin" ? "Admin" : "Student";

  document.querySelectorAll("[data-user-name]").forEach(function (element) {
    element.textContent = displayName;
  });

  document.querySelectorAll("[data-user-role]").forEach(function (element) {
    element.textContent = roleLabel;
  });

  document.querySelectorAll("[data-user-initials]").forEach(function (element) {
    element.textContent = initials;
  });

  function applyDashboardTheme(themeName) {
    var normalizedTheme = themeName === "dark" ? "dark" : "light";
    body.setAttribute("data-theme", normalizedTheme);
    themeToggleInputs.forEach(function (input) {
      input.checked = normalizedTheme === "dark";
    });
  }

  function getSavedDashboardTheme() {
    var savedTheme = localStorage.getItem(DASHBOARD_THEME_KEY);
    if (savedTheme === "dark" || savedTheme === "light") {
      return savedTheme;
    }
    return "light";
  }

  applyDashboardTheme(getSavedDashboardTheme());

  themeToggleInputs.forEach(function (input) {
    input.addEventListener("change", function () {
      var nextTheme = input.checked ? "dark" : "light";
      applyDashboardTheme(nextTheme);
      localStorage.setItem(DASHBOARD_THEME_KEY, nextTheme);
    });
  });

  function closeAllMenus() {
    var menus = document.querySelectorAll("[data-user-menu]");
    menus.forEach(function (menu) {
      menu.hidden = true;
    });
    var toggles = document.querySelectorAll("[data-user-toggle]");
    toggles.forEach(function (toggle) {
      toggle.setAttribute("aria-expanded", "false");
    });
  }

  document.querySelectorAll("[data-user-toggle]").forEach(function (button) {
    button.addEventListener("click", function (event) {
      event.stopPropagation();
      var menu = button.parentElement.querySelector("[data-user-menu]");
      var shouldOpen = menu.hidden;
      closeAllMenus();
      if (shouldOpen) {
        menu.hidden = false;
        button.setAttribute("aria-expanded", "true");
      }
    });
  });

  document.addEventListener("click", function () {
    closeAllMenus();
  });

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") {
      closeAllMenus();
    }
  });

  document.querySelectorAll("[data-logout]").forEach(function (button) {
    button.addEventListener("click", function () {
      localStorage.removeItem(ADMIN_VIEW_MODE_KEY);
      window.SCCApp.signOut();
      window.location.href = "index.html";
    });
  });

  document.querySelectorAll("[data-manage-account]").forEach(function (button) {
    button.addEventListener("click", function () {
      window.location.href = "manage-account.html";
    });
  });

  var lastScrollY = window.scrollY;
  var ticking = false;

  function updateCompactTaskbar() {
    var currentScrollY = window.scrollY;
    var delta = currentScrollY - lastScrollY;
    var nearTop = currentScrollY < 140;

    if (delta < -6 && !nearTop) {
      body.classList.add("show-compact");
    } else if (delta > 4 || nearTop) {
      body.classList.remove("show-compact");
    }

    lastScrollY = currentScrollY;
    ticking = false;
  }

  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        window.requestAnimationFrame(updateCompactTaskbar);
        ticking = true;
      }
    },
    { passive: true }
  );
})();
