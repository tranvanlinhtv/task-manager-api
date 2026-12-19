const { query, execute } = require('../config/db');

const VALID_STATUSES = ['pending', 'in_progress', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];

/**
 * GET /api/tasks
 * Lấy danh sách công việc của người dùng hiện tại (hỗ trợ lọc, tìm kiếm, phân trang)
 */
async function getTasks(req, res, next) {
  try {
    const { status, priority, q, page = 1, limit = 10 } = req.query;

    const conditions = ['user_id = ?'];
    const params = [req.user.id];

    if (status) {
      if (!VALID_STATUSES.includes(status)) {
        return res.status(400).json({
          message: `status không hợp lệ. Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}`,
        });
      }
      conditions.push('status = ?');
      params.push(status);
    }

    if (priority) {
      if (!VALID_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          message: `priority không hợp lệ. Chỉ chấp nhận: ${VALID_PRIORITIES.join(', ')}`,
        });
      }
      conditions.push('priority = ?');
      params.push(priority);
    }

    if (q && String(q).trim()) {
      conditions.push('(title LIKE ? OR description LIKE ?)');
      const keyword = `%${String(q).trim()}%`;
      params.push(keyword, keyword);
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const whereClause = conditions.join(' AND ');

    const countRows = await query(
      `SELECT COUNT(*) AS total FROM tasks WHERE ${whereClause}`,
      params
    );
    const total = Number(countRows[0].total);

    const tasks = await query(
      `SELECT id, title, description, status, priority, due_date, created_at, updated_at
       FROM tasks
       WHERE ${whereClause}
       ORDER BY created_at DESC, id DESC
       LIMIT ? OFFSET ?`,
      [...params, limitNum, offset]
    );

    return res.json({
      data: tasks,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/tasks/stats
 * Thống kê số lượng công việc theo trạng thái (GROUP BY)
 */
async function getTaskStats(req, res, next) {
  try {
    const rows = await query(
      `SELECT status, COUNT(*) AS count
       FROM tasks
       WHERE user_id = ?
       GROUP BY status`,
      [req.user.id]
    );

    const stats = { pending: 0, in_progress: 0, done: 0, total: 0 };
    for (const row of rows) {
      const count = Number(row.count);
      stats[row.status] = count;
      stats.total += count;
    }

    return res.json({ stats });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/tasks/:id
 * Lấy chi tiết 1 công việc (chỉ chủ sở hữu mới xem được)
 */
async function getTaskById(req, res, next) {
  try {
    const taskId = parseInt(req.params.id, 10);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const rows = await query(
      `SELECT id, title, description, status, priority, due_date, created_at, updated_at
       FROM tasks
       WHERE id = ? AND user_id = ?`,
      [taskId, req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    return res.json({ data: rows[0] });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/tasks
 * Tạo công việc mới
 */
async function createTask(req, res, next) {
  try {
    const {
      title,
      description = '',
      status = 'pending',
      priority = 'medium',
      dueDate = null,
    } = req.body || {};

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        message: 'Tiêu đề công việc (title) là bắt buộc.',
      });
    }

    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}`,
      });
    }

    if (!VALID_PRIORITIES.includes(priority)) {
      return res.status(400).json({
        message: `priority không hợp lệ. Chỉ chấp nhận: ${VALID_PRIORITIES.join(', ')}`,
      });
    }

    const result = await execute(
      `INSERT INTO tasks (user_id, title, description, status, priority, due_date)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        String(title).trim(),
        String(description || '').trim(),
        status,
        priority,
        dueDate || null,
      ]
    );

    const createdRows = await query(
      `SELECT id, title, description, status, priority, due_date, created_at, updated_at
       FROM tasks
       WHERE id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      message: 'Tạo công việc thành công.',
      data: createdRows[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * PUT /api/tasks/:id
 * Cập nhật thông tin công việc
 */
async function updateTask(req, res, next) {
  try {
    const taskId = parseInt(req.params.id, 10);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const existing = await query(
      'SELECT id, title, description, status, priority, due_date FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );

    if (existing.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    const current = existing[0];
    const { title, description, status, priority, dueDate } = req.body || {};

    const nextTitle =
      title !== undefined ? String(title).trim() : current.title;
    if (!nextTitle) {
      return res.status(400).json({
        message: 'Tiêu đề công việc không được để trống.',
      });
    }

    const nextStatus = status !== undefined ? status : current.status;
    if (!VALID_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        message: `status không hợp lệ. Chỉ chấp nhận: ${VALID_STATUSES.join(', ')}`,
      });
    }

    const nextPriority = priority !== undefined ? priority : current.priority;
    if (!VALID_PRIORITIES.includes(nextPriority)) {
      return res.status(400).json({
        message: `priority không hợp lệ. Chỉ chấp nhận: ${VALID_PRIORITIES.join(', ')}`,
      });
    }

    const nextDescription =
      description !== undefined
        ? String(description).trim()
        : current.description;
    const nextDueDate = dueDate !== undefined ? dueDate : current.due_date;

    await execute(
      `UPDATE tasks
       SET title = ?, description = ?, status = ?, priority = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND user_id = ?`,
      [
        nextTitle,
        nextDescription,
        nextStatus,
        nextPriority,
        nextDueDate,
        taskId,
        req.user.id,
      ]
    );

    const updatedRows = await query(
      `SELECT id, title, description, status, priority, due_date, created_at, updated_at
       FROM tasks
       WHERE id = ?`,
      [taskId]
    );

    return res.json({
      message: 'Cập nhật công việc thành công.',
      data: updatedRows[0],
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * DELETE /api/tasks/:id
 * Xóa công việc
 */
async function deleteTask(req, res, next) {
  try {
    const taskId = parseInt(req.params.id, 10);
    if (Number.isNaN(taskId)) {
      return res.status(400).json({ message: 'ID công việc không hợp lệ.' });
    }

    const result = await execute(
      'DELETE FROM tasks WHERE id = ? AND user_id = ?',
      [taskId, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Không tìm thấy công việc.' });
    }

    return res.json({ message: 'Xóa công việc thành công.' });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getTasks,
  getTaskStats,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
