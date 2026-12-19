# Task Manager REST API

Hệ thống Backend RESTful API quản lý công việc cá nhân được xây dựng bằng **Node.js, Express.js, SQL (MySQL / SQLite)** và xác thực **JWT**.

## Tính năng chính

- **Xác thực & bảo mật:** Đăng ký, đăng nhập, mã hóa mật khẩu bằng `bcryptjs`, xác thực phiên làm việc bằng **JWT (`Bearer Token`)**.
- **Quản lý công việc (CRUD):** Tạo mới, xem chi tiết, cập nhật, xóa công việc.
- **Lọc, tìm kiếm & phân trang:** Lọc theo `status` (`pending`, `in_progress`, `done`), `priority` (`low`, `medium`, `high`), tìm kiếm từ khóa (`q`) và phân trang (`page`, `limit`).
- **Phân quyền sở hữu dữ liệu:** Mỗi người dùng chỉ có thể xem, chỉnh sửa và xóa công việc do chính mình tạo.
- **Thống kê SQL:** Tổng hợp số lượng công việc theo từng trạng thái bằng `GROUP BY`.
- **Kiểm thử tự động:** Có sẵn bộ test API end-to-end bằng `node:test`.

## Công nghệ sử dụng

- **Runtime & Framework:** Node.js, Express.js
- **Cơ sở dữ liệu:** MySQL (`mysql2`) — kèm chế độ chạy nhanh local bằng SQLite tích hợp sẵn (`node:sqlite`)
- **Xác thực & Bảo mật:** JSON Web Token (`jsonwebtoken`), `bcryptjs`, `cors`, `dotenv`

## Cấu trúc thư mục

```text
task-manager-api/
├── database/
│   └── schema.sql                # Script tạo CSDL và bảng MySQL
├── src/
│   ├── config/
│   │   └── db.js                 # Kết nối CSDL (MySQL / SQLite)
│   ├── controllers/
│   │   ├── auth.controller.js    # Xử lý đăng ký, đăng nhập, lấy thông tin user
│   │   └── task.controller.js    # Xử lý CRUD, lọc, phân trang, thống kê task
│   ├── middleware/
│   │   └── auth.middleware.js    # Kiểm tra JWT Bearer Token
│   ├── routes/
│   │   ├── auth.routes.js        # Định tuyến /api/auth
│   │   └── task.routes.js        # Định tuyến /api/tasks
│   ├── app.js                    # Cấu hình Express & xử lý lỗi tập trung
│   └── server.js                 # Khởi động server
├── tests/
│   └── api.test.js               # Bộ test tự động cho toàn bộ API
├── .env.example                  # Mẫu biến môi trường
└── package.json
```

## Thiết kế cơ sở dữ liệu (Quan hệ 1 - N)

1. **`users`**: `id (PK)`, `full_name`, `email (UNIQUE)`, `password_hash`, `created_at`
2. **`tasks`**: `id (PK)`, `user_id (FK -> users.id)`, `title`, `description`, `status`, `priority`, `due_date`, `created_at`, `updated_at`

Chi tiết câu lệnh SQL xem tại [`database/schema.sql`](./database/schema.sql).

## Danh sách API Endpoints

### Authentication (`/api/auth`)

| Method | Endpoint | Mô tả | Yêu cầu JWT |
|---|---|---|---|
| `POST` | `/api/auth/register` | Đăng ký tài khoản mới | Không |
| `POST` | `/api/auth/login` | Đăng nhập và nhận JWT token | Không |
| `GET` | `/api/auth/me` | Lấy thông tin người dùng hiện tại | Có |

### Tasks (`/api/tasks`)

| Method | Endpoint | Mô tả | Yêu cầu JWT |
|---|---|---|---|
| `GET` | `/api/tasks` | Lấy danh sách task (hỗ trợ `?status=&priority=&q=&page=&limit=`) | Có |
| `GET` | `/api/tasks/stats` | Thống kê số lượng task theo trạng thái | Có |
| `GET` | `/api/tasks/:id` | Xem chi tiết 1 task | Có |
| `POST` | `/api/tasks` | Tạo task mới | Có |
| `PUT` | `/api/tasks/:id` | Cập nhật task | Có |
| `DELETE` | `/api/tasks/:id` | Xóa task | Có |

## Hướng dẫn cài đặt và chạy dự án

### 1. Cài đặt thư viện
```bash
npm install
```

### 2. Cấu hình biến môi trường
Copy file `.env.example` thành `.env`:
- **Chạy thử nhanh (không cần cài MySQL):** Đặt `DB_CLIENT=sqlite` trong `.env`.
- **Chạy với MySQL:** Import file `database/schema.sql` vào MySQL, đặt `DB_CLIENT=mysql` và điền thông tin `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` trong `.env`.

### 3. Khởi động server
```bash
npm run dev
# hoặc
npm start
```
Mở trình duyệt truy cập **`http://localhost:3000`** để dùng giao diện demo trực tiếp (Đăng ký, Đăng nhập, Thêm/Sửa/Xóa/Lọc và Thống kê công việc), hoặc kiểm tra API tại `GET http://localhost:3000/api/health`.

### 4. Chạy bộ kiểm thử tự động
```bash
npm test
```
