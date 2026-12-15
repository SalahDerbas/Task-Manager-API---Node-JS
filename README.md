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
- [x] **Stage 6, part 1:** Pagination, sorting, search and file uploads (avatars + task attachments)
- [x] **Stage 6, part 2:** Redis cache, BullMQ queues, welcome and reminder emails, scheduled jobs
- [x] **Stage 7:** Tests (Vitest + Supertest), structured logging (Pino), Swagger docs, lint and format (Biome)
- [x] **Stage 8:** Docker (multi-stage image), production compose, GitHub Actions CI, PM2, rate limiting in Redis, token cleanup job
- [x] **Stage 9:** The same API rebuilt in NestJS ([`nest/`](nest/)), with a side-by-side comparison

## Tech stack (current stage)

|            |                                                                                                                                    |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Runtime    | Node.js 24.12+ (runs `.ts` files natively with type stripping)                                                                     |
| Language   | TypeScript 7                                                                                                                       |
| HTTP       | Express 5 (Stage 1 used the raw `node:http` module)                                                                                |
| Database   | PostgreSQL 17 + Prisma 7 (driver adapter `@prisma/adapter-pg`)                                                                     |
| Validation | Zod 4 (request bodies, query strings, route params and environment variables)                                                      |
| Auth       | JWT access tokens (`jose`) + rotating refresh tokens stored in PostgreSQL, Argon2id passwords (`@node-rs/argon2`)                  |
| Security   | `helmet`, `cors`, `express-rate-limit`, role-based access (admin / user), per-user task ownership                                  |
| Uploads    | `multer` (multipart parsing, size limits) + `file-type` (checks the real file type from its bytes), stored on local disk           |
| Cache      | Redis via `ioredis`, with a `remember()` helper (≈ `Cache::remember`) that falls back to the database if Redis is down             |
| Queues     | BullMQ: a `mail` queue (retries with backoff) and a `reminders` queue with an hourly job scheduler, processed by a separate worker |
| Email      | `nodemailer` over SMTP. Mailpit catches every email in development                                                                 |
| Tests      | Vitest + Supertest: 68 unit and integration tests against a real test database, 80%+ coverage                                      |
| Logging    | Pino: JSON in production, one readable line in development, a request id on every log line, secrets redacted                       |
| Docs       | OpenAPI 3.1 generated from the same Zod schemas used for validation, served with Swagger UI at `/docs`                             |
| Lint       | Biome (lint + format in one tool)                                                                                                  |
| Deploy     | Multi-stage Dockerfile (API, worker and migrate images), `compose.prod.yml`, GitHub Actions CI pushing to ghcr.io, or PM2 on a VPS |

## Getting started

You need Node.js 24.12+, PostgreSQL and Redis. The easiest way to run them is Docker:

```bash
npm install                      # also generates the Prisma client
cp .env.example .env
docker compose up -d             # PostgreSQL :5432, Redis :6379, Mailpit :1025 / :8025
npm run db:migrate               # create the tables (≈ php artisan migrate)
npm run db:seed                  # demo users, categories and tasks (≈ php artisan db:seed)
npm run dev                      # the API (terminal 1)
npm run worker                   # queues + scheduler (terminal 2) ≈ queue:work + schedule:work
```

Open **http://localhost:8025** to see the emails the app sends (Mailpit catches them, nothing reaches a real inbox).

Open **http://localhost:3000/docs** for the interactive API docs (Swagger UI). Log in with `POST /api/auth/login`, click **Authorize** and paste the access token.

## Tests

```bash
docker compose up -d       # tests need PostgreSQL and Redis running
npm test                   # all tests (≈ php artisan test)
npm run test:watch         # re-run on every save
npm run test:coverage      # + coverage report in coverage/index.html
npm run lint               # Biome: lint + format check (≈ pint --test)
npm run lint:fix           # fix what can be fixed automatically (≈ pint)
```

- Tests use their own database, `task_manager_test`, created and migrated automatically (`.env.test`, ≈ `.env.testing`). Its name must end with `_test`, so the tests can never wipe your dev database.
- Every test starts from empty tables (≈ `RefreshDatabase`) and uses factories in `tests/helpers/factories.ts` (≈ model factories).
- Emails and queues are faked with `vi.mock()` where it matters (≈ `Mail::fake()` and `Queue::fake()`).

Set `JWT_ACCESS_SECRET` in `.env` to a long random value (≈ `php artisan key:generate`):

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Demo accounts created by the seed:

| Email               | Password     | Role  |
| ------------------- | ------------ | ----- |
| `admin@example.com` | `Admin12345` | admin |
| `user@example.com`  | `User12345`  | user  |

Already have PostgreSQL installed? Skip `docker compose` and set `DATABASE_URL` in `.env`.

The server runs on `http://localhost:3000`.

### Viewing the database (≈ phpMyAdmin)

| Tool           | How to open                                                    | Notes                                                               |
| -------------- | -------------------------------------------------------------- | ------------------------------------------------------------------- |
| Prisma Studio  | `npm run db:studio` → http://localhost:5555                    | Quickest. Browse and edit rows                                      |
| pgAdmin        | `docker compose --profile tools up -d` → http://localhost:5050 | Full admin UI. The server is pre-configured, password `taskmanager` |
| Any SQL client | Host `localhost`, port `5432`, user/password/db from `.env`    | DBeaver, TablePlus, DataGrip...                                     |

| Script                        | What it does                                                 | Laravel equivalent           |
| ----------------------------- | ------------------------------------------------------------ | ---------------------------- |
| `npm run dev`                 | Start with auto-restart on file changes                      | `php artisan serve`          |
| `npm run debug`               | Same as dev, with the inspector open for VS Code breakpoints | Xdebug                       |
| `npm run typecheck`           | Type-check without running                                   | PHPStan                      |
| `npm run build` / `npm start` | Compile to `dist/` and run it like production                |                              |
| `npm run db:migrate`          | Create a migration from schema changes and apply it          | `make:migration` + `migrate` |
| `npm run db:deploy`           | Apply pending migrations (production / CI)                   | `migrate --force`            |
| `npm run db:seed`             | Run `prisma/seed.ts`                                         | `db:seed`                    |
| `npm run db:reset`            | Drop everything, re-run migrations and seed                  | `migrate:fresh --seed`       |
| `npm run db:studio`           | Browse the data in the browser                               | TablePlus / Tinker           |

## Deployment

### With Docker (recommended)

```bash
cp .env.production.example .env.production      # then change every CHANGE_ME value
docker compose -f compose.prod.yml --env-file .env.production up -d --build
docker compose -f compose.prod.yml --env-file .env.production logs -f api worker
```

This starts PostgreSQL and Redis, runs the migrations once (`migrate` service, ≈ `php artisan migrate --force`), then starts the API and the worker from the same image. Uploads live in a named volume, so they survive new deploys.

The image is built in stages: TypeScript is compiled in a build stage, and the final image only has the compiled JavaScript and production dependencies. It runs as a non-root user and has a health check on `/health`.

### Without Docker (VPS + PM2)

```bash
npm ci && npm run build && npm run db:deploy
npx pm2 start ecosystem.config.cjs   # the API on every CPU core (cluster mode) + one worker
npx pm2 save && npx pm2 startup      # restart everything after a server reboot
```

### Continuous integration

`.github/workflows/ci.yml` runs on every push and pull request: lint and typecheck, then all tests against real PostgreSQL and Redis containers, then a Docker build. On `main`, the images are pushed to `ghcr.io/<owner>/task-manager-api` and `ghcr.io/<owner>/task-manager-api-migrate`.

### Production checklist

- Set a long random `JWT_ACCESS_SECRET` and a strong `POSTGRES_PASSWORD`.
- Set `TRUST_PROXY=1` behind Nginx or a load balancer (needed for correct client IPs in rate limiting).
- Point `SMTP_*` to a real email provider and remove the `mailpit` service.
- Set `CORS_ORIGINS` to your frontend's URL.
- Keep `prisma/migrations` committed: CI and the `migrate` service apply them.

## API

All `/api/*` routes except `/api/auth/*` need `Authorization: Bearer <accessToken>`.

| Method | Path                                                | Who                         | Description                                                            | Success |
| ------ | --------------------------------------------------- | --------------------------- | ---------------------------------------------------------------------- | ------- |
| GET    | `/health`                                           | Anyone                      | API, database and Redis health                                         | 200     |
| GET    | `/docs`                                             | Anyone                      | Swagger UI (`/docs/openapi.json` is the raw OpenAPI document)          | 200     |
| POST   | `/api/auth/register`                                | Anyone                      | Create an account, returns user + tokens                               | 201     |
| POST   | `/api/auth/login`                                   | Anyone                      | Returns user + tokens                                                  | 200     |
| POST   | `/api/auth/refresh`                                 | Anyone with a refresh token | Rotates the refresh token, returns new tokens                          | 200     |
| POST   | `/api/auth/logout`                                  | Anyone with a refresh token | Revokes the session                                                    | 204     |
| GET    | `/api/users/me`                                     | Logged in                   | Current user                                                           | 200     |
| PUT    | `/api/users/me/avatar`                              | Logged in                   | Upload or replace your avatar (`avatar` field, jpg/png/webp, max 2 MB) | 200     |
| DELETE | `/api/users/me/avatar`                              | Logged in                   | Remove your avatar                                                     | 204     |
| GET    | `/api/users`                                        | Admin                       | All users with task counts                                             | 200     |
| GET    | `/api/tasks`                                        | Logged in                   | Your tasks, paginated (admins see all). See query options below        | 200     |
| POST   | `/api/tasks`                                        | Logged in                   | Create a task owned by you                                             | 201     |
| GET    | `/api/tasks/:id`                                    | Owner or admin              | Get one task                                                           | 200     |
| PATCH  | `/api/tasks/:id`                                    | Owner or admin              | Update any field. `categoryIds` replaces the list (≈ `sync()`)         | 200     |
| DELETE | `/api/tasks/:id`                                    | Owner or admin              | Delete a task and its attachment files                                 | 204     |
| GET    | `/api/tasks/:id/attachments`                        | Owner or admin              | List a task's attachments                                              | 200     |
| POST   | `/api/tasks/:id/attachments`                        | Owner or admin              | Upload a file (`file` field, pdf/jpg/png/webp, max 5 MB, 10 per task)  | 201     |
| GET    | `/api/tasks/:id/attachments/:attachmentId/download` | Owner or admin              | Download with the original file name                                   | 200     |
| DELETE | `/api/tasks/:id/attachments/:attachmentId`          | Owner or admin              | Delete an attachment                                                   | 204     |
| GET    | `/api/categories`                                   | Logged in                   | List categories with task counts                                       | 200     |
| GET    | `/api/categories/:id`                               | Logged in                   | Get one category                                                       | 200     |
| POST   | `/api/categories`                                   | Admin                       | Create a category                                                      | 201     |
| PATCH  | `/api/categories/:id`                               | Admin                       | Update a category                                                      | 200     |
| DELETE | `/api/categories/:id`                               | Admin                       | Delete a category (its tasks stay)                                     | 204     |
| GET    | `/api/admin/queues`                                 | Admin                       | Job counts per queue and the scheduled jobs (≈ a tiny Horizon)         | 200     |
| POST   | `/api/admin/reminders/run`                          | Admin                       | Run the due-soon reminder scan now instead of waiting for the hour     | 202     |

Someone else's task returns **404**, not 403, so the API doesn't reveal which ids exist. Attachments follow the same rule.

### Listing tasks: pagination, search, sorting and filters

```
GET /api/tasks?q=report&status=todo&sort=-dueDate&page=2&perPage=10
```

| Param                              | Default      | Description                                                                                                         |
| ---------------------------------- | ------------ | ------------------------------------------------------------------------------------------------------------------- |
| `page`                             | `1`          | Page number                                                                                                         |
| `perPage`                          | `15`         | Items per page (max 100)                                                                                            |
| `q`                                |              | Case-insensitive search in title and description                                                                    |
| `sort`                             | `-createdAt` | `createdAt`, `dueDate`, `priority` or `title`. Prefix `-` for descending. Tasks without a due date always come last |
| `status`, `priority`, `categoryId` |              | Filters                                                                                                             |

```json
{
  "success": true,
  "data": [{ "id": 7, "title": "Report #5" }],
  "meta": { "page": 2, "perPage": 10, "total": 22, "totalPages": 3 }
}
```

### Cache, queues and emails

- `GET /api/categories` is cached in Redis for `CACHE_TTL_SECONDS`. The `X-Cache: HIT | MISS` header shows where the answer came from. Creating, updating or deleting a category or a task clears it.
- Registering queues a **welcome email**. Every hour, the worker finds tasks due in the next 24 hours and queues one **reminder email** per task (never twice for the same due date).
- If Redis is down, the API keeps working: the cache is skipped, `/health` reports `degraded`, and registration still succeeds without the welcome email.

### Files

- Avatars are public and served from `/uploads/avatars/<random-name>` (≈ `php artisan storage:link`).
- Attachments are private: they can only be downloaded through the API, which checks ownership.
- The file type is detected from the file's bytes, not from its name or `Content-Type`, so a text file renamed to `.png` is rejected with **415**.
- Files are saved under `UPLOADS_DIR` (default `storage/uploads`, git-ignored) with random names. The original name is only kept in the database for downloads.

Validation is done with Zod: unknown fields are dropped, strings are trimmed, and `dueDate` accepts any ISO 8601 date with a time zone. Invalid input returns every failing field at once.

Every response uses the same shape:

```json
{
  "success": true,
  "data": { "id": 1, "title": "Ship Stage 3", "status": "todo", "categories": [{ "id": 2, "name": "Learning" }] }
}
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

A Postman collection with 80 numbered requests and automatic tests is in [`postman/`](postman/task-manager.postman_collection.json). It logs in as a new user, an admin and a second user, and tests ownership, roles, pagination, uploads, the cache and the queues.

For the upload requests, set Postman's **Settings → General → Working directory** to this project's `postman` folder. The sample files are in `postman/fixtures/`.

## Project structure

Feature-based modules with clear layers: **routes → controller → service → repository**.

```
prisma/
├── schema.prisma              # Models, relations and enums (≈ migrations + Eloquent models)
├── migrations/                # Generated SQL migrations, committed to git
└── seed.ts                    # Sample data (≈ DatabaseSeeder)
prisma.config.ts               # Prisma CLI config: schema path, migrations, seed, DATABASE_URL
docker-compose.yml             # Dev only: PostgreSQL, Redis, Mailpit (+ pgAdmin with --profile tools)
compose.prod.yml               # Full production stack: + migrate, API and worker (≈ Sail, but for a server)
Dockerfile                     # Multi-stage image with runtime (API + worker) and migrate targets
ecosystem.config.cjs           # PM2 config for a VPS without Docker (≈ Supervisor)
nest/                          # Stage 9: the same API rebuilt in NestJS (own package.json, see nest/README.md)
.github/workflows/ci.yml       # Lint, typecheck, tests, Docker build and push to ghcr.io
vitest.config.ts               # Test settings (≈ phpunit.xml)
biome.json                     # Lint + format rules (≈ pint.json)
tests/
├── unit/                      # Small functions, no database (≈ tests/Unit)
├── integration/               # Real HTTP requests through every layer to the database (≈ tests/Feature)
├── helpers/                   # factories, resetDatabase(), the supertest client
└── global-setup.ts            # Creates and migrates task_manager_test once
docker/pgadmin/servers.json    # Pre-configured pgAdmin connection
src/
├── server.ts                  # API entry point: listen + graceful shutdown (DB, Redis, queues)
├── worker.ts                  # Worker entry point: processes jobs + registers the schedule (≈ queue:work)
├── app.ts                     # Builds the Express app: middlewares, routes, error handler
├── routes.ts                  # Mounts every module under /api (≈ routes/api.php)
├── config/env.ts              # Environment variables validated with Zod (fail fast)
├── lib/prisma.ts              # One shared PrismaClient (connection pool)
├── lib/redis.ts               # One shared Redis connection for the cache
├── lib/mailer.ts              # nodemailer SMTP transport (≈ Mail facade)
├── lib/logger.ts              # Pino logger (≈ Log facade)
├── docs/                      # OpenAPI document + Swagger UI route
├── queues/                    # Queue definitions + helpers to add jobs (≈ dispatching jobs)
│   ├── mail.queue.ts          # welcome + task-reminder emails, retries with backoff
│   └── reminders.queue.ts     # hourly job scheduler (≈ $schedule->hourly())
├── jobs/                      # What the worker runs for each job (≈ Job::handle())
│   ├── mail.processor.ts
│   └── reminder-scan.processor.ts
├── generated/prisma/          # Generated Prisma client (git-ignored, created by npm install)
├── middlewares/
│   ├── authenticate.ts        # Bearer JWT → req.user (≈ auth:sanctum)
│   ├── authorize.ts           # authorize('admin') (≈ can: / role middleware)
│   ├── rate-limit.ts          # Global + stricter auth limits (≈ throttle)
│   ├── http-logger.ts         # pino-http: one log line per request + X-Request-Id
│   ├── not-found.ts
│   └── error-handler.ts       # AppError, Zod, Prisma (P2002 → 409, P2025 → 404), body-parser (400/413)
├── shared/
│   ├── errors/app-error.ts
│   ├── http/api-response.ts   # ok / created / paginated / noContent
│   ├── http/pagination.ts     # page + perPage → skip/take, and the meta object (≈ ->paginate())
│   ├── uploads/upload.ts      # multer + real file type check (≈ $request->file() + 'mimes:')
│   ├── uploads/storage.ts     # save/delete files on disk (≈ Storage facade)
│   ├── cache/cache.ts         # remember() / forget() (≈ Cache facade)
│   ├── utils/with-timeout.ts  # never let a request hang waiting for Redis
│   ├── security/password.ts   # Argon2id hash/verify (≈ Hash::make / Hash::check)
│   ├── security/tokens.ts     # Sign/verify JWTs, generate and hash refresh tokens
│   ├── types/express.d.ts     # Adds req.user to Express' Request type
│   └── validation/parse.ts    # parse(schema, data) ≈ $request->validate()
└── modules/
    ├── auth/                  # register, login, refresh (rotation + reuse detection), logout
    ├── users/                 # /me, avatar upload and admin user list
    ├── tasks/                 # routes → controller → service → repository, + task.schemas.ts (Zod)
    ├── attachments/           # nested under /tasks/:taskId/attachments
    ├── admin/                 # queue stats + run reminders now (admin only)
    ├── mail/mail.templates.ts # email subjects, text and HTML (≈ Mailables + Blade views)
    └── categories/            # same layers
```

## Stage 9: the NestJS version

The [`nest/`](nest/) folder rebuilds the core of this API in **NestJS 12**: auth (access + refresh tokens with rotation and reuse detection), roles, users, tasks (pagination, filters, search, sort) and categories. It uses the **same database, the same Prisma schema and the same Zod schemas**, and returns **the same JSON**, so the two versions can be compared line by line. The Postman collection runs both (folder 9 targets the Nest API on port 3001).

```bash
cd nest
npm install
cp .env.example .env       # same DATABASE_URL as the Express app
npm run dev                # http://localhost:3001, docs at /docs
npm test                   # 39 tests on task_manager_test
```

### Express vs NestJS, side by side

| Concern            | Express (this repo)                                       | NestJS (`nest/`)                                                     | Laravel                         |
| ------------------ | --------------------------------------------------------- | -------------------------------------------------------------------- | ------------------------------- |
| Routes             | `taskRoutes.post('/', taskController.store)` in a file    | `@Controller('tasks')` + `@Post()` on the method                     | `Route::apiResource()`          |
| Wiring             | `import { prisma } from '../lib/prisma.ts'`               | `constructor(private prisma: PrismaService)` (dependency injection)  | Service Container               |
| Grouping           | Folder per feature, mounted in `routes.ts`                | `@Module({ controllers, providers, exports })`                       | Service Providers               |
| Validation         | `parse(schema, req.body)` inside the controller           | `@Body(zodBody(schema))` pipe in the signature                       | FormRequest                     |
| Auth               | `authenticate` middleware on each router                  | Global `JwtAuthGuard`; open routes opt out with `@Public()`          | `auth:sanctum`                  |
| Roles              | `authorize('admin')` middleware                           | `@Roles('admin')` + `RolesGuard`                                     | Gates / Policies                |
| Current user       | `currentUser(req)`                                        | `@CurrentUser() user`                                                | `$request->user()`              |
| Response shape     | `ok(res, data)` / `paginated(res, items, meta)`           | Return the data; `ResponseInterceptor` wraps it                      | API Resources                   |
| Errors             | `errorHandler(err, req, res, next)` middleware            | `@Catch()` `AllExceptionsFilter`                                     | `Exceptions/Handler.php`        |
| Rate limiting      | express-rate-limit + Redis store                          | `@nestjs/throttler` (`@Throttle`, `@SkipThrottle`)                   | `throttle` middleware           |
| Swagger            | `docs/openapi.ts` written by hand (25 operations)         | Generated from `@ApiTags`, `@ApiOperation` and the Zod schemas       | l5-swagger                      |
| Unit test a service| `vi.mock()` the Prisma module                             | `Test.createTestingModule` with fake providers                       | `$this->mock()`                 |
| Run TypeScript     | Node runs `.ts` directly (type stripping)                 | SWC compiles it (decorators need a compiler)                         | No build step                   |

**What the Nest version leaves out on purpose:** file uploads, Redis cache, BullMQ queues and emails, Pino logs and Docker. Each has an official Nest package (`FileInterceptor`, `@nestjs/cache-manager`, `@nestjs/bullmq`, `nestjs-pino`), and adding them is a good exercise.

## What I learned in Stage 9: NestJS vs Express

- **NestJS is Express with Laravel's structure on top.** The same Express runs underneath (`app.use(helmet())` still works), but modules, dependency injection, guards, pipes, interceptors and filters give every concern a fixed place, much like Laravel does.
- **Decorators replace wiring code.** The URL, the validation, the status code and the access rules sit on the method itself. Less code to connect things; more "magic" to learn.
- **Dependency injection pays off in tests.** A service can be tested with fake repositories in a few lines, without mocking modules.
- **Secure by default.** With a global guard, a new route is protected unless it is marked `@Public()`. In Express, forgetting `authenticate` leaves it open.
- **The cost is a build step and more concepts.** Decorators need SWC (or `tsc`), and `reflect-metadata` must load first. Express stays smaller and more explicit, which is why it's a great way to learn what a framework does for you.
- **When to choose which:** Express for small services and learning; NestJS for large codebases and teams that want one agreed structure (the same reason teams pick Laravel).

## What I learned in Stage 8: deployment

| Laravel                                           | This project                                                          |
| ------------------------------------------------- | --------------------------------------------------------------------- |
| Sail (dev containers)                             | `docker-compose.yml` (dev) and `compose.prod.yml` (production)        |
| Forge / Envoyer deploy script                     | `Dockerfile` + `docker compose up -d --build`                         |
| `composer install --no-dev --optimize-autoloader` | A `prod-deps` stage that runs `npm prune --omit=dev`                  |
| `php artisan migrate --force` on deploy           | A one-off `migrate` container that runs before the API starts         |
| Supervisor for `queue:work`                       | The `worker` container (Docker restarts it) or PM2                    |
| PHP-FPM workers                                   | PM2 cluster mode: one Node process per CPU core                       |
| `TrustProxies` middleware                         | `TRUST_PROXY` → `app.set('trust proxy', n)`                           |
| `sanctum:prune-expired`                           | Daily `cleanup-refresh-tokens` job                                    |
| GitHub Actions running `php artisan test`         | `.github/workflows/ci.yml` with Postgres and Redis service containers |

Things worth remembering:

- **Build once, run anywhere.** The same image runs the API and the worker; only the command changes.
- **Keep secrets out of the image.** `.dockerignore` excludes `.env`, and the values come from the environment at runtime.
- **Never run as root** inside the container.
- **Shared state belongs in Redis, not in memory.** The rate limiter moved to Redis, so several API instances share one counter. That's also what makes PM2 cluster mode safe.
- **Test the build, not just the code.** Running the image steps by hand found a real bug: `prisma.config.ts` failed when `DATABASE_URL` wasn't set during the build.

## What I learned in Stage 7: quality

| Laravel                              | This project                                                      |
| ------------------------------------ | ----------------------------------------------------------------- |
| PHPUnit / Pest                       | Vitest                                                            |
| `$this->getJson('/api/tasks')`       | `api.get('/api/tasks')` with Supertest                            |
| `tests/Unit` and `tests/Feature`     | `tests/unit` and `tests/integration`                              |
| `RefreshDatabase`                    | `resetDatabase()` in `beforeEach` (TRUNCATE ... RESTART IDENTITY) |
| `User::factory()->create()`          | `createUser()` in `tests/helpers/factories.ts`                    |
| `actingAs($user)`                    | `createUser()` returns a token, then `.set(bearer(token))`        |
| `Mail::fake()` / `Queue::fake()`     | `vi.mock()` on the mailer or the queue module                     |
| `.env.testing` + `phpunit.xml`       | `.env.test` + `vitest.config.ts`                                  |
| `Log::info()` + `config/logging.php` | `logger.info()` with Pino                                         |
| L5-Swagger / Scribe                  | OpenAPI built from the Zod schemas + `swagger-ui-express`         |
| Pint                                 | Biome                                                             |

Things worth remembering:

- **A test is only useful if it fails when the code is wrong.** I removed the ownership check on purpose: two tests failed. I removed one cache `forget()`: one test failed.
- **Never run tests against the dev database.** The setup refuses any database whose name doesn't end with `_test`.
- **Logs are data, not text.** JSON logs with a request id let you find every line of one request in seconds. Passwords and tokens are always redacted.
- **One source of truth.** The docs come from the same Zod schemas as the validation, so they can't drift apart.
- **ESLint isn't used** because `typescript-eslint` doesn't support TypeScript 7 yet (it needs the old JavaScript compiler API). Biome doesn't depend on the TypeScript compiler.

## What I learned in Stage 6, part 2: cache, queues and emails

| Laravel                                             | This project                                                              |
| --------------------------------------------------- | ------------------------------------------------------------------------- |
| `Cache::remember($key, $ttl, fn)`                   | `remember(key, fn, ttl)` in `shared/cache/cache.ts`                       |
| `Cache::forget($key)`                               | `forget(key)` after every change that affects the cached data             |
| `dispatch(new SendWelcomeEmail($user))`             | `mailQueue.add('welcome', { userId })`                                    |
| `php artisan queue:work`                            | `npm run worker` (a separate Node process)                                |
| `public $tries = 3; public $backoff = [5, 10, 20];` | `attempts: 3, backoff: { type: 'exponential', delay: 5000 }`              |
| `failed_jobs` table                                 | failed jobs kept in Redis (`removeOnFail: { count: 500 }`)                |
| `SerializesModels`                                  | jobs carry only the id; the worker loads fresh data                       |
| `->afterCommit()`                                   | queue the job after the transaction, not inside it                        |
| `$schedule->job(...)->hourly()` + cron              | `upsertJobScheduler(id, { pattern: '0 * * * *' })`: no system cron needed |
| Mailables + Blade                                   | `mail.templates.ts` (escape user input yourself: there's no `{{ }}`)      |
| Mailpit in Sail                                     | Mailpit in `docker-compose.yml`                                           |
| Horizon                                             | `GET /api/admin/queues`                                                   |

Things worth remembering:

- **The cache is a speed-up, never a dependency.** If Redis is down, read from the database.
- **Every write must clear the cache it affects**, or users see stale data. The `X-Cache` header makes this easy to test.
- **A request must never hang on Redis.** BullMQ waits forever for a connection, so queueing has a 2-second timeout.
- **Jobs run later, so check the current state.** A reminder job skips tasks that were deleted or finished in the meantime.
- **Make jobs safe to run twice.** Fixed job ids and an atomic `updateMany ... where reminderSentAt is null` stop duplicate emails, even with several workers.

## What I learned in Stage 6, part 1: pagination and uploads

| Laravel                                          | This project                                                                          |
| ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `->paginate(15)`                                 | `paginationSchema` + `skip`/`take` + `count()` in one transaction                     |
| `current_page`, `per_page`, `total`, `last_page` | `meta: { page, perPage, total, totalPages }`                                          |
| `->where('title', 'ilike', "%$q%")`              | `{ title: { contains: q, mode: 'insensitive' } }`                                     |
| `->orderBy($column, $direction)`                 | `sort=-dueDate`, checked against a fixed list (never a raw column name from the user) |
| `$request->file('avatar')`                       | `multer` puts it in `req.file`                                                        |
| `'file                                           | mimes:jpg,png                                                                         | max:2048'` | `limits.fileSize` + `validateFile()` with `file-type` |
| `$file->store('avatars', 'public')`              | `saveFile('avatars', buffer, ext)` with a random UUID name                            |
| `Storage::download($path, $name)`                | `res.download(path, originalName)`                                                    |
| `php artisan storage:link`                       | `express.static('/uploads/avatars')`                                                  |
| `->withCount('attachments')`                     | `_count: { select: { attachments: true } }`                                           |

Things worth remembering:

- **Never trust the file name or Content-Type** from the client. Check the real bytes.
- **Never use the uploaded file name on disk.** It could be `../../.env`.
- **The database deletes rows on cascade, but not files.** Deleting a task must also delete its files.
- **helmet blocks cross-origin images by default** (`Cross-Origin-Resource-Policy: same-origin`). Avatars set it to `cross-origin` so a frontend on another port can show them.

## What I learned in Stage 5: Auth vs Sanctum

| Laravel                                                     | This project                                                                                             |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Sanctum personal access token (one token, stored in the DB) | Short-lived JWT access token (15 min, not stored) + long-lived refresh token (30 days, hashed in the DB) |
| `middleware('auth:sanctum')`                                | `authenticate` middleware, mounted on route groups                                                       |
| `$request->user()`                                          | `currentUser(req)` / `req.user`                                                                          |
| `Hash::make()` / `Hash::check()`                            | `hashPassword()` / `verifyPassword()` with Argon2id (same PHC format as PHP's `PASSWORD_ARGON2ID`)       |
| Policies (`TaskPolicy::view`)                               | Ownership check in `task.service.ts`                                                                     |
| Gates / `can:` / role middleware                            | `authorize('admin')`                                                                                     |
| `$hidden = ['password']`                                    | `publicUserSelect`: Prisma has no `$hidden`, so fields are picked explicitly                             |
| `throttle:60,1`                                             | `express-rate-limit` (failed logins counted separately)                                                  |
| `config/cors.php`                                           | `cors({ origin: env.corsOrigins })`                                                                      |
| `APP_KEY`                                                   | `JWT_ACCESS_SECRET`, validated at startup                                                                |
| `AuthenticationException` / `AuthorizationException`        | `AppError.unauthorized()` (401) / `AppError.forbidden()` (403)                                           |

Security details worth knowing:

- **Refresh token rotation with reuse detection:** every refresh revokes the old token. If a revoked token is used again, the whole session is revoked.
- **No user enumeration:** a wrong email and a wrong password return the same message in about the same time.
- **Mass assignment is blocked by Zod:** sending `"userId": 1` in a task body is ignored; the owner always comes from the token.

## What I learned in Stage 4: Zod vs Form Requests

| Laravel                                         | Zod                                                                   |
| ----------------------------------------------- | --------------------------------------------------------------------- |
| `StoreTaskRequest` with `rules()`               | `createTaskSchema = z.object({...})`                                  |
| `'title' => 'required\|string\|min:3\|max:200'` | `title: z.string().trim().min(3).max(200)`                            |
| `'status' => 'nullable\|in:todo,done'`          | `status: z.enum(TaskStatus).optional()` (enum comes from Prisma)      |
| `'sometimes'` on update                         | `.optional()` on every field                                          |
| `$request->validate($rules)`                    | `parse(schema, req.body)`                                             |
| `$request->validated()` drops unknown keys      | `z.object()` strips unknown keys by default                           |
| `$errors->first('title')`                       | `details.title` in the 422 response                                   |
| Types come from the Model                       | `z.output<typeof schema>` gives the TypeScript type for free          |
| `config()` reads `.env` with defaults           | `env.ts` validates `.env` with Zod and stops the server if it's wrong |

The manual validation files went from 191 lines to 96, and the input types are no longer written by hand, so they can't drift away from the rules.

## What I learned in Stage 3: Prisma vs Eloquent

| Laravel / Eloquent                                 | Prisma                                                    |
| -------------------------------------------------- | --------------------------------------------------------- |
| Migrations written by hand + Model classes         | One `schema.prisma`; migrations are generated from it     |
| `php artisan migrate`                              | `npx prisma migrate dev`                                  |
| `$table->enum('status', [...])`                    | `enum TaskStatus { ... }` (a real PostgreSQL enum)        |
| `belongsToMany(Category::class)` + pivot migration | `categories Category[]`; Prisma creates the join table    |
| `Task::with('categories')->get()`                  | `prisma.task.findMany({ include: { categories: true } })` |
| `whereHas('categories', ...)`                      | `where: { categories: { some: { id } } }`                 |
| `$task->categories()->sync($ids)`                  | `categories: { set: ids.map((id) => ({ id })) }`          |
| `withCount('tasks')`                               | `include: { _count: { select: { tasks: true } } }`        |
| `DB::transaction(fn () => ...)`                    | `prisma.$transaction(async (tx) => ...)`                  |
| `findOrFail()` / `ModelNotFoundException`          | `findUnique()` + throw, or error `P2025` on update/delete |
| `QueryException` for duplicates                    | Error `P2002`, mapped to 409 Conflict                     |
| Models are classes with methods                    | Results are plain typed objects; logic lives in services  |

Moving from the in-memory `Map` to PostgreSQL only changed the repository files. Controllers and services stayed almost the same, which is exactly why the layers exist.

## What I learned in Stage 2: Express vs Laravel

| Laravel                                                         | Express                                                               |
| --------------------------------------------------------------- | --------------------------------------------------------------------- |
| `Route::apiResource('tasks', TaskController::class)`            | `router.get('/', ...)`, `router.post('/', ...)`... one line per route |
| `Route::prefix('api')`                                          | `app.use('/api', apiRoutes)`                                          |
| Middleware `handle($request, $next)` + `return $next($request)` | `(req, res, next) => { ...; next(); }`                                |
| Middleware order set in `bootstrap/app.php`                     | Order of `app.use()` calls, top to bottom                             |
| `$request->input('title')`                                      | `req.body.title` (needs `express.json()` first)                       |
| `$request->query('status')`                                     | `req.query.status`                                                    |
| Route parameter `{task}`                                        | `:id` in the path, read with `req.params.id`                          |
| Exception handler                                               | Error middleware with 4 arguments: `(err, req, res, next)`            |
| `abort(404)` / `findOrFail()`                                   | `throw AppError.notFound()`, caught by the error handler              |
| 405 Method Not Allowed is automatic                             | Unmatched method falls through to the 404 handler                     |

Express 5 forwards errors thrown inside `async` handlers to the error handler automatically, so controllers need no `try/catch`.

## What I learned in Stage 1 (Laravel → Node.js)

| Laravel / PHP                               | Node.js                                                  |
| ------------------------------------------- | -------------------------------------------------------- |
| Every request starts from scratch (PHP-FPM) | One long-running process serves every request            |
| Many workers, one request each              | One thread + the event loop serves thousands             |
| `$user = User::find(1)` blocks the worker   | `await` pauses only the current function, not the server |
| An uncaught exception kills one request     | An unhandled rejection can crash the whole server        |
| Static state resets every request           | Module-level variables are shared by all users           |

The `playground/` folder has runnable experiments for each of these. For example, `npm run demo:deep -- 3` shows why this prints `1 4 3 2`:

```js
console.log(1);
setTimeout(() => console.log(2), 0);
Promise.resolve().then(() => console.log(3));
console.log(4);
```
