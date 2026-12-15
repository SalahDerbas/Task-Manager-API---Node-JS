import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(() => t.reset());
afterAll(() => t.close());

const createTask = (auth: Record<string, string>, body: object) => request(t.http).post('/api/tasks').set(auth).send(body);

describe('POST /api/tasks', () => {
  it('creates a task with categories', async () => {
    const { auth } = await t.createUser();
    const category = await t.prisma.category.create({ data: { name: 'Work' } });

    const res = await createTask(auth, {
      title: 'Write report',
      priority: 'high',
      dueDate: '2026-12-31T18:00:00Z',
      categoryIds: [category.id],
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Write report',
      status: 'todo',
      priority: 'high',
      dueDate: '2026-12-31T18:00:00.000Z',
      categories: [{ id: category.id, name: 'Work' }],
    });
  });

  it('returns 422 for bad input and for categories that do not exist', async () => {
    const { auth } = await t.createUser();

    const bad = await createTask(auth, { title: 'x', status: 'later' });
    expect(bad.status).toBe(422);
    expect(Object.keys(bad.body.error.details)).toEqual(['title', 'status']);

    const missing = await createTask(auth, { title: 'Valid title', categoryIds: [999] });
    expect(missing.status).toBe(422);
    expect(missing.body.error.details).toEqual({ categoryIds: 'Categories not found: 999' });
  });
});

describe('GET /api/tasks', () => {
  it('paginates, filters, searches and sorts', async () => {
    const { auth } = await t.createUser();
    for (const [title, priority] of [
      ['Write report', 'high'],
      ['Read report', 'low'],
      ['Call bank', 'high'],
    ] as const) {
      await createTask(auth, { title, priority });
    }

    const res = await request(t.http).get('/api/tasks?q=report&sort=title&perPage=1&page=2').set(auth);
    expect(res.status).toBe(200);
    expect(res.body.meta).toEqual({ page: 2, perPage: 1, total: 2, totalPages: 2 });
    expect(res.body.data.map((task: { title: string }) => task.title)).toEqual(['Write report']);

    const high = await request(t.http).get('/api/tasks?priority=high').set(auth);
    expect(high.body.meta.total).toBe(2);
  });

  it('returns 400 for a bad query string', async () => {
    const { auth } = await t.createUser();
    const res = await request(t.http).get('/api/tasks?perPage=500&sort=nope').set(auth);

    expect(res.status).toBe(400);
    expect(Object.keys(res.body.error.details).sort()).toEqual(['perPage', 'sort']);
  });

  it('shows users only their own tasks, and admins everything', async () => {
    const owner = await t.createUser();
    const other = await t.createUser();
    const admin = await t.createUser({ role: 'admin' });
    await createTask(owner.auth, { title: 'Owner task' });
    await createTask(other.auth, { title: 'Other task' });

    expect((await request(t.http).get('/api/tasks').set(owner.auth)).body.meta.total).toBe(1);
    expect((await request(t.http).get('/api/tasks').set(admin.auth)).body.meta.total).toBe(2);
  });
});

describe('GET/PATCH/DELETE /api/tasks/:id', () => {
  it('returns 404 (not 403) for someone else’s task', async () => {
    const owner = await t.createUser();
    const other = await t.createUser();
    const task = (await createTask(owner.auth, { title: 'Private task' })).body.data;

    const res = await request(t.http).get(`/api/tasks/${task.id}`).set(other.auth);
    expect(res.status).toBe(404);
    expect(res.body.error.message).toBe('Task not found');
  });

  it('returns 400 for an id that is not a number', async () => {
    const { auth } = await t.createUser();
    const res = await request(t.http).get('/api/tasks/abc').set(auth);

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual({ id: 'id must be a number' });
  });

  it('updates fields, replaces categories and resets the reminder when the due date changes', async () => {
    const { auth } = await t.createUser();
    const [work, home] = await Promise.all([
      t.prisma.category.create({ data: { name: 'Work' } }),
      t.prisma.category.create({ data: { name: 'Home' } }),
    ]);
    const task = (
      await createTask(auth, { title: 'Plan trip', dueDate: '2026-12-20T10:00:00Z', categoryIds: [work.id] })
    ).body.data;
    await t.prisma.task.update({ where: { id: task.id }, data: { reminderSentAt: new Date() } });

    const res = await request(t.http)
      .patch(`/api/tasks/${task.id}`)
      .set(auth)
      .send({ status: 'done', dueDate: '2026-12-22T10:00:00Z', categoryIds: [home.id] });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'done', reminderSentAt: null, categories: [{ name: 'Home' }] });
  });

  it('rejects an empty update', async () => {
    const { auth } = await t.createUser();
    const task = (await createTask(auth, { title: 'Plan trip' })).body.data;
    const res = await request(t.http).patch(`/api/tasks/${task.id}`).set(auth).send({});

    expect(res.status).toBe(422);
    expect(res.body.error.details).toEqual({ body: 'Provide at least one field to update' });
  });

  it('deletes with 204', async () => {
    const { auth } = await t.createUser();
    const task = (await createTask(auth, { title: 'Plan trip' })).body.data;

    expect((await request(t.http).delete(`/api/tasks/${task.id}`).set(auth)).status).toBe(204);
    expect((await request(t.http).get(`/api/tasks/${task.id}`).set(auth)).status).toBe(404);
  });
});
