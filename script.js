
"use strict";

/* ==========================================
   AFGHAN DIGITAL HUB
   Supabase Online Database + Authentication
========================================== */

/* 1. SUPABASE CONFIG */

const SUPABASE_URL = "https://ycwxldxnyjsyybwajxzw.supabase.co";
const SUPABASE_KEY = "sb_publishable_8Vgmo0z6GgNStN-PFQri0w_b8Ro9Mjy";

if (!window.supabase) {
  throw new Error("Supabase library not loaded. Check index.html");
}

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

/* 2. APP STATE */

const $ = id => document.getElementById(id);

const SETTINGS_KEY = "adh_settings_v3";
const THEME_KEY = "adh_theme_v3";

let currentUser = null;
let authMode = "login";
let currentPage = "dashboard";
let selectedServiceId = null;
let services = [];
let requests = [];
let favorites = [];

let settings = readJSON(SETTINGS_KEY, {
  theme: "dark",
  language: "ps",
  businessName: "Afghan Digital Hub"
});

function readJSON(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function saveSettings() {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function toast(message) {
  const el = $("toast");
  if (!el) return;

  el.textContent = message;
  el.classList.add("show");

  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 3000);
}

function setMessage(id, message, type = "") {
  const el = $(id);
  if (!el) return;

  el.textContent = message;
  el.className = "form-message " + type;
}

function showError(error, message) {
  console.error(message, error);
  toast(message + (error?.message ? " " + error.message : ""));
}

function formatDate(value) {
  if (!value) return "";
  return new Date(value).toLocaleDateString();
}

/* 3. AUTHENTICATION */

function showAuth() {
  $("authScreen")?.classList.remove("hidden");
  $("appShell")?.classList.add("hidden");
}

function showApp() {
  $("authScreen")?.classList.add("hidden");
  $("appShell")?.classList.remove("hidden");
  updateProfile();
  showPage(currentPage);
  loadOnlineData();
}

function updateProfile() {
  const name =
    currentUser?.user_metadata?.full_name ||
    currentUser?.email ||
    "کارن";

  if ($("profileName")) $("profileName").textContent = name;
  if ($("profileAvatar")) {
    $("profileAvatar").textContent = name.charAt(0).toUpperCase();
  }
}

function setAuthMode(mode) {
  authMode = mode;
  const signup = mode === "signup";

  if ($("authTitle")) {
    $("authTitle").textContent = signup ? "نوی حساب جوړ کړئ" : "بېرته ښه راغلاست!";
  }
  if ($("authSubtitle")) {
    $("authSubtitle").textContent = signup
      ? "خپل معلومات ولیکئ او حساب جوړ کړئ"
      : "خپل حساب ته ننوتل";
  }
  if ($("authSubmit")) {
    $("authSubmit").textContent = signup ? "حساب جوړول" : "ننوتل";
  }
  if ($("authSwitchText")) {
    $("authSwitchText").textContent = signup ? "حساب لرئ؟" : "حساب نه لرئ؟";
  }
  if ($("authSwitchButton")) {
    $("authSwitchButton").textContent = signup ? "ننوتل" : "نوی حساب جوړ کړئ";
  }

  $("nameLabel")?.classList.toggle("hidden", !signup);

  if ($("authPassword")) {
    $("authPassword").autocomplete = signup ? "new-password" : "current-password";
  }

  setMessage("authMessage", "");
}

async function handleAuth(event) {
  event.preventDefault();

  const email = $("authEmail")?.value.trim();
  const password = $("authPassword")?.value;
  const fullName = $("authName")?.value.trim();

  if (!email || !password) {
    setMessage("authMessage", "ایمیل او پاسورډ ولیکئ.", "error");
    return;
  }

  if (password.length < 6) {
    setMessage("authMessage", "پاسورډ باید لږ تر لږه ۶ توري ولري.", "error");
    return;
  }

  if (authMode === "signup" && !fullName) {
    setMessage("authMessage", "خپل بشپړ نوم ولیکئ.", "error");
    return;
  }

  const button = $("authSubmit");
  button.disabled = true;
  button.textContent = "مهرباني وکړئ...";

  try {
    let result;

    if (authMode === "signup") {
      result = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } }
      });
    } else {
      result = await supabaseClient.auth.signInWithPassword({
        email,
        password
      });
    }

    if (result.error) throw result.error;

    if (result.data.session) {
      currentUser = result.data.user;
      showApp();
      toast("حساب ته بریالی ننوتل!");
    } else {
      setMessage(
        "authMessage",
        "حساب جوړ شو. خپل ایمیل تایید کړئ، بیا ننوتل وکړئ.",
        "success"
      );
    }
  } catch (error) {
    setMessage("authMessage", error.message || "د حساب ستونزه رامنځته شوه.", "error");
  } finally {
    button.disabled = false;
    button.textContent = authMode === "signup" ? "حساب جوړول" : "ننوتل";
  }
}

async function resetPassword() {
  const email = $("authEmail")?.value.trim();

  if (!email) {
    setMessage("authMessage", "لومړی خپل ایمیل ولیکئ.", "error");
    return;
  }

  try {
    const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });

    if (error) throw error;
    setMessage("authMessage", "د پاسورډ بدلولو لینک مو ایمیل ته ولېږل شو.", "success");
  } catch (error) {
    setMessage("authMessage", error.message, "error");
  }
}

async function logout() {
  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) throw error;

    currentUser = null;
    services = [];
    requests = [];
    favorites = [];
    showAuth();
    toast("له حساب څخه ووتلئ.");
  } catch (error) {
    showError(error, "وتل بریالي نه شول.");
  }
}

/* 4. ONLINE DATABASE */

async function loadOnlineData() {
  if (!currentUser) return;

  try {
    const [serviceResult, requestResult, favoriteResult] = await Promise.all([
      supabaseClient.from("services").select("*").order("created_at", { ascending: false }),
      supabaseClient.from("requests").select("*").order("created_at", { ascending: false }),
      supabaseClient.from("favorites").select("service_id")
    ]);

    if (serviceResult.error) throw serviceResult.error;
    if (requestResult.error) throw requestResult.error;
    if (favoriteResult.error) throw favoriteResult.error;

    services = serviceResult.data || [];
    requests = requestResult.data || [];
    favorites = (favoriteResult.data || []).map(item => item.service_id);

    renderAll();
    console.log("Online data loaded successfully.");
  } catch (error) {
    showError(error, "د آنلاین معلوماتو لوستل ناکام شول.");
  }
}

/* 5. NAVIGATION */

const pageInformation = {
  dashboard: { title: "ډشبورډ", subtitle: "ستاسو د کارونو لنډیز" },
  services: { title: "ټول خدمات", subtitle: "زموږ ډیجیټل خدمات وګورئ" },
  requests: { title: "غوښتنې", subtitle: "د خدماتو غوښتنې مدیریت کړئ" },
  favorites: { title: "زما خوښې", subtitle: "ستاسو خوښ شوي خدمات" },
  "add-service": { title: "نوی خدمت", subtitle: "خپل خدمت ثبت کړئ" },
  reports: { title: "راپورونه", subtitle: "د فعالیتونو راپورونه" },
  admin: { title: "مدیریت", subtitle: "د سیستم مدیریت" },
  settings: { title: "تنظیمات", subtitle: "د سیستم تنظیمات" }
};

function showPage(page) {
  if (!pageInformation[page]) return;

  currentPage = page;

  document.querySelectorAll(".page").forEach(el => el.classList.remove("active"));
  $("page-" + page)?.classList.add("active");

  document.querySelectorAll("[data-page]").forEach(el => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  if ($("pageTitle")) $("pageTitle").textContent = pageInformation[page].title;
  if ($("pageSubtitle")) $("pageSubtitle").textContent = pageInformation[page].subtitle;

  $("sidebar")?.classList.remove("open");
  renderAll();
}

/* 6. SERVICES */

function categoryName(category) {
  return ({
    technology: "ټکنالوژي",
    design: "ډیزاین",
    education: "زده کړه",
    documents: "اسناد"
  })[category] || category || "";
}

function serviceCard(service) {
  const isFavorite = favorites.includes(service.id);
  const price = Number(service.price) > 0
    ? Number(service.price).toLocaleString()
    : "د توافق له مخې";

  return `
    <article class="service-card">
      <div class="service-card-top">
        <div class="service-icon">${escapeHTML(service.icon || "✨")}</div>
        <button class="favorite-button" data-action="favorite"
          data-id="${escapeHTML(service.id)}" type="button">
          ${isFavorite ? "♥" : "♡"}
        </button>
      </div>
      <span class="service-category">${escapeHTML(categoryName(service.category))}</span>
      <h3>${escapeHTML(service.name)}</h3>
      <p>${escapeHTML(service.description)}</p>
      <div class="service-card-bottom">
        <span>${escapeHTML(price)}</span>
        <button class="btn primary" data-action="request"
          data-id="${escapeHTML(service.id)}" type="button">غوښتنه</button>
      </div>
    </article>
  `;
}

function renderServices() {
  const container = $("servicesGrid");
  if (!container) return;

  const query = ($("serviceSearch")?.value || "").toLowerCase().trim();
  const category = $("serviceCategory")?.value || "all";

  const results = services.filter(service => {
    const matchesText =
      (service.name || "").toLowerCase().includes(query) ||
      (service.description || "").toLowerCase().includes(query);

    return matchesText && (category === "all" || service.category === category);
  });

  container.innerHTML = results.map(serviceCard).join("");
  $("servicesEmpty")?.classList.toggle("hidden", results.length > 0);
}

async function addService(event) {
  event.preventDefault();
  if (!currentUser) return toast("لومړی خپل حساب ته ننوځئ.");

  const name = $("serviceName")?.value.trim();
  const category = $("serviceCategoryNew")?.value;
  const priceText = $("servicePrice")?.value.trim();
  const icon = $("serviceIcon")?.value.trim() || "✨";
  const description = $("serviceDescription")?.value.trim();

  if (!name || !description) {
    return setMessage("serviceMessage", "د خدمت نوم او تشریح ولیکئ.", "error");
  }

  const price = Number(priceText) || 0;

  try {
    const { error } = await supabaseClient.from("services").insert({
      user_id: currentUser.id,
      name,
      category,
      price,
      icon,
      description
    });

    if (error) throw error;

    $("serviceForm")?.reset();
    setMessage("serviceMessage", "خدمت آنلاین ثبت شو!", "success");
    await loadOnlineData();
    toast("خدمت آنلاین اضافه شو!");
  } catch (error) {
    showError(error, "خدمت ثبت نه شو.");
  }
}

/* 7. FAVORITES */

async function toggleFavorite(id) {
  if (!currentUser) return toast("لومړی خپل حساب ته ننوځئ.");

  try {
    if (favorites.includes(id)) {
      const { error } = await supabaseClient
        .from("favorites")
        .delete()
        .eq("user_id", currentUser.id)
        .eq("service_id", id);

      if (error) throw error;
      toast("له خوښو څخه لرې شو.");
    } else {
      const { error } = await supabaseClient.from("favorites").insert({
        user_id: currentUser.id,
        service_id: id
      });

      if (error) throw error;
      toast("خوښو ته اضافه شو.");
    }

    await loadOnlineData();
  } catch (error) {
    showError(error, "د خوښې بدلول ناکام شول.");
  }
}

function renderFavorites() {
  const container = $("favoritesGrid");
  if (!container) return;

  const items = services.filter(service => favorites.includes(service.id));
  container.innerHTML = items.map(serviceCard).join("");
  $("favoritesEmpty")?.classList.toggle("hidden", items.length > 0);
}

/* 8. CUSTOMER REQUESTS */

function openRequest(id) {
  const service = services.find(item => item.id === id);
  if (!service) return;

  selectedServiceId = id;
  if ($("modalServiceName")) $("modalServiceName").textContent = service.name;
  if ($("requestName")) {
    $("requestName").value = currentUser?.user_metadata?.full_name || "";
  }

  $("requestForm")?.reset();

  if ($("requestName")) {
    $("requestName").value = currentUser?.user_metadata?.full_name || "";
  }

  $("requestModal")?.classList.add("show");
  setMessage("requestMessage", "");
}

function closeRequest() {
  $("requestModal")?.classList.remove("show");
  selectedServiceId = null;
}

async function submitRequest(event) {
  event.preventDefault();

  if (!currentUser) return toast("لومړی خپل حساب ته ننوځئ.");

  const service = services.find(item => item.id === selectedServiceId);
  if (!service) return toast("خدمت مو نه دی ټاکلی.");

  const name = $("requestName")?.value.trim();
  const phone = $("requestPhone")?.value.trim();
  const details = $("requestDetails")?.value.trim();

  if (!name || !phone) {
    return setMessage("requestMessage", "نوم او د اړیکې شمېره ولیکئ.", "error");
  }

  try {
    const { error } = await supabaseClient.from("requests").insert({
      user_id: currentUser.id,
      owner_id: service.user_id,
      service_id: service.id,
      service_name: service.name,
      customer_name: name,
      phone,
      details,
      status: "pending"
    });

    if (error) throw error;

    closeRequest();
    $("requestForm")?.reset();
    await loadOnlineData();
    toast("ستاسو غوښتنه آنلاین ثبت شوه!");
  } catch (error) {
    showError(error, "غوښتنه ثبت نه شوه.");
  }
}

/* 9. REQUEST LIST AND STATUS */

function statusText(status) {
  return ({
    pending: "تر کار لاندې",
    completed: "بشپړه شوې",
    cancelled: "لغوه شوې"
  })[status] || status;
}

function renderRequests() {
  const tbody = $("requestsTable")?.querySelector("tbody");
  if (!tbody) return;

  const query = ($("requestSearch")?.value || "").toLowerCase().trim();
  const filter = $("requestFilter")?.value || "all";

  const results = requests.filter(request => {
    const serviceName = request.service_name ||
      services.find(item => item.id === request.service_id)?.name || "";

    const matchesText =
      (request.customer_name || "").toLowerCase().includes(query) ||
      (request.phone || "").toLowerCase().includes(query) ||
      serviceName.toLowerCase().includes(query);

    return matchesText && (filter === "all" || request.status === filter);
  });

  tbody.innerHTML = results.map(request => {
    const isOwner = request.owner_id === currentUser?.id;

    return `
      <tr>
        <td>${escapeHTML(request.customer_name)}</td>
        <td>${escapeHTML(request.service_name || "خدمت")}</td>
        <td>${escapeHTML(request.phone)}</td>
        <td>
          <span class="status-badge ${escapeHTML(request.status)}">
            ${escapeHTML(statusText(request.status))}
          </span>
        </td>
        <td>
          ${isOwner ? `
            <select data-action="status" data-id="${escapeHTML(request.id)}">
              <option value="pending" ${request.status === "pending" ? "selected" : ""}>تر کار لاندې</option>
              <option value="completed" ${request.status === "completed" ? "selected" : ""}>بشپړه شوې</option>
              <option value="cancelled" ${request.status === "cancelled" ? "selected" : ""}>لغوه شوې</option>
            </select>
          ` : escapeHTML(formatDate(request.created_at))}
        </td>
      </tr>
    `;
  }).join("");

  $("requestsEmpty")?.classList.toggle("hidden", results.length > 0);
}

async function changeRequestStatus(id, status) {
  if (!["pending", "completed", "cancelled"].includes(status)) return;

  try {
    const { error } = await supabaseClient
      .from("requests")
      .update({ status })
      .eq("id", id)
      .eq("owner_id", currentUser.id);

    if (error) throw error;

    await loadOnlineData();
    toast("د غوښتنې حالت بدل شو.");
  } catch (error) {
    showError(error, "د غوښتنې حالت بدل نه شو.");
  }
}

/* 10. DASHBOARD */

function renderDashboard() {
  const pending = requests.filter(r => r.status === "pending").length;
  const completed = requests.filter(r => r.status === "completed").length;

  if ($("statServices")) $("statServices").textContent = services.length;
  if ($("statRequests")) $("statRequests").textContent = requests.length;
  if ($("statPending")) $("statPending").textContent = pending;
  if ($("statCompleted")) $("statCompleted").textContent = completed;

  const recent = [...requests]
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
    .slice(0, 5);

  if ($("recentRequests")) {
    $("recentRequests").innerHTML = recent.map(request => `
      <tr>
        <td>${escapeHTML(request.customer_name)}</td>
        <td>${escapeHTML(request.service_name || "خدمت")}</td>
        <td>${escapeHTML(statusText(request.status))}</td>
      </tr>
    `).join("");
  }

  $("recentEmpty")?.classList.toggle("hidden", recent.length > 0);
}

/* 11. REPORTS */

function renderReports() {
  const pending = requests.filter(r => r.status === "pending").length;
  const completed = requests.filter(r => r.status === "completed").length;

  if ($("reportTotal")) $("reportTotal").textContent = requests.length;
  if ($("reportNew")) $("reportNew").textContent = pending;
  if ($("reportDone")) $("reportDone").textContent = completed;
  if ($("reportValue")) $("reportValue").textContent = "—";

  const bars = $("reportBars");
  if (!bars) return;

  bars.innerHTML = services.map(service => {
    const count = requests.filter(r => r.service_id === service.id).length;
    const width = requests.length ? Math.round(count / requests.length * 100) : 0;

    return `
      <div class="report-bar-item">
        <div class="report-bar-info">
          <span>${escapeHTML(service.name)}</span>
          <strong>${count}</strong>
        </div>
        <div class="report-bar-track">
          <div class="report-bar-fill" style="width:${width}%"></div>
        </div>
      </div>
    `;
  }).join("");
}

/* 12. ADMIN */

function renderAdmin() {
  const ownServices = services.filter(s => s.user_id === currentUser?.id);
  const ownRequests = requests.filter(r => r.owner_id === currentUser?.id);

  if ($("adminServices")) $("adminServices").textContent = ownServices.length;
  if ($("adminRequests")) $("adminRequests").textContent = ownRequests.length;
  if ($("adminCompleted")) {
    $("adminCompleted").textContent =
      ownRequests.filter(r => r.status === "completed").length;
  }
  if ($("adminRevenue")) $("adminRevenue").textContent = "—";

  const container = $("adminServicesList");
  if (!container) return;

  container.innerHTML = ownServices.map(service => `
    <div class="admin-service-row">
      <div>
        <strong>${escapeHTML(service.name)}</strong>
        <small>${escapeHTML(categoryName(service.category))}</small>
      </div>
      <button class="btn danger" data-action="delete-service"
        data-id="${escapeHTML(service.id)}" type="button">حذف</button>
    </div>
  `).join("");
}

async function deleteService(id) {
  if (!confirm("ایا غواړئ دا خدمت حذف کړئ؟")) return;

  try {
    const { error } = await supabaseClient
      .from("services")
      .delete()
      .eq("id", id)
      .eq("user_id", currentUser.id);

    if (error) throw error;

    await loadOnlineData();
    toast("خدمت حذف شو.");
  } catch (error) {
    showError(error, "خدمت حذف نه شو.");
  }
}

/* 13. SETTINGS */

function renderSettings() {
  if ($("businessName")) {
    $("businessName").value = settings.businessName || "Afghan Digital Hub";
  }
  if ($("languageSelect")) {
    $("languageSelect").value = settings.language || "ps";
  }
}

function saveSettingsForm() {
  settings.businessName = $("businessName")?.value.trim() || "Afghan Digital Hub";
  settings.language = $("languageSelect")?.value || "ps";
  saveSettings();
  toast("تنظیمات خوندي شوې.");
}

/* 14. BACKUP */

function exportBackup() {
  const backup = {
    services,
    requests,
    favorites,
    settings,
    exportedAt: new Date().toISOString()
  };

  const blob = new Blob([JSON.stringify(backup, null, 2)], {
    type: "application/json"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Afghan-Digital-Hub-Backup.json";
  link.click();
  URL.revokeObjectURL(url);
  toast("Backup ښکته شو.");
}

function importBackup(event) {
  toast("د آنلاین معلوماتو Backup مستقیم واردول لا نه دي فعال شوي. د معلوماتو د خوندي ساتلو لپاره Export وکاروئ.");
  event.target.value = "";
}

function resetData() {
  toast("آنلاین معلومات په دې تڼۍ نه حذف کېږي. د حذف لپاره د خدمتونو او غوښتنو مدیریت وکاروئ.");
}

/* 15. THEME AND PASSWORD */

function setTheme(theme) {
  settings.theme = theme;
  document.body.classList.toggle("light-theme", theme === "light");
  document.documentElement.setAttribute("data-theme", theme);

  if ($("themeBtn")) $("themeBtn").textContent = theme === "dark" ? "☀" : "☾";

  localStorage.setItem(THEME_KEY, theme);
  saveSettings();
}

function toggleTheme() {
  setTheme(settings.theme === "dark" ? "light" : "dark");
}

function togglePassword() {
  const input = $("authPassword");
  const button = $("passwordToggle");
  if (!input || !button) return;

  input.type = input.type === "password" ? "text" : "password";
  button.textContent = input.type === "password" ? "ښکاره" : "پټ";
}

/* 16. RENDER */

function renderAll() {
  renderDashboard();
  renderServices();
  renderFavorites();
  renderRequests();
  renderReports();
  renderAdmin();
  renderSettings();
}

/* 17. INITIALIZATION */

function initializeDate() {
  if ($("todayDate")) $("todayDate").textContent = new Date().toLocaleDateString();
  if ($("year")) $("year").textContent = new Date().getFullYear();
}

async function initializeApp() {
  setTheme(localStorage.getItem(THEME_KEY) || settings.theme || "dark");

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    console.error("Session error:", error);
    showAuth();
    return;
  }

  currentUser = data.session?.user || null;

  if (currentUser) {
    showApp();
  } else {
    showAuth();
  }

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    currentUser = session?.user || null;

    if (currentUser) {
      showApp();
    } else {
      services = [];
      requests = [];
      favorites = [];
      showAuth();
    }
  });
}

/* 18. EVENT LISTENERS */

document.addEventListener("DOMContentLoaded", () => {
  $("authForm")?.addEventListener("submit", handleAuth);

  $("authSwitchButton")?.addEventListener("click", () => {
    setAuthMode(authMode === "login" ? "signup" : "login");
  });

  $("forgotPassword")?.addEventListener("click", resetPassword);
  $("passwordToggle")?.addEventListener("click", togglePassword);
  $("logoutBtn")?.addEventListener("click", logout);

  document.querySelectorAll("[data-page]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.page));
  });

  document.querySelectorAll("[data-goto]").forEach(button => {
    button.addEventListener("click", () => showPage(button.dataset.goto));
  });

  $("menuBtn")?.addEventListener("click", () => {
    $("sidebar")?.classList.toggle("open");
  });

  $("serviceSearch")?.addEventListener("input", renderServices);
  $("serviceCategory")?.addEventListener("change", renderServices);
  $("serviceForm")?.addEventListener("submit", addService);

  $("requestForm")?.addEventListener("submit", submitRequest);
  $("closeModal")?.addEventListener("click", closeRequest);
  $("requestSearch")?.addEventListener("input", renderRequests);
  $("requestFilter")?.addEventListener("change", renderRequests);

  $("requestModal")?.addEventListener("click", event => {
    if (event.target === $("requestModal")) closeRequest();
  });

  $("saveSettings")?.addEventListener("click", saveSettingsForm);
  $("themeBtn")?.addEventListener("click", toggleTheme);
  $("exportBtn")?.addEventListener("click", exportBackup);
  $("importFile")?.addEventListener("change", importBackup);
  $("resetData")?.addEventListener("click", resetData);

  /* Dynamic buttons and status selectors */
  document.addEventListener("click", event => {
    const button = event.target.closest("[data-action]");
    if (!button) return;

    const { action, id } = button.dataset;

    if (action === "favorite") toggleFavorite(id);
    if (action === "request") openRequest(id);
    if (action === "delete-service") deleteService(id);
  });

  document.addEventListener("change", event => {
    const select = event.target.closest('[data-action="status"]');
    if (select) changeRequestStatus(select.dataset.id, select.value);
  });

  initializeDate();
  setAuthMode("login");
  initializeApp().catch(error => {
    console.error("App initialization error:", error);
    showAuth();
    setMessage("authMessage", "له سرور سره اړیکه ټینګه نه شوه.", "error");
  });
});
