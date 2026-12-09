import { describe, expect, it } from 'vitest';
import { api } from '../helpers/http.ts';

describe('app', () => {
  it('reports health of the database and Redis', async () => {
    const res = await api.get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ok', database: 'up', redis: 'up' });
  });

  it('adds a request id to every response, and keeps one sent by the client', async () => {
    expect((await api.get('/health')).headers['x-request-id']).toMatch(/^[\w-]+$/);
    expect((await api.get('/health').set('X-Request-Id', 'trace-123')).headers['x-request-id']).toBe('trace-123');
  });

  it('returns JSON errors for unknown routes and broken JSON', async () => {
    expect((await api.get('/nope')).body).toEqual({ success: false, error: expect.any(Object) });
    const res = await api.post('/api/auth/login').set('Content-Type', 'application/json').send('{ "email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid JSON');
  });

  it('sends security headers (helmet)', async () => {
    const res = await api.get('/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('serves the OpenAPI document and the Swagger UI', async () => {
    const spec = await api.get('/docs/openapi.json');
    expect(spec.status).toBe(200);
    expect(spec.body.openapi).toBe('3.1.0');
    expect(Object.keys(spec.body.paths)).toContain('/api/tasks');
    expect((await api.get('/docs/')).text).toContain('swagger-ui');
  });
});
