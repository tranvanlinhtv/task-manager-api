const TOKEN_KEY = 'task_manager_jwt';

const authSection = document.getElementById('auth-section');
const appSection = document.getElementById('app-section');
const userBar = document.getElementById('user-bar');
const userGreeting = document.getElementById('user-greeting');
const alertBox = document.getElementById('alert-box');

const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');
const taskForm = document.getElementById('task-form');

const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');

const filterQ = document.getElementById('filter-q');
const filterStatus = document.getElementById('filter-status');
const filterPriority = document.getElementById('filter-priority');

function showAlert(message, type = 'success') {
  alertBox.textContent = message;
  alertBox.className = `alert ${type}`;
  setTimeout(() => {
    alertBox.className = 'alert hidden';
  }, 3500);
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

async function apiRequest(url, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || 'Có lỗi xảy ra khi gọi API.');
  }
  return data;
}

// Chuyển tab Đăng nhập / Đăng ký
tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
});

// Đăng ký
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const fullName = document.getElementById('reg-name').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });

    showAlert('Đăng ký thành công! Hãy đăng nhập ngay.', 'success');
    registerForm.reset();
    document.getElementById('login-email').value = email;
    tabLogin.click();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

// Đăng nhập
loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    localStorage.setItem(TOKEN_KEY, data.token);
    loginForm.reset();
    showAlert(`Xin chào, ${data.user.fullName}!`, 'success');
    await enterApp(data.user);
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

// Đăng xuất
document.getElementById('logout-btn').addEventListener('click', () => {
  localStorage.removeItem(TOKEN_KEY);
  authSection.classList.remove('hidden');
  appSection.classList.add('hidden');
  userBar.classList.add('hidden');
  showAlert('Đã đăng xuất.', 'success');
});

// Thêm công việc mới
taskForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const title = document.getElementById('task-title').value;
    const description = document.getElementById('task-desc').value;
    const priority = document.getElementById('task-priority').value;
    const dueDate = document.getElementById('task-due-date').value || null;

    await apiRequest('/api/tasks', {
      method: 'POST',
      body: JSON.stringify({ title, description, priority, dueDate }),
    });

    taskForm.reset();
    showAlert('Đã thêm công việc mới!', 'success');
    await refreshDashboard();
  } catch (err) {
    showAlert(err.message, 'error');
  }
});

// Lọc & tìm kiếm
filterQ.addEventListener('input', () => loadTasks());
filterStatus.addEventListener('change', () => loadTasks());
filterPriority.addEventListener('change', () => loadTasks());

async function loadStats() {
  const { stats } = await apiRequest('/api/tasks/stats');
  document.getElementById('stat-total').textContent = stats.total;
  document.getElementById('stat-pending').textContent = stats.pending;
  document.getElementById('stat-progress').textContent = stats.in_progress;
  document.getElementById('stat-done').textContent = stats.done;
}

async function loadTasks() {
  const params = new URLSearchParams({ limit: '50' });
  if (filterQ.value.trim()) params.set('q', filterQ.value.trim());
  if (filterStatus.value) params.set('status', filterStatus.value);
  if (filterPriority.value) params.set('priority', filterPriority.value);

  const { data } = await apiRequest(`/api/tasks?${params.toString()}`);
  renderTasks(data);
}

function renderTasks(tasks) {
  taskList.innerHTML = '';
  if (tasks.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }
  emptyState.classList.add('hidden');

  const priorityLabel = { high: 'Cao', medium: 'Trung bình', low: 'Thấp' };

  for (const task of tasks) {
    const li = document.createElement('li');
    li.className = 'task-item';

    const info = document.createElement('div');
    info.className = 'task-info';

    const titleEl = document.createElement('div');
    titleEl.className = `task-title ${task.status === 'done' ? 'done' : ''}`;
    titleEl.textContent = task.title;
    info.appendChild(titleEl);

    if (task.description) {
      const descEl = document.createElement('div');
      descEl.className = 'task-desc';
      descEl.textContent = task.description;
      info.appendChild(descEl);
    }

    const meta = document.createElement('div');
    meta.className = 'task-meta';

    const badge = document.createElement('span');
    badge.className = `badge badge-${task.priority}`;
    badge.textContent = `Ưu tiên: ${priorityLabel[task.priority] || task.priority}`;
    meta.appendChild(badge);

    if (task.due_date) {
      const due = document.createElement('span');
      due.textContent = `Hạn: ${task.due_date}`;
      meta.appendChild(due);
    }
    info.appendChild(meta);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const statusSelect = document.createElement('select');
    statusSelect.innerHTML = `
      <option value="pending">Chờ làm</option>
      <option value="in_progress">Đang làm</option>
      <option value="done">Hoàn thành</option>
    `;
    statusSelect.value = task.status;
    statusSelect.addEventListener('change', async () => {
      try {
        await apiRequest(`/api/tasks/${task.id}`, {
          method: 'PUT',
          body: JSON.stringify({ status: statusSelect.value }),
        });
        await refreshDashboard();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-danger';
    deleteBtn.textContent = 'Xóa';
    deleteBtn.addEventListener('click', async () => {
      try {
        await apiRequest(`/api/tasks/${task.id}`, { method: 'DELETE' });
        showAlert('Đã xóa công việc.', 'success');
        await refreshDashboard();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    });

    actions.appendChild(statusSelect);
    actions.appendChild(deleteBtn);

    li.appendChild(info);
    li.appendChild(actions);
    taskList.appendChild(li);
  }
}

async function refreshDashboard() {
  await Promise.all([loadStats(), loadTasks()]);
}

async function enterApp(user) {
  userGreeting.textContent = `Xin chào, ${user.fullName}`;
  authSection.classList.add('hidden');
  appSection.classList.remove('hidden');
  userBar.classList.remove('hidden');
  await refreshDashboard();
}

// Tự động kiểm tra đăng nhập nếu đã có JWT trong localStorage
async function bootstrap() {
  if (!getToken()) return;
  try {
    const { user } = await apiRequest('/api/auth/me');
    await enterApp(user);
  } catch {
    localStorage.removeItem(TOKEN_KEY);
  }
}

bootstrap();
