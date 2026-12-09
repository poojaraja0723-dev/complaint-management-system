// User dashboard: submit, track, edit and delete own complaints.

const user = requireLogin('user');
const form = document.getElementById('complaintForm');
const listEl = document.getElementById('list');
const searchEl = document.getElementById('search');
const statusEl = document.getElementById('statusFilter');
let complaints = [];

if (user) {
  renderNavbar(user);
  init();
}

function init() {
  form.addEventListener('submit', onSubmit);
  document.getElementById('cancelEdit').addEventListener('click', resetForm);
  let timer;
  searchEl.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(loadComplaints, 300);
  });
  statusEl.addEventListener('change', loadComplaints);
  loadAll();
}

function loadAll() { loadStats(); loadComplaints(); }

async function loadStats() {
  try {
    renderStats(document.getElementById('stats'), await api('/complaints/stats'));
  } catch (err) { toast(err.message, 'error'); }
}

async function loadComplaints() {
  try {
    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (statusEl.value) params.set('status', statusEl.value);
    const data = await api('/complaints?' + params.toString());
    complaints = data.complaints;
    renderList();
  } catch (err) { toast(err.message, 'error'); }
}

function renderList() {
  listEl.innerHTML = '';
  if (!complaints.length) {
    listEl.appendChild(el('div', { class: 'empty', text: 'No complaints found.' }));
    return;
  }
  complaints.forEach((c) => {
    const children = [
      el('div', { class: 'complaint-head' }, [
        el('div', {}, [
          el('div', { class: 'complaint-title', text: c.title }),
          el('div', { class: 'ticket', text: c.ticket }),
        ]),
        el('div', {}, [badge(c.status), badge(c.priority)]),
      ]),
      el('div', { class: 'meta', text: c.category + ' • Submitted ' + formatDate(c.createdAt) }),
      el('div', { class: 'desc', text: c.description }),
    ];

    if (c.response) {
      children.push(
        el('div', { class: 'response-box' }, [
          el('strong', { text: 'Admin response: ' }),
          document.createTextNode(c.response),
          el('small', { text: 'by ' + c.respondedBy + ' on ' + formatDate(c.respondedAt) }),
        ])
      );
    }

    if (c.status === 'Pending') {
      children.push(
        el('div', { class: 'actions' }, [
          el('button', { class: 'btn btn-sm', text: 'Edit', onclick: () => startEdit(c) }),
          el('button', { class: 'btn btn-danger btn-sm', text: 'Delete', onclick: () => remove(c) }),
        ])
      );
    }
    listEl.appendChild(el('div', { class: 'complaint' }, children));
  });
}

async function onSubmit(e) {
  e.preventDefault();
  const payload = {
    title: document.getElementById('title').value,
    category: document.getElementById('category').value,
    priority: document.getElementById('priority').value,
    description: document.getElementById('description').value,
  };
  const editId = document.getElementById('editId').value;
  try {
    if (editId) {
      await api('/complaints/' + editId, 'PUT', payload);
      toast('Complaint updated.');
    } else {
      await api('/complaints', 'POST', payload);
      toast('Complaint submitted.');
    }
    resetForm();
    loadAll();
  } catch (err) { toast(err.message, 'error'); }
}

function startEdit(c) {
  document.getElementById('editId').value = c.id;
  document.getElementById('title').value = c.title;
  document.getElementById('category').value = c.category;
  document.getElementById('priority').value = c.priority;
  document.getElementById('description').value = c.description;
  document.getElementById('formTitle').textContent = 'Edit Complaint ' + c.ticket;
  document.getElementById('submitBtn').textContent = 'Save Changes';
  document.getElementById('cancelEdit').style.display = 'inline-block';
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetForm() {
  form.reset();
  document.getElementById('editId').value = '';
  document.getElementById('formTitle').textContent = 'Submit a New Complaint';
  document.getElementById('submitBtn').textContent = 'Submit Complaint';
  document.getElementById('cancelEdit').style.display = 'none';
}

async function remove(c) {
  if (!confirm('Delete complaint ' + c.ticket + '?')) return;
  try {
    await api('/complaints/' + c.id, 'DELETE');
    toast('Complaint deleted.');
    loadAll();
  } catch (err) { toast(err.message, 'error'); }
}