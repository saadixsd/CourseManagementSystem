(async function () {
  var manageAccountForm = document.getElementById("manageAccountForm");
  var formMessage = document.getElementById("formMessage");
  var backToDashboardLink = document.getElementById("backToDashboardLink");
  var signOutButton = document.getElementById("signOutButton");

  function showMessage(text, type) {
    formMessage.hidden = false;
    formMessage.textContent = text;
    formMessage.classList.remove("error", "success");
    formMessage.classList.add(type);
  }

  function roleLabel(role) {
    return role === "admin" ? "Instructor/Admin" : "Student";
  }

  function fullNameForUser(user) {
    return String(user.fullName || "").trim();
  }

  var currentUser = await window.SCCApp.getCurrentUser();
  if (!currentUser) {
    window.location.href = "sign-in.html";
    return;
  }

  manageAccountForm.fullName.value = fullNameForUser(currentUser);
  manageAccountForm.email.value = currentUser.email || "";
  manageAccountForm.role.value = roleLabel(currentUser.role);
  backToDashboardLink.href =
    currentUser.role === "admin" ? "dashboard-admin.html" : "dashboard-student.html";

  manageAccountForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    var fullName = manageAccountForm.fullName.value.trim();
    var email = manageAccountForm.email.value.trim();
    var newPassword = manageAccountForm.newPassword.value;
    var confirmPassword = manageAccountForm.confirmPassword.value;

    if (!fullName || !email) {
      showMessage("Please fill in all required fields.", "error");
      return;
    }

    if (newPassword || confirmPassword) {
      if (newPassword.length < 6) {
        showMessage("New password must contain at least 6 characters.", "error");
        return;
      }
      if (newPassword !== confirmPassword) {
        showMessage("New passwords do not match.", "error");
        return;
      }
    }

    var result = await window.SCCApp.updateCurrentUserAccount({
      fullName: fullName,
      email: email,
      newPassword: newPassword
    });

    if (!result.ok) {
      showMessage(result.message, "error");
      return;
    }

    showMessage("Account updated successfully.", "success");
    manageAccountForm.newPassword.value = "";
    manageAccountForm.confirmPassword.value = "";
  });

  signOutButton.addEventListener("click", function () {
    window.SCCApp.signOut();
    window.location.href = "index.html";
  });
})();
