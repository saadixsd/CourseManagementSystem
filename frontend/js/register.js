// Register page form elements.
const registerForm = document.getElementById("registerForm");
const registerMessage = document.getElementById("formMessage");

// Reusable inline form feedback.
function showRegisterMessage(text, type) {
  registerMessage.hidden = false;
  registerMessage.textContent = text;
  registerMessage.classList.remove("error", "success");
  registerMessage.classList.add(type);
}

// Handle registration submit flow and local validation.
registerForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const fullName = registerForm.fullName.value.trim();
  const email = registerForm.email.value.trim();
  const password = registerForm.password.value;
  const confirmPassword = registerForm.confirmPassword.value;
  const role = registerForm.role.value;

  if (!fullName || !email || !password || !confirmPassword) {
    showRegisterMessage("Please fill in all fields.", "error");
    return;
  }

  if (password !== confirmPassword) {
    showRegisterMessage("Passwords do not match.", "error");
    return;
  }

  const result = await window.SCCApp.registerUser({
    fullName: fullName,
    email: email,
    password: password,
    role: role
  });

  if (!result.ok) {
    showRegisterMessage(result.message, "error");
    return;
  }

  showRegisterMessage("Account created. Redirecting...", "success");
  registerForm.reset();

  setTimeout(function () {
    if (result.user.role === "admin") {
      window.location.href = "dashboard-admin.html";
      return;
    }
    window.location.href = "dashboard-student.html";
  }, 900);
});
