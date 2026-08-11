const fs = require('fs');
const path = require('path');

function write(filePath, content) {
  const full = path.join(__dirname, filePath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  console.log('Created:', filePath);
}

write('backend/package.json', `{
  "name": "fullstack-auth-backend",
  "version": "1.0.0",
  "main": "server.js",
  "scripts": { "start": "node server.js" },
  "dependencies": {
    "better-sqlite3": "^11.3.0",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.19.2",
    "jsonwebtoken": "^9.0.2"
  }
}
`);

write('backend/.env', `PORT=3000
JWT_SECRET=change-this-secret-key
`);

write('backend/db.js', `const Database = require('better-sqlite3');
const path = require('path');
const db = new Database(path.join(__dirname, 'users.db'));
db.pragma('journal_mode = WAL');
db.exec(\`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
\`);
module.exports = db;
`);

write('backend/server.js', `require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'frontend')));

function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided.' });
  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ message: 'Invalid or expired token.' });
    req.user = decoded;
    next();
  });
}

app.post('/api/register', async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ message: 'All fields are required.' });
    if (password.length < 6) return res.status(400).json({ message: 'Password must be at least 6 characters.' });
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
    if (existing) return res.status(409).json({ message: 'An account with this email already exists.' });
    const hashedPassword = await bcrypt.hash(password, 10);
    db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, email.toLowerCase(), hashedPassword);
    return res.status(201).json({ message: 'Account created successfully. You can now log in.' });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required.' });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.toLowerCase());
    if (!user) return res.status(401).json({ message: 'Invalid email or password.' });
    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) return res.status(401).json({ message: 'Invalid email or password.' });
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: '2h' });
    return res.json({ message: 'Login successful.', token, user: { id: user.id, name: user.name, email: user.email } });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ message: 'Server error.' });
  }
});

app.get('/api/dashboard', verifyToken, (req, res) => {
  return res.json({ message: \`Welcome back, \${req.user.name}!\`, user: req.user });
});

app.listen(PORT, () => {
  console.log(\`Server running at http://localhost:\${PORT}\`);
});
`);

write('frontend/index.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Login</title>
<link rel="stylesheet" href="style.css" />
</head>
<body>
<div class="card">
<h1>Welcome back</h1>
<p class="subtitle">Log in to your account</p>
<div id="message" class="message"></div>
<form id="loginForm">
<div class="input-group">
<label for="email">Email</label>
<input type="email" id="email" required />
</div>
<div class="input-group">
<label for="password">Password</label>
<input type="password" id="password" required />
</div>
<button type="submit" class="btn" id="loginBtn">Log In</button>
</form>
<p class="switch-text">Don't have an account? <a href="register.html">Sign up</a></p>
</div>
<script src="script.js"></script>
</body>
</html>
`);

write('frontend/register.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Sign Up</title>
<link rel="stylesheet" href="style.css" />
</head>
<body>
<div class="card">
<h1>Create account</h1>
<p class="subtitle">Sign up to get started</p>
<div id="message" class="message"></div>
<form id="registerForm">
<div class="input-group">
<label for="name">Full Name</label>
<input type="text" id="name" required />
</div>
<div class="input-group">
<label for="email">Email</label>
<input type="email" id="email" required />
</div>
<div class="input-group">
<label for="password">Password</label>
<input type="password" id="password" required minlength="6" />
</div>
<button type="submit" class="btn" id="registerBtn">Sign Up</button>
</form>
<p class="switch-text">Already have an account? <a href="index.html">Log in</a></p>
</div>
<script src="script.js"></script>
</body>
</html>
`);

write('frontend/dashboard.html', `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Dashboard</title>
<link rel="stylesheet" href="style.css" />
</head>
<body>
<div class="card">
<div class="dashboard-icon" id="avatarInitial">?</div>
<h1 id="greeting" style="text-align:center;">Loading...</h1>
<p class="subtitle" style="text-align:center;">You are logged in</p>
<div class="dashboard-info" id="userInfo"></div>
<button class="btn secondary" id="logoutBtn">Log Out</button>
</div>
<script src="script.js"></script>
</body>
</html>
`);

write('frontend/script.js', `const API_BASE = '';
function showMessage(text, type) {
  const box = document.getElementById('message');
  if (!box) return;
  box.textContent = text;
  box.className = 'message ' + type;
}
const registerForm = document.getElementById('registerForm');
if (registerForm) {
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('registerBtn');
    btn.disabled = true;
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    try {
      const res = await fetch(API_BASE + '/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      });
      const data = await res.json();
      if (!res.ok) { showMessage(data.message || 'Registration failed.', 'error'); }
      else { showMessage('Account created! Redirecting...', 'success'); setTimeout(() => (window.location.href = 'index.html'), 1200); }
    } catch (err) { showMessage('Could not reach the server.', 'error'); }
    finally { btn.disabled = false; }
  });
}
const loginForm = document.getElementById('loginForm');
if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('loginBtn');
    btn.disabled = true;
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    try {
      const res = await fetch(API_BASE + '/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) { showMessage(data.message || 'Login failed.', 'error'); }
      else {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        showMessage('Login successful!', 'success');
        setTimeout(() => (window.location.href = 'dashboard.html'), 800);
      }
    } catch (err) { showMessage('Could not reach the server.', 'error'); }
    finally { btn.disabled = false; }
  });
}
const greeting = document.getElementById('greeting');
if (greeting) {
  (async () => {
    const token = localStorage.getItem('token');
    if (!token) { window.location.href = 'index.html'; return; }
    try {
      const res = await fetch(API_BASE + '/api/dashboard', { headers: { Authorization: 'Bearer ' + token } });
      const data = await res.json();
      if (!res.ok) { localStorage.clear(); window.location.href = 'index.html'; return; }
      const user = JSON.parse(localStorage.getItem('user'));
      greeting.textContent = 'Hi, ' + user.name + '!';
      document.getElementById('avatarInitial').textContent = user.name.charAt(0).toUpperCase();
      document.getElementById('userInfo').innerHTML = '<div><strong>Name:</strong> ' + user.name + '</div><div><strong>Email:</strong> ' + user.email + '</div><div><strong>User ID:</strong> ' + user.id + '</div>';
    } catch (err) { showMessage('Session error.', 'error'); }
  })();
  document.getElementById('logoutBtn').addEventListener('click', () => {
    localStorage.clear();
    window.location.href = 'index.html';
  });
}
`);

write('frontend/style.css', `* { margin: 0; padding: 0; box-sizing: border-box; font-family: Arial, sans-serif; }
body { min-height: 100vh; display: flex; align-items: center; justify-content: center; background: linear-gradient(135deg, #6a11cb 0%, #2575fc 100%); padding: 20px; }
.card { background: rgba(255,255,255,0.97); width: 100%; max-width: 400px; border-radius: 16px; padding: 40px 36px; box-shadow: 0 20px 45px rgba(0,0,0,0.25); }
.card h1 { font-size: 26px; color: #222; margin-bottom: 6px; text-align: center; }
.card p.subtitle { text-align: center; color: #777; margin-bottom: 28px; font-size: 14px; }
.input-group { margin-bottom: 18px; }
.input-group label { display: block; font-size: 13px; font-weight: 600; color: #444; margin-bottom: 6px; }
.input-group input { width: 100%; padding: 12px 14px; border: 1.5px solid #e0e0e0; border-radius: 10px; font-size: 14px; }
.btn { width: 100%; padding: 13px; border: none; border-radius: 10px; background: linear-gradient(135deg, #6a11cb 0%, #2575fc 100%); color: #fff; font-size: 15px; font-weight: 600; cursor: pointer; margin-top: 6px; }
.btn.secondary { background: #f1f1f1; color: #333; }
.switch-text { text-align: center; margin-top: 20px; font-size: 13.5px; color: #666; }
.switch-text a { color: #6a11cb; font-weight: 600; text-decoration: none; }
.message { text-align: center; font-size: 13.5px; padding: 10px; border-radius: 8px; margin-bottom: 16px; display: none; }
.message.error { background: #fdecea; color: #b3261e; display: block; }
.message.success { background: #e6f6ec; color: #1e7e34; display: block; }
.dashboard-icon { width: 70px; height: 70px; border-radius: 50%; background: linear-gradient(135deg, #6a11cb 0%, #2575fc 100%); display: flex; align-items: center; justify-content: center; color: #fff; font-size: 28px; font-weight: 700; margin: 0 auto 18px; }
.dashboard-info { background: #f7f7fb; border-radius: 10px; padding: 16px; margin: 18px 0; font-size: 14px; color: #444; line-height: 1.8; }
`);

console.log('\\nAll files created successfully!');