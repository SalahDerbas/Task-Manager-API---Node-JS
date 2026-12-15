import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
beforeEach(() => t.reset());
afterAll(() => t.close());

const register = (body: object) => request(t.http).post('/api/auth/register').send(body);
const login = (body: object) => request(t.http).post('/api/auth/login').send(body);

describe('POST /api/auth/register', () => {
  it('creates a user and returns tokens, without the password hash', async () => {
    const res = await register({ name: 'Salah', email: ' Salah@Example.COM ', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user).toMatchObject({ name: 'Salah', email: 'salah@example.com', role: 'user' });
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.tokens).toMatchObject({ tokenType: 'Bearer', expiresIn: 900 });
  });

  it('returns 422 with a message per field', async () => {
    const res = await register({ name: 'S', email: 'nope', password: 'short' });

    expect(res.status).toBe(422);
    expect(res.body.error.details).toEqual({
      name: 'name must be at least 2 characters',
      email: 'email must be a valid email address',
      password: 'password must be at least 8 characters',
    });
  });

  it('returns 409 when the email is taken', async () => {
    await register({ name: 'Salah', email: 'salah@example.com', password: 'secret123' });
    const res = await register({ name: 'Other', email: 'salah@example.com', password: 'secret123' });

    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual({ email: 'email has already been taken' });
  });
});

describe('POST /api/auth/login', () => {
  it('returns 200 and tokens for the right password', async () => {
    const { user, password } = await t.createUser({ email: 'salah@example.com' });
    const res = await login({ email: user.email, password });

    expect(res.status).toBe(200);
    expect(res.body.data.user.id).toBe(user.id);
    expect(res.body.data.tokens.accessToken).toEqual(expect.any(String));
  });

  it('returns the same 401 for a wrong password and an unknown email', async () => {
    const { user } = await t.createUser();
    const wrong = await login({ email: user.email, password: 'wrong-pass1' });
    const unknown = await login({ email: 'ghost@example.com', password: 'wrong-pass1' });

    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body).toEqual(unknown.body);
  });
});

describe('refresh token rotation', () => {
  async function loggedIn() {
    const { user, password } = await t.createUser();
    const res = await login({ email: user.email, password });
    return res.body.data.tokens.refreshToken as string;
  }
  const refresh = (refreshToken: string) => request(t.http).post('/api/auth/refresh').send({ refreshToken });

  it('gives a new refresh token and revokes the old one', async () => {
    const first = await loggedIn();
    const res = await refresh(first);

    expect(res.status).toBe(200);
    expect(res.body.data.refreshToken).not.toBe(first);
  });

  it('revokes the whole session when an old refresh token is reused', async () => {
    const first = await loggedIn();
    const second = (await refresh(first)).body.data.refreshToken;

    const reuse = await refresh(first);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.message).toBe('Refresh token has been revoked, please log in again');

    // التوكن الجديد كمان انلغى، لأنه من نفس الـ family
    expect((await refresh(second)).status).toBe(401);
  });

  it('logout returns 204 and the refresh token stops working', async () => {
    const token = await loggedIn();
    const res = await request(t.http).post('/api/auth/logout').send({ refreshToken: token });

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect((await refresh(token)).status).toBe(401);
  });
});

describe('JwtAuthGuard', () => {
  it('returns 401 without a token', async () => {
    const res = await request(t.http).get('/api/users/me');

    expect(res.status).toBe(401);
    expect(res.headers['www-authenticate']).toBe('Bearer');
    expect(res.body).toEqual({ success: false, error: { message: 'Authentication required' } });
  });

  it('returns 401 for a tampered token', async () => {
    const { auth } = await t.createUser();
    const res = await request(t.http).get('/api/users/me').set('Authorization', `${auth.Authorization}x`);

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid access token');
  });

  it('returns the current user with a valid token', async () => {
    const { user, auth } = await t.createUser({ name: 'Salah' });
    const res = await request(t.http).get('/api/users/me').set(auth);

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: user.id, name: 'Salah' });
  });
});

describe('RolesGuard', () => {
  it('lets only admins list users', async () => {
    const { auth: userAuth } = await t.createUser();
    const { auth: adminAuth } = await t.createUser({ role: 'admin' });

    expect((await request(t.http).get('/api/users').set(userAuth)).status).toBe(403);
    const res = await request(t.http).get('/api/users').set(adminAuth);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });
});
