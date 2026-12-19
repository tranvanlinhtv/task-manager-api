const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');

process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_PATH = ':memory:';
process.env.JWT_SECRET = 'test_secret_key_for_unit_tests';
process.env.JWT_EXPIRES_IN = '1h';

const app = require('../src/app');
const { initDb, closeDb } = require('../src/config/db');

let server;
let baseUrl;
let tokenUserA;
let tokenUserB;
let createdTaskId;

describe('Task Manager REST API', () => {
  before(async () => {
    await initDb();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await closeDb();
  });

  it('GET /api/health returns 200 ok', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, 'ok');
  });

  it('POST /api/auth/register & login work properly', async () => {
    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nguyen Van A',
        email: 'a@example.com',
        password: 'password123',
      }),
    });
    assert.equal(regRes.status, 201);

    // Duplicate email should fail with 409
    const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Nguyen Van A',
        email: 'a@example.com',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'a@example.com',
        password: 'password123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.ok(loginBody.token);
    tokenUserA = loginBody.token;

    const meRes = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(meRes.status, 200);
    const meBody = await meRes.json();
    assert.equal(meBody.user.email, 'a@example.com');
  });

  it('GET /api/tasks rejects unauthenticated requests with 401', async () => {
    const res = await fetch(`${baseUrl}/api/tasks`);
    assert.equal(res.status, 401);
  });

  it('CRUD /api/tasks + filter + stats work for owner', async () => {
    // Create task 1
    const createRes1 = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({
        title: 'Hoàn thiện CV Backend',
        description: 'Gắn link GitHub dự án Task Manager',
        status: 'in_progress',
        priority: 'high',
        dueDate: '2026-12-20',
      }),
    });
    assert.equal(createRes1.status, 201);
    const created1 = await createRes1.json();
    createdTaskId = created1.data.id;

    // Create task 2
    const createRes2 = await fetch(`${baseUrl}/api/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({
        title: 'Ôn tập SQL JOIN và GROUP BY',
        status: 'pending',
        priority: 'medium',
      }),
    });
    assert.equal(createRes2.status, 201);

    // Filter by status
    const filterRes = await fetch(`${baseUrl}/api/tasks?status=in_progress`, {
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(filterRes.status, 200);
    const filterBody = await filterRes.json();
    assert.equal(filterBody.data.length, 1);
    assert.equal(filterBody.data[0].title, 'Hoàn thiện CV Backend');

    // Update task 1 to done
    const updateRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenUserA}`,
      },
      body: JSON.stringify({ status: 'done' }),
    });
    assert.equal(updateRes.status, 200);
    const updateBody = await updateRes.json();
    assert.equal(updateBody.data.status, 'done');

    // Stats endpoint
    const statsRes = await fetch(`${baseUrl}/api/tasks/stats`, {
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(statsRes.status, 200);
    const statsBody = await statsRes.json();
    assert.deepEqual(statsBody.stats, {
      pending: 1,
      in_progress: 0,
      done: 1,
      total: 2,
    });
  });

  it('Prevents User B from accessing or deleting User A tasks', async () => {
    await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fullName: 'Tran Thi B',
        email: 'b@example.com',
        password: 'password123',
      }),
    });
    const loginB = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'b@example.com',
        password: 'password123',
      }),
    });
    tokenUserB = (await loginB.json()).token;

    const getRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${tokenUserB}` },
    });
    assert.equal(getRes.status, 404);

    const delRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenUserB}` },
    });
    assert.equal(delRes.status, 404);
  });

  it('DELETE /api/tasks/:id deletes task for owner', async () => {
    const delRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(delRes.status, 200);

    const getRes = await fetch(`${baseUrl}/api/tasks/${createdTaskId}`, {
      headers: { Authorization: `Bearer ${tokenUserA}` },
    });
    assert.equal(getRes.status, 404);
  });
});
