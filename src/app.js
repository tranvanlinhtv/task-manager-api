const path = require('path');
const express = require('express');
const cors = require('cors');
const authRoutes = require('./routes/auth.routes');
const taskRoutes = require('./routes/task.routes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Endpoint kiểm tra trạng thái server
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'task-manager-api' });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', taskRoutes);

// Xử lý route không tồn tại (404)
app.use((req, res) => {
  res.status(404).json({ message: 'API endpoint không tồn tại.' });
});

// Xử lý lỗi tập trung (500)
app.use((err, req, res, next) => {
  console.error('[Server Error]', err);
  res.status(500).json({ message: 'Đã xảy ra lỗi hệ thống.' });
});

module.exports = app;
