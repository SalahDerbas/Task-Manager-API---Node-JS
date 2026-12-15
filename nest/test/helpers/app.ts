import { JwtService } from '@nestjs/jwt';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { AppModule } from '../../src/app.module.ts';
import { hashPassword } from '../../src/common/security/password.ts';
import type { Role } from '../../src/generated/prisma/client.ts';
import { PrismaService } from '../../src/prisma/prisma.service.ts';
import { setupApp } from '../../src/setup-app.ts';

// ≈ $this->app بـ Laravel tests: منبني التطبيق كامل (نفس AppModule) بس بدون ما يسمع على بورت
// Supertest بيبعتله طلبات مباشرة
export async function createTestApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  setupApp(app);
  await app.init();

  const prisma = app.get(PrismaService);
  const jwt = app.get(JwtService);

  return {
    app,
    http: app.getHttpServer(),
    prisma,

    // ≈ RefreshDatabase: كل test بيبلّش بجداول فاضية
    async reset(): Promise<void> {
      await prisma.$executeRawUnsafe(
        'TRUNCATE TABLE "attachments", "_CategoryToTask", "tasks", "categories", "refresh_tokens", "users" RESTART IDENTITY CASCADE',
      );
    },

    // ≈ User::factory()->create() + Sanctum::actingAs($user)
    // منعمل المستخدم بالـ DB، ومنوقّع token إله مباشرة (أسرع من ما نعمل login بكل test)
    async createUser(overrides: { name?: string; email?: string; password?: string; role?: Role } = {}) {
      const password = overrides.password ?? 'secret123';
      const user = await prisma.user.create({
        data: {
          name: overrides.name ?? 'Test User',
          email: overrides.email ?? `user${Math.random().toString(36).slice(2, 10)}@example.com`,
          passwordHash: await hashPassword(password),
          role: overrides.role ?? 'user',
        },
      });
      const token = await jwt.signAsync({ role: user.role }, { subject: String(user.id) });
      return { user, password, auth: { Authorization: `Bearer ${token}` } };
    },

    close: () => app.close(),
  };
}

export type TestApp = Awaited<ReturnType<typeof createTestApp>>;
