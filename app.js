/* =====================================================================
   DIU Student Assistant - 100% static version (GitHub Pages ready)
   The old Python/SQLite backend now lives in this file as a tiny
   "local backend" that stores everything in the browser's localStorage.
   ===================================================================== */

// short form -> full name  (edit this list freely)
const DEPARTMENTS = {
  CSE: 'Computer Science and Engineering',
  SWE: 'Software Engineering',
  CIS: 'Computing and Information System',
  MCT: 'Multimedia and Creative Technology',
  EEE: 'Electrical and Electronic Engineering',
  ETE: 'Electronics and Telecommunication Engineering',
  CE: 'Civil Engineering',
  TE: 'Textile Engineering',
  ARCH: 'Architecture',
  BBA: 'Business Administration',
  ENG: 'English',
  LAW: 'Law',
  PHARM: 'Pharmacy',
  PH: 'Public Health',
  NFE: 'Nutrition and Food Engineering',
  JMC: 'Journalism and Mass Communication',
  THM: 'Tourism and Hospitality Management',
  GEN: 'General / Campus Life'
};

const ADMIN_EMAIL = 'admin@diu.demo';
const ADMIN_PASSWORD = 'admin123'; // visible to anyone who views the source - demo only!
const AI_PLACEHOLDER = 'ai answer will appear here';
const DB_KEY = 'diu_assistant_db_v1';
const SESSION_KEY = 'diu_assistant_session_v1';
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const nowSec = () => Math.floor(Date.now() / 1000);
const rid = () => Math.random().toString(16).slice(2, 10);
const clean = (s, n) => String(s ?? '').trim().slice(0, n);

async function hashPw(pw, salt) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { // very old browsers / insecure contexts
    let h = 5381; const s = salt + ':' + pw;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return 'x' + (h >>> 0).toString(16);
  }
}

/* ---------------------------------------------------------- storage */
let DB = null;
function loadDB() { try { const r = localStorage.getItem(DB_KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function saveDB() { try { localStorage.setItem(DB_KEY, JSON.stringify(DB)); } catch (e) { /* storage blocked: stay in memory */ } }
function getSession() { try { return Number(localStorage.getItem(SESSION_KEY)) || null; } catch (e) { return window.__sid || null; } }
function setSession(id) {
  window.__sid = id;
  try { id ? localStorage.setItem(SESSION_KEY, String(id)) : localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ }
}

async function seedDB() {
  const db = { users: [], posts: [], comments: [], likes: [], projects: [], seq: { users: 0, posts: 0, comments: 0, projects: 0 } };
  const t = nowSec();
  const mkUser = async o => {
    const salt = rid() + rid();
    const u = {
      id: ++db.seq.users, name: o.name, email: o.email, salt, pw: await hashPw(o.password, salt), role: o.role,
      dept: o.dept || null, expertise: o.expertise || null, verified: o.verified ? 1 : 0,
      headline: o.headline || '', bio: o.bio || '', skills: o.skills || '', github: o.github || '', linkedin: o.linkedin || '', created: t
    };
    db.users.push(u); return u.id;
  };
  const addComment = (post_id, user_id, body, created) => db.comments.push({ id: ++db.seq.comments, post_id, user_id, body, created });
  const addProject = (user_id, title, description) => db.projects.push({ id: ++db.seq.projects, user_id, title, description, link: '', created: t });

  await mkUser({ name: 'Admin', email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin', headline: 'Keeps the community tidy' });
  const ai = await mkUser({ name: 'DIU Assistant', email: 'ai@diu.demo', password: rid() + rid() + rid(), role: 'ai', headline: 'Demo AI helper' });
  const tanvir = await mkUser({ name: 'Tanvir Ahmed', email: 'tanvir@diu.demo', password: 'demo123', role: 'student', dept: 'CSE',
    headline: 'Learning web dev, loves C', bio: '2nd year CSE. Trying to build one small project every month.',
    skills: 'C, Python, HTML, CSS', github: 'https://github.com/' });
  const nusrat = await mkUser({ name: 'Nusrat Jahan', email: 'nusrat@diu.demo', password: 'demo123', role: 'student', dept: 'BBA',
    headline: 'Marketing + a bit of design', skills: 'Canva, Excel, Presentation' });
  const karim = await mkUser({ name: 'Mahmudul Karim', email: 'karim@diu.demo', password: 'demo123', role: 'expert',
    expertise: 'Data Structures & Algorithms', verified: 1, headline: 'Mentor for CSE juniors',
    bio: 'Helps students with DSA and problem solving. (Demo expert account)', skills: 'DSA, C++, Competitive Programming' });
  await mkUser({ name: 'Sadia Rahman', email: 'sadia@diu.demo', password: 'demo123', role: 'expert',
    expertise: 'Academic Writing', verified: 0, headline: 'Waiting for verification' });

  addProject(tanvir, 'Library Manager', 'A small C program to track books for a lab assignment.');
  addProject(karim, 'DSA Cheat Sheet', 'One-page notes on stacks, queues and trees.');

  const posts = [
    [tanvir, 'CSE', 'Array vs Linked List — কখন কোনটা use করবো?',
      'Lab-এ বারবার confuse হচ্ছি। কোন situation-এ array ভালো আর কোনটায় linked list? সহজ example পেলে ভালো হয়।'],
    [nusrat, 'BBA', 'Presentation-এ কীভাবে confidence বাড়ানো যায়?',
      'Next week-এ marketing presentation আছে। সবার সামনে বলতে গেলে নার্ভাস হয়ে যাই। কারো কোনো tip আছে?'],
    [tanvir, 'GEN', 'Library-তে quiet study spot কোথায় পাবো?',
      'Exam-এর আগে একটু শান্ত জায়গা দরকার। কেউ জানলে বলো।']
  ];
  posts.forEach(([uid, dept, title, body], i) => {
    const pid = ++db.seq.posts;
    db.posts.push({ id: pid, user_id: uid, dept, title, body, created: t - 3600 * (i + 1) });
    addComment(pid, ai, AI_PLACEHOLDER, t - 3500 * (i + 1));
  });
  addComment(1, karim, 'Size আগে থেকে জানা থাকলে আর random access বেশি লাগলে array. ' +
    'বারবার মাঝখানে insert/delete করতে হলে linked list. ' +
    "Practice-এর জন্য দুটোতেই একটা করে 'student list' বানিয়ে দেখো।", t - 1800);
  addComment(1, nusrat, 'আমিও এটা জানতে চাইছিলাম, thanks!', t - 900);
  db.likes.push({ post_id: 1, user_id: nusrat });
  return db;
}

const ready = (async () => {
  DB = loadDB();
  if (!DB) { DB = await seedDB(); saveDB(); }
})();

/* ---------------------------------------------------------- helpers */
function badgeOf(u) {
  if (u.role === 'student') return u.dept || '';
  if (u.role === 'expert') return u.verified ? 'EXP' : 'EXP·pending';
  return { admin: 'ADMIN', ai: 'AI' }[u.role] || '';
}
function pub(u) {
  return { id: u.id, name: u.name, role: u.role, dept: u.dept, expertise: u.expertise,
    verified: !!u.verified, headline: u.headline, badge: badgeOf(u) };
}
const userById = id => DB.users.find(u => u.id === id);
const needLoginU = me => { if (!me) throw new Error('Please log in first.'); return me; };
const needAdmin = me => { needLoginU(me); if (me.role !== 'admin') throw new Error('Admins only.'); };
const safeLink = s => { s = clean(s, 200); return (!s || /^https?:\/\//i.test(s)) ? s : ''; };
const byNewest = (a, b) => (b.created - a.created) || (b.id - a.id);

function removePost(id) {
  DB.posts = DB.posts.filter(p => p.id !== id);
  DB.comments = DB.comments.filter(c => c.post_id !== id);
  DB.likes = DB.likes.filter(l => l.post_id !== id);
}

function buildPosts(me, filter) {
  return DB.posts.filter(filter).sort(byNewest).slice(0, 100).map(p => {
    const likes = DB.likes.filter(l => l.post_id === p.id);
    return {
      id: p.id, dept: p.dept, title: p.title, body: p.body, created: p.created,
      author: pub(userById(p.user_id)), likes: likes.length,
      liked: !!(me && likes.some(l => l.user_id === me.id)),
      comments: DB.comments.filter(c => c.post_id === p.id).sort((a, b) => (a.created - b.created) || (a.id - b.id))
        .map(c => ({ id: c.id, body: c.body, created: c.created, author: pub(userById(c.user_id)) }))
    };
  });
}

const CHAT_RULES = [
  [['hello', 'hi', 'hey', 'salam', 'সালাম', 'হ্যালো'], 'Hi! আমি DIU Buddy (demo). কী জানতে চাও?'],
  [['cgpa', 'result', 'grade'], 'CGPA/result নিয়ে প্রশ্ন? Demo version-এ আমি শুধু placeholder উত্তর দিচ্ছি।'],
  [['admission', 'ভর্তি'], 'Admission সংক্রান্ত উত্তর এখানে আসবে — এটা এখনো demo.'],
  [['club', 'hackathon', 'contest'], 'Club বা hackathon-এর খবর পরে real AI model দিয়ে দেওয়া হবে।']
];
function demoChat(msg) {
  const low = msg.toLowerCase();
  for (const [keys, reply] of CHAT_RULES) if (keys.some(k => low.includes(k))) return reply;
  return 'এটা একটা demo reply। এখানে পরে real AI model-এর উত্তর আসবে: “' + msg.slice(0, 80) + '”';
}

/* ---------------------------------------------------------- "API" (same routes as the old Python server) */
async function handle(method, p, q, b, me) {
  let m;
  if (method === 'GET' && p === '/departments') return DEPARTMENTS;
  if (method === 'GET' && p === '/me') return { user: me ? pub(me) : null };

  if (method === 'POST' && p === '/register') {
    const role = b.role, name = clean(b.name, 60), email = clean(b.email, 120).toLowerCase(), pw = String(b.password || '');
    if (role !== 'student' && role !== 'expert') throw new Error('Choose student or expert.');
    if (name.length < 2) throw new Error('Please enter your name.');
    if (!EMAIL_RE.test(email)) throw new Error('Enter a valid email.');
    if (pw.length < 6) throw new Error('Password must be at least 6 characters.');
    let dept = null, expertise = null;
    if (role === 'student') {
      dept = b.dept;
      if (!DEPARTMENTS[dept] || dept === 'GEN') throw new Error('Select the department you study in at Daffodil.');
    } else {
      expertise = clean(b.expertise, 80);
      if (!expertise) throw new Error('Tell us what you are an expert in.');
    }
    if (DB.users.some(u => u.email === email)) throw new Error('This email is already registered.');
    const salt = rid() + rid();
    const u = { id: ++DB.seq.users, name, email, salt, pw: await hashPw(pw, salt), role, dept, expertise, verified: 0,
      headline: '', bio: '', skills: '', github: '', linkedin: '', created: nowSec() };
    DB.users.push(u); setSession(u.id);
    return { ok: true, pending: role === 'expert' };
  }

  if (method === 'POST' && p === '/login') {
    const email = clean(b.email, 120).toLowerCase(), pw = String(b.password || '');
    const u = DB.users.find(x => x.email === email);
    if (!u || u.role === 'ai' || (await hashPw(pw, u.salt)) !== u.pw) throw new Error('Wrong email or password.');
    if (b.role && u.role !== b.role) throw new Error('This account is not registered as ' + b.role + '. Pick the right tab.');
    setSession(u.id);
    return { ok: true };
  }

  if (method === 'POST' && p === '/logout') { setSession(null); return { ok: true }; }

  if (method === 'GET' && p === '/posts') {
    const text = (q.q || '').toLowerCase();
    return buildPosts(me, x =>
      (!q.dept || x.dept === q.dept) &&
      (!text || x.title.toLowerCase().includes(text) || x.body.toLowerCase().includes(text)) &&
      (!/^\d+$/.test(q.user || '') || x.user_id === Number(q.user)) &&
      (!/^\d+$/.test(q.id || '') || x.id === Number(q.id)));
  }

  if (method === 'POST' && p === '/posts') {
    needLoginU(me);
    const title = clean(b.title, 140), body = clean(b.body, 3000), dept = b.dept || me.dept || 'GEN';
    if (!DEPARTMENTS[dept]) throw new Error('Unknown department.');
    if (title.length < 3 || body.length < 3) throw new Error('Write a title and some details.');
    const t = nowSec(), pid = ++DB.seq.posts;
    DB.posts.push({ id: pid, user_id: me.id, dept, title, body, created: t });
    const ai = DB.users.find(u => u.role === 'ai');
    if (ai) DB.comments.push({ id: ++DB.seq.comments, post_id: pid, user_id: ai.id, body: AI_PLACEHOLDER, created: t }); // demo placeholder
    return { id: pid };
  }

  if (method === 'DELETE' && (m = p.match(/^\/posts\/(\d+)$/))) {
    needLoginU(me);
    const post = DB.posts.find(x => x.id === +m[1]);
    if (!post) throw new Error('Post not found.');
    if (post.user_id !== me.id && me.role !== 'admin') throw new Error('You can delete only your own posts.');
    removePost(post.id);
    return { ok: true };
  }

  if (method === 'POST' && (m = p.match(/^\/posts\/(\d+)\/like$/))) {
    needLoginU(me);
    const pid = +m[1];
    if (!DB.posts.some(x => x.id === pid)) throw new Error('Post not found.');
    const i = DB.likes.findIndex(l => l.post_id === pid && l.user_id === me.id);
    if (i >= 0) DB.likes.splice(i, 1); else DB.likes.push({ post_id: pid, user_id: me.id });
    return { ok: true };
  }

  if (method === 'POST' && (m = p.match(/^\/posts\/(\d+)\/comments$/))) {
    needLoginU(me);
    if (me.role === 'expert' && !me.verified) throw new Error('Your expert account is waiting for admin verification.');
    const body = clean(b.body, 2000), pid = +m[1];
    if (!body) throw new Error('Write something first.');
    if (!DB.posts.some(x => x.id === pid)) throw new Error('Post not found.');
    DB.comments.push({ id: ++DB.seq.comments, post_id: pid, user_id: me.id, body, created: nowSec() });
    return { ok: true };
  }

  if (method === 'DELETE' && (m = p.match(/^\/comments\/(\d+)$/))) {
    needLoginU(me);
    const c = DB.comments.find(x => x.id === +m[1]);
    if (!c) throw new Error('Comment not found.');
    if (c.user_id !== me.id && me.role !== 'admin') throw new Error('Not allowed.');
    DB.comments = DB.comments.filter(x => x.id !== c.id);
    return { ok: true };
  }

  if (method === 'GET' && (m = p.match(/^\/users\/(\d+)$/))) {
    const u = DB.users.find(x => x.id === +m[1] && x.role !== 'ai');
    if (!u) throw new Error('User not found.');
    return Object.assign(pub(u), {
      bio: u.bio, skills: u.skills, github: u.github, linkedin: u.linkedin, created: u.created,
      dept_name: DEPARTMENTS[u.dept || ''] || '',
      projects: DB.projects.filter(x => x.user_id === u.id).sort(byNewest)
        .map(x => ({ id: x.id, title: x.title, description: x.description, link: x.link })),
      post_count: DB.posts.filter(x => x.user_id === u.id).length
    });
  }

  if (method === 'PUT' && p === '/me/profile') {
    needLoginU(me);
    Object.assign(me, { headline: clean(b.headline, 100), bio: clean(b.bio, 800), skills: clean(b.skills, 200),
      github: safeLink(b.github), linkedin: safeLink(b.linkedin) });
    return { ok: true };
  }

  if (method === 'POST' && p === '/me/projects') {
    needLoginU(me);
    const title = clean(b.title, 80);
    if (!title) throw new Error('Give your project a title.');
    DB.projects.push({ id: ++DB.seq.projects, user_id: me.id, title, description: clean(b.description, 400),
      link: safeLink(b.link), created: nowSec() });
    return { ok: true };
  }

  if (method === 'DELETE' && (m = p.match(/^\/projects\/(\d+)$/))) {
    needLoginU(me);
    DB.projects = DB.projects.filter(x => !(x.id === +m[1] && (x.user_id === me.id || me.role === 'admin')));
    return { ok: true };
  }

  if (method === 'GET' && p === '/admin/users') {
    needAdmin(me);
    const users = DB.users.filter(u => u.role !== 'ai').sort(byNewest);
    return {
      stats: { users: users.length, posts: DB.posts.length, comments: DB.comments.length },
      users: users.map(u => Object.assign(pub(u), { email: u.email }))
    };
  }

  if (method === 'POST' && (m = p.match(/^\/admin\/users\/(\d+)\/verify$/))) {
    needAdmin(me);
    const u = DB.users.find(x => x.id === +m[1] && x.role === 'expert');
    if (u) u.verified = u.verified ? 0 : 1;
    return { ok: true };
  }

  if (method === 'DELETE' && (m = p.match(/^\/admin\/users\/(\d+)$/))) {
    needAdmin(me);
    const id = +m[1];
    if (id === me.id) throw new Error('You cannot delete yourself.');
    const u = DB.users.find(x => x.id === id);
    if (u && (u.role === 'student' || u.role === 'expert')) {
      DB.posts.filter(x => x.user_id === id).forEach(x => removePost(x.id));
      DB.comments = DB.comments.filter(x => x.user_id !== id);
      DB.likes = DB.likes.filter(x => x.user_id !== id);
      DB.projects = DB.projects.filter(x => x.user_id !== id);
      DB.users = DB.users.filter(x => x.id !== id);
    }
    return { ok: true };
  }

  if (method === 'POST' && p === '/chat') {
    const msg = clean(b.message, 500);
    if (!msg) throw new Error('Say something!');
    return { reply: demoChat(msg) };
  }

  throw new Error('Not found.');
}

// Same signature as the old fetch-based helper, so the UI code below needs no changes.
async function api(path, method = 'GET', body) {
  await ready;
  DB = loadDB() || DB; // pick up changes made in another tab
  const url = new URL(path, 'http://local');
  const q = Object.fromEntries(url.searchParams);
  const me = DB.users.find(u => u.id === getSession()) || null;
  const out = await handle(method, url.pathname, q, body || {}, me);
  saveDB();
  return JSON.parse(JSON.stringify(out)); // hand back a copy, like a real HTTP response
}

/* =====================================================================
   UI
   ===================================================================== */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const state = { me: null, depts: {}, filter: { dept: '', q: '' }, auth: { mode: 'login', role: 'student' }, chat: [] };


let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
}

function ago(ts) {
  const s = Math.max(1, Math.floor(Date.now() / 1000 - ts));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.floor(s / 60) + ' min ago';
  if (s < 86400) return Math.floor(s / 3600) + ' hr ago';
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
  return new Date(ts * 1000).toLocaleDateString();
}

const PALETTE = ['#ffd966', '#9fd8b4', '#9ec9e6', '#f4a89a', '#d3c1f0', '#f7c78b'];
function avatar(u, cls = '') {
  const bg = u.role === 'ai' ? '#9ec9e6' : u.role === 'admin' ? '#f4a89a' : PALETTE[u.id % PALETTE.length];
  const ch = u.role === 'ai' ? '✦' : esc((u.name || '?').trim()[0].toUpperCase());
  return `<span class="avatar ${cls}" style="background:${bg}">${ch}</span>`;
}
function badge(u) {
  if (!u.badge) return '';
  const k = u.badge.startsWith('EXP·') ? 'EXP pending' : (['EXP', 'ADMIN', 'AI'].includes(u.badge) ? u.badge : '');
  const text = u.badge === 'EXP·pending' ? 'EXP · pending' : u.badge;
  return `<span class="badge ${k}">${esc(text)}</span>`;
}
const flower = `<svg viewBox="0 0 100 100" aria-hidden="true">
  <g transform="translate(50 50)" fill="#f5c518" stroke="#1d2b22" stroke-width="2.5">
    ${[0, 60, 120, 180, 240, 300].map(a => `<ellipse rx="13" ry="26" cy="-24" transform="rotate(${a})"/>`).join('')}
  </g><circle cx="50" cy="50" r="13" fill="#e4572e" stroke="#1d2b22" stroke-width="2.5"/></svg>`;

/* ------------------------------------------------------------ header */
function renderTop() {
  const m = state.me, h = location.hash || '#/';
  const on = p => h.startsWith(p) ? 'on' : '';
  $('#top').innerHTML = `<div class="bar">
    <a class="brand" href="#/">${flower}<span><b>DIU Student Assistant</b><small>ask · answer · grow</small></span></a>
    <nav class="nav">
      <a class="${h === '#/' || h.startsWith('#/post') ? 'on' : ''}" href="#/">Feed</a>
      <a class="${on('#/chat')}" href="#/chat">DIU Buddy</a>
      ${m && m.role === 'admin' ? `<a class="${on('#/admin')}" href="#/admin">Admin</a>` : ''}
    </nav><span class="spacer"></span>
    ${m ? `<a class="me" href="#/profile/${m.id}">${avatar(m, 'tiny')}<span>${esc(m.name.split(' ')[0])}</span>${badge(m)}</a>
           <button class="btn small" data-act="logout">Log out</button>`
        : `<a class="btn small" href="#/login">Log in</a><a class="btn small green" href="#/join">Join</a>`}
  </div>`;
}

/* ------------------------------------------------------------ feed */
function commentHTML(c) {
  const a = c.author, cls = a.role === 'ai' ? 'ai' : (a.role === 'expert' ? 'expert' : '');
  const canDel = state.me && (state.me.id === a.id || state.me.role === 'admin');
  const text = a.role === 'ai' ? `<p class="txt ai-note">${esc(c.body)}</p>` : `<p class="txt">${esc(c.body)}</p>`;
  return `<div class="comment ${cls}">${avatar(a, 'tiny')}<div class="grow">
    <div class="head"><a class="who" href="${a.role === 'ai' ? '#/' : '#/profile/' + a.id}"><b>${esc(a.name)}</b></a> ${badge(a)}
      ${a.role === 'expert' && a.expertise ? `<span class="time">· ${esc(a.expertise)}</span>` : ''}
      <span class="time">· ${ago(c.created)}</span>
      ${canDel ? `<button class="btn ghost small danger" data-act="delcomment" data-id="${c.id}">delete</button>` : ''}</div>
    ${text}</div></div>`;
}

function postHTML(p) {
  const a = p.author, canDel = state.me && (state.me.id === a.id || state.me.role === 'admin');
  return `<article class="card post" id="post-${p.id}">
    <div class="byline">${avatar(a)}
      <div><a class="who" href="#/profile/${a.id}">${esc(a.name)}</a> ${badge(a)}
        <div class="time">${ago(p.created)}${a.role === 'expert' && a.expertise ? ' · ' + esc(a.expertise) : ''}</div></div>
      <span class="tag" title="${esc(state.depts[p.dept] || '')}">#${esc(p.dept)}</span></div>
    <h2>${esc(p.title)}</h2><p class="body">${esc(p.body)}</p>
    <div class="actions">
      <button class="btn small like ${p.liked ? 'on' : ''}" data-act="like" data-id="${p.id}">${p.liked ? '♥' : '♡'} ${p.likes}</button>
      <span class="btn small ghost" style="cursor:default">💬 ${p.comments.length}</span>
      <button class="btn small" data-act="share" data-id="${p.id}">↗ Share</button>
      ${canDel ? `<button class="btn small ghost danger" data-act="delpost" data-id="${p.id}">Delete</button>` : ''}
    </div>
    <div class="comments">${p.comments.map(commentHTML).join('')}</div>
    ${state.me
      ? `<form class="cform" data-form="comment" data-id="${p.id}"><input type="text" name="body" placeholder="Write an answer or comment…" maxlength="2000" required><button class="btn small green">Send</button></form>`
      : `<div class="lock">🔒 Reading is open to everyone. <a href="#/login">Log in</a> or <a href="#/join">create a profile</a> to like, comment and share.</div>`}
  </article>`;
}

function composerHTML() {
  if (!state.me) return `<div class="card"><b>Got a question?</b>
    <p class="hint" style="margin:4px 0 10px">Create a free profile to post your question — the AI, experts and other students will answer.</p>
    <a class="btn green small" href="#/join">Join the community</a> <a class="btn small" href="#/login">Log in</a></div>`;
  const dflt = state.me.dept || 'GEN';
  return `<form class="card" data-form="post">
    <b>Ask the community</b>
    <input type="text" name="title" placeholder="Your question in one line" maxlength="140" required style="margin-top:8px">
    <textarea name="body" placeholder="Add details… (শুধু text post — বাংলা/English দুটোই চলবে)" maxlength="3000" required style="margin-top:8px"></textarea>
    <div class="row" style="margin-top:8px;justify-content:space-between">
      <div class="row"><span class="hint">Department:</span>
        <select name="dept" style="width:auto">${Object.entries(state.depts).map(([k, v]) =>
          `<option value="${k}" ${k === dflt ? 'selected' : ''}>${k} — ${esc(v)}</option>`).join('')}</select></div>
      <button class="btn green">Post</button></div></form>`;
}

async function viewFeed(singleId) {
  $('#app').innerHTML = `<div class="wrap">
    ${singleId ? '' : `<section class="hero">${flower}
      <h1>প্রশ্ন করো। <em>উত্তর পাও।</em><br>DIU-র নিজের জায়গা।</h1>
      <p>Students, experts and an AI helper answer your questions — all in one place, for every department.</p>
      ${state.me ? '' : '<a class="btn sun" href="#/join">Create your profile</a>'}</section>`}
    <div class="${singleId ? '' : 'grid'}">
      ${singleId ? '' : `<aside class="side card">
        <h3>Find posts</h3>
        <input class="search" type="text" id="q" placeholder="Search…" value="${esc(state.filter.q)}">
        <h3>Department</h3>
        <div class="chips"><button class="chip ${state.filter.dept ? '' : 'on'}" data-act="dept" data-d="">All</button>
          ${Object.keys(state.depts).map(d => `<button class="chip ${state.filter.dept === d ? 'on' : ''}" data-act="dept" data-d="${d}" title="${esc(state.depts[d])}">${d}</button>`).join('')}
        </div></aside>`}
      <div class="stack" id="feedcol">${singleId ? '<a href="#/" class="btn small" style="align-self:flex-start">← All posts</a>' : composerHTML()}
        <div id="posts" class="stack"><div class="empty">Loading…</div></div></div></div></div>`;
  const q = $('#q');
  if (q) { let t; q.oninput = () => { clearTimeout(t); t = setTimeout(() => { state.filter.q = q.value; loadPosts(); }, 300); }; }
  loadPosts(singleId);
}

async function loadPosts(singleId) {
  const p = new URLSearchParams();
  if (singleId) p.set('id', singleId);
  else { if (state.filter.dept) p.set('dept', state.filter.dept); if (state.filter.q) p.set('q', state.filter.q); }
  const box = $('#posts'); if (!box) return;
  try {
    const posts = await api('/posts?' + p);
    box.innerHTML = posts.length ? posts.map(postHTML).join('')
      : `<div class="card empty">Nothing here yet${state.filter.dept ? ' for ' + esc(state.filter.dept) : ''}. Be the first to ask!</div>`;
  } catch (e) { box.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; }
}

/* ------------------------------------------------------------ auth */
function viewAuth(mode) {
  state.auth.mode = mode;
  const { role } = state.auth, join = mode === 'join';
  if (join && role === 'admin') state.auth.role = 'student';
  const r = state.auth.role;
  $('#app').innerHTML = `<div class="wrap"><div class="auth card">
    <h2>${join ? 'Create your profile' : 'Welcome back'}</h2>
    <p class="hint">${join ? 'Join to like, comment, share and build your portfolio.' : 'Log in to your account.'}</p>
    <div class="tabs">
      <button data-act="role" data-r="student" class="${r === 'student' ? 'on' : ''}">Student</button>
      <button data-act="role" data-r="expert" class="${r === 'expert' ? 'on' : ''}">Expert</button>
      ${join ? '' : `<button data-act="role" data-r="admin" class="${r === 'admin' ? 'on' : ''}">Admin</button>`}
    </div>
    <form data-form="${join ? 'register' : 'login'}">
      ${join ? `<label>Full name</label><input type="text" name="name" required maxlength="60">` : ''}
      <label>Email</label><input type="email" name="email" required>
      <label>Password</label><input type="password" name="password" required minlength="6">
      ${join && r === 'student' ? `<label>Your department at Daffodil</label>
        <select name="dept" required><option value="">Select department…</option>
        ${Object.entries(state.depts).filter(([k]) => k !== 'GEN').map(([k, v]) => `<option value="${k}">${k} — ${esc(v)}</option>`).join('')}</select>` : ''}
      ${join && r === 'expert' ? `<label>What are you an expert in?</label>
        <input type="text" name="expertise" placeholder="e.g. Data Structures, Marketing, Circuit Design" required maxlength="80">
        <p class="hint">Experts get the <span class="badge EXP">EXP</span> badge after an admin verifies them.</p>` : ''}
      <div style="margin-top:16px"><button class="btn green">${join ? 'Create account' : 'Log in as ' + r}</button></div>
    </form>
    ${r === 'admin' ? '' : `<p class="switch">${join ? 'Already have an account? <a href="#/login">Log in</a>' : 'New here? <a href="#/join">Join the community</a>'}</p>`}
  </div></div>`;
}

/* ------------------------------------------------------------ profile */
async function viewProfile(id) {
  if (!id) { if (!state.me) return (location.hash = '#/login'); id = state.me.id; }
  let u;
  try { u = await api('/users/' + id); } catch (e) { $('#app').innerHTML = `<div class="wrap"><div class="card empty">${esc(e.message)}</div></div>`; return; }
  const mine = state.me && state.me.id === u.id;
  const skills = (u.skills || '').split(',').map(s => s.trim()).filter(Boolean);
  $('#app').innerHTML = `<div class="wrap">
    <div class="card"><div class="phead">${avatar(u, 'big')}
      <div style="flex:1;min-width:220px">
        <h1>${esc(u.name)} ${badge(u)}</h1>
        <div class="hint">${u.role === 'student' ? esc(u.dept_name) + ' · Daffodil International University' : u.role === 'expert' ? 'Expert in ' + esc(u.expertise) : 'Administrator'}</div>
        ${u.headline ? `<p style="margin:8px 0 0;font-weight:600">${esc(u.headline)}</p>` : ''}
        ${u.bio ? `<p style="white-space:pre-wrap;margin:6px 0">${esc(u.bio)}</p>` : ''}
        ${skills.length ? `<div class="skills">${skills.map(s => `<span class="skill">${esc(s)}</span>`).join('')}</div>` : ''}
        <div class="row">${u.github ? `<a class="btn small" target="_blank" rel="noopener" href="${esc(u.github)}">GitHub ↗</a>` : ''}
          ${u.linkedin ? `<a class="btn small" target="_blank" rel="noopener" href="${esc(u.linkedin)}">LinkedIn ↗</a>` : ''}
          ${mine ? `<button class="btn small sun" data-act="editprofile">Edit profile</button>` : ''}
          <span class="hint">${u.post_count} post${u.post_count === 1 ? '' : 's'} · joined ${new Date(u.created * 1000).toLocaleDateString()}</span></div>
      </div></div>
      ${mine ? `<form id="pedit" class="hidden" data-form="profile">
        <label>Headline</label><input type="text" name="headline" maxlength="100" value="${esc(u.headline)}">
        <label>Bio</label><textarea name="bio" maxlength="800">${esc(u.bio)}</textarea>
        <label>Skills (comma separated)</label><input type="text" name="skills" maxlength="200" value="${esc(u.skills)}">
        <label>GitHub URL</label><input type="url" name="github" value="${esc(u.github)}" placeholder="https://github.com/you">
        <label>LinkedIn URL</label><input type="url" name="linkedin" value="${esc(u.linkedin)}" placeholder="https://linkedin.com/in/you">
        <div style="margin-top:14px"><button class="btn green small">Save</button></div></form>` : ''}
    </div>
    <div class="sec-title"><h2>Portfolio</h2>${mine ? '<button class="btn small" data-act="addproj">+ Add project</button>' : ''}</div>
    ${mine ? `<form id="pform" class="card hidden" data-form="project" style="margin-bottom:14px">
      <label style="margin-top:0">Project title</label><input type="text" name="title" required maxlength="80">
      <label>Short description</label><textarea name="description" maxlength="400" style="min-height:60px"></textarea>
      <label>Link (optional)</label><input type="url" name="link" placeholder="https://…">
      <div style="margin-top:12px"><button class="btn green small">Add to portfolio</button></div></form>` : ''}
    <div class="projects">${u.projects.length ? u.projects.map(p => `<div class="proj"><h4>${esc(p.title)}</h4>
      <p>${esc(p.description)}</p>${p.link ? `<a href="${esc(p.link)}" target="_blank" rel="noopener">Open ↗</a>` : ''}
      ${mine ? `<button class="btn ghost small danger" data-act="delproj" data-id="${p.id}" style="position:absolute;right:6px;top:6px">✕</button>` : ''}</div>`).join('')
      : `<div class="hint">No projects yet.</div>`}</div>
    <div class="sec-title"><h2>Posts</h2></div><div id="posts" class="stack"></div></div>`;
  const posts = await api('/posts?user=' + u.id);
  $('#posts').innerHTML = posts.length ? posts.map(postHTML).join('') : '<div class="hint">No posts yet.</div>';
}

/* ------------------------------------------------------------ admin */
async function viewAdmin() {
  if (!state.me || state.me.role !== 'admin') { $('#app').innerHTML = `<div class="wrap"><div class="card empty">Admins only. <a href="#/login">Admin login</a></div></div>`; return; }
  const d = await api('/admin/users');
  $('#app').innerHTML = `<div class="wrap"><h2 style="margin-bottom:14px">Admin panel</h2>
    <div class="stats"><div class="card stat"><b>${d.stats.users}</b>members</div>
      <div class="card stat"><b>${d.stats.posts}</b>posts</div><div class="card stat"><b>${d.stats.comments}</b>comments</div></div>
    <div class="card tw"><table><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Badge</th><th></th></tr></thead><tbody>
    ${d.users.map(u => `<tr><td><a href="#/profile/${u.id}">${esc(u.name)}</a></td><td>${esc(u.email)}</td><td>${u.role}${u.expertise ? ' · ' + esc(u.expertise) : ''}</td><td>${badge(u)}</td>
      <td style="white-space:nowrap">${u.role === 'expert' ? `<button class="btn small" data-act="verify" data-id="${u.id}">${u.verified ? 'Unverify' : 'Verify'}</button> ` : ''}
      ${u.role !== 'admin' ? `<button class="btn small danger" data-act="deluser" data-id="${u.id}">Remove</button>` : ''}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="hint" style="margin-top:12px">Tip: to remove a post or comment, open it in the feed — admins see a Delete button on everything.</p></div>`;
}

/* ------------------------------------------------------------ demo chatbot */
function viewChat() {
  if (!state.chat.length) state.chat = [{ who: 'bot', text: 'Hi! আমি DIU Buddy 👋 (demo chatbot)\nপরে এখানে real AI model যুক্ত হবে। এখন যা-ই লেখো, একটা demo reply পাবে।' }];
  $('#app').innerHTML = `<div class="wrap"><div class="auth card" style="max-width:640px">
    <h2>DIU Buddy <span class="badge AI">DEMO</span></h2>
    <p class="hint">A quick-answer helper for campus questions.</p>
    <div class="chat"><div class="msgs" id="msgs"></div>
      <form class="chatform" data-form="chat"><input type="text" name="message" placeholder="Type your question…" autocomplete="off" maxlength="500" required><button class="btn green">Send</button></form>
    </div></div></div>`;
  drawChat();
}
function drawChat() {
  const m = $('#msgs'); if (!m) return;
  m.innerHTML = state.chat.map(x => `<div class="bubble ${x.who}">${esc(x.text)}</div>`).join('');
  m.scrollTop = m.scrollHeight;
}

/* ------------------------------------------------------------ router */
async function router() {
  const h = location.hash || '#/'; let m;
  renderTop();
  window.scrollTo(0, 0);
  try {
    if (h === '#/login') viewAuth('login');
    else if (h === '#/join') viewAuth('join');
    else if (h === '#/chat') viewChat();
    else if (h === '#/admin') await viewAdmin();
    else if ((m = h.match(/^#\/profile\/?(\d+)?$/))) await viewProfile(m[1]);
    else if ((m = h.match(/^#\/post\/(\d+)$/))) await viewFeed(m[1]);
    else await viewFeed();
  } catch (e) { toast(e.message); }
}

async function refresh() { // re-draw whichever posts are visible
  const h = location.hash || '#/';
  if (h.startsWith('#/profile')) return viewProfile((h.match(/(\d+)$/) || [])[1]);
  if (h === '#/admin') return viewAdmin();
  const m = h.match(/^#\/post\/(\d+)$/);
  return loadPosts(m && m[1]);
}
function needLogin() { toast('Please log in to do that'); location.hash = '#/login'; }

/* ------------------------------------------------------------ events */
document.addEventListener('click', async e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act, id = el.dataset.id;
  try {
    if (act === 'dept') { state.filter.dept = el.dataset.d; document.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.dataset.d === state.filter.dept)); loadPosts(); }
    else if (act === 'role') { state.auth.role = el.dataset.r; viewAuth(state.auth.mode); }
    else if (act === 'logout') { await api('/logout', 'POST'); state.me = null; toast('Logged out'); location.hash = '#/'; router(); }
    else if (act === 'like') { if (!state.me) return needLogin(); await api(`/posts/${id}/like`, 'POST'); refresh(); }
    else if (act === 'share') {
      if (!state.me) return needLogin();
      const url = location.href.split('#')[0] + '#/post/' + id;
      try { await navigator.clipboard.writeText(url); toast('Post link copied!'); } catch { prompt('Copy this link:', url); }
    }
    else if (act === 'delpost') { if (confirm('Delete this post?')) { await api('/posts/' + id, 'DELETE'); toast('Post deleted'); refresh(); } }
    else if (act === 'delcomment') { if (confirm('Delete this comment?')) { await api('/comments/' + id, 'DELETE'); refresh(); } }
    else if (act === 'editprofile') $('#pedit').classList.toggle('hidden');
    else if (act === 'addproj') $('#pform').classList.toggle('hidden');
    else if (act === 'delproj') { await api('/projects/' + id, 'DELETE'); refresh(); }
    else if (act === 'verify') { await api(`/admin/users/${id}/verify`, 'POST'); viewAdmin(); }
    else if (act === 'deluser') { if (confirm('Remove this user and all their posts?')) { await api('/admin/users/' + id, 'DELETE'); viewAdmin(); } }
  } catch (err) { toast(err.message); }
});

document.addEventListener('submit', async e => {
  const f = e.target.closest('[data-form]'); if (!f) return;
  e.preventDefault();
  const d = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  try {
    if (kind === 'login') {
      d.role = state.auth.role; await api('/login', 'POST', d);
      state.me = (await api('/me')).user; toast('Welcome back, ' + state.me.name.split(' ')[0] + '!'); location.hash = state.me.role === 'admin' ? '#/admin' : '#/'; router();
    } else if (kind === 'register') {
      d.role = state.auth.role; const r = await api('/register', 'POST', d);
      state.me = (await api('/me')).user;
      toast(r.pending ? 'Account created! An admin will verify your expert badge.' : 'Welcome to DIU Student Assistant!');
      location.hash = '#/'; router();
    } else if (kind === 'post') {
      await api('/posts', 'POST', d); f.reset(); toast('Posted! The AI helper has left a placeholder reply.'); loadPosts();
    } else if (kind === 'comment') {
      await api(`/posts/${f.dataset.id}/comments`, 'POST', d); refresh();
    } else if (kind === 'profile') {
      await api('/me/profile', 'PUT', d); toast('Profile saved'); viewProfile(state.me.id);
    } else if (kind === 'project') {
      await api('/me/projects', 'POST', d); toast('Project added'); viewProfile(state.me.id);
    } else if (kind === 'chat') {
      state.chat.push({ who: 'you', text: d.message }); drawChat(); f.reset();
      const r = await api('/chat', 'POST', d);
      setTimeout(() => { state.chat.push({ who: 'bot', text: r.reply }); drawChat(); }, 450);
    }
  } catch (err) { toast(err.message); }
});

window.addEventListener('hashchange', router);
(async function init() {
  try {
    const [me, depts] = await Promise.all([api('/me'), api('/departments')]);
    state.me = me.user; state.depts = depts;
  } catch (e) { toast('Cannot reach server'); }
  router();
})();
