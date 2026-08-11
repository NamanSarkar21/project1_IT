const API_BASE = '';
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
