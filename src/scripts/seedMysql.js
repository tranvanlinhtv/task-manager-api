require('dotenv').config({ override: true });
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');

const SAMPLE_TASKS = [
  {
    title: 'Hoàn thiện CV ứng tuyển Backend Developer IntSoft',
    description: 'Cập nhật mục kỹ năng SQL, Node.js, Express và gắn link GitHub dự án.',
    status: 'done',
    priority: 'high',
    due_date: '2026-12-19',
  },
  {
    title: 'Điền Google Form đăng ký thực tập của Khoa',
    description: 'Kiểm tra kỹ MSSV, họ tên và nộp trước hạn 12h00 ngày 21/12/2026.',
    status: 'done',
    priority: 'high',
    due_date: '2026-12-20',
  },
  {
    title: 'Thiết kế cơ sở dữ liệu MySQL cho Task Manager',
    description: 'Tạo bảng users, tasks, khóa ngoại ON DELETE CASCADE và index.',
    status: 'done',
    priority: 'medium',
    due_date: '2026-12-19',
  },
  {
    title: 'Kiểm thử toàn bộ REST API với Postman & giao diện Web',
    description: 'Test các luồng đăng ký, đăng nhập JWT, CRUD công việc, lọc và thống kê.',
    status: 'in_progress',
    priority: 'high',
    due_date: '2026-12-20',
  },
  {
    title: 'Đẩy mã nguồn dự án lên GitHub Public',
    description: 'Kiểm tra .gitignore không đẩy .env/node_modules và viết README rõ ràng.',
    status: 'in_progress',
    priority: 'medium',
    due_date: '2026-12-20',
  },
  {
    title: 'Ôn tập kiến thức SQL nâng cao cho phỏng vấn',
    description: 'Ôn INNER JOIN, LEFT JOIN, GROUP BY, HAVING, Index và chuẩn hóa 1NF-3NF.',
    status: 'pending',
    priority: 'high',
    due_date: '2026-12-22',
  },
  {
    title: 'Ôn tập RESTful API & HTTP Status Codes',
    description: 'Phân biệt GET/POST/PUT/DELETE và các mã 200, 201, 400, 401, 404, 409, 500.',
    status: 'pending',
    priority: 'medium',
    due_date: '2026-12-23',
  },
  {
    title: 'Tìm hiểu thêm NestJS và Docker cơ bản',
    description: 'Đọc tài liệu tổng quan theo mô tả công việc của IntSoft.',
    status: 'pending',
    priority: 'low',
    due_date: '2026-12-28',
  },
];

async function seedDatabase() {
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'task_manager_db',
  });

  try {
    let [users] = await connection.query(
      'SELECT id, full_name, email FROM users ORDER BY id ASC'
    );

    // Nếu chưa có tài khoản nào, tạo sẵn 1 tài khoản demo
    if (users.length === 0) {
      const passwordHash = await bcrypt.hash('123456', 10);
      const [insertRes] = await connection.query(
        'INSERT INTO users (full_name, email, password_hash) VALUES (?, ?, ?)',
        ['Sinh Viên Demo', 'demo@intsoft.vn', passwordHash]
      );
      users = [
        {
          id: insertRes.insertId,
          full_name: 'Sinh Viên Demo',
          email: 'demo@intsoft.vn',
        },
      ];
      console.log('Đã tạo tài khoản demo: demo@intsoft.vn / mật khẩu: 123456');
    }

    let totalInserted = 0;
    for (const user of users) {
      const [existingTasks] = await connection.query(
        'SELECT title FROM tasks WHERE user_id = ?',
        [user.id]
      );
      const existingTitles = new Set(existingTasks.map((t) => t.title));

      let insertedForUser = 0;
      for (const task of SAMPLE_TASKS) {
        if (existingTitles.has(task.title)) continue;
        await connection.query(
          `INSERT INTO tasks (user_id, title, description, status, priority, due_date)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            user.id,
            task.title,
            task.description,
            task.status,
            task.priority,
            task.due_date,
          ]
        );
        insertedForUser++;
        totalInserted++;
      }

      console.log(
        `Đã thêm ${insertedForUser} công việc mẫu cho tài khoản: ${user.email} (id=${user.id})`
      );
    }

    console.log(`Hoàn tất! Tổng số công việc mẫu vừa thêm: ${totalInserted}`);
  } finally {
    await connection.end();
  }
}

seedDatabase().catch((error) => {
  console.error('Lỗi khi thêm dữ liệu mẫu:', error.message || error.code || error);
  if (error.code === 'ECONNREFUSED') {
    console.error('Gợi ý: Hãy bật MySQL trong XAMPP Control Panel trước.');
  }
  process.exit(1);
});
