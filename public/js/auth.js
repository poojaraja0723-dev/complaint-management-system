// Login / Register page logic.

// If already logged in, go straight to the right dashboard.
(function () {
  const user = getUser();
  if (getToken() && user) {
    window.location.href = user.role === 'admin' ? '/admin.html' : '/dashboard.html';
  }
})();

const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');

function showTab(which) {
  const isLogin = which === 'login';
  loginForm.style.display = isLogin ? 'block' : 'none';
  registerForm.style.display = isLogin ? 'none' : 'block';
  tabLogin.classList.toggle('active', isLogin);
  tabRegister.classList.toggle('active', !isLogin);
}
tabLogin.addEventListener('click', () => showTab('login'));
tabRegister.addEventListener('click', () => showTab('register'));

function afterAuth(data) {
  saveSession(data.token, data.user);
  window.location.href = data.user.role === 'admin' ? '/admin.html' : '/dashboard.html';
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/auth/login', 'POST', {
      email: document.getElementById('loginEmail').value,
      password: document.getElementById('loginPassword').value,
    });
    afterAuth(data);
  } catch (err) {
    toast(err.message, 'error');
  }
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/auth/register', 'POST', {
      name: document.getElementById('regName').value,
      email: document.getElementById('regEmail').value,
      password: document.getElementById('regPassword').value,
    });
    afterAuth(data);
  } catch (err) {
    toast(err.message, 'error');
  }
});