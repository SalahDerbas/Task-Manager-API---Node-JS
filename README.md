# Task Manager API

A production-style REST API built with **Node.js + TypeScript**, written by a Laravel developer learning Node.js in public.

Every step of this repo maps a Node.js concept to its Laravel equivalent: routing, middleware, validation, auth, queues and testing. The project is built in stages, and each stage is one or more commits.

## Why this project

I build backends with Laravel every day. This repo is how I learn Node.js properly: one real project, built step by step, from a raw `node:http` server to Express, and finally a rebuild in NestJS to compare the two.

## Roadmap

- [x] **Stage 1:** Node.js fundamentals and a raw `node:http` server (no framework)
- [x] **Stage 2:** Express: routing, middleware, controllers, project structure
- [x] **Stage 3:** PostgreSQL + Prisma: schema, migrations, relations, seeding, transactions
- [x] **Stage 4:** Validation with Zod and centralized error handling
- [x] **Stage 5:** Auth and security: JWT (access + refresh), roles, helmet, CORS, rate limiting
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
| Validation | Zod 4 (request bodies, query strings, route params and environment variables) |
| Auth | JWT access tokens (`jose`) + rotating refresh tokens stored in PostgreSQL, Argon2id passwords (`@node-rs/argon2`) |
| Security | `helmet`, `cors`, `express-rate-limit`, role-based access (admin / user), per-user task ownership |

## Getting started

You need Node.js 24.12+ and PostgreSQL. The easiest way to run PostgreSQL is Docker:

```bash
npm install                      # also generates the Prisma client
cp .env.example .env
docker compose up -d             # PostgreSQL on localhost:5432
npm run db:migrate               # create the tables (≈ php artisan migrate)
npm run db:seed                  # demo users, categories and tasks (≈ php artisan db:seed)
npm run dev
```

Set `JWT_ACCESS_SECRET` in `.env` to a long random value (≈ `php artisan key:generate`):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Demo accounts created by the seed:

| Email | Password | Role |
| --- | --- | --- |
| `admin@example.com` | `Admin12345` | admin |
| `user@example.com` | `User12345` | user |

Already have PostgreSQL installed? Skip `docker compose` and set `DATABASE_URL` in `.env`.

The server runs on `http://localhost:3000`.

### Viewing the database (≈ phpMyAdmin)

| Tool | How to open | Notes |
| --- | --- | --- |
| Prisma Studio | `npm run db:studio` → http://localhost:5555 | Quickest. Browse and edit rows |
| pgAdmin | `docker compose --profile tools up -d` → http://localhost:5050 | Full admin UI. The server is pre-configured, password `taskmanager` |
| Any SQL client | Host `localhost`, port `5432`, user/password/db from `.env` | DBeaver, TablePlus, DataGrip... |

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

## API (Stage 5)

All `/api/*` routes except `/api/auth/*` need `Authorization: Bearer <accessToken>`.

| Method | Path | Who | Description | Success |
| --- | --- | --- | --- | --- |
| GET | `/health` | Anyone | API and database health | 200 |
| POST | `/api/auth/register` | Anyone | Create an account, returns user + tokens | 201 |
| POST | `/api/auth/login` | Anyone | Returns user + tokens | 200 |
| POST | `/api/auth/refresh` | Anyone with a refresh token | Rotates the refresh token, returns new tokens | 200 |
| POST | `/api/auth/logout` | Anyone with a refresh token | Revokes the session | 204 |
| GET | `/api/users/me` | Logged in | Current user | 200 |
| GET | `/api/users` | Admin | All users with task counts | 200 |
| GET | `/api/tasks` | Logged in | Your tasks (admins see all). Filters: `status`, `priority`, `categoryId` | 200 |
| POST | `/api/tasks` | Logged in | Create a task owned by you | 201 |
| GET | `/api/tasks/:id` | Owner or admin | Get one task | 200 |
| PATCH | `/api/tasks/:id` | Owner or admin | Update any field. `categoryIds` replaces the list (≈ `sync()`) | 200 |
| DELETE | `/api/tasks/:id` | Owner or admin | Delete a task | 204 |
| GET | `/api/categories` | Logged in | List categories with task counts | 200 |
| GET | `/api/categories/:id` | Logged in | Get one category | 200 |
| POST | `/api/categories` | Admin | Create a category | 201 |
| PATCH | `/api/categories/:id` | Admin | Update a category | 200 |
| DELETE | `/api/categories/:id` | Admin | Delete a category (its tasks stay) | 204 |

Someone else's task returns **404**, not 403, so the API doesn't reveal which ids exist.

Validation is done with Zod: unknown fields are dropped, strings are trimmed, and `dueDate` accepts any ISO 8601 date with a time zone. Invalid input returns every failing field at once.

Every response uses the same shape:

```json
{ "success": true, "data": { "id": 1, "title": "Ship Stage 3", "status": "todo", "categories": [{ "id": 2, "name": "Learning" }] } }
```

```json
{
  "success": false,
  "error": {
    "message": "Validation failed",
    "details": {
      "title": "title must be at least 3 characters",
      "dueDate": "dueDate must be an ISO date, e.g. 2026-12-31T18:00:00Z"
    }
  }
}
```

A Postman collection with 47 requests (it logs in as a new user, an admin and a second user, and tests ownership and roles) and automatic tests is in [`postman/`](postman/task-manager.postman_collection.json).

## Project structure

Feature-based modules with clear layers: **routes → controller → service → repository**.

```
prisma/
├── schema.prisma              # Models, relations and enums (≈ migrations + Eloquent models)
├── migrations/                # Generated SQL migrations, committed to git
└── seed.ts                    # Sample data (≈ DatabaseSeeder)
prisma.config.ts               # Prisma CLI config: schema path, migrations, seed, DATABASE_URL
docker-compose.yml             # PostgreSQL (+ pgAdmin with --profile tools)
docker/pgadmin/servers.json    # Pre-configured pgAdmin connection
src/
├── server.ts                  # Entry point: listen + graceful shutdown (closes DB connections)
├── app.ts                     # Builds the Express app: middlewares, routes, error handler
├── routes.ts                  # Mounts every module under /api (≈ routes/api.php)
├── config/env.ts              # Environment variables validated with Zod (fail fast)
├── lib/prisma.ts              # One shared PrismaClient (connection pool)
├── generated/prisma/          # Generated Prisma client (git-ignored, created by npm install)
├── middlewares/
│   ├── authenticate.ts        # Bearer JWT → req.user (≈ auth:sanctum)
│   ├── authorize.ts           # authorize('admin') (≈ can: / role middleware)
│   ├── rate-limit.ts          # Global + stricter auth limits (≈ throttle)
│   ├── request-logger.ts
│   ├── not-found.ts
│   └── error-handler.ts       # AppError, Zod, Prisma (P2002 → 409, P2025 → 404), body-parser (400/413)
├── shared/
│   ├── errors/app-error.ts
│   ├── http/api-response.ts
│   ├── security/password.ts   # Argon2id hash/verify (≈ Hash::make / Hash::check)
│   ├── security/tokens.ts     # Sign/verify JWTs, generate and hash refresh tokens
│   ├── types/express.d.ts     # Adds req.user to Express' Request type
│   └── validation/parse.ts    # parse(schema, data) ≈ $request->validate()
└── modules/
    ├── auth/                  # register, login, refresh (rotation + reuse detection), logout
    ├── users/                 # /me and admin user list
    ├── tasks/                 # routes → controller → service → repository, + task.schemas.ts (Zod)
    └── categories/            # same layers
```

## What I learned in Stage 5: Auth vs Sanctum

| Laravel | This project |
| --- | --- |
| Sanctum personal access token (one token, stored in the DB) | Short-lived JWT access token (15 min, not stored) + long-lived refresh token (30 days, hashed in the DB) |
| `middleware('auth:sanctum')` | `authenticate` middleware, mounted on route groups |
| `$request->user()` | `currentUser(req)` / `req.user` |
| `Hash::make()` / `Hash::check()` | `hashPassword()` / `verifyPassword()` with Argon2id (same PHC format as PHP's `PASSWORD_ARGON2ID`) |
| Policies (`TaskPolicy::view`) | Ownership check in `task.service.ts` |
| Gates / `can:` / role middleware | `authorize('admin')` |
| `$hidden = ['password']` | `publicUserSelect`: Prisma has no `$hidden`, so fields are picked explicitly |
| `throttle:60,1` | `express-rate-limit` (failed logins counted separately) |
| `config/cors.php` | `cors({ origin: env.corsOrigins })` |
| `APP_KEY` | `JWT_ACCESS_SECRET`, validated at startup |
| `AuthenticationException` / `AuthorizationException` | `AppError.unauthorized()` (401) / `AppError.forbidden()` (403) |

Security details worth knowing:

- **Refresh token rotation with reuse detection:** every refresh revokes the old token. If a revoked token is used again, the whole session is revoked.
- **No user enumeration:** a wrong email and a wrong password return the same message in about the same time.
- **Mass assignment is blocked by Zod:** sending `"userId": 1` in a task body is ignored; the owner always comes from the token.

## What I learned in Stage 4: Zod vs Form Requests

| Laravel | Zod |
| --- | --- |
| `StoreTaskRequest` with `rules()` | `createTaskSchema = z.object({...})` |
| `'title' => 'required\|string\|min:3\|max:200'` | `title: z.string().trim().min(3).max(200)` |
| `'status' => 'nullable\|in:todo,done'` | `status: z.enum(TaskStatus).optional()` (enum comes from Prisma) |
| `'sometimes'` on update | `.optional()` on every field |
| `$request->validate($rules)` | `parse(schema, req.body)` |
| `$request->validated()` drops unknown keys | `z.object()` strips unknown keys by default |
| `$errors->first('title')` | `details.title` in the 422 response |
| Types come from the Model | `z.output<typeof schema>` gives the TypeScript type for free |
| `config()` reads `.env` with defaults | `env.ts` validates `.env` with Zod and stops the server if it's wrong |

The manual validation files went from 191 lines to 96, and the input types are no longer written by hand, so they can't drift away from the rules.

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
