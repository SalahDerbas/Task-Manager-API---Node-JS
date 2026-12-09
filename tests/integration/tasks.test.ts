import { beforeEach, describe, expect, it } from 'vitest';
import { resetDatabase } from '../helpers/database.ts';
import { createCategory, createTask, createUser } from '../helpers/factories.ts';
import { api, bearer } from '../helpers/http.ts';

describe('tasks', () => {
  beforeEach(resetDatabase);

  describe('ownership', () => {
    it('lists only my tasks', async () => {
      const me = await createUser();
      const other = await createUser();
      await createTask(me.user.id, { title: 'Mine' });
      await createTask(other.user.id, { title: 'Not mine' });

      const res = await api.get('/api/tasks').set(bearer(me.token));

      expect(res.status).toBe(200);
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual(['Mine']);
    });

    // 404 مش 403: ما منكشف إنه المهمة موجودة أصلاً
    it("returns 404 for someone else's task, for reading, updating and deleting", async () => {
      const me = await createUser();
      const other = await createUser();
      const task = await createTask(other.user.id);

      expect((await api.get(`/api/tasks/${task.id}`).set(bearer(me.token))).status).toBe(404);
      expect((await api.patch(`/api/tasks/${task.id}`).set(bearer(me.token)).send({ title: 'Hacked' })).status).toBe(
        404,
      );
      expect((await api.delete(`/api/tasks/${task.id}`).set(bearer(me.token))).status).toBe(404);
    });

    it('lets an admin see every task', async () => {
      const admin = await createUser({ role: 'admin' });
      const user = await createUser();
      await createTask(user.user.id);
      await createTask(admin.user.id);

      const res = await api.get('/api/tasks').set(bearer(admin.token));
      expect(res.body.meta.total).toBe(2);
    });

    it('ignores a userId sent in the body (mass assignment)', async () => {
      const me = await createUser();
      const other = await createUser();
      const res = await api.post('/api/tasks').set(bearer(me.token)).send({ title: 'Sneaky', userId: other.user.id });

      expect(res.status).toBe(201);
      expect(res.body.data.user.id).toBe(me.user.id);
    });
  });

  describe('create and update', () => {
    it('creates a task with categories', async () => {
      const { token } = await createUser();
      const category = await createCategory({ name: 'Work' });

      const res = await api
        .post('/api/tasks')
        .set(bearer(token))
        .send({
          title: '  Write tests  ',
          priority: 'high',
          dueDate: '2026-12-31T18:00:00Z',
          categoryIds: [category.id],
        });

      expect(res.status).toBe(201);
      expect(res.body.data).toMatchObject({ title: 'Write tests', priority: 'high', status: 'todo' });
      expect(res.body.data.categories).toEqual([expect.objectContaining({ name: 'Work' })]);
    });

    it('returns 422 for categories that do not exist', async () => {
      const { token } = await createUser();
      const res = await api
        .post('/api/tasks')
        .set(bearer(token))
        .send({ title: 'Bad', categoryIds: [999] });
      expect(res.status).toBe(422);
    });

    it('returns 422 with a message for each invalid field', async () => {
      const { token } = await createUser();
      const res = await api
        .post('/api/tasks')
        .set(bearer(token))
        .send({ title: 'ab', priority: 'urgent', dueDate: 'tomorrow' });
      expect(res.status).toBe(422);
      expect(Object.keys(res.body.error.details).sort()).toEqual(['dueDate', 'priority', 'title']);
    });

    it('clears the reminder when the due date changes, so a new one can be sent', async () => {
      const { user, token } = await createUser();
      const task = await createTask(user.id, { dueDate: new Date('2026-12-20T10:00:00Z') });
      const { prisma } = await import('../../src/lib/prisma.ts');
      await prisma.task.update({ where: { id: task.id }, data: { reminderSentAt: new Date() } });

      const sameDate = await api.patch(`/api/tasks/${task.id}`).set(bearer(token)).send({ title: 'Renamed' });
      expect(sameDate.body.data.reminderSentAt).not.toBeNull();

      const newDate = await api
        .patch(`/api/tasks/${task.id}`)
        .set(bearer(token))
        .send({ dueDate: '2026-12-25T10:00:00Z' });
      expect(newDate.body.data.reminderSentAt).toBeNull();
    });
  });

  describe('pagination, search and sorting', () => {
    it('returns pages with meta', async () => {
      const { user, token } = await createUser();
      for (let i = 1; i <= 7; i++) await createTask(user.id, { title: `Task ${i}` });

      const res = await api.get('/api/tasks?perPage=3&page=3').set(bearer(token));

      expect(res.body.meta).toEqual({ page: 3, perPage: 3, total: 7, totalPages: 3 });
      expect(res.body.data).toHaveLength(1);
    });

    it('searches title and description, ignoring case', async () => {
      const { user, token } = await createUser();
      await createTask(user.id, { title: 'Quarterly REPORT' });
      await createTask(user.id, { title: 'Other', description: 'attach the report' });
      await createTask(user.id, { title: 'Unrelated' });

      const res = await api.get('/api/tasks?q=report').set(bearer(token));
      expect(res.body.meta.total).toBe(2);
    });

    it('sorts by priority by importance, not alphabetically', async () => {
      const { user, token } = await createUser();
      await createTask(user.id, { title: 'Low', priority: 'low' });
      await createTask(user.id, { title: 'High', priority: 'high' });
      await createTask(user.id, { title: 'Medium', priority: 'medium' });

      const res = await api.get('/api/tasks?sort=-priority').set(bearer(token));
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual(['High', 'Medium', 'Low']);
    });

    it('puts tasks without a due date last', async () => {
      const { user, token } = await createUser();
      await createTask(user.id, { title: 'No date', dueDate: null });
      await createTask(user.id, { title: 'Later', dueDate: new Date('2027-01-02') });
      await createTask(user.id, { title: 'Sooner', dueDate: new Date('2027-01-01') });

      const res = await api.get('/api/tasks?sort=dueDate').set(bearer(token));
      expect(res.body.data.map((t: { title: string }) => t.title)).toEqual(['Sooner', 'Later', 'No date']);
    });

    it('rejects unknown sort fields and too many per page', async () => {
      const { token } = await createUser();
      const res = await api.get('/api/tasks?sort=password&perPage=500').set(bearer(token));
      expect(res.status).toBe(400);
      expect(Object.keys(res.body.error.details).sort()).toEqual(['perPage', 'sort']);
    });
  });
});
