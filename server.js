require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('./utils/db');

const authRoutes = require('./routes/auth');
const complaintRoutes = require('./routes/complaints');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/complaints', complaintRoutes);

// Unknown API route
app.use('/api', (req, res) => res.status(404).json({ message: 'API route not found.' }));

// Global error handler (e.g. invalid JSON body)
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Invalid JSON body.' });
  }
  console.error(err);
  res.status(500).json({ message: 'Server error.' });
});

// Create default admin account if none exists
async function seedAdmin() {
  const data = db.read();
  if (data.users.some((u) => u.role === 'admin')) return;

  const email = (process.env.ADMIN_EMAIL || 'admin@example.com').toLowerCase();
  const password = process.env.ADMIN_PASSWORD || 'Admin@123';
  data.users.push({
    id: crypto.randomUUID(),
    name: process.env.ADMIN_NAME || 'System Admin',
    email,
    password: await bcrypt.hash(password, 10),
    role: 'admin',
    createdAt: new Date().toISOString(),
  });
  db.write(data);
  console.log(`Default admin created -> ${email} / ${password}`);
}

seedAdmin().then(() => {
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
});