import { z } from 'zod';
import { env } from '../config/env.ts';
import { loginSchema, refreshSchema, registerSchema } from '../modules/auth/auth.schemas.ts';
import { createCategorySchema, updateCategorySchema } from '../modules/categories/category.schemas.ts';
import { createTaskSchema, taskFiltersSchema, updateTaskSchema } from '../modules/tasks/task.schemas.ts';

// ≈ l5-swagger أو Scribe بـ Laravel
// الفكرة المهمة: الـ request bodies والـ query params مأخوذة من نفس الـ Zod schemas اللي بتعمل validation
// يعني إذا غيّرت قاعدة validation، التوثيق بيتغير لحاله، وما في شي بيصير قديم

type JsonSchema = Record<string, unknown>;

// Zod ← JSON Schema (OpenAPI 3.1 بيستخدم نفس صيغة JSON Schema)
function toSchema(schema: z.ZodType): JsonSchema {
  const { $schema: _ignored, ...json } = z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' });
  return json;
}

// الـ query string: كل حقل بالـ schema بيصير parameter
function queryParams(schema: z.ZodObject): JsonSchema[] {
  const json = toSchema(schema) as { properties: Record<string, JsonSchema>; required?: string[] };
  return Object.entries(json.properties).map(([name, property]) => ({
    name,
    in: 'query',
    required: json.required?.includes(name) ?? false,
    schema: property,
  }));
}

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const pathId = (name = 'id') => ({ name, in: 'path', required: true, schema: { type: 'integer', minimum: 1 } });

function jsonBody(schema: z.ZodType, example: unknown) {
  return { required: true, content: { 'application/json': { schema: toSchema(schema), example } } };
}

function fileBody(field: string, description: string) {
  return {
    required: true,
    content: {
      'multipart/form-data': {
        schema: {
          type: 'object',
          required: [field],
          properties: { [field]: { type: 'string', format: 'binary', description } },
        },
      },
    },
  };
}

// { success: true, data: ... } ← نفس الصيغة اللي بيرجّعها api-response.ts
function ok(description: string, data: JsonSchema, extra: Record<string, JsonSchema> = {}) {
  return {
    description,
    content: {
      'application/json': {
        schema: {
          type: 'object',
          required: ['success', 'data'],
          properties: { success: { const: true }, data, ...extra },
        },
      },
    },
  };
}

const errors = {
  400: {
    description: 'Bad request (invalid JSON, id or query string)',
    content: { 'application/json': { schema: ref('Error') } },
  },
  401: {
    description: 'Missing, invalid or expired access token',
    content: { 'application/json': { schema: ref('Error') } },
  },
  403: {
    description: 'Your role is not allowed to do this',
    content: { 'application/json': { schema: ref('Error') } },
  },
  404: {
    description: 'Not found (or it belongs to someone else)',
    content: { 'application/json': { schema: ref('Error') } },
  },
  409: { description: 'Conflict (duplicate value)', content: { 'application/json': { schema: ref('Error') } } },
  413: { description: 'File is too large', content: { 'application/json': { schema: ref('Error') } } },
  415: { description: 'File type is not allowed', content: { 'application/json': { schema: ref('Error') } } },
  422: {
    description: 'Validation failed: one message per field',
    content: { 'application/json': { schema: ref('Error') } },
  },
  429: { description: 'Too many requests', content: { 'application/json': { schema: ref('Error') } } },
  503: { description: 'Queue service is unavailable', content: { 'application/json': { schema: ref('Error') } } },
} as const;

const pick = (...codes: (keyof typeof errors)[]) => Object.fromEntries(codes.map((code) => [code, errors[code]]));
const noContent = { 204: { description: 'Done, no content' } };
const publicRoute = { security: [] };

const document = {
  openapi: '3.1.0',
  info: {
    title: 'Task Manager API',
    version: '0.7.0',
    description:
      'A production-style REST API built by a Laravel developer learning Node.js: Express 5, Prisma, PostgreSQL, Zod, JWT, Redis and BullMQ.\n\n' +
      '**How to try it:** call `POST /api/auth/login` (admin@example.com / Admin12345), copy `data.tokens.accessToken`, click **Authorize** and paste it.',
  },
  servers: [{ url: env.appUrl }],
  tags: [
    { name: 'Health' },
    { name: 'Auth', description: 'Register, login and JWT refresh token rotation' },
    { name: 'Users' },
    { name: 'Tasks', description: 'Only your own tasks (admins see all)' },
    { name: 'Attachments' },
    { name: 'Categories', description: 'Anyone can read, only admins can change. Cached in Redis.' },
    { name: 'Admin', description: 'Background jobs (admin only)' },
  ],
  // كل الـ routes محمية افتراضياً، والعامة منحطلها security: []
  security: [{ bearerAuth: [] }],
  paths: {
    '/health': {
      get: {
        tags: ['Health'],
        summary: 'API, database and Redis status',
        ...publicRoute,
        responses: {
          200: { description: 'Database is up (status is "degraded" if only Redis is down)' },
          503: { description: 'Database is down' },
        },
      },
    },

    '/api/auth/register': {
      post: {
        tags: ['Auth'],
        summary: 'Create an account (also queues a welcome email)',
        ...publicRoute,
        requestBody: jsonBody(registerSchema, { name: 'Salah', email: 'salah@example.com', password: 'Passw0rd1' }),
        responses: { 201: ok('Account created', ref('AuthResult')), ...pick(409, 422, 429) },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['Auth'],
        summary: 'Log in',
        ...publicRoute,
        requestBody: jsonBody(loginSchema, { email: 'admin@example.com', password: 'Admin12345' }),
        responses: { 200: ok('Logged in', ref('AuthResult')), ...pick(401, 422, 429) },
      },
    },
    '/api/auth/refresh': {
      post: {
        tags: ['Auth'],
        summary: 'Swap a refresh token for a new pair (the old one is revoked)',
        description: 'Using a refresh token twice revokes the whole session (reuse detection).',
        ...publicRoute,
        requestBody: jsonBody(refreshSchema, { refreshToken: 'paste-your-refresh-token-here' }),
        responses: { 200: ok('New tokens', ref('Tokens')), ...pick(401, 422, 429) },
      },
    },
    '/api/auth/logout': {
      post: {
        tags: ['Auth'],
        summary: 'Revoke the session',
        ...publicRoute,
        requestBody: jsonBody(refreshSchema, { refreshToken: 'paste-your-refresh-token-here' }),
        responses: { ...noContent, ...pick(422) },
      },
    },

    '/api/users/me': {
      get: {
        tags: ['Users'],
        summary: 'Current user',
        responses: { 200: ok('Your profile', ref('User')), ...pick(401) },
      },
    },
    '/api/users/me/avatar': {
      put: {
        tags: ['Users'],
        summary: 'Upload or replace your avatar',
        requestBody: fileBody('avatar', 'jpg, png or webp, max 2 MB'),
        responses: { 200: ok('Avatar updated', ref('User')), ...pick(400, 401, 413, 415, 422) },
      },
      delete: { tags: ['Users'], summary: 'Remove your avatar', responses: { ...noContent, ...pick(401) } },
    },
    '/api/users': {
      get: {
        tags: ['Users'],
        summary: 'All users with task counts (admin)',
        responses: { 200: ok('Users', { type: 'array', items: ref('User') }), ...pick(401, 403) },
      },
    },

    '/api/tasks': {
      get: {
        tags: ['Tasks'],
        summary: 'List your tasks: paginated, searchable and sortable',
        parameters: queryParams(taskFiltersSchema),
        responses: {
          200: ok('A page of tasks', { type: 'array', items: ref('Task') }, { meta: ref('PaginationMeta') }),
          ...pick(400, 401),
        },
      },
      post: {
        tags: ['Tasks'],
        summary: 'Create a task',
        requestBody: jsonBody(createTaskSchema, {
          title: 'Write the Stage 7 tests',
          priority: 'high',
          dueDate: '2026-12-31T18:00:00Z',
          categoryIds: [1],
        }),
        responses: { 201: ok('Task created', ref('Task')), ...pick(401, 422) },
      },
    },
    '/api/tasks/{id}': {
      parameters: [pathId()],
      get: {
        tags: ['Tasks'],
        summary: 'Get a task',
        responses: { 200: ok('The task', ref('Task')), ...pick(400, 401, 404) },
      },
      patch: {
        tags: ['Tasks'],
        summary: 'Update a task (send only the fields to change)',
        description: '`categoryIds` replaces the whole list (≈ sync()). `null` clears `description` or `dueDate`.',
        requestBody: jsonBody(updateTaskSchema, { status: 'done' }),
        responses: { 200: ok('Task updated', ref('Task')), ...pick(400, 401, 404, 422) },
      },
      delete: {
        tags: ['Tasks'],
        summary: 'Delete a task and its attachment files',
        responses: { ...noContent, ...pick(400, 401, 404) },
      },
    },

    '/api/tasks/{taskId}/attachments': {
      parameters: [pathId('taskId')],
      get: {
        tags: ['Attachments'],
        summary: 'List attachments',
        responses: { 200: ok('Attachments', { type: 'array', items: ref('Attachment') }), ...pick(400, 401, 404) },
      },
      post: {
        tags: ['Attachments'],
        summary: 'Upload an attachment',
        requestBody: fileBody('file', 'pdf, jpg, png or webp, max 5 MB, 10 per task'),
        responses: { 201: ok('Uploaded', ref('Attachment')), ...pick(400, 401, 404, 413, 415, 422) },
      },
    },
    '/api/tasks/{taskId}/attachments/{attachmentId}/download': {
      parameters: [pathId('taskId'), pathId('attachmentId')],
      get: {
        tags: ['Attachments'],
        summary: 'Download with the original file name',
        responses: {
          200: {
            description: 'The file',
            content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } },
          },
          ...pick(400, 401, 404),
        },
      },
    },
    '/api/tasks/{taskId}/attachments/{attachmentId}': {
      parameters: [pathId('taskId'), pathId('attachmentId')],
      delete: {
        tags: ['Attachments'],
        summary: 'Delete an attachment',
        responses: { ...noContent, ...pick(400, 401, 404) },
      },
    },

    '/api/categories': {
      get: {
        tags: ['Categories'],
        summary: 'List categories with task counts',
        description: 'The `X-Cache` response header says `HIT` (from Redis) or `MISS` (from the database).',
        responses: { 200: ok('Categories', { type: 'array', items: ref('Category') }), ...pick(401) },
      },
      post: {
        tags: ['Categories'],
        summary: 'Create a category (admin)',
        requestBody: jsonBody(createCategorySchema, { name: 'Urgent', color: '#ef4444' }),
        responses: { 201: ok('Category created', ref('Category')), ...pick(401, 403, 409, 422) },
      },
    },
    '/api/categories/{id}': {
      parameters: [pathId()],
      get: {
        tags: ['Categories'],
        summary: 'Get a category',
        responses: { 200: ok('The category', ref('Category')), ...pick(400, 401, 404) },
      },
      patch: {
        tags: ['Categories'],
        summary: 'Update a category (admin)',
        requestBody: jsonBody(updateCategorySchema, { color: '#8b5cf6' }),
        responses: { 200: ok('Category updated', ref('Category')), ...pick(400, 401, 403, 404, 409, 422) },
      },
      delete: {
        tags: ['Categories'],
        summary: 'Delete a category (admin). Its tasks stay.',
        responses: { ...noContent, ...pick(400, 401, 403, 404) },
      },
    },

    '/api/admin/queues': {
      get: {
        tags: ['Admin'],
        summary: 'Job counts per queue and the scheduled jobs',
        responses: { 200: ok('Queue stats', ref('QueueStats')), ...pick(401, 403, 503) },
      },
    },
    '/api/admin/reminders/run': {
      post: {
        tags: ['Admin'],
        summary: 'Run the due-soon reminder scan now',
        responses: {
          202: ok('Accepted: the job runs in the background', {
            type: 'object',
            properties: { jobId: { type: 'string' }, queue: { type: 'string' } },
          }),
          ...pick(401, 403, 503),
        },
      },
    },
  },
  components: {
    securitySchemes: {
      bearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'The accessToken from login or register',
      },
    },
    schemas: {
      Error: {
        type: 'object',
        required: ['success', 'error'],
        properties: {
          success: { const: false },
          error: {
            type: 'object',
            required: ['message'],
            properties: {
              message: { type: 'string', example: 'Validation failed' },
              details: {
                type: 'object',
                additionalProperties: { type: 'string' },
                example: { title: 'title is required' },
              },
            },
          },
        },
      },
      User: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          email: { type: 'string', format: 'email' },
          role: { type: 'string', enum: ['admin', 'user'] },
          avatarUrl: { type: ['string', 'null'], format: 'uri' },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Tokens: {
        type: 'object',
        properties: {
          tokenType: { const: 'Bearer' },
          accessToken: { type: 'string', description: 'JWT, valid for 15 minutes' },
          expiresIn: { type: 'integer', description: 'Seconds', example: 900 },
          refreshToken: { type: 'string', description: 'Valid for 30 days, single use' },
        },
      },
      AuthResult: { type: 'object', properties: { user: ref('User'), tokens: ref('Tokens') } },
      Category: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          name: { type: 'string' },
          color: { type: ['string', 'null'], example: '#3b82f6' },
          _count: { type: 'object', properties: { tasks: { type: 'integer' } } },
        },
      },
      Task: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          title: { type: 'string' },
          description: { type: ['string', 'null'] },
          status: { type: 'string', enum: ['todo', 'in_progress', 'done'] },
          priority: { type: 'string', enum: ['low', 'medium', 'high'] },
          dueDate: { type: ['string', 'null'], format: 'date-time' },
          reminderSentAt: { type: ['string', 'null'], format: 'date-time' },
          user: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } },
          categories: {
            type: 'array',
            items: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' } } },
          },
          _count: { type: 'object', properties: { attachments: { type: 'integer' } } },
          createdAt: { type: 'string', format: 'date-time' },
          updatedAt: { type: 'string', format: 'date-time' },
        },
      },
      Attachment: {
        type: 'object',
        properties: {
          id: { type: 'integer' },
          taskId: { type: 'integer' },
          originalName: { type: 'string', example: 'report.pdf' },
          mimeType: { type: 'string', example: 'application/pdf' },
          size: { type: 'integer', description: 'Bytes' },
          createdAt: { type: 'string', format: 'date-time' },
        },
      },
      PaginationMeta: {
        type: 'object',
        properties: {
          page: { type: 'integer', example: 1 },
          perPage: { type: 'integer', example: 15 },
          total: { type: 'integer', example: 22 },
          totalPages: { type: 'integer', example: 2 },
        },
      },
      QueueStats: {
        type: 'object',
        properties: {
          queues: {
            type: 'object',
            additionalProperties: { type: 'object', additionalProperties: { type: 'integer' } },
          },
          schedules: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                pattern: { type: 'string' },
                nextRunAt: { type: ['string', 'null'] },
              },
            },
          },
        },
      },
    },
  },
} as const;

// operationId = اسم لكل endpoint (مثلاً getApiTasksById)، بيستخدموه أدوات توليد الـ client للـ frontend
// منولّده من الـ method والـ path بدل ما نكتبه بإيدنا 25 مرة
function operationIdFor(method: string, path: string): string {
  const words = path
    .split('/')
    .filter(Boolean)
    .map((part) => (part.startsWith('{') ? `by-${part.slice(1, -1)}` : part))
    .join('-')
    .split(/[-_]/);
  return method + words.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join('');
}

const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

export const openApiDocument = {
  ...document,
  paths: Object.fromEntries(
    Object.entries(document.paths).map(([path, item]) => [
      path,
      Object.fromEntries(
        Object.entries(item).map(([key, value]) =>
          METHODS.includes(key) ? [key, { operationId: operationIdFor(key, path), ...value }] : [key, value],
        ),
      ),
    ]),
  ),
};
