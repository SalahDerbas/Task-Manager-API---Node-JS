import { beforeEach, describe, expect, it } from 'vitest';
import { remindersQueue } from '../../src/queues/reminders.queue.ts';
import { resetDatabase } from '../helpers/database.ts';
import { createUser } from '../helpers/factories.ts';
import { api, bearer } from '../helpers/http.ts';

// هون منستخدم Redis الحقيقي (قاعدة رقم 1) بدون أي mock، مشان نتأكد إنه الـ queues شغالة فعلاً
describe('admin: background jobs', () => {
  beforeEach(resetDatabase);

  it('shows queue stats to admins only', async () => {
    const admin = await createUser({ role: 'admin' });
    const user = await createUser();

    const res = await api.get('/api/admin/queues').set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data.queues).sort()).toEqual(['mail', 'maintenance', 'reminders']);

    expect((await api.get('/api/admin/queues').set(bearer(user.token))).status).toBe(403);
  });

  it('puts a reminder scan job on the queue and answers 202 right away', async () => {
    const { token } = await createUser({ role: 'admin' });

    const res = await api.post('/api/admin/reminders/run').set(bearer(token));

    expect(res.status).toBe(202);
    const job = await remindersQueue.getJob(res.body.data.jobId);
    expect(job?.name).toBe('scan');
  });
});
