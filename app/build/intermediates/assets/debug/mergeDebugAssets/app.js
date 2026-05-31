// ═══════════════════════════════════════════════════════════════
// 🔴 CHANGE THIS TO YOUR NGROK URL
// Example: "https://abc123.ngrok-free.app"
// ═══════════════════════════════════════════════════════════════
const API_URL = "https://boned-famished-uninsured.ngrok-free.dev";
// ═══════════════════════════════════════════════════════════════

let selectedFile = null;
let authToken    = localStorage.getItem("plantai_token") || null;
let currentUser  = JSON.parse(localStorage.getItem("plantai_user") || "null");

const analyzeBtn = document.getElementById("analyzeBtn");

// ── File Input — Android WebView safe ─────────────────────────
function triggerFileInput() {
  document.getElementById("fileInput").click();
}

function handleFileChange(e) {
  const file = e.target.files && e.target.files[0];
  if (file) handleFile(file);
}

const dropZone = document.getElementById("dropZone");
if (dropZone) {
  dropZone.addEventListener("dragover",  e => { e.preventDefault(); dropZone.classList.add("dragover"); });
  dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
  dropZone.addEventListener("drop", e => {
    e.preventDefault(); dropZone.classList.remove("dragover");
    const f = e.dataTransfer.files[0];
    if (f && f.type.startsWith("image/")) handleFile(f);
  });
}

function handleFile(file) {
  selectedFile = file;
  const reader = new FileReader();
  reader.onload = e => {
    document.getElementById("previewImg").src = e.target.result;
    document.getElementById("previewName").textContent = file.name;
    document.getElementById("previewSize").textContent = (file.size / 1024).toFixed(1) + " KB";
    document.getElementById("dropZone").style.display        = "none";
    document.getElementById("previewContainer").style.display = "block";
    analyzeBtn.disabled = false;
  };
  reader.readAsDataURL(file);
}

function clearImage() {
  selectedFile = null;
  document.getElementById("fileInput").value = "";
  document.getElementById("dropZone").style.display        = "flex";
  document.getElementById("previewContainer").style.display = "none";
  document.getElementById("previewImg").src                = "";
  analyzeBtn.disabled = true;
  document.getElementById("results").style.display = "none";
}

// ── Auth ──────────────────────────────────────────────────────
function updateAuthUI() {
  const navAuth        = document.getElementById("navAuth");
  const navUser        = document.getElementById("navUser");
  const historySection = document.getElementById("historySection");
  if (currentUser) {
    navAuth.style.display = "none";
    navUser.style.display = "flex";
    document.getElementById("navUsername").textContent = "👤 " + currentUser.username;
    if (historySection) { historySection.style.display = "block"; loadHistory(); }
  } else {
    navAuth.style.display = "flex";
    navUser.style.display = "none";
    if (historySection) historySection.style.display = "none";
  }
}

function openModal(tab = "login") {
  document.getElementById("authModal").classList.add("active");
  switchTab(tab);
  document.getElementById("authError").classList.remove("active");
}
function closeModal() { document.getElementById("authModal").classList.remove("active"); }
function switchTab(tab) {
  document.querySelectorAll(".modal-tab").forEach(t => t.classList.remove("active"));
  document.getElementById("tab-" + tab).classList.add("active");
  document.getElementById("formLogin").style.display  = tab === "login"  ? "block" : "none";
  document.getElementById("formSignup").style.display = tab === "signup" ? "block" : "none";
}

async function doLogin(e) {
  e.preventDefault();
  try {
    const res  = await fetch(`${API_URL}/api/v1/auth/login`, { method:"POST", headers:{"Content-Type":"application/json", "ngrok-skip-browser-warning": "true"}, body:JSON.stringify({ email: document.getElementById("loginEmail").value, password: document.getElementById("loginPass").value }) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.detail || "Login failed");
    authToken = data.access_token;
    localStorage.setItem("plantai_token",   authToken);
    localStorage.setItem("plantai_refresh", data.refresh_token);
    await fetchMe();
    closeModal();
  } catch (err) { showAuthError(err.message); }
}

async function doSignup(e) {
  e.preventDefault();
  try {
    const r1 = await fetch(`${API_URL}/api/v1/auth/register`, { method:"POST", headers:{"Content-Type":"application/json", "ngrok-skip-browser-warning": "true"}, body:JSON.stringify({ email: document.getElementById("signupEmail").value, username: document.getElementById("signupUsername").value, password: document.getElementById("signupPass").value }) });
    const d1 = await r1.json();
    if (!r1.ok) throw new Error(d1.detail || "Registration failed");
    const r2 = await fetch(`${API_URL}/api/v1/auth/login`, { method:"POST", headers:{"Content-Type":"application/json", "ngrok-skip-browser-warning": "true"}, body:JSON.stringify({ email: document.getElementById("signupEmail").value, password: document.getElementById("signupPass").value }) });
    const d2 = await r2.json();
    if (!r2.ok) throw new Error(d2.detail);
    authToken = d2.access_token;
    localStorage.setItem("plantai_token",   authToken);
    localStorage.setItem("plantai_refresh", d2.refresh_token);
    await fetchMe();
    closeModal();
  } catch (err) { showAuthError(err.message); }
}

async function fetchMe() {
  const res = await fetch(`${API_URL}/api/v1/auth/me`, { headers:{ Authorization:`Bearer ${authToken}`,"ngrok-skip-browser-warning": "true" } });
  if (res.ok) {
    currentUser = await res.json();
    localStorage.setItem("plantai_user", JSON.stringify(currentUser));
    updateAuthUI();
  }
}

function doLogout() {
  authToken = null; currentUser = null;
  localStorage.removeItem("plantai_token");
  localStorage.removeItem("plantai_refresh");
  localStorage.removeItem("plantai_user");
  updateAuthUI();
}

function showAuthError(msg) {
  const el = document.getElementById("authError");
  el.textContent = msg; el.classList.add("active");
}

// ── Analyze ───────────────────────────────────────────────────
async function analyzeImage() {
  if (!selectedFile) return;
  if (!authToken) {
    openModal("login");
    return;
  }

  analyzeBtn.classList.add("loading");
  analyzeBtn.disabled = true;

  try {
    const formData = new FormData();
    formData.append("file", selectedFile);

    const response = await fetch(`${API_URL}/api/v1/predict`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
        "ngrok-skip-browser-warning": "true"
      },
      body: formData
    });

    const text = await response.text();
    console.log("RAW RESPONSE:", text);

    if (!response.ok) {
      throw new Error(text);
    }

    const result = JSON.parse(text);

    displayResults(result);
    saveToLocalHistory(result);
    loadHistory();

  } catch (error) {
    console.warn("API error:", error.message);
    displayResults(getMockResult());
  } finally {
    analyzeBtn.classList.remove("loading");
    analyzeBtn.disabled = false;
  }
}

function saveToLocalHistory(data) {
  const history = JSON.parse(localStorage.getItem("plantai_history") || "[]");

  history.unshift({
    predicted_class: data.prediction.predicted_class,
    display_name: data.prediction.display_name,
    confidence: data.prediction.confidence,
    created_at: new Date().toISOString()
  });

  localStorage.setItem("plantai_history", JSON.stringify(history));
}

// ── Display Results ───────────────────────────────────────────
function getSeverityStyle(severity) {
  return ({
    none:    { badgeClass:"severity-none",   label:"✓ Healthy",         barColor:"fill-green" },
    low:     { badgeClass:"severity-none",   label:"✓ Low Risk",        barColor:"fill-green" },
    medium:  { badgeClass:"severity-medium", label:"⚠ Needs Attention", barColor:"fill-amber" },
    high:    { badgeClass:"severity-high",   label:"⛔ Critical",         barColor:"fill-red"   },
  })[severity] || { badgeClass:"severity-medium", label:"? Unknown", barColor:"fill-amber" };
}

function displayResults(data) {
  const { prediction, disease_info, meta } = data;
  const severity = disease_info.severity || (prediction.predicted_class?.toLowerCase().includes("healthy") ? "none" : "medium");
  const style    = getSeverityStyle(severity);

  document.getElementById("disease-name").textContent   = disease_info.name        || prediction.display_name;
  document.getElementById("disease-desc").textContent   = disease_info.description || "—";
  document.getElementById("disease-causes").textContent = disease_info.causes       || "—";
  document.getElementById("chemical-rec").textContent   = disease_info.treatment?.chemical || "—";
  document.getElementById("organic-rec").textContent    = disease_info.treatment?.organic  || "—";

  const badge = document.getElementById("severityBadge");
  badge.className = `severity-badge ${style.badgeClass}`;
  badge.textContent = style.label;

  const allClasses = prediction.all_classes || [];
  document.getElementById("probBars").innerHTML = allClasses.map((item, idx) => {
    const barColor = idx === 0 ? style.barColor : (item.confidence > 15 ? "fill-amber" : "fill-green");
    return `<div class="prob-row">
      <div class="prob-header"><span class="prob-label">${item.display_name}</span><span class="prob-pct">${item.confidence.toFixed(1)}%</span></div>
      <div class="prob-bar"><div class="prob-fill ${barColor}" data-w="${item.confidence}" style="width:0%"></div></div>
    </div>`;
  }).join("");
  setTimeout(() => document.querySelectorAll(".prob-fill[data-w]").forEach(el => el.style.width = el.dataset.w + "%"), 80);

  document.getElementById("immediate-list").innerHTML  = (disease_info.treatment?.immediate  || []).map(t => `<li>${t}</li>`).join("");
  document.getElementById("preventive-list").innerHTML = (disease_info.treatment?.preventive || []).map(t => `<li>${t}</li>`).join("");

  const chips = [`<span class="meta-chip">⚡ ${meta.inference_ms}ms</span>`, `<span class="meta-chip">🧠 EfficientNet-B0</span>`, `<span class="meta-chip">💻 ${(meta.device||"cpu").toUpperCase()}</span>`];
  if (meta.demo_mode) chips.push(`<span class="meta-chip demo-chip">⚠ Demo Mode</span>`);
  document.getElementById("metaRow").innerHTML = chips.join("");

  const resultsEl = document.getElementById("results");
  resultsEl.style.display = "block";
  resultsEl.scrollIntoView({ behavior:"smooth", block:"start" });
}

// ── History ───────────────────────────────────────────────────
async function loadHistory() {
  const history = JSON.parse(localStorage.getItem("plantai_history") || "[]");
  renderHistory(history);
}

function renderHistory(predictions) {
  const list = document.getElementById("historyList");
  const empty = document.getElementById("historyEmpty");
  if (!list) return;
  if (!predictions.length) { list.innerHTML = ""; empty.style.display = "block"; return; }
  empty.style.display = "none";
  list.innerHTML = predictions.map(p => {
    const sev   = p.severity || (p.predicted_class?.toLowerCase().includes("healthy") ? "none" : "medium");
    const icon  = sev === "none" ? "🌿" : sev === "high" ? "🍁" : "🍂";
    const badge = sev === "none" ? "green" : sev === "high" ? "red" : "amber";
    const date  = new Date(p.created_at).toLocaleDateString("en-US", { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" });
    return `<div class="history-item">
      <div class="history-badge ${badge}">${icon}</div>
      <div class="history-info"><div class="history-name">${p.display_name || p.predicted_class}</div><div class="history-conf">${p.confidence.toFixed(1)}% confidence</div></div>
      <div class="history-date">${date}</div>
    </div>`;
  }).join("");
}

// ── Catalog ───────────────────────────────────────────────────
async function loadCatalog() {
  let diseases = [];

  try {
    const res = await fetch(`${API_URL}/api/v1/diseases`, {
      headers: {
        "ngrok-skip-browser-warning": "true"
      }
    });

    const text = await res.text();

    console.log("CATALOG RAW:", text);

    const data = JSON.parse(text);

    diseases = data.diseases || data || [];

  } catch (err) {
    console.error("Catalog error:", err);
  }

  const grid = document.getElementById("catalogGrid");

  if (!diseases.length) {
    grid.innerHTML = `
      <div class="catalog-card"
           style="grid-column:1/-1;text-align:center;color:var(--gray-500)">
        Failed to load catalog
      </div>`;
    return;
  }

  const B = {
    none:"var(--green-mid)",
    medium:"var(--amber)",
    high:"var(--red)",
    unknown:"var(--gray-200)"
  };

  const I = {
    none:"🌿",
    medium:"🍂",
    high:"🍁",
    unknown:"🌱"
  };

  grid.innerHTML = diseases.map(d => `
    <div class="catalog-card"
         style="border-top:3px solid ${B[d.severity] || B.unknown}">
      <div class="catalog-icon">${I[d.severity] || "🌱"}</div>

      <div class="catalog-name">
        ${d.name || d.id}
      </div>

      <span class="severity-badge severity-${d.severity || 'unknown'}"
            style="margin-bottom:10px;font-size:11px;display:inline-flex;">
        ${d.severity === 'none'
          ? '✓ Healthy'
          : (d.severity || '?') + ' severity'}
      </span>

      <div class="catalog-desc">
        ${(d.description || '').substring(0, 90)}
        ${(d.description || '').length > 90 ? '…' : ''}
      </div>
    </div>
  `).join("");
}

// ── Mock ──────────────────────────────────────────────────────
function getMockResult() {
  return {
    prediction: { predicted_class:"Tomato_Late_blight", display_name:"Tomato — Late Blight", confidence:87.3, all_classes:[
      { class_name:"Tomato_Late_blight", display_name:"Tomato — Late Blight", confidence:87.3 },
      { class_name:"Tomato_Early_blight", display_name:"Tomato — Early Blight", confidence:8.1 },
      { class_name:"Tomato_healthy", display_name:"Tomato — Healthy", confidence:4.6 },
    ]},
    disease_info: { name:"Tomato — Late Blight", severity:"high", description:"Destructive disease caused by Phytophthora infestans.", causes:"High humidity, cool nights, poor air circulation.",
      treatment:{ immediate:["Remove infected tissue","Isolate plant","Apply fungicide"], preventive:["Avoid overhead watering","Improve air circulation"], chemical:"Metalaxyl + Mancozeb every 7–10 days", organic:"Copper hydroxide spray" }},
    meta:{ inference_ms:210, device:"cpu", demo_mode:true },
  };
}

// ── Init ──────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  updateAuthUI();
  loadCatalog();
});
