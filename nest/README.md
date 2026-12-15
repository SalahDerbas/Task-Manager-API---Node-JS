# Task Manager API: NestJS version (Stage 9)

The same Task Manager API, rebuilt in **NestJS 12** to compare it with the Express version in the parent folder. It uses the same PostgreSQL database, the same Prisma schema, the same Zod schemas, and returns the same JSON.

## Run it

```bash
# from the repo root: start PostgreSQL and apply the migrations once
docker compose up -d
npx prisma migrate deploy

cd nest
npm install                # also runs prisma generate
cp .env.example .env       # same DATABASE_URL as the Express app
npm run dev                # http://localhost:3001 · Swagger at http://localhost:3001/docs
```

Run both versions at the same time: Express on port 3000, Nest on port 3001. If both `.env` files use the same `JWT_ACCESS_SECRET`, a token from one works on the other.

| Command                 | What it does                                               |
| ----------------------- | ---------------------------------------------------------- |
| `npm run dev`           | Runs `src/main.ts` with SWC and restarts on every change   |
| `npm run build`         | Compiles `src/` to `dist/` with SWC                        |
| `npm start`             | Runs the built app                                         |
| `npm test`              | 39 tests (e2e with Supertest + unit) on `task_manager_test` |
| `npm run test:coverage` | Same, with coverage (thresholds: 80% lines)                |
| `npm run typecheck`     | TypeScript checks for `src/` and `test/`                   |
| `npm run lint`          | Biome                                                      |

## What's inside

```
src/
├── main.ts                     # Bootstrap: NestFactory.create + listen (≈ server.ts)
├── setup-app.ts                # helmet, CORS, /api prefix, Swagger (shared with the tests)
├── app.module.ts               # Root module: imports every module + global guards, interceptor, filter
├── config/env.ts               # Environment variables validated with Zod
├── prisma/                     # PrismaService (one client for the whole app) in a @Global module
├── health/health.controller.ts # GET /health
├── common/
│   ├── guards/                 # JwtAuthGuard (≈ auth:sanctum), RolesGuard (≈ Gate)
│   ├── decorators/             # @Public(), @Roles('admin'), @CurrentUser(), @RawResponse()
│   ├── pipes/                  # ZodValidationPipe: @Body(zodBody(schema)) (≈ FormRequest)
│   ├── interceptors/           # ResponseInterceptor: wraps results in { success, data, meta }
│   ├── filters/                # AllExceptionsFilter: every error → { success: false, error }
│   ├── errors/                 # ValidationException (422 with details per field)
│   ├── http/                   # Pagination + Swagger helpers for Zod schemas
│   └── security/               # Argon2 passwords, refresh token helpers
└── modules/
    ├── auth/                   # register, login, refresh (rotation + reuse detection), logout
    ├── users/                  # /me, admin user list
    ├── tasks/                  # CRUD + pagination, filters, search, sort
    └── categories/             # read for everyone, write for admins
prisma/schema.prisma            # Exact copy of ../prisma/schema.prisma (a test checks they match)
test/
├── e2e/                        # Real HTTP requests through the whole app (≈ tests/Feature)
├── unit/                       # TasksService with fake repositories, the Zod pipe, schema sync
└── helpers/app.ts              # createTestApp(): the app, reset(), createUser()
```

## The request journey in NestJS

```
Request
  → Express middlewares (helmet, cors, body parser)
  → Guards: ThrottlerGuard → JwtAuthGuard → RolesGuard        (≈ middleware: throttle, auth, can)
  → Pipes: ZodValidationPipe on @Body/@Query/@Param           (≈ FormRequest)
  → Controller method → Service → Repository → Prisma
  → ResponseInterceptor: { success: true, data }              (≈ API Resource)
  → or AllExceptionsFilter if anything threw: { success: false, error }
```

## Not included (on purpose)

File uploads, Redis cache, BullMQ queues and emails, Pino logs and Docker live only in the Express version. NestJS has an official package for each (`FileInterceptor`, `@nestjs/cache-manager`, `@nestjs/bullmq`, `nestjs-pino`); adding one is a good exercise.
