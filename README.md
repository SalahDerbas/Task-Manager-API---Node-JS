# Task Manager API

A production-style REST API built with **Node.js + TypeScript**, written by a Laravel developer learning Node.js in public.

Every step of this repo maps a Node.js concept to its Laravel equivalent: routing, middleware, validation, auth, queues and testing. The project is built in stages, and each stage is one or more commits.

## Why this project

I build backends with Laravel every day. This repo is how I learn Node.js properly: one real project, built step by step, from a raw `node:http` server to Express, and finally a rebuild in NestJS to compare the two.

## Roadmap

- [x] **Stage 1:** Node.js fundamentals and a raw `node:http` server (no framework)
- [x] **Stage 2:** Express: routing, middleware, controllers, project structure
- [ ] **Stage 3:** PostgreSQL + Prisma: schema, migrations, relations, seeding, transactions
- [ ] **Stage 4:** Validation with Zod and centralized error handling
- [ ] **Stage 5:** Auth and security: JWT (access + refresh), roles, helmet, CORS, rate limiting
- [ ] **Stage 6:** File uploads, pagination, Redis cache, BullMQ queues, scheduled emails
- [ ] **Stage 7:** Tests (Vitest + Supertest), logging (Pino), Swagger docs, ESLint
- [ ] **Stage 8:** Docker, Docker Compose and GitHub Actions CI
- [ ] **Stage 9:** Rebuild in NestJS and compare

## Tech stack (current stage)

| | |
| --- | --- |
| Runtime | Node.js 24.12+ (runs `.ts` files natively with type stripping) |
| Language | TypeScript 7 |
| HTTP | Express 5 (Stage 1 used the raw `node:http` module) |
| Storage | In-memory `Map` (PostgreSQL arrives in Stage 3) |

## Getting started

```bash
npm install
cp .env.example .env
npm run dev
```

The server runs on `http://localhost:3000`.

| Script | What it does |
| --- | --- |
| `npm run dev` | Start with auto-restart on file changes |
| `npm run debug` | Same as dev, with the inspector open for VS Code breakpoints |
| `npm run typecheck` | Type-check without running |
| `npm run build` / `npm start` | Compile to `dist/` and run it like production |

## API (Stage 2)

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| GET | `/health` | Health check | 200 |
| GET | `/api/tasks` | List tasks, optional `?status=todo\|in_progress\|done` | 200 |
| POST | `/api/tasks` | Create a task (`title`, optional `status`) | 201 |
| GET | `/api/tasks/:id` | Get one task | 200 |
| PATCH | `/api/tasks/:id` | Update `title` and/or `status` | 200 |
| DELETE | `/api/tasks/:id` | Delete a task | 204 |

Every response uses the same shape:

```json
{ "success": true, "data": { "id": 1, "title": "Learn Express", "status": "todo" } }
```

```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": { "title": "title is required and must be at least 3 characters" }
  }
}
```

A Postman collection with 17 requests and automatic tests is in [`postman/`](postman/task-manager.postman_collection.json).

## Project structure

Feature-based modules with clear layers: **routes → controller → service → repository**.

```
src/
├── server.ts                  # Entry point: listen + graceful shutdown (≈ public/index.php)
├── app.ts                     # Builds the Express app: middlewares, routes, error handler (≈ bootstrap/app.php)
├── routes.ts                  # Mounts every module under /api (≈ routes/api.php)
├── config/env.ts              # Reads and validates environment variables
├── middlewares/
│   ├── request-logger.ts      # Logs method, URL, status and duration
│   ├── not-found.ts           # 404 for unknown routes
│   └── error-handler.ts       # Central error handler (≈ Exceptions/Handler.php)
├── shared/
│   ├── errors/app-error.ts    # AppError.notFound(), .unprocessable()... (≈ abort())
│   └── http/api-response.ts   # ok(), created(), noContent() helpers
└── modules/tasks/
    ├── task.routes.ts         # ≈ Route::apiResource('tasks', ...)
    ├── task.controller.ts     # HTTP only: read req, call service, send res
    ├── task.service.ts        # Business logic, knows nothing about HTTP
    ├── task.repository.ts     # Data access (in-memory now, Prisma in Stage 3)
    ├── task.validation.ts     # Manual validation (≈ Form Request, Zod in Stage 4)
    └── task.types.ts          # TypeScript types
playground/                    # Small experiments on the event loop, async/await and Promises
```

## What I learned in Stage 2: Express vs Laravel

| Laravel | Express |
| --- | --- |
| `Route::apiResource('tasks', TaskController::class)` | `router.get('/', ...)`, `router.post('/', ...)`... one line per route |
| `Route::prefix('api')` | `app.use('/api', apiRoutes)` |
| Middleware `handle($request, $next)` + `return $next($request)` | `(req, res, next) => { ...; next(); }` |
| Middleware order set in `bootstrap/app.php` | Order of `app.use()` calls, top to bottom |
| `$request->input('title')` | `req.body.title` (needs `express.json()` first) |
| `$request->query('status')` | `req.query.status` |
| Route parameter `{task}` | `:id` in the path, read with `req.params.id` |
| Exception handler | Error middleware with 4 arguments: `(err, req, res, next)` |
| `abort(404)` / `findOrFail()` | `throw AppError.notFound()`, caught by the error handler |
| 405 Method Not Allowed is automatic | Unmatched method falls through to the 404 handler |

Express 5 forwards errors thrown inside `async` handlers to the error handler automatically, so controllers need no `try/catch`.

## What I learned in Stage 1 (Laravel → Node.js)

| Laravel / PHP | Node.js |
| --- | --- |
| Every request starts from scratch (PHP-FPM) | One long-running process serves every request |
| Many workers, one request each | One thread + the event loop serves thousands |
| `$user = User::find(1)` blocks the worker | `await` pauses only the current function, not the server |
| An uncaught exception kills one request | An unhandled rejection can crash the whole server |
| Static state resets every request | Module-level variables are shared by all users |

The `playground/` folder has runnable experiments for each of these. For example, `npm run demo:deep -- 3` shows why this prints `1 4 3 2`:

```js
console.log(1);
setTimeout(() => console.log(2), 0);
Promise.resolve().then(() => console.log(3));
console.log(4);
```
