import { beforeEach, describe, expect, it, vi } from 'vitest';

// ≈ Queue::fake() بـ Laravel: ما منبعت إيميلات حقيقية، بس منتأكد إنه انحط job
// importOriginal = منخلّي باقي الملف حقيقي ومنزيّف دالة وحدة بس
vi.mock('../../src/queues/mail.queue.ts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../src/queues/mail.queue.ts')>()),
  queueWelcomeEmail: vi.fn().mockResolvedValue(undefined),
}));

const { queueWelcomeEmail } = await import('../../src/queues/mail.queue.ts');
const { prisma } = await import('../../src/lib/prisma.ts');
const { resetDatabase } = await import('../helpers/database.ts');
const { createUser, PASSWORD } = await import('../helpers/factories.ts');
const { api, bearer } = await import('../helpers/http.ts');

// Integration test = request حقيقي لكل الطبقات لحد قاعدة البيانات (≈ tests/Feature بـ Laravel)
describe('auth', () => {
  beforeEach(async () => {
    await resetDatabase();
    vi.clearAllMocks();
  });

  describe('POST /api/auth/register', () => {
    it('creates the user, returns tokens and queues a welcome email', async () => {
      const res = await api
        .post('/api/auth/register')
        .send({ name: 'Salah', email: '  Salah@Example.com ', password: PASSWORD });

      expect(res.status).toBe(201);
      expect(res.body.data.user).toMatchObject({ name: 'Salah', email: 'salah@example.com', role: 'user' });
      expect(res.body.data.tokens).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
      // ⚠️ الـ hash ما لازم يطلع بالجواب أبداً
      expect(JSON.stringify(res.body)).not.toContain('passwordHash');
      expect(queueWelcomeEmail).toHaveBeenCalledWith(res.body.data.user.id);
    });

    it('stores the password hashed, never as plain text', async () => {
      await api.post('/api/auth/register').send({ name: 'Salah', email: 'salah@example.com', password: PASSWORD });
      const user = await prisma.user.findUniqueOrThrow({ where: { email: 'salah@example.com' } });
      expect(user.passwordHash).not.toBe(PASSWORD);
      expect(user.passwordHash).toMatch(/^\$argon2id\$/);
    });

    it('returns 409 for an email that is already taken', async () => {
      await createUser({ email: 'taken@example.com' });
      const res = await api
        .post('/api/auth/register')
        .send({ name: 'Other', email: 'taken@example.com', password: PASSWORD });
      expect(res.status).toBe(409);
      expect(res.body.error.details).toHaveProperty('email');
    });

    it('returns 422 with one message per invalid field', async () => {
      const res = await api.post('/api/auth/register').send({ name: 'S', email: 'nope', password: 'short' });
      expect(res.status).toBe(422);
      expect(Object.keys(res.body.error.details).sort()).toEqual(['email', 'name', 'password']);
    });

    it('still registers the user if the queue is down', async () => {
      vi.mocked(queueWelcomeEmail).mockRejectedValueOnce(new Error('Redis is down'));
      const res = await api
        .post('/api/auth/register')
        .send({ name: 'Salah', email: 'a@example.com', password: PASSWORD });
      expect(res.status).toBe(201);
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with the right password', async () => {
      const { user } = await createUser({ email: 'me@example.com' });
      const res = await api.post('/api/auth/login').send({ email: 'me@example.com', password: PASSWORD });
      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe(user.id);
    });

    // ما لازم المهاجم يعرف إذا الإيميل مسجّل أو لأ (user enumeration)
    it('gives the same 401 for a wrong password and an unknown email', async () => {
      await createUser({ email: 'me@example.com' });
      const wrongPassword = await api.post('/api/auth/login').send({ email: 'me@example.com', password: 'Wrong1234' });
      const unknownEmail = await api.post('/api/auth/login').send({ email: 'ghost@example.com', password: PASSWORD });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(wrongPassword.body).toEqual(unknownEmail.body);
    });
  });

  describe('refresh token rotation', () => {
    async function login() {
      await createUser({ email: 'me@example.com' });
      const res = await api.post('/api/auth/login').send({ email: 'me@example.com', password: PASSWORD });
      return res.body.data.tokens as { accessToken: string; refreshToken: string };
    }

    it('gives a new pair and the new access token works', async () => {
      const first = await login();
      const res = await api.post('/api/auth/refresh').send({ refreshToken: first.refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.data.refreshToken).not.toBe(first.refreshToken);
      const me = await api.get('/api/users/me').set(bearer(res.body.data.accessToken));
      expect(me.status).toBe(200);
    });

    it('revokes the whole session when an old refresh token is reused', async () => {
      const first = await login();
      const second = (await api.post('/api/auth/refresh').send({ refreshToken: first.refreshToken })).body.data;

      // حدا سرق التوكن القديم وعم يستخدمه
      const reuse = await api.post('/api/auth/refresh').send({ refreshToken: first.refreshToken });
      expect(reuse.status).toBe(401);

      // ونتيجةً لهيك حتى التوكن الجديد صار ملغي
      const afterReuse = await api.post('/api/auth/refresh').send({ refreshToken: second.refreshToken });
      expect(afterReuse.status).toBe(401);
    });

    it('logout revokes the refresh token', async () => {
      const { refreshToken } = await login();
      expect((await api.post('/api/auth/logout').send({ refreshToken })).status).toBe(204);
      expect((await api.post('/api/auth/refresh').send({ refreshToken })).status).toBe(401);
    });
  });

  describe('protected routes', () => {
    it('returns 401 without a token', async () => {
      const res = await api.get('/api/users/me');
      expect(res.status).toBe(401);
      expect(res.headers['www-authenticate']).toContain('Bearer');
    });

    it('returns 401 with a fake token', async () => {
      expect((await api.get('/api/users/me').set(bearer('not.a.jwt'))).status).toBe(401);
    });

    it('returns 403 when a normal user calls an admin route', async () => {
      const { token } = await createUser();
      expect((await api.get('/api/users').set(bearer(token))).status).toBe(403);
    });

    it('lets an admin list users', async () => {
      const { token } = await createUser({ role: 'admin' });
      await createUser();
      const res = await api.get('/api/users').set(bearer(token));
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
    });
  });
});
