const DB_VERSION = "v2_clean";

const INITIAL_USERS = [
  { id: 1, name: "Administrator Utama", username: "admin", password: "123", role: "Administrator" },
  { id: 2, name: "Dosen Pengampu", username: "dosen", password: "123", role: "Dosen" }
];

const DAYS = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];

const readJSON = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

const writeJSON = (key, value) => localStorage.setItem(key, JSON.stringify(value));

function initStorage() {
  if (localStorage.getItem("sc_db_version") !== DB_VERSION) {
    localStorage.removeItem("sc_rooms");
    localStorage.removeItem("sc_schedules");
    localStorage.setItem("sc_db_version", DB_VERSION);
  }

  if (!localStorage.getItem("sc_users")) writeJSON("sc_users", INITIAL_USERS);
  if (!localStorage.getItem("sc_rooms")) writeJSON("sc_rooms", []);
  if (!localStorage.getItem("sc_schedules")) writeJSON("sc_schedules", []);
}

initStorage();

const getUsers = () => readJSON("sc_users", []);
const saveUsers = (data) => writeJSON("sc_users", data);
const getRawRooms = () => readJSON("sc_rooms", []);
const saveRawRooms = (data) => writeJSON("sc_rooms", data);
const getSchedules = () => readJSON("sc_schedules", []);
const saveSchedules = (data) => writeJSON("sc_schedules", data);
const getCurrentUser = () => readJSON("sc_current_user", null);

function getActiveScheduleForRoom(roomId, schedules = getSchedules()) {
  const now = new Date();
  const today = DAYS[now.getDay()];
  const currentTime = now.toTimeString().slice(0, 5);

  return (
    schedules.find(
      (s) => s.roomId === roomId && s.day === today && currentTime >= s.start && currentTime <= s.end
    ) || null
  );
}

function getRooms() {
  const rawRooms = getRawRooms();
  const schedules = getSchedules();

  return rawRooms.map((r) => {
    const activeSched = getActiveScheduleForRoom(r.id, schedules);
    const manualOcc = Number(r.occupied || 0);
    const schedOcc = activeSched ? Number(activeSched.students || 0) : 0;

    const occupied = manualOcc > 0 ? manualOcc : schedOcc;
    const isOccupied = occupied > 0 || Boolean(activeSched);
    const lamp = r.manualLamp ?? isOccupied;
    const ac = r.manualAc ?? isOccupied;
    const projector = r.manualProjector ?? isOccupied;
    const temp = ac ? Math.max(19, 25 - Math.floor(occupied / 10)) : 27;

    return {
      ...r,
      floor: Number(r.floor || 1),
      occupied,
      activeSched,
      status: isOccupied ? "Terisi" : "Kosong",
      lamp,
      ac,
      projector,
      temp
    };
  });
}

function requireAuth(allowedRoles = ["Administrator", "Dosen"]) {
  const user = getCurrentUser();

  if (!user) {
    window.location.href = "index.html";
    return null;
  }

  if (!allowedRoles.includes(user.role)) {
    alert("Halaman ini khusus Administrator.");
    window.location.href = "dashboard.html";
    return null;
  }

  return user;
}

function logout() {
  localStorage.removeItem("sc_current_user");
  window.location.href = "index.html";
}

const icon = (paths, extra = "") =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ${extra}>${paths}</svg>`;

const ICONS = {
  logo: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2"><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/><circle cx="12" cy="9" r="1.8" fill="#fff"/></svg>`,
  dashboard: icon('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  twin: icon('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'),
  jadwal: icon('<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>'),
  simulasi: icon('<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><circle cx="4" cy="12" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="20" cy="14" r="2"/>'),
  analitik: icon('<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>'),
  akun: icon('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>'),
  logout: icon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>', 'width="17" height="17"')
};

function renderSidebar(activePage) {
  const user = getCurrentUser();
  const el = document.getElementById("sidebar-container");
  if (!user || !el) return;

  const navLinks = [
    { id: "dashboard", href: "dashboard.html", icon: ICONS.dashboard, label: "Dashboard Utama", adminOnly: false },
    { id: "twin", href: "digital-twin.html", icon: ICONS.twin, label: "Digital Twin 2D", adminOnly: false },
    { id: "jadwal", href: "ruang-jadwal.html", icon: ICONS.jadwal, label: "Ruang &amp; Jadwal", adminOnly: false },
    { id: "simulasi", href: "simulasi.html", icon: ICONS.simulasi, label: "Simulasi Okupansi", adminOnly: true },
    { id: "analitik", href: "analitik.html", icon: ICONS.analitik, label: "Analitik Utilisasi", adminOnly: true },
    { id: "akun", href: "akun.html", icon: ICONS.akun, label: "Kelola Akun (RBAC)", adminOnly: true }
  ];

  const isAdmin = user.role === "Administrator";
  const menuHtml = navLinks
    .filter((item) => !item.adminOnly || isAdmin)
    .map(
      (item) => `
      <a href="${item.href}" class="nav-item ${activePage === item.id ? "active" : ""}">
        ${item.icon} ${item.label}
      </a>`
    )
    .join("");

  el.innerHTML = `
    <div class="brand-header">
      <div class="brand-logo">${ICONS.logo}</div>
      <div>
        <div style="font-weight:800; font-size:1.05rem; letter-spacing:0.3px;">SmartClass</div>
        <div style="font-size:0.75rem; color:#f472b6; font-weight:600;">Digital Twin System</div>
      </div>
    </div>

    <nav class="nav-menu">${menuHtml}</nav>

    <div class="user-box">
      <div style="font-weight:700; color:#fff; font-size:0.92rem;">${user.name}</div>
      <span class="role-tag">${user.role}</span>
      <button onclick="logout()" class="btn btn-soft" style="width:100%; margin-top:14px;">
        ${ICONS.logout} Keluar
      </button>
    </div>
  `;
}

function renderClassroomSVG(room) {
  const lamp = Boolean(room.lamp);
  const ac = Boolean(room.ac);
  const projector = Boolean(room.projector);

  const uid = "room" + String(room.id).replace(/[^a-zA-Z0-9_-]/g, "");
  const cap = Math.max(1, Number(room.capacity || 1));
  const occupied = Math.max(0, Number(room.occupied || 0));
  const people = Math.min(12, Math.round((occupied / cap) * 12));
  const safeName = String(room.name).replace(/[&<>"']/g, " ");

  const desks = Array.from({ length: 12 }, (_, i) => {
    const x = 245 + (i % 4) * 145;
    const y = 375 + Math.floor(i / 4) * 57;
    const filled = i < people;

    return `<g>
      <ellipse cx="${x + 42}" cy="${y + 36}" rx="52" ry="10" fill="#19365c" opacity=".13"/>
      <path d="M${x + 9} ${y + 21}v22 M${x + 75} ${y + 21}v22" stroke="#795331" stroke-width="6" stroke-linecap="round"/>
      <rect x="${x}" y="${y}" width="84" height="25" rx="5" fill="#c58a52" stroke="#80552f" stroke-width="2"/>
      <path d="M${x + 7} ${y + 5}h70" stroke="#f5d0a2" stroke-width="3"/>
      <rect x="${x + 16}" y="${y + 29}" width="52" height="17" rx="6" fill="${filled ? "#ec4899" : "#30496e"}" stroke="${filled ? "#be185d" : "#1e3558"}" stroke-width="2"/>
      ${filled ? `<circle cx="${x + 42}" cy="${y + 27}" r="8" fill="#efc4a3"/><path d="M${x + 35} ${y + 26}q7 -11 14 0" fill="#35435c"/>` : ""}
    </g>`;
  }).join("");

  const lamps = [320, 500, 680]
    .map((x) => `
      ${lamp ? `
        <ellipse cx="${x}" cy="105" rx="120" ry="100" fill="url(#${uid}glow)"/>
        <path d="M${x - 70} 135L${x - 145} 350H${x + 145}L${x + 70} 135Z" fill="#fff4bd" opacity=".12"/>
      ` : ""}
      <rect x="${x - 45}" y="75" width="90" height="15" rx="7"
        fill="${lamp ? "#fff2a8" : "#64748b"}"
        stroke="${lamp ? "#f2c94c" : "#475569"}" stroke-width="2"/>
    `)
    .join("");

  return `<svg class="classroom-illustration" viewBox="0 0 1000 620" role="img" aria-label="Visualisasi virtual ${safeName}">
  <defs>
    <linearGradient id="${uid}wall" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#f9fcff"/>
      <stop offset="1" stop-color="#d9e8f8"/>
    </linearGradient>
    <linearGradient id="${uid}floor" x1="0" y1="0" x2="0" y2="1">
      <stop stop-color="#dce8f6"/>
      <stop offset="1" stop-color="#9eb5d0"/>
    </linearGradient>
    <radialGradient id="${uid}glow">
      <stop stop-color="#fff7c7" stop-opacity=".95"/>
      <stop offset="1" stop-color="#fbbf24" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="${uid}screen" x1="0" y1="0" x2="1" y2="1">
      <stop stop-color="${projector ? "#312e81" : "#334155"}"/>
      <stop offset="1" stop-color="${projector ? "#7c3aed" : "#0f172a"}"/>
    </linearGradient>
    <clipPath id="${uid}clip">
      <path d="M80 160L500 42L920 160V465L500 585L80 465Z"/>
    </clipPath>
  </defs>

  <rect width="1000" height="620" rx="22" fill="#eaf2ff"/>
  <circle cx="870" cy="80" r="120" fill="#fce7f3" opacity=".6"/>

  <path d="M80 160L500 42L920 160L500 280Z" fill="#e8eff9" stroke="#91a6c2" stroke-width="3"/>
  <path d="M80 160L500 280V585L80 465Z" fill="#d4e4f6" stroke="#91a6c2" stroke-width="3"/>
  <path d="M500 280L920 160V465L500 585Z" fill="url(#${uid}wall)" stroke="#91a6c2" stroke-width="3"/>
  <path d="M80 465L500 585L920 465L500 350Z" fill="url(#${uid}floor)" stroke="#8da3bf" stroke-width="3"/>

  <g clip-path="url(#${uid}clip)">
    <path d="M115 220L250 258V395L115 355Z" fill="#82d3f5" stroke="#647b99" stroke-width="9"/>
    <path d="M182 239V375M115 286L250 326" stroke="#f8fbff" stroke-width="7"/>

    <path d="M820 245L890 225V430L820 450Z" fill="#a66e48" stroke="#70482f" stroke-width="7"/>
    <path d="M831 260L878 247V408L831 422Z" fill="#d8efff"/>
    <circle cx="868" cy="345" r="5" fill="#f6d58e"/>

    <rect x="340" y="198" width="285" height="125" rx="6" fill="#fff" stroke="#8499b5" stroke-width="9"/>
    <text x="482" y="239" text-anchor="middle" font-size="16" font-weight="800" fill="#536985">SMART CLASSROOM</text>
    <path d="M390 264h185M420 282h125" stroke="#cbd5e1" stroke-width="5" stroke-linecap="round"/>

    <rect x="666" y="190" width="158" height="120" rx="5" fill="#334155" stroke="#526783" stroke-width="7"/>
    <rect x="676" y="200" width="138" height="100" fill="url(#${uid}screen)"/>
    ${projector ? `
      <rect x="683" y="207" width="124" height="86" fill="#dbeafe"/>
      <path d="M683 270L745 215L807 270Z" fill="#93c5fd"/>
      <circle cx="745" cy="239" r="13" fill="#ec4899"/>
      <text x="745" y="279" text-anchor="middle" font-size="12" font-weight="900" fill="#1e3a8a">SMARTCLASS</text>
      <path d="M500 142L675 215V295Z" fill="#93c5fd" opacity=".25" class="twin-projector-beam"/>
    ` : `<text x="745" y="256" text-anchor="middle" font-size="13" fill="#cbd5e1">SCREEN OFF</text>`}

    ${lamps}

    <rect x="735" y="110" width="130" height="43" rx="11" fill="#fff" stroke="#91a6c2" stroke-width="3"/>
    <path d="M750 142h98" stroke="#9aabc0" stroke-width="4"/>
    <circle cx="845" cy="125" r="5" fill="${ac ? "#22c55e" : "#94a3b8"}"/>
    ${ac ? `<path d="M758 154q-17 20 0 38t0 38M798 154q-17 20 0 38t0 38M838 154q-17 20 0 38t0 38" fill="none" stroke="#38bdf8" stroke-width="5" stroke-linecap="round" stroke-dasharray="9 10" class="twin-airflow"/>` : ""}

    <path d="M500 65v42" stroke="#64748b" stroke-width="7"/>
    <rect x="466" y="105" width="68" height="31" rx="7" fill="#f8fafc" stroke="#64748b" stroke-width="3"/>
    <circle cx="520" cy="120" r="7" fill="${projector ? "#60a5fa" : "#334155"}"/>

    <path d="M420 366v55M580 366v55" stroke="#80552f" stroke-width="11"/>
    <path d="M400 350h200l-20 29H420Z" fill="#b77943" stroke="#80552f" stroke-width="3"/>
    <rect x="478" y="326" width="49" height="27" rx="3" fill="#26364f"/>
    <path d="M473 353h60l-6 5h-48Z" fill="#94a3b8"/>

    ${desks}

    <g transform="translate(285 340)">
      <path d="M0 45V10M0 25Q-30 0-31 22Q-15 40 0 25M0 18Q25-12 33 10Q19 30 0 18" fill="#22a06b" stroke="#16845a" stroke-width="3"/>
      <path d="M-20 45h40l-6 24h-28Z" fill="#d28a65"/>
    </g>
  </g>

  <g font-size="13" font-weight="800">
    <rect x="105" y="18" width="190" height="37" rx="18" fill="#fff"/>
    <circle cx="127" cy="36" r="6" fill="${lamp ? "#f59e0b" : "#94a3b8"}"/>
    <text x="142" y="41" fill="#294466">LAMPU ${lamp ? "ON" : "OFF"}</text>

    <rect x="310" y="18" width="155" height="37" rx="18" fill="#fff"/>
    <circle cx="332" cy="36" r="6" fill="${ac ? "#0ea5e9" : "#94a3b8"}"/>
    <text x="347" y="41" fill="#294466">AC ${ac ? "ON" : "OFF"}</text>

    <rect x="480" y="18" width="220" height="37" rx="18" fill="#fff"/>
    <circle cx="502" cy="36" r="6" fill="${projector ? "#8b5cf6" : "#94a3b8"}"/>
    <text x="517" y="41" fill="#294466">PROYEKTOR ${projector ? "ON" : "OFF"}</text>
  </g>

  <rect x="700" y="550" width="260" height="43" rx="14" fill="#102b52"/>
  <text x="830" y="578" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">
    ${occupied} / ${cap} KURSI · ${room.status}
  </text>
  </svg>`;
}