const jwt = require('jsonwebtoken');

/**
 * Middleware xác thực JWT từ header Authorization: Bearer <token>
 */
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      message: 'Thiếu token xác thực. Vui lòng đăng nhập.',
    });
  }

  const token = authHeader.slice(7).trim();
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: payload.userId,
      email: payload.email,
    };
    return next();
  } catch (error) {
    return res.status(401).json({
      message: 'Token không hợp lệ hoặc đã hết hạn.',
    });
  }
}

module.exports = { authenticateToken };
