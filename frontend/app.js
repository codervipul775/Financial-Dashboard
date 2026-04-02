// Change YOUR_BACKEND_URL to your deployed backend URL after deploying backend on Vercel
const API = window.location.hostname === "localhost"
  ? "http://localhost:5001/api"
  : "https://financial-dashboard-five-rho.vercel.app/api";
let token = null;
let currentUser = null;
let recordsPage = 1;
let summaryLoaded = false;
let incomeChartInstance = null;
let expenseChartInstance = null;
let trendsChartInstance = null;

const CHART_COLORS = [
  "#a78bfa", "#00b894", "#ff6b6b", "#feca57", "#74b9ff",
  "#fd79a8", "#55efc4", "#fdcb6e", "#e17055"
];

// ── Helpers ──
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function headers() {
  const h = { "Content-Type": "application/json" };
  if (token) h["Authorization"] = `Bearer ${token}`;
  return h;
}

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, { ...options, headers: headers() });
  const data = await res.json();
  if (!res.ok) {
    // Auto-logout if token is invalid or expired
    if (res.status === 401 && token) {
      logout();
      return;
    }
    throw new Error(data.message || "Something went wrong");
  }
  return data;
}

function toast(msg, type = "success") {
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function formatCurrency(n) {
  return "₹" + Number(n).toLocaleString("en-IN");
}

function formatDate(d) {
  return new Date(d).toLocaleDateString("en-IN", {
    year: "numeric", month: "short", day: "numeric",
  });
}

const CATEGORIES = {
  income: ["Salary", "Freelance", "Investment", "Business", "Other"],
  expense: ["Rent", "Utilities", "Groceries", "Transportation", "Entertainment", "Healthcare", "Education", "Shopping", "Other"],
};

const MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ── Auth ──
function showPage(id) {
  $$(".page").forEach((p) => p.classList.remove("active"));
  $(`#${id}`).classList.add("active");
}

function showTab(name) {
  $$(".tab").forEach((t) => t.classList.remove("active"));
  $(`#tab-${name}`).classList.add("active");
  $$(".nav-link").forEach((l) => l.classList.remove("active"));
  $(`.nav-link[data-tab="${name}"]`).classList.add("active");

  if (name === "summary") loadSummary();
  if (name === "records") loadRecords();
  if (name === "users") loadUsers();
}

async function login(email, password) {
  try {
    const res = await api("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    token = res.data.token;
    currentUser = res.data.user;
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(currentUser));
    setupDashboard();
    toast(`Welcome, ${currentUser.name}!`);
  } catch (err) {
    $("#login-error").textContent = err.message;
  }
}

function showLoading(show) {
  // no-op, kept for compatibility
}

function logout() {
  token = null;
  currentUser = null;
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  // Clear login form fields
  $("#login-email").value = "";
  $("#login-password").value = "";
  $("#login-error").textContent = "";
  // Reset to login view
  $("#login-view").style.display = "block";
  $("#register-view").style.display = "none";
  showPage("login-page");
}

function setupDashboard() {
  showPage("dashboard-page");
  $("#user-name").textContent = currentUser.name;
  $("#user-email").textContent = currentUser.email;

  const badge = $("#user-role-badge");
  badge.textContent = currentUser.role;
  badge.className = `role-badge ${currentUser.role}`;

  // Show/hide tabs based on role
  const role = currentUser.role;

  // Records tab: analyst + admin
  $("#nav-records").style.display = (role === "analyst" || role === "admin") ? "block" : "none";

  // Users tab: admin only
  $("#nav-users").style.display = role === "admin" ? "block" : "none";

  // Trends & recent cards: analyst + admin
  $("#trends-card").style.display = (role === "analyst" || role === "admin") ? "block" : "none";
  $("#recent-card").style.display = (role === "analyst" || role === "admin") ? "block" : "none";

  // Add record button: admin only
  $("#add-record-btn").style.display = role === "admin" ? "inline-block" : "none";

  // Actions column in records table: admin only
  $("#actions-col").style.display = role === "admin" ? "table-cell" : "none";

  summaryLoaded = false;
  showTab("summary");
}

// ── Dashboard Summary ──
async function loadSummary() {
  if (summaryLoaded) return;
  // Show inline loading placeholders
  $("#total-income").textContent = "...";
  $("#total-expenses").textContent = "...";
  $("#net-balance").textContent = "...";
  $("#total-count").textContent = "...";
  $("#income-breakdown").innerHTML = '<p style="color:#8b8fa3">Loading...</p>';
  $("#category-breakdown").innerHTML = '<p style="color:#8b8fa3">Loading...</p>';
  try {
    const summary = await api("/dashboard/summary");
    if (!summary) return;
    $("#total-income").textContent = formatCurrency(summary.data.totalIncome);
    $("#total-expenses").textContent = formatCurrency(summary.data.totalExpenses);
    $("#net-balance").textContent = formatCurrency(summary.data.netBalance);
    $("#total-count").textContent = summary.data.count;

    // Income breakdown
    const incomeBreakdown = await api("/dashboard/category-breakdown?type=income");
    if (!incomeBreakdown) return;
    const incEl = $("#income-breakdown");
    if (incomeBreakdown.data.length > 0) {
      // Render doughnut chart
      if (incomeChartInstance) incomeChartInstance.destroy();
      incomeChartInstance = new Chart($("#income-chart"), {
        type: "doughnut",
        data: {
          labels: incomeBreakdown.data.map(c => c.category),
          datasets: [{
            data: incomeBreakdown.data.map(c => c.total),
            backgroundColor: CHART_COLORS,
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          cutout: "65%",
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
    incEl.innerHTML = incomeBreakdown.data.length === 0
      ? '<p style="color:#8b8fa3">No income data</p>'
      : incomeBreakdown.data.map((c) => `
        <div class="category-item">
          <div class="category-name">
            ${c.category}
            <div class="category-bar" style="width:${c.percentage}%;background:#00b894"></div>
          </div>
          <span class="category-amount" style="color:#00b894">${formatCurrency(c.total)}</span>
          <span class="category-pct">${c.percentage}%</span>
        </div>
      `).join("");

    // Expense breakdown
    const breakdown = await api("/dashboard/category-breakdown?type=expense");
    if (!breakdown) return;
    const catEl = $("#category-breakdown");
    if (breakdown.data.length > 0) {
      if (expenseChartInstance) expenseChartInstance.destroy();
      expenseChartInstance = new Chart($("#expense-chart"), {
        type: "doughnut",
        data: {
          labels: breakdown.data.map(c => c.category),
          datasets: [{
            data: breakdown.data.map(c => c.total),
            backgroundColor: CHART_COLORS,
            borderWidth: 0
          }]
        },
        options: {
          responsive: true,
          cutout: "65%",
          plugins: {
            legend: { display: false }
          }
        }
      });
    }
    catEl.innerHTML = breakdown.data.length === 0
      ? '<p style="color:#8b8fa3">No expense data</p>'
      : breakdown.data.map((c) => `
        <div class="category-item">
          <div class="category-name">
            ${c.category}
            <div class="category-bar" style="width:${c.percentage}%"></div>
          </div>
          <span class="category-amount">${formatCurrency(c.total)}</span>
          <span class="category-pct">${c.percentage}%</span>
        </div>
      `).join("");

    // Trends (analyst + admin)
    if (currentUser.role !== "viewer") {
      const trends = await api("/dashboard/trends?months=6");
      if (!trends) return;

      // Render bar chart
      if (trends.data.length > 0) {
        if (trendsChartInstance) trendsChartInstance.destroy();
        trendsChartInstance = new Chart($("#trends-chart"), {
          type: "bar",
          data: {
            labels: trends.data.map(t => `${MONTHS[t.month]} ${t.year}`),
            datasets: [
              {
                label: "Income",
                data: trends.data.map(t => t.income),
                backgroundColor: "#00b894",
                borderRadius: 4
              },
              {
                label: "Expense",
                data: trends.data.map(t => t.expense),
                backgroundColor: "#ff6b6b",
                borderRadius: 4
              }
            ]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
              x: { ticks: { color: "#8b8fa3" }, grid: { display: false } },
              y: { ticks: { color: "#8b8fa3" }, grid: { color: "rgba(139,143,163,0.1)" } }
            },
            plugins: {
              legend: { labels: { color: "#c5c8d6", boxWidth: 12 } }
            }
          }
        });
      }

      $("#trends-list").innerHTML = trends.data.length === 0
        ? '<p style="color:#8b8fa3">No data</p>'
        : trends.data.map((t) => `
          <div class="trend-item">
            <span>${MONTHS[t.month]} ${t.year}</span>
            <span class="trend-income">+${formatCurrency(t.income)}</span>
            <span class="trend-expense">-${formatCurrency(t.expense)}</span>
          </div>
        `).join("");

      // Recent activity
      const recent = await api("/dashboard/recent?limit=8");
      if (!recent) return;
      $("#recent-list").innerHTML = recent.data.length === 0
        ? '<p style="color:#8b8fa3">No data</p>'
        : recent.data.map((r) => `
          <div class="recent-item">
            <div class="recent-info">
              <span>${r.category} — ${formatDate(r.date)}</span>
              <span class="recent-desc">${r.description || "No description"}</span>
            </div>
            <span class="recent-amount ${r.type}">
              ${r.type === "income" ? "+" : "-"}${formatCurrency(r.amount)}
            </span>
          </div>
        `).join("");
    }
    summaryLoaded = true;
  } catch (err) {
    if (err.message) toast(err.message, "error");
  }
}

// ── Records ──
async function loadRecords() {
  const tbody = $("#records-body");
  const isAdmin = currentUser.role === "admin";
  tbody.innerHTML = `<tr><td colspan="${isAdmin ? 6 : 5}" style="text-align:center;color:#8b8fa3;padding:40px">Loading records...</td></tr>`;
  try {
    const type = $("#filter-type").value;
    const startDate = $("#filter-start").value;
    const endDate = $("#filter-end").value;

    let query = `?page=${recordsPage}&limit=15`;
    if (type) query += `&type=${type}`;
    if (startDate) query += `&startDate=${startDate}`;
    if (endDate) query += `&endDate=${endDate}`;

    const res = await api(`/records${query}`);
    if (!res) return;

    tbody.innerHTML = res.data.length === 0
      ? `<tr><td colspan="${isAdmin ? 6 : 5}" style="text-align:center;color:#8b8fa3;padding:40px">No records found</td></tr>`
      : res.data.map((r) => `
        <tr>
          <td>${formatDate(r.date)}</td>
          <td><span class="type-badge ${r.type}">${r.type}</span></td>
          <td>${r.category}</td>
          <td style="color:${r.type === "income" ? "#00b894" : "#ff6b6b"}">${formatCurrency(r.amount)}</td>
          <td style="color:#8b8fa3">${r.description || "—"}</td>
          ${isAdmin ? `
            <td>
              <button class="btn-sm btn-edit" onclick="editRecord('${r._id}')">Edit</button>
              <button class="btn-sm btn-delete" onclick="deleteRecord('${r._id}')">Delete</button>
            </td>
          ` : ""}
        </tr>
      `).join("");

    // Pagination
    const { page, totalPages } = res.meta;
    const pagEl = $("#records-pagination");
    if (totalPages > 1) {
      let html = `<button ${page <= 1 ? "disabled" : ""} onclick="goToPage(${page - 1})">← Prev</button>`;
      for (let i = 1; i <= totalPages; i++) {
        html += `<button class="${i === page ? "active" : ""}" onclick="goToPage(${i})">${i}</button>`;
      }
      html += `<button ${page >= totalPages ? "disabled" : ""} onclick="goToPage(${page + 1})">Next →</button>`;
      pagEl.innerHTML = html;
    } else {
      pagEl.innerHTML = "";
    }
  } catch (err) {
    if (err.message) toast(err.message, "error");
  }
}

function goToPage(p) {
  recordsPage = p;
  loadRecords();
}

// ── Record Modal ──
function openRecordModal(record = null) {
  $("#record-modal").classList.add("active");
  $("#modal-title").textContent = record ? "Edit Record" : "Add Record";
  $("#rec-id").value = record ? record._id : "";
  $("#rec-type").value = record ? record.type : "";
  $("#rec-amount").value = record ? record.amount : "";
  $("#rec-date").value = record ? record.date.split("T")[0] : "";
  $("#rec-description").value = record ? record.description : "";
  updateCategoryOptions(record ? record.type : "");
  if (record) $("#rec-category").value = record.category;
}

function updateCategoryOptions(type) {
  const sel = $("#rec-category");
  sel.innerHTML = '<option value="">Select Category</option>';
  if (type && CATEGORIES[type]) {
    CATEGORIES[type].forEach((c) => {
      sel.innerHTML += `<option value="${c}">${c}</option>`;
    });
  }
}

async function saveRecord(e) {
  e.preventDefault();
  const id = $("#rec-id").value;
  const body = {
    type: $("#rec-type").value,
    amount: parseFloat($("#rec-amount").value),
    category: $("#rec-category").value,
    date: $("#rec-date").value,
    description: $("#rec-description").value,
  };

  try {
    if (id) {
      await api(`/records/${id}`, { method: "PATCH", body: JSON.stringify(body) });
      toast("Record updated!");
    } else {
      await api("/records", { method: "POST", body: JSON.stringify(body) });
      toast("Record created!");
    }
    $("#record-modal").classList.remove("active");
    loadRecords();
  } catch (err) {
    toast(err.message, "error");
  }
}

async function editRecord(id) {
  try {
    const res = await api(`/records/${id}`);
    openRecordModal(res.data);
  } catch (err) {
    toast(err.message, "error");
  }
}

async function deleteRecord(id) {
  if (!confirm("Delete this record?")) return;
  try {
    await api(`/records/${id}`, { method: "DELETE" });
    toast("Record deleted!");
    loadRecords();
  } catch (err) {
    toast(err.message, "error");
  }
}

// ── Users ──
async function loadUsers() {
  const tbody = $("#users-body");
  tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;color:#8b8fa3;padding:40px">Loading users...</td></tr>';
  try {
    const res = await api("/users?limit=50");
    if (!res) return;
    tbody.innerHTML = res.data.map((u) => `
      <tr>
        <td>${u.name}</td>
        <td>${u.email}</td>
        <td>
          <select class="role-select" onchange="changeRole('${u._id}', this.value)" ${u._id === currentUser.id ? "disabled" : ""}>
            <option value="viewer" ${u.role === "viewer" ? "selected" : ""}>Viewer</option>
            <option value="analyst" ${u.role === "analyst" ? "selected" : ""}>Analyst</option>
            <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
          </select>
        </td>
        <td>
          <span class="${u.isActive ? "status-active" : "status-inactive"}">
            ${u.isActive ? "Active" : "Inactive"}
          </span>
        </td>
        <td>
          ${u._id !== currentUser.id ? `
            <button class="btn-sm btn-edit" onclick="toggleStatus('${u._id}', ${!u.isActive})">
              ${u.isActive ? "Deactivate" : "Activate"}
            </button>
            <button class="btn-sm btn-delete" onclick="deleteUser('${u._id}')">Delete</button>
          ` : '<span style="color:#8b8fa3">You</span>'}
        </td>
      </tr>
    `).join("");
  } catch (err) {
    if (err.message) toast(err.message, "error");
  }
}

async function changeRole(id, role) {
  try {
    await api(`/users/${id}`, { method: "PATCH", body: JSON.stringify({ role }) });
    toast(`Role changed to ${role}!`);
    loadUsers();
  } catch (err) {
    toast(err.message, "error");
    loadUsers();
  }
}

async function toggleStatus(id, isActive) {
  try {
    await api(`/users/${id}`, { method: "PATCH", body: JSON.stringify({ isActive }) });
    toast(`User ${isActive ? "activated" : "deactivated"}!`);
    loadUsers();
  } catch (err) {
    toast(err.message, "error");
  }
}

async function deleteUser(id) {
  if (!confirm("Delete this user?")) return;
  try {
    await api(`/users/${id}`, { method: "DELETE" });
    toast("User deleted!");
    loadUsers();
  } catch (err) {
    toast(err.message, "error");
  }
}

// ── Register ──
async function register(name, email, password) {
  try {
    $("#register-error").textContent = "";
    $("#register-success").textContent = "";
    await api("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    $("#register-success").textContent = "Account created! You can now login.";
    $("#reg-name").value = "";
    $("#reg-email").value = "";
    $("#reg-password").value = "";
    // Auto switch to login after 2 seconds
    setTimeout(() => {
      $("#register-view").style.display = "none";
      $("#login-view").style.display = "block";
      $("#login-email").value = email;
    }, 1500);
  } catch (err) {
    $("#register-error").textContent = err.message;
  }
}

// ── Event Listeners ──
document.addEventListener("DOMContentLoaded", () => {
  // Check for saved session
  const savedToken = localStorage.getItem("token");
  const savedUser = localStorage.getItem("user");
  if (savedToken && savedUser) {
    token = savedToken;
    currentUser = JSON.parse(savedUser);
    setupDashboard();
  }

  // Login form
  $("#login-form").addEventListener("submit", (e) => {
    e.preventDefault();
    login($("#login-email").value, $("#login-password").value);
  });

  // Register form
  $("#register-form").addEventListener("submit", (e) => {
    e.preventDefault();
    register($("#reg-name").value, $("#reg-email").value, $("#reg-password").value);
  });

  // Toggle between login and register
  $("#show-register").addEventListener("click", (e) => {
    e.preventDefault();
    $("#login-view").style.display = "none";
    $("#register-view").style.display = "block";
    $("#login-error").textContent = "";
  });

  $("#show-login").addEventListener("click", (e) => {
    e.preventDefault();
    $("#register-view").style.display = "none";
    $("#login-view").style.display = "block";
    $("#register-error").textContent = "";
    $("#register-success").textContent = "";
  });


  // Logout
  $("#logout-btn").addEventListener("click", logout);

  // Tab navigation
  $$(".nav-link").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      showTab(link.dataset.tab);
    });
  });

  // Record modal
  $("#add-record-btn").addEventListener("click", () => openRecordModal());
  $("#close-modal").addEventListener("click", () => $("#record-modal").classList.remove("active"));
  $("#record-form").addEventListener("submit", saveRecord);
  $("#rec-type").addEventListener("change", (e) => updateCategoryOptions(e.target.value));

  // Filters
  $("#apply-filters").addEventListener("click", () => { recordsPage = 1; loadRecords(); });
  $("#clear-filters").addEventListener("click", () => {
    $("#filter-type").value = "";
    $("#filter-start").value = "";
    $("#filter-end").value = "";
    recordsPage = 1;
    loadRecords();
  });
});
