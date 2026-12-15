import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createTestApp, type TestApp } from '../helpers/app.ts';

let t: TestApp;
beforeAll(async () => {
  t = await createTestApp();
});
afterAll(() => t.close());

describe('app-wide behaviour', () => {
  it('GET /health is public and not wrapped in { success, data }', async () => {
    const res = await request(t.http).get('/health');

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up' });
    expect(res.body.success).toBeUndefined();
  });

  it('sets security headers and hides Express', async () => {
    const res = await request(t.http).get('/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('turns broken JSON into a clean 400', async () => {
    const res = await request(t.http)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": "a@b.c",');

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: { message: 'Invalid JSON' } });
  });

  it('answers unknown routes with the same error shape', async () => {
    const { auth } = await t.createUser();
    const res = await request(t.http).get('/api/nope').set(auth);

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('serves the OpenAPI document built from the decorators', async () => {
    const res = await request(t.http).get('/docs/openapi.json');

    expect(res.status).toBe(200);
    expect(res.body.info.title).toBe('Task Manager API (NestJS)');
    expect(Object.keys(res.body.paths)).toEqual(expect.arrayContaining(['/api/tasks', '/api/tasks/{id}']));
    expect(res.body.paths['/api/tasks'].post.requestBody.content['application/json'].schema.required).toEqual([
      'title',
    ]);
  });

  it('limits login attempts (429 after 50 in development and tests)', async () => {
    const attempt = () => request(t.http).post('/api/auth/login').send({ email: 'ghost@example.com', password: 'x' });
    for (let i = 0; i < 50; i += 1) await attempt();

    const res = await attempt();
    expect(res.status).toBe(429);
    expect(res.body.error.message).toBe('Too many requests, please try again later');
  });
});
