// Admin panel: view all complaints, update status, respond, delete.

const user = requireLogin('admin');
const listEl = document.getElementById('list');
const searchEl = document.getElementById('search');
const statusEl = document.getElementById('statusFilter');
const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected'];

if (user) {
  renderNavbar(user);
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
    renderList(data.complaints);
  } catch (err) { toast(err.message, 'error'); }
}

function renderList(complaints) {
  listEl.innerHTML = '';
  if (!complaints.length) {
    listEl.appendChild(el('div', { class: 'empty', text: 'No complaints found.' }));
    return;
  }

  complaints.forEach((c) => {
    const statusSelect = el('select', {}, STATUSES.map((s) => {
      const opt = el('option', { text: s, value: s });
      if (s === c.status) opt.selected = true;
      return opt;
    }));
    const responseBox = el('textarea', { placeholder: 'Write a response to the user...' });
    responseBox.value = c.response || '';

    const adminBox = el('div', { class: 'admin-box' }, [
      el('div', { class: 'row' }, [
        el('div', { class: 'form-group' }, [el('label', { text: 'Status' }), statusSelect]),
      ]),
      el('div', { class: 'form-group' }, [el('label', { text: 'Response' }), responseBox]),
      el('div', { class: 'actions' }, [
        el('button', {
          class: 'btn btn-sm', text: 'Update',
          onclick: () => update(c, statusSelect.value, responseBox.value),
        }),
        el('button', { class: 'btn btn-danger btn-sm', text: 'Delete', onclick: () => remove(c) }),
      ]),
    ]);

    const children = [
      el('div', { class: 'complaint-head' }, [
        el('div', {}, [
          el('div', { class: 'complaint-title', text: c.title }),
          el('div', { class: 'ticket', text: c.ticket }),
        ]),
        el('div', {}, [badge(c.status), badge(c.priority)]),
      ]),
      el('div', { class: 'meta', text: c.userName + ' (' + c.userEmail + ') • ' + c.category + ' • ' + formatDate(c.createdAt) }),
      el('div', { class: 'desc', text: c.description }),
    ];

    if (c.response) {
      children.push(
        el('div', { class: 'response-box' }, [
          el('strong', { text: 'Response: ' }),
          document.createTextNode(c.response),
          el('small', { text: 'by ' + c.respondedBy + ' on ' + formatDate(c.respondedAt) }),
        ])
      );
    }
    children.push(adminBox);
    listEl.appendChild(el('div', { class: 'complaint' }, children));
  });
}

async function update(c, status, response) {
  try {
    await api('/complaints/' + c.id + '/status', 'PATCH', { status, response });
    toast('Complaint ' + c.ticket + ' updated.');
    loadAll();
  } catch (err) { toast(err.message, 'error'); }
}

async function remove(c) {
  if (!confirm('Permanently delete complaint ' + c.ticket + '?')) return;
  try {
    await api('/complaints/' + c.id, 'DELETE');
    toast('Complaint deleted.');
    loadAll();
  } catch (err) { toast(err.message, 'error'); }
}