
"use strict";

/* =========================================
   AFGHAN DIGITAL HUB
   Complete Offline JavaScript Edition
========================================= */

const DB_KEY = "adh_offline_data_v2";
const USERS_KEY = "adh_offline_users_v2";
const SESSION_KEY = "adh_offline_session_v2";
const THEME_KEY = "adh_offline_theme_v2";
const SETTINGS_KEY = "adh_offline_settings_v2";

const $ = (id) => document.getElementById(id);

const starterServices = [
  {
    id: 1,
    name: "د وېب‌سایټ جوړول",
    category: "technology",
    description: "د ښوونځیو، کاروبارونو او شخصي کارونو لپاره ساده او مسلکي وېب‌سایټونه.",
    price: "د توافق له مخې",
    icon: "🌐",
    active: true
  },
  {
    id: 2,
    name: "ګرافیک ډیزاین",
    category: "design",
    description: "لوګو، پوسټر، کارتونه او د ټولنیزو رسنیو ډیزاینونه.",
    price: "د توافق له مخې",
    icon: "🎨",
    active: true
  },
  {
    id: 3,
    name: "انګلیسي زده کړه",
    category: "education",
    description: "د انګلیسي ژبې د زده کړې او تمرین لپاره تعلیمي مرسته.",
    price: "د توافق له مخې",
    icon: "📚",
    active: true
  },
  {
    id: 4,
    name: "د اسنادو جوړول",
    category: "documents",
    description: "CV، رسمي لیکونه، Word او PDF اسناد.",
    price: "د توافق له مخې",
    icon: "📄",
    active: true
  },
  {
    id: 5,
    name: "کمپیوټر زده کړه",
    category: "education",
    description: "د کمپیوټر او اړینو پروګرامونو بنسټیزې زده کړې.",
    price: "د توافق له مخې",
    icon: "💻",
    active: true
  },
  {
    id: 6,
    name: "د ښوونځي وېب‌سایټ",
    category: "technology",
    description: "د ښوونځیو لپاره د معلوماتو او خبرتیاوو وېب‌پاڼه.",
    price: "د توافق له مخې",
    icon: "🏫",
    active: true
  }
];


/* =========================================
   DATA STORAGE
========================================= */

function readJSON(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

let db = readJSON(DB_KEY, {
  services: starterServices,
  requests: [],
  favorites: []
});

if (
  !db ||
  !Array.isArray(db.services) ||
  !Array.isArray(db.requests) ||
  !Array.isArray(db.favorites)
) {
  db = {
    services: starterServices,
    requests: [],
    favorites: []
  };
}

let settings = readJSON(SETTINGS_KEY, {
  businessName: "افغان ډیجیټل هب",
  language: "ps"
});

let currentUser = readJSON(SESSION_KEY, null);

let registerMode = false;
let selectedServiceId = null;


function saveDB() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}


/* =========================================
   NOTIFICATIONS
========================================= */

function toast(message, type = "success") {
  const el = $("toast");

  if (!el) return;

  el.textContent = message;

  el.className =
    "toast show" + (type === "error" ? " error" : "");

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.className = "toast";
  }, 2800);
}

function message(id, text, type = "success") {
  const el = $(id);

  if (!el) return;

  el.textContent = text;

  el.className =
    "form-message" + (type === "error" ? " error" : "");
}


/* =========================================
   AUTHENTICATION
========================================= */

function getUsers() {
  return readJSON(USERS_KEY, []);
}

function setUsers(users) {
  localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function showAuth() {
  $("authScreen")?.classList.remove("hidden");
  $("appShell")?.classList.add("hidden");
}

function showApp() {
  $("authScreen")?.classList.add("hidden");
  $("appShell")?.classList.remove("hidden");

  updateProfile();
  renderAll();
  showPage("dashboard");
}

function updateProfile() {
  if (!currentUser) return;

  if ($("profileName")) {
    $("profileName").textContent =
      currentUser.name || "کارن";
  }

  if ($("profileAvatar")) {
    $("profileAvatar").textContent =
      (currentUser.name || "U").trim().charAt(0).toUpperCase();
  }
}

function switchAuthMode() {
  registerMode = !registerMode;

  $("authTitle").textContent = registerMode
    ? "نوی حساب جوړ کړئ"
    : "بېرته ښه راغلاست!";

  $("authSubtitle").textContent = registerMode
    ? "خپل معلومات ولیکئ او حساب جوړ کړئ"
    : "خپل حساب ته ننوځئ";

  $("nameLabel")?.classList.toggle("hidden", !registerMode);

  $("authName").required = registerMode;

  $("authPassword").autocomplete = registerMode
    ? "new-password"
    : "current-password";

  $("authSubmit").textContent = registerMode
    ? "حساب جوړول"
    : "ننوتل";

  $("authSwitchText").textContent = registerMode
    ? "مخکې حساب لرئ؟"
    : "حساب نه لرئ؟";

  $("authSwitchButton").textContent = registerMode
    ? "ننوتل"
    : "نوی حساب جوړ کړئ";

  message("authMessage", "");
}

function authSubmit(event) {
  event.preventDefault();

  const name = $("authName").value.trim();
  const email = $("authEmail").value.trim().toLowerCase();
  const password = $("authPassword").value;

  if (
    !email ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    message(
      "authMessage",
      "مهرباني وکړئ سم ایمیل ولیکئ.",
      "error"
    );
    return;
  }

  if (password.length < 6) {
    message(
      "authMessage",
      "پاسورډ باید لږ تر لږه ۶ توري ولري.",
      "error"
    );
    return;
  }

  const users = getUsers();

  if (registerMode) {
    if (name.length < 2) {
      message(
        "authMessage",
        "خپل بشپړ نوم ولیکئ.",
        "error"
      );
      return;
    }

    if (users.some(user => user.email === email)) {
      message(
        "authMessage",
        "دا ایمیل مخکې ثبت شوی دی.",
        "error"
      );
      return;
    }

    // محلي ډیمو: دا د حقیقي آنلاین حسابونو لپاره خوندي نه دی.
    const user = {
      id: Date.now(),
      name,
      email,
      password
    };

    users.push(user);
    setUsers(users);

    loginUser(user);

    toast("حساب په دې براوزر کې جوړ شو.");

  } else {

    const user = users.find(
      u => u.email === email && u.password === password
    );

    if (!user) {
      message(
        "authMessage",
        "ایمیل یا پاسورډ ناسم دی. که حساب نه لرئ، نوی حساب جوړ کړئ.",
        "error"
      );
      return;
    }

    loginUser(user);

    toast("په بریالیتوب ننوتل.");
  }
}

function loginUser(user) {
  currentUser = {
    id: user.id,
    name: user.name,
    email: user.email
  };

  localStorage.setItem(
    SESSION_KEY,
    JSON.stringify(currentUser)
  );

  $("authForm").reset();

  registerMode = false;

  showApp();
}

function logout() {
  localStorage.removeItem(SESSION_KEY);

  currentUser = null;

  showAuth();

  toast("له حساب څخه ووتل.");
}


/* =========================================
   PAGE NAVIGATION
========================================= */

const pageTitles = {
  dashboard: "ډشبورډ",
  services: "خدمات",
  requests: "غوښتنې",
  favorites: "زما خوښې",
  "add-service": "نوی خدمت",
  reports: "راپورونه",
  admin: "مدیریت",
  settings: "تنظیمات"
};

function showPage(page) {

  document.querySelectorAll(".page").forEach(p => {
    p.classList.remove("active");
  });

  document.querySelectorAll(".nav-link[data-page]").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  $("page-" + page)?.classList.add("active");

  $("pageTitle").textContent =
    pageTitles[page] || "ډشبورډ";

  $("pageSubtitle").textContent =
    page === "dashboard"
      ? "ستاسو د کارونو لنډیز"
      : "د افغان ډیجیټل هب مدیریت";

  $("sidebar")?.classList.remove("open");

  if (page === "admin") {
    renderAdmin();
  }

  if (page === "reports") {
    renderReports();
  }
}


/* =========================================
   SERVICES
========================================= */

function renderServices() {

  const root = $("servicesGrid");

  if (!root) return;

  const q = ($("serviceSearch")?.value || "")
    .trim()
    .toLowerCase();

  const cat = $("serviceCategory")?.value || "all";

  const items = db.services.filter(service =>
    service.active !== false &&
    (cat === "all" || service.category === cat) &&
    (
      service.name.toLowerCase().includes(q) ||
      service.description.toLowerCase().includes(q)
    )
  );

  root.innerHTML = items.map(serviceCard).join("");

  $("servicesEmpty")?.classList.toggle(
    "hidden",
    items.length > 0
  );
}

function serviceCard(service) {

  const fav = db.favorites.includes(service.id);

  return `
    <article class="service-card">

      <div class="service-icon">
        ${escapeHTML(service.icon || "⭐")}
      </div>

      <h3>${escapeHTML(service.name)}</h3>

      <p>${escapeHTML(service.description)}</p>

      <div class="service-price">
        ${escapeHTML(service.price || "د توافق له مخې")}
      </div>

      <div class="service-actions">

        <button
          class="btn primary request-service"
          data-id="${service.id}">
          غوښتنه وکړئ
        </button>

        <button
          class="favorite-btn ${fav ? "active" : ""}"
          data-favorite="${service.id}"
          aria-label="خوښې">
          ${fav ? "♥" : "♡"}
        </button>

      </div>

    </article>
  `;
}

function addService(event) {

  event.preventDefault();

  const name = $("serviceName").value.trim();

  const description =
    $("serviceDescription").value.trim();

  if (!name || !description) {
    message(
      "serviceMessage",
      "د خدمت نوم او تشریح اړین دي.",
      "error"
    );
    return;
  }

  db.services.push({
    id: Date.now(),
    name,
    description,
    category: $("serviceCategoryNew").value,
    price: $("servicePrice").value.trim() || "د توافق له مخې",
    icon: $("serviceIcon").value.trim() || "⭐",
    active: true
  });

  saveDB();

  $("serviceForm").reset();

  message("serviceMessage", "خدمت اضافه شو.");

  renderAll();

  toast("نوی خدمت ثبت شو.");
}


/* =========================================
   FAVORITES
========================================= */

function toggleFavorite(id) {

  id = Number(id);

  if (db.favorites.includes(id)) {

    db.favorites = db.favorites.filter(
      x => x !== id
    );

  } else {

    db.favorites.push(id);
  }

  saveDB();

  renderServices();
  renderFavorites();

  toast("د خوښو لېست تازه شو.");
}

function renderFavorites() {

  const root = $("favoritesGrid");

  if (!root) return;

  const items = db.services.filter(service =>
    db.favorites.includes(service.id)
  );

  root.innerHTML = items.map(serviceCard).join("");

  $("favoritesEmpty")?.classList.toggle(
    "hidden",
    items.length > 0
  );
}


/* =========================================
   REQUEST MODAL
========================================= */

function openRequest(id) {

  const service = db.services.find(
    s => s.id === Number(id)
  );

  if (!service) return;

  selectedServiceId = service.id;

  $("modalServiceName").textContent = service.name;

  message("requestMessage", "");

  $("requestModal").classList.add("open");
}

function closeRequest() {

  $("requestModal")?.classList.remove("open");

  selectedServiceId = null;
}

function submitRequest(event) {

  event.preventDefault();

  if (!selectedServiceId) return;

  const customerName =
    $("requestName").value.trim();

  const phone =
    $("requestPhone").value.trim();

  if (!customerName || !phone) {
    message(
      "requestMessage",
      "نوم او د اړیکې شمېره ولیکئ.",
      "error"
    );
    return;
  }

  const service = db.services.find(
    s => s.id === selectedServiceId
  );

  if (!service) return;

  db.requests.push({

    id: Date.now(),

    serviceId: service.id,

    serviceName: service.name,

    customerName,

    phone,

    details: $("requestDetails").value.trim(),

    status: "pending",

    date: new Date().toISOString()

  });

  saveDB();

  $("requestForm").reset();

  closeRequest();

  renderAll();

  toast("غوښتنه ثبت شوه.");
}


/* =========================================
   REQUEST MANAGEMENT
========================================= */

function statusLabel(status) {

  if (status === "completed") {
    return "بشپړ شوی";
  }

  if (status === "cancelled") {
    return "لغوه شوی";
  }

  return "تر کار لاندې";
}

function renderRequests() {

  const root = $("requestsTable");

  if (!root) return;

  const q = ($("requestSearch")?.value || "")
    .toLowerCase()
    .trim();

  const filter = $("requestFilter")?.value || "all";

  const items = db.requests.filter(request => {

    const matchesFilter =
      filter === "all" || request.status === filter;

    const matchesSearch = [
      request.customerName,
      request.serviceName,
      request.phone
    ].some(value =>
      String(value || "").toLowerCase().includes(q)
    );

    return matchesFilter && matchesSearch;
  });

  root.innerHTML = items.map(request => `

    <tr>

      <td>${escapeHTML(request.customerName)}</td>

      <td>${escapeHTML(request.serviceName)}</td>

      <td>${escapeHTML(request.phone)}</td>

      <td>${statusLabel(request.status)}</td>

      <td>

        <select
          class="status-select"
          data-status="${request.id}">

          <option value="pending"
            ${request.status === "pending" ? "selected" : ""}>
            تر کار لاندې
          </option>

          <option value="completed"
            ${request.status === "completed" ? "selected" : ""}>
            بشپړ شوی
          </option>

          <option value="cancelled"
            ${request.status === "cancelled" ? "selected" : ""}>
            لغوه شوی
          </option>

        </select>

      </td>

    </tr>

  `).join("");

  $("requestsEmpty")?.classList.toggle(
    "hidden",
    items.length > 0
  );
}

function changeStatus(id, status) {

  const request = db.requests.find(
    r => r.id === Number(id)
  );

  if (!request) return;

  request.status = status;

  saveDB();

  renderAll();

  toast("د غوښتنې حالت بدل شو.");
}


/* =========================================
   DASHBOARD
========================================= */

function renderDashboard() {

  const pending = db.requests.filter(
    r => r.status === "pending"
  ).length;

  const done = db.requests.filter(
    r => r.status === "completed"
  ).length;

  $("statServices").textContent =
    db.services.filter(s => s.active !== false).length;

  $("statRequests").textContent =
    db.requests.length;

  $("statPending").textContent = pending;

  $("statCompleted").textContent = done;

  const recent = [...db.requests]
    .slice(-5)
    .reverse();

  $("recentRequests").innerHTML =
    recent.map(request => `

      <tr>

        <td>${escapeHTML(request.customerName)}</td>

        <td>${escapeHTML(request.serviceName)}</td>

        <td>${statusLabel(request.status)}</td>

      </tr>

    `).join("");

  $("recentEmpty")?.classList.toggle(
    "hidden",
    recent.length > 0
  );
}


/* =========================================
   REPORTS
========================================= */

function renderReports() {

  const total = db.requests.length;

  const done = db.requests.filter(
    r => r.status === "completed"
  ).length;

  const pending = db.requests.filter(
    r => r.status === "pending"
  ).length;

  $("reportTotal").textContent = total;

  $("reportNew").textContent = pending;

  $("reportDone").textContent = done;

  $("reportValue").textContent = "—";

  $("reportBars").innerHTML =
    db.services.map(service => {

      const count = db.requests.filter(
        r => r.serviceId === service.id
      ).length;

      const width = total
        ? Math.round((count / total) * 100)
        : 0;

      return `

        <div class="report-bar-row">

          <span>${escapeHTML(service.name)}</span>

          <div class="report-bar">

            <div
              class="report-bar-fill"
              style="width:${width}%">
            </div>

          </div>

          <strong>${count}</strong>

        </div>

      `;

    }).join("");
}


/* =========================================
   ADMIN PANEL
========================================= */

function renderAdmin() {

  $("adminServices").textContent =
    db.services.length;

  $("adminRequests").textContent =
    db.requests.length;

  $("adminCompleted").textContent =
    db.requests.filter(
      r => r.status === "completed"
    ).length;

  $("adminServicesList").innerHTML =
    db.services.map(service => `

      <div class="admin-service-row">

        <span>
          ${escapeHTML(service.icon)}
          ${escapeHTML(service.name)}
        </span>

        <button
          class="btn danger delete-service"
          data-delete="${service.id}"
          type="button">
          ړنګول
        </button>

      </div>

    `).join("");
}

function deleteService(id) {

  const service = db.services.find(
    s => s.id === Number(id)
  );

  if (!service) return;

  if (!confirm(
    `ایا د "${service.name}" خدمت ړنګول غواړئ؟`
  )) {
    return;
  }

  db.services = db.services.filter(
    s => s.id !== Number(id)
  );

  db.favorites = db.favorites.filter(
    x => x !== Number(id)
  );

  saveDB();

  renderAll();

  toast("خدمت ړنګ شو.");
}


/* =========================================
   SETTINGS
========================================= */

function renderSettings() {

  $("businessName").value =
    settings.businessName || "افغان ډیجیټل هب";

  $("languageSelect").value =
    settings.language || "ps";
}

function saveSettingsForm() {

  settings.businessName =
    $("businessName").value.trim() ||
    "افغان ډیجیټل هب";

  settings.language =
    $("languageSelect").value;

  saveSettings();

  toast("تنظیمات خوندي شول.");
}


/* =========================================
   BACKUP AND RESTORE
========================================= */

function exportBackup() {

  const backup = {

    version: 2,

    data: db,

    settings,

    createdAt: new Date().toISOString()

  };

  const blob = new Blob(
    [JSON.stringify(backup, null, 2)],
    { type: "application/json" }
  );

  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");

  a.href = url;

  a.download = "Afghan-Digital-Hub-Backup.json";

  a.click();

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  toast("Backup فایل جوړ شو.");
}

function importBackup(event) {

  const file = event.target.files?.[0];

  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {

    try {

      const parsed = JSON.parse(reader.result);

      const incoming = parsed.data || parsed;

      if (
        !Array.isArray(incoming.services) ||
        !Array.isArray(incoming.requests) ||
        !Array.isArray(incoming.favorites)
      ) {
        throw new Error("Invalid backup");
      }

      if (!confirm(
        "اوسني معلومات د Backup په معلوماتو بدل شي؟"
      )) {
        return;
      }

      db = incoming;

      if (parsed.settings) {
        settings = parsed.settings;
        saveSettings();
      }

      saveDB();

      renderAll();

      toast("Backup بېرته راوګرځول شو.");

    } catch {

      toast(
        "دا Backup فایل سم نه دی.",
        "error"
      );

    }

    event.target.value = "";
  };

  reader.readAsText(file);
}


/* =========================================
   RESET DATA
========================================= */

function resetData() {

  if (!confirm(
    "ټول محلي خدمات، غوښتنې او خوښې پاکې او اصلي خدمات بېرته واچول شي؟"
  )) {
    return;
  }

  db = {
    services: starterServices.map(
      service => ({ ...service })
    ),
    requests: [],
    favorites: []
  };

  saveDB();

  renderAll();

  toast("ډیمو معلومات بیا تنظیم شول.");
}


/* =========================================
   THEME
========================================= */

function setTheme(theme) {

  document.body.classList.toggle(
    "light-theme",
    theme === "light"
  );

  localStorage.setItem(THEME_KEY, theme);

  $("themeBtn").textContent =
    theme === "light" ? "☾" : "☀";
}


/* =========================================
   RENDER ALL
========================================= */

function renderAll() {

  renderDashboard();

  renderServices();

  renderRequests();

  renderFavorites();

  renderReports();

  renderAdmin();

  renderSettings();
}


/* =========================================
   DATE
========================================= */

function initDate() {

  $("todayDate").textContent =
    new Date().toLocaleDateString(
      "ps-AF",
      {
        year: "numeric",
        month: "long",
        day: "numeric"
      }
    );

  $("year").textContent =
    new Date().getFullYear();
}


/* =========================================
   APPLICATION INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", () => {

  // Login and registration

  $("authForm").addEventListener(
    "submit",
    authSubmit
  );

  $("authSwitchButton").addEventListener(
    "click",
    switchAuthMode
  );

  // Password visibility

  $("passwordToggle").addEventListener(
    "click",
    () => {

      const input = $("authPassword");

      const show = input.type === "password";

      input.type = show ? "text" : "password";

      $("passwordToggle").textContent =
        show ? "پټ" : "ښکاره";
    }
  );

  // Password help

  $("forgotPassword").addEventListener(
    "click",
    () => {

      message(
        "authMessage",
        "دا محلي ډیمو ده؛ د پاسورډ بېرته ترلاسه کولو لپاره آنلاین Auth ته اړتیا ده.",
        "error"
      );
    }
  );

  // Logout

  $("logoutBtn").addEventListener(
    "click",
    logout
  );

  // Theme

  $("themeBtn").addEventListener(
    "click",
    () => {

      const isLight =
        document.body.classList.contains("light-theme");

      setTheme(isLight ? "dark" : "light");
    }
  );

  // Mobile menu

  $("menuBtn").addEventListener(
    "click",
    () => {
      $("sidebar").classList.toggle("open");
    }
  );

  // Navigation

  document.querySelectorAll("[data-page]").forEach(button => {

    button.addEventListener(
      "click",
      () => showPage(button.dataset.page)
    );

  });

  document.querySelectorAll("[data-goto]").forEach(button => {

    button.addEventListener(
      "click",
      () => showPage(button.dataset.goto)
    );

  });

  // Service search and filter

  $("serviceSearch").addEventListener(
    "input",
    renderServices
  );

  $("serviceCategory").addEventListener(
    "change",
    renderServices
  );

  // Add service

  $("serviceForm").addEventListener(
    "submit",
    addService
  );

  // Request search and filter

  $("requestSearch").addEventListener(
    "input",
    renderRequests
  );

  $("requestFilter").addEventListener(
    "change",
    renderRequests
  );

  // Request form

  $("requestForm").addEventListener(
    "submit",
    submitRequest
  );

  $("closeModal").addEventListener(
    "click",
    closeRequest
  );

  $("requestModal").addEventListener(
    "click",
    event => {

      if (event.target === $("requestModal")) {
        closeRequest();
      }

    }
  );

  // Service and favorite buttons

  document.addEventListener("click", event => {

    const requestButton =
      event.target.closest("[data-id].request-service");

    if (requestButton) {
      openRequest(requestButton.dataset.id);
      return;
    }

    const favoriteButton =
      event.target.closest("[data-favorite]");

    if (favoriteButton) {
      toggleFavorite(favoriteButton.dataset.favorite);
      return;
    }

    const deleteButton =
      event.target.closest("[data-delete]");

    if (deleteButton) {
      deleteService(deleteButton.dataset.delete);
    }

  });

  // Request status changes

  document.addEventListener("change", event => {

    if (event.target.matches("[data-status]")) {

      changeStatus(
        event.target.dataset.status,
        event.target.value
      );

    }

  });

  // Settings

  $("saveSettings").addEventListener(
    "click",
    saveSettingsForm
  );

  // Backup

  $("exportBtn").addEventListener(
    "click",
    exportBackup
  );

  $("importFile").addEventListener(
    "change",
    importBackup
  );

  // Reset

  $("resetData").addEventListener(
    "click",
    resetData
  );

  // Initial setup

  initDate();

  setTheme(
    localStorage.getItem(THEME_KEY) || "dark"
  );

  if (currentUser && currentUser.id) {

    showApp();

  } else {

    showAuth();

  }

  console.log(
    "Afghan Digital Hub offline edition ready."
  );

});
