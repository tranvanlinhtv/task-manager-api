const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query, execute } = require('../config/db');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/auth/register
 * Đăng ký tài khoản mới
 */
async function register(req, res, next) {
  try {
    const { fullName, email, password } = req.body || {};

    if (!fullName || !email || !password) {
      return res.status(400).json({
        message: 'Vui lòng nhập đầy đủ fullName, email và password.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (!EMAIL_REGEX.test(normalizedEmail)) {
      return res.status(400).json({ message: 'Email không đúng định dạng.' });
    }

    if (String(password).length < 6) {
      return res.status(400).json({
        message: 'Mật khẩu phải có ít nhất 6 ký tự.',
      });
    }

    const existingUsers = await query(
      'SELECT id FROM users WHERE email = ?',
      [normalizedEmail]
    );
    if (existingUsers.length > 0) {
      return res.status(409).json({ message: 'Email này đã được đăng ký.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const result = await execute(
      'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
      [String(fullName).trim(), normalizedEmail, passwordHash]
    );

    return res.status(201).json({
      message: 'Đăng ký tài khoản thành công.',
      user: {
        id: result.insertId,
        fullName: String(fullName).trim(),
        email: normalizedEmail,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * POST /api/auth/login
 * Đăng nhập và nhận JWT token
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({
        message: 'Vui lòng nhập email và mật khẩu.',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const users = await query(
      'SELECT id, full_name, email, password_hash FROM users WHERE email = ?',
      [normalizedEmail]
    );

    if (users.length === 0) {
      return res.status(401).json({
        message: 'Email hoặc mật khẩu không chính xác.',
      });
    }

    const user = users[0];
    const isPasswordValid = await bcrypt.compare(
      String(password),
      user.password_hash
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'Email hoặc mật khẩu không chính xác.',
      });
    }

    const token = jwt.sign(
      { userId: user.id, email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    return res.json({
      message: 'Đăng nhập thành công.',
      token,
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
      },
    });
  } catch (error) {
    return next(error);
  }
}

/**
 * GET /api/auth/me
 * Lấy thông tin người dùng hiện tại từ JWT
 */
async function getMe(req, res, next) {
  try {
    const users = await query(
      'SELECT id, full_name, email, created_at FROM users WHERE id = ?',
      [req.user.id]
    );

    if (users.length === 0) {
      return res.status(404).json({ message: 'Không tìm thấy người dùng.' });
    }

    const user = users[0];
    return res.json({
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        createdAt: user.created_at,
      },
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login, getMe };
