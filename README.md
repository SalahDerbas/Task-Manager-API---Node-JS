# Task Manager API

A production-style REST API built with **Node.js + TypeScript**, written by a Laravel developer learning Node.js in public.

Every step of this repo maps a Node.js concept to its Laravel equivalent: routing, middleware, validation, auth, queues and testing. The project is built in stages, and each stage is one or more commits.

## Why this project

I build backends with Laravel every day. This repo is how I learn Node.js properly: one real project, built step by step, from a raw `node:http` server to Express, and finally a rebuild in NestJS to compare the two.

## Roadmap

- [x] **Stage 1:** Node.js fundamentals and a raw `node:http` server (no framework)
- [x] **Stage 2:** Express: routing, middleware, controllers, project structure
- [x] **Stage 3:** PostgreSQL + Prisma: schema, migrations, relations, seeding, transactions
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
| Database | PostgreSQL 17 + Prisma 7 (driver adapter `@prisma/adapter-pg`) |

## Getting started

You need Node.js 24.12+ and PostgreSQL. The easiest way to run PostgreSQL is Docker:

```bash
npm install                      # also generates the Prisma client
cp .env.example .env
docker compose up -d             # PostgreSQL on localhost:5432
npm run db:migrate               # create the tables (≈ php artisan migrate)
npm run db:seed                  # sample categories and tasks (≈ php artisan db:seed)
npm run dev
```

Already have PostgreSQL installed? Skip `docker compose` and set `DATABASE_URL` in `.env`.

The server runs on `http://localhost:3000`.

| Script | What it does | Laravel equivalent |
| --- | --- | --- |
| `npm run dev` | Start with auto-restart on file changes | `php artisan serve` |
| `npm run debug` | Same as dev, with the inspector open for VS Code breakpoints | Xdebug |
| `npm run typecheck` | Type-check without running | PHPStan |
| `npm run build` / `npm start` | Compile to `dist/` and run it like production | |
| `npm run db:migrate` | Create a migration from schema changes and apply it | `make:migration` + `migrate` |
| `npm run db:deploy` | Apply pending migrations (production / CI) | `migrate --force` |
| `npm run db:seed` | Run `prisma/seed.ts` | `db:seed` |
| `npm run db:reset` | Drop everything, re-run migrations and seed | `migrate:fresh --seed` |
| `npm run db:studio` | Browse the data in the browser | TablePlus / Tinker |

## API (Stage 3)

| Method | Path | Description | Success |
| --- | --- | --- | --- |
| GET | `/health` | API and database health | 200 |
| GET | `/api/tasks` | List tasks. Filters: `status`, `priority`, `categoryId` | 200 |
| POST | `/api/tasks` | Create a task (`title`, `description`, `status`, `priority`, `dueDate`, `categoryIds`) | 201 |
| GET | `/api/tasks/:id` | Get one task with its categories | 200 |
| PATCH | `/api/tasks/:id` | Update any field. `categoryIds` replaces the list (≈ `sync()`) | 200 |
| DELETE | `/api/tasks/:id` | Delete a task | 204 |
| GET | `/api/categories` | List categories with task counts | 200 |
| POST | `/api/categories` | Create a category (`name` unique, `color` hex) | 201 |
| GET | `/api/categories/:id` | Get one category | 200 |
| PATCH | `/api/categories/:id` | Update `name` and/or `color` | 200 |
| DELETE | `/api/categories/:id` | Delete a category (its tasks stay) | 204 |

Every response uses the same shape:

```json
{ "success": true, "data": { "id": 1, "title": "Ship Stage 3", "status": "todo", "categories": [{ "id": 2, "name": "Learning" }] } }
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

A Postman collection with 25 requests and automatic tests is in [`postman/`](postman/task-manager.postman_collection.json).

## Project structure

Feature-based modules with clear layers: **routes → controller → service → repository**.

```
prisma/
├── schema.prisma              # Models, relations and enums (≈ migrations + Eloquent models)
├── migrations/                # Generated SQL migrations, committed to git
└── seed.ts                    # Sample data (≈ DatabaseSeeder)
prisma.config.ts               # Prisma CLI config: schema path, migrations, seed, DATABASE_URL
docker-compose.yml             # PostgreSQL for local development
src/
├── server.ts                  # Entry point: listen + graceful shutdown (closes DB connections)
├── app.ts                     # Builds the Express app: middlewares, routes, error handler
├── routes.ts                  # Mounts every module under /api (≈ routes/api.php)
├── config/env.ts              # Reads and validates environment variables
├── lib/prisma.ts              # One shared PrismaClient (connection pool)
├── generated/prisma/          # Generated Prisma client (git-ignored, created by npm install)
├── middlewares/
│   ├── request-logger.ts
│   ├── not-found.ts
│   └── error-handler.ts       # AppError + Prisma errors (P2002 → 409, P2025 → 404)
├── shared/
│   ├── errors/app-error.ts
│   ├── http/api-response.ts
│   └── validation/helpers.ts
└── modules/
    ├── tasks/                 # routes → controller → service → repository
    └── categories/            # same layers
```

## What I learned in Stage 3: Prisma vs Eloquent

| Laravel / Eloquent | Prisma |
| --- | --- |
| Migrations written by hand + Model classes | One `schema.prisma`; migrations are generated from it |
| `php artisan migrate` | `npx prisma migrate dev` |
| `$table->enum('status', [...])` | `enum TaskStatus { ... }` (a real PostgreSQL enum) |
| `belongsToMany(Category::class)` + pivot migration | `categories Category[]`; Prisma creates the join table |
| `Task::with('categories')->get()` | `prisma.task.findMany({ include: { categories: true } })` |
| `whereHas('categories', ...)` | `where: { categories: { some: { id } } }` |
| `$task->categories()->sync($ids)` | `categories: { set: ids.map((id) => ({ id })) }` |
| `withCount('tasks')` | `include: { _count: { select: { tasks: true } } }` |
| `DB::transaction(fn () => ...)` | `prisma.$transaction(async (tx) => ...)` |
| `findOrFail()` / `ModelNotFoundException` | `findUnique()` + throw, or error `P2025` on update/delete |
| `QueryException` for duplicates | Error `P2002`, mapped to 409 Conflict |
| Models are classes with methods | Results are plain typed objects; logic lives in services |

Moving from the in-memory `Map` to PostgreSQL only changed the repository files. Controllers and services stayed almost the same, which is exactly why the layers exist.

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
