import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../helpers/database.ts';
import { createCategory, createUser } from '../helpers/factories.ts';
import { api, bearer } from '../helpers/http.ts';

describe('categories', () => {
  beforeEach(resetDatabase);

  it('lets anyone logged in read, but only admins change', async () => {
    const { token } = await createUser();
    expect((await api.get('/api/categories').set(bearer(token))).status).toBe(200);
    expect((await api.post('/api/categories').set(bearer(token)).send({ name: 'Nope' })).status).toBe(403);
  });

  it('returns 409 for a duplicate name', async () => {
    const { token } = await createUser({ role: 'admin' });
    await createCategory({ name: 'Work' });
    const res = await api.post('/api/categories').set(bearer(token)).send({ name: 'Work' });
    expect(res.status).toBe(409);
    expect(res.body.error.details).toHaveProperty('name');
  });

  describe('Redis cache', () => {
    it('serves the second request from the cache', async () => {
      const { token } = await createUser();
      await createCategory();

      const first = await api.get('/api/categories').set(bearer(token));
      const second = await api.get('/api/categories').set(bearer(token));

      expect(first.headers['x-cache']).toBe('MISS');
      expect(second.headers['x-cache']).toBe('HIT');
      expect(second.body).toEqual(first.body);
    });

    it('clears the cache when a category changes, so nobody sees stale data', async () => {
      const admin = await createUser({ role: 'admin' });
      const category = await createCategory({ color: '#000000' });
      await api.get('/api/categories').set(bearer(admin.token)); // يعبّي الـ cache

      await api.patch(`/api/categories/${category.id}`).set(bearer(admin.token)).send({ color: '#ffffff' });
      const res = await api.get('/api/categories').set(bearer(admin.token));

      expect(res.headers['x-cache']).toBe('MISS');
      expect(res.body.data[0].color).toBe('#ffffff');
    });

    it('updates the task count when a task is added', async () => {
      const { token } = await createUser();
      const category = await createCategory();
      await api.get('/api/categories').set(bearer(token));

      await api
        .post('/api/tasks')
        .set(bearer(token))
        .send({ title: 'New task', categoryIds: [category.id] });
      const res = await api.get('/api/categories').set(bearer(token));

      expect(res.body.data[0]._count.tasks).toBe(1);
    });
  });
});
