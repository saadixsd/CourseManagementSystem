const SESSION_KEY = "scc_session";
const API_BASE_OVERRIDE_KEY = "scc_api_base";
const DEFAULT_LOCAL_API_BASE = "http://localhost:3000/api";
const BACKEND_OFFLINE_MESSAGE =
  "Cannot reach backend server. Run `npm install` then `npm start`, and open http://localhost:3000/html/index.html.";
const ORIGIN_API_BASE =
  window.location.protocol === "http:" || window.location.protocol === "https:"
    ? window.location.origin + "/api"
    : DEFAULT_LOCAL_API_BASE;
const API_BASE = localStorage.getItem(API_BASE_OVERRIDE_KEY) || ORIGIN_API_BASE;

let currentUserCache = null;

function getSession() {
  const text = localStorage.getItem(SESSION_KEY);
  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text);
  } catch (_error) {
    return null;
  }
}

function saveSessionPayload(payload) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
}

function saveSession(user, token) {
  saveSessionPayload({
    userId: user.id,
    role: user.role,
    token: token
  });
  currentUserCache = user;
}

function signOut() {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("scc_admin_view_mode");
  currentUserCache = null;
}

function getAuthToken() {
  const session = getSession();
  if (!session || !session.token) {
    return null;
  }
  return session.token;
}

async function apiRequest(path, options) {
  const requestOptions = Object.assign(
    {
      method: "GET",
      headers: {}
    },
    options || {}
  );
  requestOptions.headers = Object.assign({}, requestOptions.headers);

  const token = getAuthToken();
  if (token) {
    requestOptions.headers.Authorization = "Bearer " + token;
  }

  if (
    requestOptions.body &&
    !(requestOptions.body instanceof FormData) &&
    !requestOptions.headers["Content-Type"]
  ) {
    requestOptions.headers["Content-Type"] = "application/json";
  }

  async function fetchWithBase(baseUrl) {
    return fetch(baseUrl + path, requestOptions);
  }

  async function parseResponse(response) {
    let data = null;
    try {
      data = await response.json();
    } catch (_error) {
      data = null;
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message: data && data.message ? data.message : "Request failed."
      };
    }

    return Object.assign({ ok: true, status: response.status }, data || {});
  }

  let response = null;
  try {
    response = await fetchWithBase(API_BASE);
  } catch (_error) {
    if (API_BASE !== DEFAULT_LOCAL_API_BASE) {
      try {
        response = await fetchWithBase(DEFAULT_LOCAL_API_BASE);
      } catch (_fallbackError) {
        return {
          ok: false,
          status: 0,
          message: BACKEND_OFFLINE_MESSAGE
        };
      }
    } else {
      return {
        ok: false,
        status: 0,
        message: BACKEND_OFFLINE_MESSAGE
      };
    }
  }

  if (
    response &&
    (response.status === 404 || response.status === 405) &&
    API_BASE !== DEFAULT_LOCAL_API_BASE
  ) {
    try {
      const fallbackResponse = await fetchWithBase(DEFAULT_LOCAL_API_BASE);
      return parseResponse(fallbackResponse);
    } catch (_fallbackError) {
      return {
        ok: false,
        status: 0,
        message: BACKEND_OFFLINE_MESSAGE
      };
    }
  }

  return parseResponse(response);
}

function readFileNameFromContentDisposition(contentDispositionHeader) {
  if (!contentDispositionHeader) {
    return null;
  }

  var utfMatch = /filename\*=UTF-8''([^;]+)/i.exec(contentDispositionHeader);
  if (utfMatch && utfMatch[1]) {
    try {
      return decodeURIComponent(utfMatch[1].trim());
    } catch (_error) {
      return utfMatch[1].trim();
    }
  }

  var asciiMatch = /filename=\"?([^\";]+)\"?/i.exec(contentDispositionHeader);
  if (!asciiMatch || !asciiMatch[1]) {
    return null;
  }

  return asciiMatch[1].trim();
}

async function apiDownload(path, options) {
  var requestOptions = Object.assign(
    {
      method: "GET",
      headers: {}
    },
    options || {}
  );
  requestOptions.headers = Object.assign({}, requestOptions.headers);

  var token = getAuthToken();
  if (token) {
    requestOptions.headers.Authorization = "Bearer " + token;
  }

  async function fetchWithBase(baseUrl) {
    return fetch(baseUrl + path, requestOptions);
  }

  async function parseDownloadResponse(response) {
    if (!response.ok) {
      var errorPayload = null;
      try {
        errorPayload = await response.json();
      } catch (_error) {
        errorPayload = null;
      }

      return {
        ok: false,
        status: response.status,
        message: errorPayload && errorPayload.message ? errorPayload.message : "Request failed."
      };
    }

    var blob = await response.blob();
    return {
      ok: true,
      status: response.status,
      blob: blob,
      fileName: readFileNameFromContentDisposition(response.headers.get("content-disposition"))
    };
  }

  var response = null;
  try {
    response = await fetchWithBase(API_BASE);
  } catch (_error) {
    if (API_BASE !== DEFAULT_LOCAL_API_BASE) {
      try {
        response = await fetchWithBase(DEFAULT_LOCAL_API_BASE);
      } catch (_fallbackError) {
        return {
          ok: false,
          status: 0,
          message: BACKEND_OFFLINE_MESSAGE
        };
      }
    } else {
      return {
        ok: false,
        status: 0,
        message: BACKEND_OFFLINE_MESSAGE
      };
    }
  }

  if (
    response &&
    (response.status === 404 || response.status === 405) &&
    API_BASE !== DEFAULT_LOCAL_API_BASE
  ) {
    try {
      var fallbackResponse = await fetchWithBase(DEFAULT_LOCAL_API_BASE);
      return parseDownloadResponse(fallbackResponse);
    } catch (_fallbackError) {
      return {
        ok: false,
        status: 0,
        message: BACKEND_OFFLINE_MESSAGE
      };
    }
  }

  return parseDownloadResponse(response);
}

async function getCurrentUser() {
  if (currentUserCache) {
    return currentUserCache;
  }

  const result = await apiRequest("/auth/me");
  if (!result.ok || !result.user) {
    signOut();
    return null;
  }

  currentUserCache = result.user;
  return currentUserCache;
}

async function registerUser(data) {
  const result = await apiRequest("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      fullName: data.fullName,
      email: data.email,
      password: data.password,
      role: data.role
    })
  });

  if (!result.ok) {
    return result;
  }

  saveSession(result.user, result.token);
  return result;
}

async function signIn(data) {
  const result = await apiRequest("/auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: data.email,
      password: data.password
    })
  });

  if (!result.ok) {
    return result;
  }

  saveSession(result.user, result.token);
  return result;
}

async function updateCurrentUserAccount(payload) {
  const result = await apiRequest("/auth/account", {
    method: "PUT",
    body: JSON.stringify(payload || {})
  });

  if (!result.ok) {
    return result;
  }

  currentUserCache = result.user;
  const session = getSession();
  if (session && session.token) {
    saveSessionPayload({
      userId: result.user.id,
      role: result.user.role,
      token: session.token
    });
  }

  return result;
}

async function getStudentState() {
  return apiRequest("/student/state");
}

async function saveStudentState(payload) {
  return apiRequest("/student/state", {
    method: "PUT",
    body: JSON.stringify(payload || {})
  });
}

async function getEnabledAdminTemplates() {
  return apiRequest("/student/templates");
}

async function getStudentTranscript() {
  return apiRequest("/student/transcript");
}

async function downloadStudentTranscriptPdf() {
  return apiDownload("/student/transcript.pdf");
}

async function downloadStudentTranscriptCsv() {
  return apiDownload("/student/transcript.csv");
}

async function getAdminState() {
  return apiRequest("/admin/state");
}

async function saveAdminState(payload) {
  return apiRequest("/admin/state", {
    method: "PUT",
    body: JSON.stringify(payload || {})
  });
}

async function getAdminStats() {
  return apiRequest("/admin/stats");
}

window.SCCApp = {
  getSession: getSession,
  getCurrentUser: getCurrentUser,
  registerUser: registerUser,
  signIn: signIn,
  signOut: signOut,
  updateCurrentUserAccount: updateCurrentUserAccount,
  updateCurrentUserProfile: updateCurrentUserAccount,
  getStudentState: getStudentState,
  saveStudentState: saveStudentState,
  getEnabledAdminTemplates: getEnabledAdminTemplates,
  getStudentTranscript: getStudentTranscript,
  downloadStudentTranscriptPdf: downloadStudentTranscriptPdf,
  downloadStudentTranscriptCsv: downloadStudentTranscriptCsv,
  getAdminState: getAdminState,
  saveAdminState: saveAdminState,
  getAdminStats: getAdminStats
};
