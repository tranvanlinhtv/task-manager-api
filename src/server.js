require('dotenv').config({ override: true });
const app = require('./app');
const { initDb, getDbClient } = require('./config/db');

const PORT = process.env.PORT || 3000;

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('Thiếu biến môi trường JWT_SECRET trong file .env');
    }

    await initDb();
    app.listen(PORT, () => {
      const dbInfo =
        getDbClient() === 'mysql'
          ? `mysql - ${process.env.DB_NAME || 'task_manager_db'}`
          : 'sqlite';
      console.log(
        `Server đang chạy tại http://localhost:${PORT} (DB: ${dbInfo})`
      );
    });
  } catch (error) {
    console.error('Không thể khởi động server:', error.message);
    process.exit(1);
  }
}

startServer();
