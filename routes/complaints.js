const express = require('express');
const crypto = require('crypto');
const db = require('../utils/db');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

const STATUSES = ['Pending', 'In Progress', 'Resolved', 'Rejected'];
const PRIORITIES = ['Low', 'Medium', 'High'];
const CATEGORIES = ['Service', 'Billing', 'Technical', 'Staff', 'Facility', 'Other'];

router.use(authenticate);

function canAccess(user, complaint) {
  return user.role === 'admin' || complaint.userId === user.id;
}

// GET /api/complaints/stats
router.get('/stats', (req, res) => {
  const data = db.read();
  const list = req.user.role === 'admin' ? data.complaints : data.complaints.filter((c) => c.userId === req.user.id);
  const stats = { total: list.length };
  STATUSES.forEach((s) => (stats[s] = list.filter((c) => c.status === s).length));
  res.json(stats);
});

// POST /api/complaints
router.post('/', (req, res) => {
  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim();
  const category = req.body.category || 'Other';
  const priority = req.body.priority || 'Medium';

  if (!title || !description) {
    return res.status(400).json({ message: 'Title and description are required.' });
  }
  if (title.length > 120) return res.status(400).json({ message: 'Title is too long (max 120 characters).' });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ message: 'Invalid category.' });
  if (!PRIORITIES.includes(priority)) return res.status(400).json({ message: 'Invalid priority.' });

  const data = db.read();
  data.counter = (data.counter || 0) + 1;
  const now = new Date().toISOString();
  const complaint = {
    id: crypto.randomUUID(),
    ticket: 'CMP-' + String(data.counter).padStart(4, '0'),
    userId: req.user.id,
    userName: req.user.name,
    userEmail: req.user.email,
    title,
    description,
    category,
    priority,
    status: 'Pending',
    response: '',
    respondedBy: '',
    respondedAt: null,
    createdAt: now,
    updatedAt: now,
  };
  data.complaints.push(complaint);
  db.write(data);
  res.status(201).json({ message: 'Complaint submitted.', complaint });
});

// GET /api/complaints?status=&search=
router.get('/', (req, res) => {
  const { status, search } = req.query;
  const data = db.read();
  let list = req.user.role === 'admin' ? data.complaints : data.complaints.filter((c) => c.userId === req.user.id);

  if (status && STATUSES.includes(status)) list = list.filter((c) => c.status === status);
  if (search) {
    const q = String(search).toLowerCase();
    list = list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.ticket.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.userName.toLowerCase().includes(q)
    );
  }
  list = list.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ complaints: list });
});

// GET /api/complaints/:id
router.get('/:id', (req, res) => {
  const data = db.read();
  const complaint = data.complaints.find((c) => c.id === req.params.id);
  if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
  if (!canAccess(req.user, complaint)) return res.status(403).json({ message: 'Access denied.' });
  res.json({ complaint });
});

// PUT /api/complaints/:id  (owner can edit only while Pending)
router.put('/:id', (req, res) => {
  const data = db.read();
  const complaint = data.complaints.find((c) => c.id === req.params.id);
  if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });
  if (complaint.userId !== req.user.id) return res.status(403).json({ message: 'You can edit only your own complaints.' });
  if (complaint.status !== 'Pending') {
    return res.status(400).json({ message: 'Only pending complaints can be edited.' });
  }

  const title = (req.body.title ?? complaint.title).trim();
  const description = (req.body.description ?? complaint.description).trim();
  const category = req.body.category || complaint.category;
  const priority = req.body.priority || complaint.priority;

  if (!title || !description) return res.status(400).json({ message: 'Title and description are required.' });
  if (!CATEGORIES.includes(category)) return res.status(400).json({ message: 'Invalid category.' });
  if (!PRIORITIES.includes(priority)) return res.status(400).json({ message: 'Invalid priority.' });

  Object.assign(complaint, { title, description, category, priority, updatedAt: new Date().toISOString() });
  db.write(data);
  res.json({ message: 'Complaint updated.', complaint });
});

// PATCH /api/complaints/:id/status  (admin: update status + response)
router.patch('/:id/status', requireAdmin, (req, res) => {
  const { status } = req.body;
  const response = (req.body.response || '').trim();

  if (!STATUSES.includes(status)) {
    return res.status(400).json({ message: 'Invalid status. Use: ' + STATUSES.join(', ') });
  }

  const data = db.read();
  const complaint = data.complaints.find((c) => c.id === req.params.id);
  if (!complaint) return res.status(404).json({ message: 'Complaint not found.' });

  const now = new Date().toISOString();
  complaint.status = status;
  complaint.updatedAt = now;
  if (response) {
    complaint.response = response;
    complaint.respondedBy = req.user.name;
    complaint.respondedAt = now;
  }
  db.write(data);
  res.json({ message: 'Complaint updated.', complaint });
});

// DELETE /api/complaints/:id  (owner while Pending, or admin)
router.delete('/:id', (req, res) => {
  const data = db.read();
  const idx = data.complaints.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ message: 'Complaint not found.' });

  const complaint = data.complaints[idx];
  if (req.user.role !== 'admin') {
    if (complaint.userId !== req.user.id) return res.status(403).json({ message: 'Access denied.' });
    if (complaint.status !== 'Pending') {
      return res.status(400).json({ message: 'Only pending complaints can be deleted.' });
    }
  }
  data.complaints.splice(idx, 1);
  db.write(data);
  res.json({ message: 'Complaint deleted.' });
});

module.exports = router;