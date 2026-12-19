const path = require('path');

let pool = null;
let sqliteDb = null;

function getDbClient() {
  return (process.env.DB_CLIENT || 'sqlite').toLowerCase();
}

/**
 * Khởi tạo kết nối cơ sở dữ liệu (hỗ trợ cả MySQL và SQLite).
 */
async function initDb() {
  const client = getDbClient();

  if (client === 'mysql') {
    const mysql = require('mysql2/promise');
    pool = mysql.createPool({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT || 3306),
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'task_manager_db',
      waitForConnections: true,
      connectionLimit: 10,
    });

    // Kiểm tra kết nối MySQL ngay khi khởi động
    const conn = await pool.getConnection();
    conn.release();
    return;
  }

  // SQLite tích hợp sẵn trong Node.js (dùng chạy local/test nhanh không cần cài MySQL)
  const { DatabaseSync } = require('node:sqlite');
  const dbPath =
    process.env.SQLITE_PATH ||
    path.join(__dirname, '..', '..', 'task_manager.db');

  sqliteDb = new DatabaseSync(dbPath);
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done')),
      priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high')),
      due_date TEXT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_user_status ON tasks(user_id, status);
  `);
}

/**
 * Thực thi câu lệnh SELECT và trả về danh sách bản ghi.
 */
async function query(sql, params = []) {
  if (getDbClient() === 'mysql') {
    const [rows] = await pool.query(sql, params);
    return rows;
  }

  const stmt = sqliteDb.prepare(sql);
  return stmt.all(...params);
}

/**
 * Thực thi câu lệnh INSERT / UPDATE / DELETE và trả về { insertId, affectedRows }.
 */
async function execute(sql, params = []) {
  if (getDbClient() === 'mysql') {
    const [result] = await pool.query(sql, params);
    return {
      insertId: result.insertId,
      affectedRows: result.affectedRows,
    };
  }

  const stmt = sqliteDb.prepare(sql);
  const result = stmt.run(...params);
  return {
    insertId: Number(result.lastInsertRowid),
    affectedRows: Number(result.changes),
  };
}

/**
 * Đóng kết nối cơ sở dữ liệu (dùng khi tắt server hoặc kết thúc test).
 */
async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
  if (sqliteDb) {
    sqliteDb.close();
    sqliteDb = null;
  }
}

module.exports = {
  initDb,
  query,
  execute,
  closeDb,
  getDbClient,
};
