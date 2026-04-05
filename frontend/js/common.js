// Optional shared helpers for profile/settings modal flows.
// Supports real user data through window.SCCApp, with mock fallback for demos.

// Build avatar initials from a full name.
function getInitialsFromName(name) {
    if (!name) return 'JD';
    var parts = name.trim().split(/\s+/);
    var first = parts[0] ? parts[0][0] : '';
    var second = parts[1] ? parts[1][0] : '';
    return (first + second).toUpperCase() || 'JD';
}

// Resolve display user from logged-in account or fallback demo data.
function getDisplayUser() {
    if (window.SCCApp && typeof window.SCCApp.getCurrentUser === 'function') {
        var current = window.SCCApp.getCurrentUser();
        if (current) {
            var first = current.firstName || '';
            var last = current.lastName || '';
            var full = (first + ' ' + last).trim();
            return { name: full || (typeof mockStudent !== 'undefined' ? mockStudent.name : ''), email: current.email || (typeof mockStudent !== 'undefined' ? mockStudent.email : '') };
        }
    }
    if (typeof mockStudent !== 'undefined') {
        return { name: mockStudent.name, email: mockStudent.email };
    }
    return { name: 'Guest', email: '' };
}

// Open and prefill profile modal fields.
function openProfileModal() {
    var modal = document.getElementById('profileModal');
    if (!modal) return;
    var user = getDisplayUser();
    document.getElementById('profileForm').reset();
    document.getElementById('profileNameInput').value = user.name;
    document.getElementById('profileEmailInput').value = user.email;
    modal.showModal();
}

// Close profile modal.
function closeProfileModal() {
    var modal = document.getElementById('profileModal');
    if (modal) modal.close();
}

// Handle profile edits and optional demo password-change validation.
function submitProfileForm(e) {
    e.preventDefault();
    var name = document.getElementById('profileNameInput').value.trim();
    var email = document.getElementById('profileEmailInput').value.trim();
    var oldPw = document.getElementById('oldPassword').value.trim();
    var newPw = document.getElementById('newPassword').value.trim();
    var confirmPw = document.getElementById('confirmPassword').value.trim();

    if (!name || !email) {
        alert('Please fill in name and email.');
        return;
    }

    if (window.SCCApp && typeof window.SCCApp.updateCurrentUserProfile === 'function') {
        var result = window.SCCApp.updateCurrentUserProfile({ fullName: name, email: email });
        if (!result.ok) {
            alert(result.message || 'Could not update profile.');
            return;
        }
    } else if (typeof mockStudent !== 'undefined') {
        mockStudent.name = name;
        mockStudent.email = email;
    }

    var nameEl = document.getElementById('studentName');
    if (nameEl) nameEl.textContent = name;
    var avatarSpan = document.getElementById('avatarInitials');
    if (avatarSpan) avatarSpan.textContent = getInitialsFromName(name);

    var anyPwEntered = oldPw || newPw || confirmPw;
    if (anyPwEntered) {
        if (!oldPw || !newPw || !confirmPw) {
            alert('To change password, fill in all password fields.');
            return;
        }
        if (newPw !== confirmPw) {
            alert('New passwords do not match.');
            return;
        }
        alert('Profile updated. Password change is for the demo only (no real account is modified).');
    } else {
        alert('Profile updated.');
    }
    closeProfileModal();
}

// Open settings modal.
function openSettingsModal() {
    var modal = document.getElementById('settingsModal');
    if (!modal) return;
    document.getElementById('settingsForm').reset();
    modal.showModal();
}

// Close settings modal.
function closeSettingsModal() {
    var modal = document.getElementById('settingsModal');
    if (modal) modal.close();
}

// Save settings form (demo-only behavior placeholder).
function submitSettingsForm(e) {
    e.preventDefault();
    var checked = document.getElementById('themeToggle').checked;
    var themeLabel = checked ? 'Dark' : 'Light';
    alert('Settings saved. Preferred theme = ' + themeLabel + '. Full theme switching will be wired up later.');
    closeSettingsModal();
}
