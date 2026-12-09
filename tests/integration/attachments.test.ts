import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.ts';
import { resetDatabase } from '../helpers/database.ts';
import { createTask, createUser } from '../helpers/factories.ts';
import { api, bearer } from '../helpers/http.ts';

const fixture = (name: string) => path.join('postman', 'fixtures', name);
const filesOnDisk = async () => readdir(path.join(env.uploadsDir, 'attachments')).catch(() => []);

describe('attachments and avatars', () => {
  beforeEach(resetDatabase);

  it('uploads a PDF, lists it and downloads the same bytes', async () => {
    const { user, token } = await createUser();
    const task = await createTask(user.id);

    const upload = await api
      .post(`/api/tasks/${task.id}/attachments`)
      .set(bearer(token))
      .attach('file', fixture('document.pdf'));
    expect(upload.status).toBe(201);
    expect(upload.body.data).toMatchObject({ originalName: 'document.pdf', mimeType: 'application/pdf' });
    expect(upload.body.data).not.toHaveProperty('storedName');

    const list = await api.get(`/api/tasks/${task.id}/attachments`).set(bearer(token));
    expect(list.body.data).toHaveLength(1);

    const download = await api
      .get(`/api/tasks/${task.id}/attachments/${upload.body.data.id}/download`)
      .set(bearer(token))
      .buffer(true)
      .parse((res, done) => {
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(download.status).toBe(200);
    expect(download.headers['content-disposition']).toContain('attachment');
    expect(download.body.equals(await readFile(fixture('document.pdf')))).toBe(true);
  });

  // الملف اسمه .png بس هو نص: منكشفه من محتواه
  it('rejects a fake image with 415', async () => {
    const { user, token } = await createUser();
    const task = await createTask(user.id);
    const res = await api
      .post(`/api/tasks/${task.id}/attachments`)
      .set(bearer(token))
      .attach('file', fixture('fake-image.png'));
    expect(res.status).toBe(415);
    expect(await filesOnDisk()).toHaveLength(0);
  });

  it("does not let me upload to someone else's task", async () => {
    const me = await createUser();
    const other = await createUser();
    const task = await createTask(other.user.id);
    const res = await api
      .post(`/api/tasks/${task.id}/attachments`)
      .set(bearer(me.token))
      .attach('file', fixture('document.pdf'));
    expect(res.status).toBe(404);
  });

  it('deletes the files from disk when the task is deleted', async () => {
    const { user, token } = await createUser();
    const task = await createTask(user.id);
    await api.post(`/api/tasks/${task.id}/attachments`).set(bearer(token)).attach('file', fixture('document.pdf'));
    await api.post(`/api/tasks/${task.id}/attachments`).set(bearer(token)).attach('file', fixture('avatar.png'));
    expect(await filesOnDisk()).toHaveLength(2);

    await api.delete(`/api/tasks/${task.id}`).set(bearer(token));

    expect(await filesOnDisk()).toHaveLength(0);
  });

  it('uploads an avatar that is publicly reachable, and replaces the old file', async () => {
    const { token } = await createUser();

    const first = await api.put('/api/users/me/avatar').set(bearer(token)).attach('avatar', fixture('avatar.png'));
    expect(first.status).toBe(200);
    const publicPath = new URL(first.body.data.avatarUrl).pathname;
    const image = await api.get(publicPath);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toBe('image/png');

    await api.put('/api/users/me/avatar').set(bearer(token)).attach('avatar', fixture('avatar.png'));
    expect((await api.get(publicPath)).status).toBe(404); // الصورة القديمة انمسحت
  });
});
