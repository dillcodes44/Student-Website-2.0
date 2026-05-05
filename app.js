/* ================================================================
   Mater Dei StudyDesk — app.js
   Honor · Glory · Love
   ================================================================ */

// ── Constants ──────────────────────────────────────────────────────
const CLASS_COLORS = ['#B22234','#1D6FA5','#16A34A','#D97706','#7C3AED','#0891B2','#C2410C'];
const EV_COLORS    = { event:'#B22234', study:'#1D6FA5', exam:'#D97706', class:'#7C3AED', meeting:'#0891B2' };
const GRADES       = ['A+','A','A-','B+','B','B-','C+','C','C-','D','F','N/A'];

// ── App State ──────────────────────────────────────────────────────
let CU         = null;   // current user
let classes    = [];
let assignments = [];
let events     = [];
let friends    = [];
let selColor   = CLASS_COLORS[0];
let selDay     = null;
let miniDate   = new Date();
let bigDate    = new Date();
let curFilter  = 'all';
let aiHistory  = [];
let curPage    = 'dashboard';
let darkMode   = false;
let pomTimer   = null;
let pomState   = { phase:'work', remaining:25*60, running:false, work:25, brk:5 };
let modalOpen  = null;
let editId     = null;

const today = new Date();
today.setHours(0, 0, 0, 0);

// ── DOM Helpers ────────────────────────────────────────────────────
const $i = id => document.getElementById(id);
function el(tag, cls, html, style) {
  const e = document.createElement(tag);
  if (cls)   e.className   = cls;
  if (html !== undefined) e.innerHTML = html;
  if (style) e.style.cssText = style;
  return e;
}
const todayStr  = () => today.toISOString().split('T')[0];
const fmtD      = ds => new Date(ds + 'T00:00:00').toLocaleDateString('en-US', { month:'short', day:'numeric' });
const fmtLong   = ds => new Date(ds + 'T00:00:00').toLocaleDateString('en-US', { weekday:'short', month:'short', day:'numeric' });
const getDiff   = ds => Math.round((new Date(ds + 'T00:00:00') - today) / 864e5);
const getCls    = id => classes.find(c => c.id == id);
const hour      = ()  => new Date().getHours();

function getDueInfo(d, done) {
  if (done)      return { lbl:'Done',                   cls:'ddn', st:'dn' };
  if (d <  0)    return { lbl: Math.abs(d) + 'd overdue', cls:'dov', st:'ov' };
  if (d === 0)   return { lbl:'Due today',               cls:'dov', st:'ov' };
  if (d <=  3)   return { lbl: d + 'd left',             cls:'dsn', st:'sn' };
  return               { lbl: d + 'd left',             cls:'dok', st:'ok' };
}

function gradeColor(g) {
  if (!g || g === 'N/A') return '';
  const l = g[0];
  return l==='A' ? 'gA' : l==='B' ? 'gB' : l==='C' ? 'gC' : l==='D' ? 'gD' : 'gF';
}

// ── Persistent Storage ─────────────────────────────────────────────
async function save(k, v) {
  try { await window.storage.set('md:' + CU.username + ':' + k, JSON.stringify(v)); } catch(e) {}
}
async function load(k) {
  try { const r = await window.storage.get('md:' + CU.username + ':' + k); return r ? JSON.parse(r.value) : null; } catch(e) { return null; }
}
async function saveUser(u) {
  try { await window.storage.set('mdu:' + u.username, JSON.stringify(u)); } catch(e) {}
}
async function loadUser(un) {
  try { const r = await window.storage.get('mdu:' + un); return r ? JSON.parse(r.value) : null; } catch(e) { return null; }
}
async function listUsers() {
  try { const r = await window.storage.list('mdu:'); return r ? r.keys.map(k => k.replace('mdu:', '')) : []; } catch(e) { return []; }
}
async function persist() {
  await save('classes',     classes);
  await save('assignments', assignments);
  await save('events',      events);
}
async function loadUserData() {
  classes     = (await load('classes'))     || [];
  assignments = (await load('assignments')) || [];
  events      = (await load('events'))      || [];
  friends     = (await load('friends'))     || [];
}

// ── Auth ───────────────────────────────────────────────────────────
async function showAuth(tab = 'login') {
  document.body.innerHTML = `
  <div class="auth-wrap"><div class="auth-card">
    <div class="auth-logo-row">
      <div class="auth-monogram"><div class="auth-monogram-text">MD</div></div>
      <div class="auth-school">Mater Dei</div>
      <div class="auth-tagline">Honor · Glory · Love</div>
    </div>
    <div class="auth-tabs">
      <button class="auth-tab ${tab==='login'?'on':''}" onclick="showAuth('login')">Sign In</button>
      <button class="auth-tab ${tab==='signup'?'on':''}" onclick="showAuth('signup')">Create Account</button>
    </div>
    <div id="aerr"></div>
    <button class="google-btn" onclick="googleSignIn()">
      <svg width="16" height="16" viewBox="0 0 24 24">
        <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
        <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
        <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
        <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
      </svg>
      Continue with Google
    </button>
    <div class="divider"><span>or use email</span></div>
    ${tab === 'login' ? `
      <div class="fg"><label class="fl">Username</label><input class="fi" id="au" placeholder="your username"></div>
      <div class="fg"><label class="fl">Password</label><input class="fi" id="ap" type="password" placeholder="••••••••"></div>
      <button class="btn btn-r" style="width:100%;justify-content:center" onclick="doLogin()">Sign In</button>
      <div id="ulist" style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px"></div>
    ` : `
      <div class="fg"><label class="fl">Username</label><input class="fi" id="au" placeholder="monarchXXXX"></div>
      <div class="fg"><label class="fl">Display Name</label><input class="fi" id="adn" placeholder="Your Name"></div>
      <div class="fg"><label class="fl">Password</label><input class="fi" id="ap" type="password" placeholder="••••••••"></div>
      <div class="fg"><label class="fl">Grade Year</label>
        <select class="fse" id="agr">
          <option>Freshman</option><option>Sophomore</option><option>Junior</option><option selected>Senior</option>
        </select>
      </div>
      <button class="btn btn-r" style="width:100%;justify-content:center" onclick="doSignup()">Create Account</button>
    `}
  </div></div>
  <div class="mo" id="modal" style="display:none" onclick="if(event.target===this)closeModal()"></div>`;

  if (tab === 'login') renderUList();
  [$i('au'), $i('ap')].filter(Boolean).forEach(inp =>
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') tab === 'login' ? doLogin() : doSignup(); })
  );
}

function googleSignIn() {
  // Demo Google sign-in. Replace with real OAuth for production.
  const name = prompt('Google Sign-In (Demo)\nEnter your name:');
  if (!name) return;
  const username = 'g_' + name.toLowerCase().replace(/\s+/g, '_');
  CU = { username, displayName: name, grade:'Senior', color: CLASS_COLORS[0], isGoogle: true, createdAt: Date.now() };
  saveUser(CU);
  classes = []; assignments = []; events = []; friends = [];
  renderApp();
}

async function renderUList() {
  const list = $i('ulist'); if (!list) return;
  const keys = await listUsers(); if (!keys.length) return;
  list.innerHTML = '<div style="font-size:10px;color:var(--gray-l);font-weight:600;margin-bottom:8px;text-transform:uppercase;letter-spacing:.5px">Recent accounts</div>';
  for (const un of keys.slice(0, 4)) {
    const u = await loadUser(un); if (!u) continue;
    const init = (u.displayName || u.username).slice(0, 2).toUpperCase();
    const row = el('div', 'friend-card', `
      <div class="uav" style="background:${u.color || CLASS_COLORS[0]};width:28px;height:28px;font-size:10px">${init}</div>
      <div>
        <div style="font-size:12px;font-weight:600;color:var(--dark)">${u.displayName || u.username}</div>
        <div style="font-size:10px;color:var(--gray-l)">${u.grade || ''}</div>
      </div>`);
    row.style.cursor = 'pointer';
    row.onclick = () => { $i('au').value = u.username; $i('ap').focus(); };
    list.appendChild(row);
  }
}

function showAErr(msg) {
  const e = $i('aerr'); if (e) e.innerHTML = `<div class="err-box">${msg}</div>`;
}

async function doLogin() {
  const un = ($i('au').value || '').trim().toLowerCase();
  const pw = $i('ap').value || '';
  if (!un || !pw) { showAErr('Fill in all fields'); return; }
  const u = await loadUser(un);
  if (!u || u.password !== btoa(pw)) { showAErr('Invalid username or password'); return; }
  CU = u;
  await loadUserData();
  renderApp();
}

async function doSignup() {
  const un = ($i('au').value || '').trim().toLowerCase();
  const dn = ($i('adn').value || '').trim();
  const pw = $i('ap').value || '';
  if (!un || !dn || !pw) { showAErr('Fill in all fields'); return; }
  if (un.length < 3)  { showAErr('Username needs 3+ characters'); return; }
  if (pw.length < 4)  { showAErr('Password needs 4+ characters'); return; }
  if (await loadUser(un)) { showAErr('Username already taken'); return; }
  CU = {
    username: un, displayName: dn,
    grade:    ($i('agr') || {}).value || 'Senior',
    color:    CLASS_COLORS[Math.floor(Math.random() * CLASS_COLORS.length)],
    password: btoa(pw),
    createdAt: Date.now()
  };
  await saveUser(CU);
  classes = []; assignments = []; events = []; friends = [];
  renderApp();
}

function doLogout() {
  CU = null; classes = []; assignments = []; events = []; aiHistory = [];
  if (pomTimer) { clearInterval(pomTimer); pomTimer = null; }
  showAuth();
}

// ── App Shell ──────────────────────────────────────────────────────
function renderApp() {
  const init = (CU.displayName || CU.username).slice(0, 2).toUpperCase();
  document.body.innerHTML = `
  <div class="app" id="app" ${darkMode ? 'data-dark' : ''}>
    <div class="sb">
      <div class="sb-logo">
        <div class="md-badge">
          <div class="md-monogram"><div class="md-m">MD</div></div>
          <div><div class="sb-school">Mater Dei</div><div class="sb-sub">Monarchs</div></div>
        </div>
      </div>
      <div class="sb-section">Main</div>
      <div class="nav on" id="nav-dashboard"   onclick="go('dashboard')">  <span class="nav-ic">⊞</span><span>Dashboard</span></div>
      <div class="nav"    id="nav-classes"      onclick="go('classes')">   <span class="nav-ic">◑</span><span>My Classes</span></div>
      <div class="nav"    id="nav-assignments"  onclick="go('assignments')"><span class="nav-ic">✓</span><span>Assignments</span></div>
      <div class="nav"    id="nav-calendar"     onclick="go('calendar')">  <span class="nav-ic">▦</span><span>Calendar</span></div>
      <div class="sb-section">Tools</div>
      <div class="nav"    id="nav-ai"           onclick="go('ai')">        <span class="nav-ic">✦</span><span>AI Tutor</span></div>
      <div class="nav"    id="nav-timer"        onclick="go('timer')">     <span class="nav-ic">⏱</span><span>Pomodoro</span></div>
      <div class="nav"    id="nav-friends"      onclick="go('friends')">   <span class="nav-ic">👥</span><span>Friends</span></div>
      <div class="sb-bottom">
        <div class="user-pill" onclick="doLogout()" title="Sign out">
          <div class="uav" style="background:${CU.color || CLASS_COLORS[0]}">${init}</div>
          <div><div class="uname">${CU.displayName}</div><div class="usub">${CU.grade || 'Monarch'}</div></div>
        </div>
      </div>
    </div>
    <div class="main">
      <div class="topbar">
        <div class="tb-title" id="tb-title">Dashboard</div>
        <div class="tb-right">
          <button class="icon-btn" onclick="go('timer')">⏱ Pomodoro</button>
          <button class="icon-btn" onclick="openModal('assign')">+ Assignment</button>
          <label class="toggle" title="Dark mode">
            <input type="checkbox" id="dm-toggle" ${darkMode ? 'checked' : ''} onchange="toggleDark()">
            <span class="tslider"></span>
          </label>
        </div>
      </div>
      <div class="content" id="content"></div>
    </div>
  </div>
  <div class="mo" id="modal" style="display:none" onclick="if(event.target===this)closeModal()"></div>`;
  go('dashboard');
}

function toggleDark() {
  darkMode = !darkMode;
  const app = $i('app');
  if (app) { if (darkMode) app.setAttribute('data-dark', ''); else app.removeAttribute('data-dark'); }
  const t = $i('dm-toggle'); if (t) t.checked = darkMode;
}

function go(p) {
  curPage = p;
  document.querySelectorAll('.nav').forEach(n => n.classList.remove('on'));
  const nav = $i('nav-' + p); if (nav) nav.classList.add('on');
  const titles = { dashboard:'Dashboard', classes:'My Classes', assignments:'Assignments', calendar:'Calendar & Schedule', ai:'AI Tutor', timer:'Pomodoro Timer', friends:'Friends & Social' };
  const tb = $i('tb-title'); if (tb) tb.textContent = titles[p] || p;
  const c = $i('content'); if (!c) return;
  if      (p === 'dashboard')   renderDash();
  else if (p === 'classes')     renderClasses();
  else if (p === 'assignments') renderAssignPage();
  else if (p === 'calendar')    renderCalPage();
  else if (p === 'ai')          renderAIPage();
  else if (p === 'timer')       renderTimer();
  else if (p === 'friends')     renderFriends();
}

// ── Dashboard ─────────────────────────────────────────────────────
function renderDash() {
  const c = $i('content'); if (!c) return;
  const done     = assignments.filter(a => a.done).length;
  const pct      = assignments.length ? Math.round(done / assignments.length * 100) : 0;
  const week     = assignments.filter(a => { const d = getDiff(a.due); return !a.done && d >= 0 && d <= 7; }).length;
  const upcoming = assignments.filter(a => !a.done).sort((a, b) => new Date(a.due) - new Date(b.due)).slice(0, 5);
  const ts       = todayStr();
  const todayEvs = events.filter(e => e.date === ts);
  const todayDue = assignments.filter(a => a.due === ts && !a.done);
  const greeting = hour() < 12 ? 'morning' : hour() < 17 ? 'afternoon' : 'evening';

  c.innerHTML = `
  <div class="g3" style="margin-bottom:16px">
    <div class="stat"><div class="sl">Classes</div><div class="sv">${classes.length}</div><div class="ss">enrolled</div></div>
    <div class="stat"><div class="sl">Due This Week</div><div class="sv">${week}</div><div class="ss">assignments</div></div>
    <div class="stat"><div class="sl">Completed</div><div class="sv">${done}/${assignments.length}</div><div class="pbar"><div class="pfil" style="width:${pct}%"></div></div></div>
  </div>
  <div class="g2">
    <div class="stk">
      <div class="card">
        <div class="ct">Upcoming <button class="btn btn-g btn-sm" onclick="go('assignments')">See All</button></div>
        ${upcoming.length
          ? upcoming.map(a => aRow(a)).join('')
          : '<div style="text-align:center;padding:20px 0;color:var(--gray-l);font-size:12px">Nothing due soon. <span style="color:var(--red);cursor:pointer" onclick="openModal(\'assign\')">Add one →</span></div>'}
      </div>
      <div class="card">
        <div class="ct">My Classes</div>
        <div style="display:flex;flex-wrap:wrap;gap:7px">
          ${classes.length
            ? classes.map(cl => `
              <div style="display:inline-flex;align-items:center;gap:6px;padding:5px 10px;border-radius:18px;font-size:11px;font-weight:600;cursor:pointer;background:${cl.color}18;border:1px solid ${cl.color}44;color:${cl.color}" onclick="go('classes')">
                <span style="width:6px;height:6px;border-radius:50%;background:${cl.color};flex-shrink:0;display:inline-block"></span>
                ${cl.name}
                ${cl.grade && cl.grade !== 'N/A' ? `<span class="grade-badge ${gradeColor(cl.grade)}" style="font-size:9px">${cl.grade}</span>` : ''}
              </div>`).join('')
            : '<span style="color:var(--gray-l);font-size:12px;cursor:pointer" onclick="openModal(\'class\')">Add your first class →</span>'}
        </div>
      </div>
    </div>
    <div class="stk">
      <div class="card">
        <div class="ct">
          <span id="mini-lbl"></span>
          <div style="display:flex;gap:3px">
            <button class="btn-ghost" onclick="miniNav(-1)">‹</button>
            <button class="btn-ghost" onclick="miniNav(1)">›</button>
          </div>
        </div>
        <div id="mini-cal"></div>
      </div>
      <div class="card">
        <div class="ct">Today</div>
        ${todayEvs.length || todayDue.length
          ? [...todayEvs.map(e => `<div class="ei"><div class="etm">${e.time || 'All day'}</div><div class="edot" style="background:${EV_COLORS[e.type] || CLASS_COLORS[0]}"></div><div><div class="etl">${e.title}</div></div></div>`),
             ...todayDue.map(a => { const cl = getCls(a.classId); return `<div class="ei"><div class="etm">Due</div><div class="edot" style="background:${cl ? cl.color : '#B22234'}"></div><div><div class="etl">${a.title}</div></div></div>`; })].join('')
          : `<div style="color:var(--gray-l);font-size:12px;text-align:center;padding:14px 0">Nothing today. <span style="color:var(--red);cursor:pointer" onclick="openModal('event')">Add event →</span></div>`}
      </div>
    </div>
  </div>`;
  buildMiniCal();
}

// ── Classes ───────────────────────────────────────────────────────
function renderClasses() {
  const c = $i('content'); if (!c) return;
  c.innerHTML = `
  <div style="display:flex;justify-content:flex-end;margin-bottom:14px">
    <button class="btn btn-r" onclick="openModal('class')">+ Add Class</button>
  </div>
  <div id="cls-grid" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px"></div>`;

  const grid = $i('cls-grid');
  classes.forEach(cl => {
    const cnt = assignments.filter(a => a.classId == cl.id && !a.done).length;
    const avg = getAvgGrade(cl.id);
    const div = el('div', 'card', `
      <div style="display:flex;align-items:flex-start;justify-content:space-between;margin-bottom:10px">
        <div style="font-size:14px;font-weight:700;color:var(--dark)">${cl.name}</div>
        ${avg ? `<span class="grade-badge ${gradeColor(avg)}">${avg}</span>` : ''}
      </div>
      ${cl.instructor ? `<div style="font-size:11px;color:var(--gray-l);margin-bottom:3px">👤 ${cl.instructor}</div>` : ''}
      ${cl.schedule   ? `<div style="font-size:11px;color:var(--gray-l);margin-bottom:3px">🕐 ${cl.schedule}</div>`   : ''}
      ${cl.room       ? `<div style="font-size:11px;color:var(--gray-l);margin-bottom:8px">📍 ${cl.room}</div>`       : ''}
      <div style="display:flex;gap:6px;margin-top:12px;align-items:center">
        <button class="btn btn-r btn-sm" onclick="go('assignments');setTimeout(()=>filterByClass(${cl.id}),60)">
          Assignments <span style="background:rgba(255,255,255,.3);padding:0 5px;border-radius:4px;margin-left:2px">${cnt}</span>
        </button>
        <button class="btn btn-g btn-sm" onclick="openModal('grade',${cl.id})">Grades</button>
        <button class="btn-ghost btn-sm" onclick="delClass(${cl.id})" style="color:var(--gray-l);font-size:11px;padding:4px 6px">✕</button>
      </div>`, `border-top:3px solid ${cl.color}`);
    grid.appendChild(div);
  });

  const add = el('div', '', `<div style="font-size:24px;margin-bottom:6px">+</div><div style="font-size:12px">Add a class</div>`,
    'border:2px dashed var(--border);border-radius:var(--rl);padding:28px;text-align:center;color:var(--gray-l);cursor:pointer;transition:all .15s');
  add.onmouseenter = () => add.style.borderColor = 'var(--red)';
  add.onmouseleave = () => add.style.borderColor = '';
  add.onclick = () => openModal('class');
  grid.appendChild(add);
}

function getAvgGrade(classId) {
  const graded = assignments.filter(a => a.classId == classId && a.grade && a.grade !== 'N/A');
  if (!graded.length) return null;
  const pts = {'A+':4.3,'A':4.0,'A-':3.7,'B+':3.3,'B':3.0,'B-':2.7,'C+':2.3,'C':2.0,'C-':1.7,'D':1.0,'F':0};
  const avg = graded.reduce((s, a) => s + (pts[a.grade] || 0), 0) / graded.length;
  if (avg >= 3.85) return 'A'; if (avg >= 3.5) return 'A-'; if (avg >= 3.15) return 'B+';
  if (avg >= 2.85) return 'B'; if (avg >= 2.5) return 'B-'; if (avg >= 2.15) return 'C+';
  if (avg >= 1.85) return 'C'; if (avg >= 1.5) return 'C-'; if (avg >= 1.0) return 'D';
  return 'F';
}

function filterByClass(id) {
  const f = $i('class-filter'); if (f) { f.value = id; renderAList(); }
}
async function delClass(id) { classes = classes.filter(c => c.id !== id); await persist(); renderClasses(); }

// ── Assignments ───────────────────────────────────────────────────
function aRow(a) {
  const diff = getDiff(a.due);
  const { lbl, cls, st } = getDueInfo(diff, a.done);
  const cl = getCls(a.classId);
  return `
  <div class="ar ${st}">
    <div class="cb ${a.done ? 'chk' : ''}" onclick="toggleDone(${a.id})">${a.done ? '✓' : ''}</div>
    <div style="flex:1;min-width:0">
      <div class="at" style="${a.done ? 'text-decoration:line-through' : ''}">${a.title}</div>
      ${a.notes ? `<div style="font-size:10px;color:var(--gray-l);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.notes}</div>` : ''}
    </div>
    ${cl ? `<span style="background:${cl.color}18;color:${cl.color};padding:1px 7px;border-radius:7px;font-size:10px;font-weight:600">${cl.name}</span>` : ''}
    ${a.grade && a.grade !== 'N/A' ? `<span class="grade-badge ${gradeColor(a.grade)}">${a.grade}</span>` : ''}
    <span class="bdg ${cls}">${lbl}</span>
    <span class="ad-lbl">${fmtD(a.due)}</span>
    <span class="aai" onclick="askAI(${a.id})">✦ AI</span>
    <button class="btn-ghost" style="padding:2px 5px;font-size:11px;color:var(--gray-l)" onclick="openEditAssign(${a.id})">⋮</button>
  </div>`;
}

function renderAssignPage() {
  const c = $i('content'); if (!c) return;
  c.innerHTML = `
  <div style="display:flex;gap:7px;align-items:center;margin-bottom:14px;flex-wrap:wrap;justify-content:space-between">
    <div style="display:flex;gap:7px;align-items:center;flex-wrap:wrap">
      <div class="tabs" id="atabs">
        <button class="tab on"  onclick="setFilt('all',this)">All</button>
        <button class="tab"     onclick="setFilt('pending',this)">Pending</button>
        <button class="tab"     onclick="setFilt('done',this)">Done</button>
        <button class="tab"     onclick="setFilt('overdue',this)">Overdue</button>
      </div>
      <select class="fse" style="width:auto" id="class-filter" onchange="renderAList()">
        <option value="">All Classes</option>
        ${classes.map(cl => `<option value="${cl.id}">${cl.name}</option>`).join('')}
      </select>
    </div>
    <button class="btn btn-r" onclick="openModal('assign')">+ Add Assignment</button>
  </div>
  <div id="alist"></div>`;
  renderAList();
}

function setFilt(f, el) {
  curFilter = f;
  document.querySelectorAll('#atabs .tab').forEach(t => t.classList.remove('on'));
  el.classList.add('on');
  renderAList();
}

function renderAList() {
  const fc = ($i('class-filter') || {}).value || '';
  let list = assignments.filter(a => {
    if (fc && a.classId != fc)  return false;
    if (curFilter === 'pending') return !a.done;
    if (curFilter === 'done')    return a.done;
    if (curFilter === 'overdue') return !a.done && getDiff(a.due) <= 0;
    return true;
  }).sort((a, b) => a.done - b.done || new Date(a.due) - new Date(b.due));

  const el = $i('alist'); if (!el) return;
  el.innerHTML = list.length
    ? list.map(a => aRow(a)).join('')
    : `<div style="text-align:center;padding:40px;color:var(--gray-l);font-size:12px">Nothing here.<br><span style="color:var(--red);cursor:pointer" onclick="openModal('assign')">Add assignment →</span></div>`;
}

async function toggleDone(id) {
  const a = assignments.find(x => x.id === id); if (!a) return;
  a.done = !a.done; await persist(); go(curPage);
}

function openEditAssign(id) { editId = id; openModal('assign'); }

// ── Calendar ─────────────────────────────────────────────────────
function renderCalPage() {
  const c = $i('content'); if (!c) return;
  c.innerHTML = `
  <div class="g2w">
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
        <div style="font-size:13px;font-weight:700;color:var(--dark)" id="big-lbl"></div>
        <div style="display:flex;gap:4px">
          <button class="btn-ghost" onclick="bigNav(-1)">‹</button>
          <button class="btn btn-g btn-sm" onclick="bigDate=new Date();renderBigCal()">Today</button>
          <button class="btn-ghost" onclick="bigNav(1)">›</button>
        </div>
      </div>
      <div class="cgrid">${['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => `<div class="cdn">${d}</div>`).join('')}</div>
      <div class="cgrid" id="big-cal" style="margin-top:2px"></div>
    </div>
    <div class="stk">
      <div class="card">
        <div class="ct" id="day-ttl">Select a Day</div>
        <div id="day-evs"><div style="color:var(--gray-l);font-size:12px;padding:8px 0">Click a date</div></div>
        <button class="btn btn-r btn-sm" style="margin-top:8px" onclick="openModal('event')">+ Add Event</button>
      </div>
      <div class="card"><div class="ct">Upcoming</div><div id="up-list"></div></div>
    </div>
  </div>`;
  renderBigCal(); renderUpcoming();
  if (selDay) renderDayEvs(selDay);
}

function renderBigCal() {
  const y = bigDate.getFullYear(), m = bigDate.getMonth();
  const lbl = $i('big-lbl'); if (lbl) lbl.textContent = bigDate.toLocaleDateString('en-US', { month:'long', year:'numeric' });
  buildCal(y, m, 'big-cal', true);
}
function bigNav(d) { bigDate.setMonth(bigDate.getMonth() + d); renderBigCal(); }

function renderUpcoming() {
  const el = $i('up-list'); if (!el) return;
  const ts = todayStr();
  const items = [
    ...events.filter(e => e.date >= ts).map(e => ({ date:e.date, title:e.title, type:'ev' })),
    ...assignments.filter(a => a.due >= ts && !a.done).map(a => ({ date:a.due, title:a.title, type:'as', classId:a.classId }))
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
  el.innerHTML = items.length
    ? items.map(i => { const cl = i.classId ? getCls(i.classId) : null; const dot = cl ? cl.color : i.type === 'ev' ? CLASS_COLORS[0] : '#B22234';
        return `<div class="ei"><div class="etm">${fmtD(i.date)}</div><div class="edot" style="background:${dot}"></div><div><div class="etl">${i.title}</div></div></div>`; }).join('')
    : `<div style="color:var(--gray-l);font-size:12px">Nothing coming up</div>`;
}

function renderDayEvs(ds) {
  const dtl = $i('day-ttl'), el = $i('day-evs'); if (!el) return;
  if (dtl) dtl.textContent = fmtLong(ds);
  const de = events.filter(e => e.date === ds);
  const da = assignments.filter(a => a.due === ds);
  if (!de.length && !da.length) { el.innerHTML = `<div style="color:var(--gray-l);font-size:12px;padding:8px 0">Nothing scheduled</div>`; return; }
  el.innerHTML = [
    ...de.map(e => `<div class="ei"><div class="etm">${e.time || 'All day'}</div><div class="edot" style="background:${EV_COLORS[e.type] || CLASS_COLORS[0]}"></div><div><div class="etl">${e.title}</div>${e.desc ? `<div class="edc">${e.desc}</div>` : ''}</div></div>`),
    ...da.map(a => { const cl = getCls(a.classId); return `<div class="ei"><div class="etm">Due</div><div class="edot" style="background:${cl ? cl.color : '#B22234'}"></div><div><div class="etl">${a.title}</div><div class="edc">${cl ? cl.name : 'Assignment'}</div></div></div>`; })
  ].join('');
}

function buildCal(year, month, cid, big) {
  const c = $i(cid); if (!c) return;
  const first = new Date(year, month, 1), last = new Date(year, month + 1, 0);
  let html = '';
  for (let i = 0; i < first.getDay(); i++) {
    html += `<div class="cd om">${new Date(year, month, -first.getDay() + i + 1).getDate()}</div>`;
  }
  for (let d = 1; d <= last.getDate(); d++) {
    const ds      = `${year}-${String(month+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
    const isT     = d === today.getDate() && month === today.getMonth() && year === today.getFullYear();
    const hasEv   = events.some(e => e.date === ds) || assignments.some(a => a.due === ds);
    const isSel   = selDay === ds;
    html += `<div class="cd${isT?' td':''}${hasEv?' he':''}${isSel&&!isT?' sel':''}" onclick="pickDay('${ds}',${big})">${d}</div>`;
  }
  c.innerHTML = html;
}

function pickDay(ds, big) {
  selDay = ds;
  buildMiniCal();
  if (big) { renderBigCal(); renderDayEvs(ds); }
}

function buildMiniCal() {
  const lbl = $i('mini-lbl');
  if (lbl) lbl.textContent = miniDate.toLocaleDateString('en-US', { month:'short', year:'numeric' });
  const mc = $i('mini-cal'); if (!mc) return;
  mc.innerHTML = `
    <div class="cgrid">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(d => `<div class="cdn">${d}</div>`).join('')}</div>
    <div class="cgrid" id="mini-days" style="margin-top:2px"></div>`;
  buildCal(miniDate.getFullYear(), miniDate.getMonth(), 'mini-days', false);
}
function miniNav(d) { miniDate.setMonth(miniDate.getMonth() + d); buildMiniCal(); }

// ── AI Tutor ─────────────────────────────────────────────────────
function renderAIPage() {
  const c = $i('content'); if (!c) return;
  const pending = assignments.filter(a => !a.done).slice(0, 6);
  c.innerHTML = `
  <div class="g2w">
    <div class="ai-panel">
      <div class="ai-hdr">
        <div class="ai-av">MD</div>
        <div>
          <div style="font-size:12px;font-weight:700;color:#fff;letter-spacing:.3px">MONARCH AI TUTOR</div>
          <div style="font-size:10px;color:rgba(255,255,255,.5)">Honor · Glory · Learning</div>
        </div>
      </div>
      <div class="ai-msgs" id="ai-msgs">
        <div class="msg mai">Hail Monarch, ${CU.displayName}! 👑 I'm your AI study assistant. Ask me anything about your classes, homework, or any concept you're learning.</div>
        ${aiHistory.slice(-16).map(m => `<div class="msg ${m.role === 'user' ? 'mus' : 'mai'}">${m.content.replace(/\n/g, '<br>')}</div>`).join('')}
      </div>
      <div class="ai-irow">
        <input class="ai-inp" id="ai-in" placeholder="Ask anything about your studies…" onkeydown="if(event.key==='Enter')doAI()">
        <button class="ai-snd" onclick="doAI()">↑</button>
      </div>
    </div>
    <div class="stk">
      <div class="card"><div class="ct">Quick Prompts</div>
        ${[['Explain concept','Explain this concept simply: '],['Essay outline','Outline an essay about: '],['Math help','Solve step by step: '],['Study plan','Make a study schedule for: '],['Quiz prep','Quiz me on: '],['Check work','Review my answer: '],['Summarize','Summarize: '],['Pep talk','Give me a Monarchs pep talk!']].map(([l,p]) => `<div class="qp" onclick="setAIP(\`${p}\`)">${l}</div>`).join('')}
      </div>
      <div class="card"><div class="ct">Your Assignments</div>
        ${pending.length
          ? pending.map(a => `<div style="display:flex;align-items:center;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)"><div style="font-size:11.5px;font-weight:500;color:var(--dark);flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${a.title}</div><button class="aai" onclick="askAI(${a.id})">✦ Ask</button></div>`).join('')
          : `<div style="color:var(--gray-l);font-size:12px">Add assignments to ask for help</div>`}
      </div>
    </div>
  </div>`;
  scrollAI();
}

async function doAI() {
  const inp = $i('ai-in'); if (!inp) return;
  const msg = inp.value.trim(); if (!msg) return;
  inp.value = '';
  addMsg(msg, 'user');
  const th = addMsg('Thinking…', 'mth');
  const cc = classes.length ? '\nStudent classes: ' + classes.map(c => c.name).join(', ') : '';
  const ac = assignments.filter(a => !a.done).length
    ? '\nPending: ' + assignments.filter(a => !a.done).slice(0, 5).map(a => a.title + ' (due ' + a.due + ')').join(', ')
    : '';
  aiHistory.push({ role:'user', content: msg });
  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        system: `You are the Mater Dei High School AI tutor. Help Monarch students succeed academically. Be encouraging, concise, and clear. Student: ${CU.displayName}, Grade: ${CU.grade || 'Senior'}.${cc}${ac}`,
        messages: aiHistory
      })
    });
    const data = await r.json();
    th.remove();
    const reply = data.content?.[0]?.text || 'Sorry, something went wrong.';
    aiHistory.push({ role:'assistant', content: reply });
    addMsg(reply, 'ai');
  } catch(e) {
    th.remove();
    addMsg('Connection error. Make sure you\'re running this through Claude.ai or a backend proxy.', 'ai');
  }
}

function addMsg(text, type) {
  const msgs = $i('ai-msgs'); if (!msgs) return null;
  const d = el('div', `msg ${type === 'user' ? 'mus' : type === 'mth' ? 'mth' : 'mai'}`, text.replace(/\n/g, '<br>'));
  msgs.appendChild(d); scrollAI(); return d;
}
function scrollAI() { const m = $i('ai-msgs'); if (m) m.scrollTop = m.scrollHeight; }
function setAIP(p) { const i = $i('ai-in'); if (i) { i.value = p; i.focus(); } }
function askAI(id) {
  const a = assignments.find(x => x.id === id); if (!a) return;
  const cl = getCls(a.classId);
  go('ai');
  setTimeout(() => {
    const i = $i('ai-in'); if (!i) return;
    i.value = `Help me with: "${a.title}"${cl ? ' for ' + cl.name : ''}. Due ${fmtLong(a.due)}.${a.notes ? ' Details: ' + a.notes : ''}`;
    doAI();
  }, 120);
}

// ── Pomodoro ─────────────────────────────────────────────────────
function renderTimer() {
  const c = $i('content'); if (!c) return;
  const total = pomState.phase === 'work' ? pomState.work * 60 : pomState.brk * 60;
  const prog  = pomState.remaining / total;
  const circ  = 2 * Math.PI * 66;
  const mm    = String(Math.floor(pomState.remaining / 60)).padStart(2, '0');
  const ss    = String(pomState.remaining % 60).padStart(2, '0');
  c.innerHTML = `
  <div class="g2" style="max-width:800px">
    <div class="card" style="text-align:center;padding:32px 20px">
      <div style="font-size:11px;font-weight:700;color:var(--red);text-transform:uppercase;letter-spacing:.8px;margin-bottom:20px">
        ${pomState.phase === 'work' ? '🔴 WORK SESSION' : '✅ BREAK TIME'}
      </div>
      <div class="pom-ring" style="width:160px;height:160px;margin:0 auto 20px">
        <svg class="pom-svg" width="160" height="160" viewBox="0 0 160 160">
          <circle cx="80" cy="80" r="66" fill="none" stroke="var(--border)" stroke-width="8"/>
          <circle cx="80" cy="80" r="66" fill="none" stroke="var(--red)" stroke-width="8"
            stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - prog)}" stroke-linecap="round"/>
        </svg>
        <div class="pom-time">${mm}:${ss}</div>
      </div>
      <div style="font-size:11px;font-weight:700;color:var(--red);text-transform:uppercase;letter-spacing:.7px;margin-bottom:20px">
        ${pomState.phase === 'work' ? pomState.work + ' min focus' : pomState.brk + ' min break'}
      </div>
      <div style="display:flex;gap:8px;justify-content:center">
        <button class="btn btn-r" onclick="pomToggle()">${pomState.running ? '⏸ Pause' : '▶ Start'}</button>
        <button class="btn btn-g" onclick="pomReset()">↺ Reset</button>
        <button class="btn btn-g" onclick="pomSkip()">⏭ Skip</button>
      </div>
    </div>
    <div class="stk">
      <div class="card">
        <div class="ct">Session Settings</div>
        <div class="fg">
          <label class="fl">Work (min)</label>
          <input type="range" min="5" max="60" step="5" value="${pomState.work}" style="width:100%"
            oninput="pomState.work=+this.value;$i('wlbl').textContent=this.value+'m';if(!pomState.running&&pomState.phase==='work'){pomState.remaining=pomState.work*60;renderTimer()}">
          <div id="wlbl" style="text-align:right;font-size:11px;color:var(--gray-l)">${pomState.work}m</div>
        </div>
        <div class="fg">
          <label class="fl">Break (min)</label>
          <input type="range" min="1" max="30" step="1" value="${pomState.brk}" style="width:100%"
            oninput="pomState.brk=+this.value;$i('blbl').textContent=this.value+'m';if(!pomState.running&&pomState.phase==='brk'){pomState.remaining=pomState.brk*60;renderTimer()}">
          <div id="blbl" style="text-align:right;font-size:11px;color:var(--gray-l)">${pomState.brk}m</div>
        </div>
      </div>
      <div class="card">
        <div class="ct">Studying For</div>
        ${assignments.filter(a => !a.done).slice(0, 5).map(a => `
          <div class="ar ok" style="cursor:pointer" onclick="setAIP('Help me study for: ${a.title.replace(/'/g,"\\'")}')">
            <div class="at">${a.title}</div><span class="aai">Focus</span>
          </div>`).join('') || `<div style="color:var(--gray-l);font-size:12px">No pending assignments</div>`}
      </div>
    </div>
  </div>`;
}

function pomToggle() {
  if (pomState.running) {
    clearInterval(pomTimer); pomTimer = null; pomState.running = false;
  } else {
    pomState.running = true;
    pomTimer = setInterval(() => {
      pomState.remaining--;
      if (pomState.remaining <= 0) {
        clearInterval(pomTimer); pomTimer = null; pomState.running = false;
        pomState.phase     = pomState.phase === 'work' ? 'brk' : 'work';
        pomState.remaining = pomState.phase === 'work' ? pomState.work * 60 : pomState.brk * 60;
      }
      if (curPage === 'timer') renderTimer();
    }, 1000);
  }
  if (curPage === 'timer') renderTimer();
}
function pomReset() { clearInterval(pomTimer); pomTimer = null; pomState.running = false; pomState.remaining = pomState.work * 60; pomState.phase = 'work'; if (curPage === 'timer') renderTimer(); }
function pomSkip()  { clearInterval(pomTimer); pomTimer = null; pomState.running = false; pomState.phase = pomState.phase === 'work' ? 'brk' : 'work'; pomState.remaining = pomState.phase === 'work' ? pomState.work * 60 : pomState.brk * 60; if (curPage === 'timer') renderTimer(); }

// ── Friends ───────────────────────────────────────────────────────
function renderFriends() {
  const c = $i('content'); if (!c) return;
  c.innerHTML = `
  <div class="g2">
    <div class="stk">
      <div class="card">
        <div class="ct">Add Friend <button class="btn btn-r btn-sm" onclick="addFriend()">+ Add</button></div>
        <div class="fg" style="display:flex;gap:7px">
          <input class="fi" id="friend-input" placeholder="Enter username…" style="flex:1" onkeydown="if(event.key==='Enter')addFriend()">
        </div>
        <div id="friend-list">
          ${friends.length
            ? friends.map(f => `
              <div class="friend-card">
                <div class="uav" style="background:${f.color || CLASS_COLORS[1]};width:34px;height:34px;font-size:11px">${(f.displayName || f.username).slice(0, 2).toUpperCase()}</div>
                <div><div style="font-size:12.5px;font-weight:600;color:var(--dark)">${f.displayName || f.username}</div><div style="font-size:10px;color:var(--gray-l)">@${f.username} · ${f.grade || 'Monarch'}</div></div>
                <button class="btn-ghost btn-sm" style="margin-left:auto;color:var(--gray-l)" onclick="removeFriend('${f.username}')">✕</button>
              </div>`).join('')
            : `<div style="color:var(--gray-l);font-size:12px;text-align:center;padding:20px 0">No friends yet.<br>Your username: <strong style="color:var(--red)">@${CU.username}</strong></div>`}
        </div>
      </div>
    </div>
    <div class="stk">
      <div class="card">
        <div class="ct">Your Username</div>
        <div style="background:var(--red-bg);border:1px solid var(--red-soft);border-radius:var(--r);padding:14px;text-align:center">
          <div style="font-family:'Playfair Display',serif;font-size:22px;color:var(--red);font-weight:700">@${CU.username}</div>
          <div style="font-size:10px;color:var(--gray-l);margin-top:4px">Share with classmates</div>
        </div>
      </div>
      <div class="card">
        <div class="ct">Shared Schedule</div>
        ${classes.length
          ? classes.map(cl => `<div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)"><div style="width:10px;height:10px;border-radius:50%;background:${cl.color};flex-shrink:0"></div><div><div style="font-size:12px;font-weight:600;color:var(--dark)">${cl.name}</div><div style="font-size:10px;color:var(--gray-l)">${cl.schedule || 'No schedule set'}</div></div></div>`).join('')
          : `<div style="color:var(--gray-l);font-size:12px">Add classes to share schedule</div>`}
      </div>
    </div>
  </div>`;
}

async function addFriend() {
  const inp = $i('friend-input'); if (!inp) return;
  const un  = (inp.value || '').trim().toLowerCase(); if (!un) return;
  if (un === CU.username) { alert("That's you!"); return; }
  if (friends.some(f => f.username === un)) { alert('Already added'); return; }
  const u = await loadUser(un);
  if (!u) { alert('User @' + un + ' not found'); return; }
  friends.push({ username:u.username, displayName:u.displayName, grade:u.grade, color:u.color });
  await save('friends', friends);
  inp.value = '';
  renderFriends();
}

async function removeFriend(un) {
  friends = friends.filter(f => f.username !== un);
  await save('friends', friends);
  renderFriends();
}

// ── Modals ────────────────────────────────────────────────────────
function openModal(type, extra) {
  const mo = $i('modal'); if (!mo) return;
  mo.style.display = 'flex'; modalOpen = type;
  if      (type === 'class')  mo.innerHTML = classModal();
  else if (type === 'assign') mo.innerHTML = assignModal();
  else if (type === 'event')  mo.innerHTML = eventModal();
  else if (type === 'grade')  mo.innerHTML = gradeModal(extra);
  buildCP();
  if (type === 'assign' && editId) {
    const a = assignments.find(x => x.id === editId);
    if (a) {
      if ($i('atn'))  $i('atn').value  = a.title;
      if ($i('acls')) $i('acls').value = a.classId;
      if ($i('adu'))  $i('adu').value  = a.due;
      if ($i('ant'))  $i('ant').value  = a.notes || '';
      if ($i('agr2')) $i('agr2').value = a.grade  || 'N/A';
    }
  }
  mo.querySelector('.mbox')?.addEventListener('click', e => e.stopPropagation());
  mo.querySelectorAll('input').forEach(i => i.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type !== 'textarea') submitModal(); }));
  const firstInput = mo.querySelector('input:not([type=hidden])');
  if (firstInput) setTimeout(() => firstInput.focus(), 50);
}

function closeModal() {
  const mo = $i('modal'); if (mo) mo.style.display = 'none';
  editId = null;
}

function submitModal() {
  if      (modalOpen === 'class')  saveClass();
  else if (modalOpen === 'assign') saveAssign();
  else if (modalOpen === 'event')  saveEvent();
}

function classModal() {
  return `<div class="mbox">
  <div class="mtl"><span style="color:var(--red)">◑</span> Add New Class</div>
  <div class="fg"><label class="fl">Class Name</label><input class="fi" id="cn" placeholder="e.g. AP Chemistry"></div>
  <div class="fg"><label class="fl">Instructor</label><input class="fi" id="ci" placeholder="e.g. Mr. Garcia"></div>
  <div class="fg"><label class="fl">Schedule</label><input class="fi" id="csc" placeholder="e.g. Period 3 · Mon/Wed/Fri"></div>
  <div class="fg"><label class="fl">Room</label><input class="fi" id="cr" placeholder="e.g. Room 204"></div>
  <div class="fg"><label class="fl">Color</label><div class="cp" id="cp"></div></div>
  <div class="mac">
    <button class="btn btn-g" onclick="closeModal()">Cancel</button>
    <button class="btn btn-r" onclick="saveClass()">Add Class</button>
  </div>
</div>`;
}

function assignModal() {
  const editing = editId ? assignments.find(x => x.id === editId) : null;
  return `<div class="mbox">
  <div class="mtl"><span style="color:var(--red)">✓</span> ${editing ? 'Edit' : 'Add'} Assignment</div>
  <div class="fg"><label class="fl">Title</label><input class="fi" id="atn" placeholder="e.g. Chapter 5 Reading"></div>
  <div class="fg"><label class="fl">Class</label>
    <select class="fse" id="acls">
      <option value="">No class</option>
      ${classes.map(c => `<option value="${c.id}">${c.name}</option>`).join('')}
    </select>
  </div>
  <div class="fg"><label class="fl">Due Date</label><input class="fi" type="date" id="adu" value="${todayStr()}"></div>
  <div class="fg"><label class="fl">Grade Received</label>
    <select class="fse" id="agr2">${GRADES.map(g => `<option value="${g}">${g}</option>`).join('')}</select>
  </div>
  <div class="fg"><label class="fl">Notes</label><textarea class="fte" id="ant" placeholder="Details, instructions, reminders…"></textarea></div>
  <div class="mac">
    <button class="btn btn-g" onclick="closeModal()">Cancel</button>
    <button class="btn btn-r" onclick="saveAssign()">${editing ? 'Save Changes' : 'Add Assignment'}</button>
  </div>
</div>`;
}

function gradeModal(classId) {
  const graded = assignments.filter(a => a.classId == classId && a.done);
  const cl = getCls(classId) || {};
  const avg = getAvgGrade(classId);
  return `<div class="mbox">
  <div class="mtl"><span style="color:var(--red)">📊</span> Grades — ${cl.name || 'Class'}</div>
  ${avg ? `<div style="text-align:center;margin-bottom:14px"><span class="grade-badge ${gradeColor(avg)}" style="font-size:16px;padding:4px 14px">Class Avg: ${avg}</span></div>` : ''}
  ${graded.length
    ? `<table style="width:100%;font-size:12px;border-collapse:collapse">
        ${graded.map(a => `<tr><td style="padding:6px 0;border-bottom:1px solid var(--border);color:var(--dark)">${a.title}</td><td style="padding:6px 0;border-bottom:1px solid var(--border);text-align:right">${a.grade && a.grade !== 'N/A' ? `<span class="grade-badge ${gradeColor(a.grade)}">${a.grade}</span>` : '<span style="color:var(--gray-l)">—</span>'}</td></tr>`).join('')}
       </table>`
    : `<div style="color:var(--gray-l);font-size:12px;text-align:center;padding:20px 0">No graded assignments yet</div>`}
  <div class="mac"><button class="btn btn-r" onclick="closeModal()">Close</button></div>
</div>`;
}

function eventModal() {
  return `<div class="mbox">
  <div class="mtl"><span style="color:var(--red)">▦</span> Add Event</div>
  <div class="fg"><label class="fl">Title</label><input class="fi" id="etn" placeholder="e.g. Study Group, Exam, Office Hours"></div>
  <div class="fg"><label class="fl">Date</label><input class="fi" type="date" id="edt" value="${todayStr()}"></div>
  <div class="fg"><label class="fl">Time</label><input class="fi" type="time" id="etm"></div>
  <div class="fg"><label class="fl">Description</label><input class="fi" id="edc" placeholder="Optional details"></div>
  <div class="fg"><label class="fl">Type</label>
    <select class="fse" id="etp">
      <option value="event">General</option>
      <option value="study">Study Session</option>
      <option value="exam">Exam / Test</option>
      <option value="class">Class</option>
      <option value="meeting">Meeting</option>
    </select>
  </div>
  <div class="mac">
    <button class="btn btn-g" onclick="closeModal()">Cancel</button>
    <button class="btn btn-r" onclick="saveEvent()">Add Event</button>
  </div>
</div>`;
}

function buildCP() {
  const cp = $i('cp'); if (!cp) return;
  selColor = CLASS_COLORS[0];
  CLASS_COLORS.forEach(c => {
    const s = el('div', 'sw' + (c === selColor ? ' sel' : ''));
    s.style.background = c;
    s.onclick = () => {
      selColor = c;
      document.querySelectorAll('.sw').forEach(x => x.classList.remove('sel'));
      s.classList.add('sel');
    };
    cp.appendChild(s);
  });
}

async function saveClass() {
  const name = $i('cn')?.value?.trim(); if (!name) return;
  classes.push({
    id:         Date.now(),
    name,
    instructor: $i('ci')?.value?.trim()  || '',
    schedule:   $i('csc')?.value?.trim() || '',
    room:       $i('cr')?.value?.trim()  || '',
    color:      selColor
  });
  await persist(); closeModal(); go(curPage);
}

async function saveAssign() {
  const t = $i('atn')?.value?.trim();
  const d = $i('adu')?.value;
  if (!t || !d) return;
  if (editId) {
    const a = assignments.find(x => x.id === editId);
    if (a) {
      a.title   = t;
      a.classId = $i('acls')?.value || '';
      a.due     = d;
      a.notes   = $i('ant')?.value?.trim() || '';
      a.grade   = $i('agr2')?.value || 'N/A';
    }
  } else {
    assignments.push({
      id:      Date.now(),
      title:   t,
      classId: $i('acls')?.value || '',
      due:     d,
      notes:   $i('ant')?.value?.trim()  || '',
      grade:   $i('agr2')?.value || 'N/A',
      done:    false
    });
  }
  await persist(); closeModal(); go(curPage);
}

async function saveEvent() {
  const t = $i('etn')?.value?.trim();
  const d = $i('edt')?.value;
  if (!t || !d) return;
  events.push({
    id:    Date.now(),
    title: t,
    date:  d,
    time:  $i('etm')?.value  || '',
    desc:  $i('edc')?.value?.trim() || '',
    type:  $i('etp')?.value  || 'event'
  });
  await persist(); closeModal(); go(curPage);
}

// ── Boot ──────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => showAuth());
