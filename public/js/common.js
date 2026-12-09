// Shared helpers used by all pages.

function getToken() { return localStorage.getItem('token'); }
function getUser() {
  try { return JSON.parse(localStorage.getItem('user')); } catch (e) { return null; }
}
function saveSession(token, user) {
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  window.location.href = '/index.html';
}

// Redirect to login if not authenticated / wrong role.
function requireLogin(role) {
  const user = getUser();
  if (!getToken() || !user) { window.location.href = '/index.html'; return null; }
  if (role && user.role !== role) {
    window.location.href = user.role === 'admin' ? '/admin.html' : '/dashboard.html';
    return null;
  }
  return user;
}

async function api(path, method = 'GET', body = null) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers['Authorization'] = 'Bearer ' + token;

  const res = await fetch('/api' + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = {};
  try { data = await res.json(); } catch (e) { /* empty body */ }

  if (res.status === 401 && token) { logout(); throw new Error('Session expired.'); }
  if (!res.ok) throw new Error(data.message || 'Request failed.');
  return data;
}

function toast(message, type = 'success') {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    document.body.appendChild(el);
  }
  el.textContent = message;
  el.className = 'show ' + type;
  clearTimeout(el._t);
  el._t = setTimeout(() => (el.className = ''), 3000);
}

function formatDate(iso) {
  return new Date(iso).toLocaleString();
}

// Safe element builder (avoids XSS: never uses innerHTML for user data).
function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  Object.entries(attrs).forEach(([k, v]) => {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  });
  (Array.isArray(children) ? children : [children]).forEach((c) => {
    if (c) node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  });
  return node;
}

function badge(text) {
  return el('span', { class: 'badge ' + text.replace(/\s+/g, ''), text });
}

function renderStats(container, s) {
  container.innerHTML = '';
  const items = [
    ['Total', s.total, ''],
    ['Pending', s['Pending'], 'pending'],
    ['In Progress', s['In Progress'], 'progress'],
    ['Resolved', s['Resolved'], 'resolved'],
    ['Rejected', s['Rejected'], 'rejected'],
  ];
  items.forEach(([label, num, cls]) => {
    container.appendChild(
      el('div', { class: 'stat ' + cls }, [el('div', { class: 'num', text: String(num) }), el('div', { class: 'lbl', text: label })])
    );
  });
}

function renderNavbar(user) {
  const nav = document.getElementById('navbar');
  nav.innerHTML = '';
  nav.appendChild(el('h1', { text: 'Online Complaint Management System' }));
  nav.appendChild(
    el('div', { class: 'nav-right' }, [
      el('span', { text: user.name + ' (' + user.role + ')' }),
      el('button', { class: 'btn btn-light btn-sm', text: 'Logout', onclick: logout }),
    ])
  );
}