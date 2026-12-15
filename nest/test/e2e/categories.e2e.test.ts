import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(() => t.reset());
afterAll(() => t.close());

describe('/api/categories', () => {
  it('lets any user read, and only admins write', async () => {
    const user = await t.createUser();
    const admin = await t.createUser({ role: 'admin' });

    const forbidden = await request(t.http).post('/api/categories').set(user.auth).send({ name: 'Work' });
    expect(forbidden.status).toBe(403);

    const created = await request(t.http)
      .post('/api/categories')
      .set(admin.auth)
      .send({ name: 'Work', color: '#3b82f6' });
    expect(created.status).toBe(201);

    const list = await request(t.http).get('/api/categories').set(user.auth);
    expect(list.status).toBe(200);
    expect(list.body.data).toEqual([expect.objectContaining({ name: 'Work', _count: { tasks: 0 } })]);
  });

  it('returns 409 for a duplicate name', async () => {
    const admin = await t.createUser({ role: 'admin' });
    await request(t.http).post('/api/categories').set(admin.auth).send({ name: 'Work' });
    const res = await request(t.http).post('/api/categories').set(admin.auth).send({ name: 'Work' });

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      message: 'Category already exists',
      details: { name: 'name has already been taken' },
    });
  });

  it('returns 404 when updating, showing or deleting a missing category', async () => {
    const admin = await t.createUser({ role: 'admin' });

    expect((await request(t.http).patch('/api/categories/999').set(admin.auth).send({ name: 'New' })).status).toBe(404);
    expect((await request(t.http).get('/api/categories/999').set(admin.auth)).status).toBe(404);
    expect((await request(t.http).delete('/api/categories/999').set(admin.auth)).status).toBe(404);
  });

  it('updates and deletes, and the task keeps existing', async () => {
    const admin = await t.createUser({ role: 'admin' });
    const category = (await request(t.http).post('/api/categories').set(admin.auth).send({ name: 'Work' })).body.data;
    const task = (
      await request(t.http)
        .post('/api/tasks')
        .set(admin.auth)
        .send({ title: 'Plan', categoryIds: [category.id] })
    ).body.data;

    const updated = await request(t.http)
      .patch(`/api/categories/${category.id}`)
      .set(admin.auth)
      .send({ color: '#ff0000' });
    expect(updated.body.data.color).toBe('#ff0000');

    const shown = await request(t.http).get(`/api/categories/${category.id}`).set(admin.auth);
    expect(shown.body.data._count.tasks).toBe(1);

    expect((await request(t.http).delete(`/api/categories/${category.id}`).set(admin.auth)).status).toBe(204);
    const after = await request(t.http).get(`/api/tasks/${task.id}`).set(admin.auth);
    expect(after.body.data.categories).toEqual([]);
  });
});
