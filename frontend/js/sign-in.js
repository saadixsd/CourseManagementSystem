// Sign-in page form elements.
const signInForm = document.getElementById("signInForm");
const formMessage = document.getElementById("formMessage");

// Reusable inline form feedback.
function showMessage(text, type) {
  formMessage.hidden = false;
  formMessage.textContent = text;
  formMessage.classList.remove("error", "success");
  formMessage.classList.add(type);
}

// Handle sign-in submit flow and redirect by role.
signInForm.addEventListener("submit", async function (event) {
  event.preventDefault();

  const email = signInForm.email.value.trim();
  const password = signInForm.password.value.trim();

  if (!email || !password) {
    showMessage("Please fill in all fields.", "error");
    return;
  }

  const result = await window.SCCApp.signIn({ email: email, password: password });

  if (!result.ok) {
    showMessage(result.message, "error");
    return;
  }

  showMessage("Signed in. Redirecting...", "success");
  signInForm.reset();

  // Route users to the correct dashboard.
  setTimeout(function () {
    if (result.user.role === "admin") {
      window.location.href = "dashboard-admin.html";
      return;
    }
    window.location.href = "dashboard-student.html";
  }, 800);
});
