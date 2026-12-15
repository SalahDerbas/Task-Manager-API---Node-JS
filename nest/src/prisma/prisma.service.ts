import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from '../config/env.ts';
import { PrismaClient } from '../generated/prisma/client.ts';

// بـ Express كان عنا ملف lib/prisma.ts بيصدّر نسخة وحدة (Singleton عن طريق الـ module cache)
// بـ Nest منخلّي PrismaClient نفسه "provider": الـ container بيعمل نسخة وحدة، وبيعطيها لأي class بيطلبها
// ≈ $this->app->singleton(PrismaClient::class) بـ ServiceProvider
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor() {
    super({ adapter: new PrismaPg({ connectionString: env.databaseUrl }), log: ['warn'] });
  }

  // Lifecycle hook: Nest بيناديه لما يسكّر التطبيق (app.close() أو SIGTERM مع enableShutdownHooks)
  // بـ Express كنا نكتب هالشي بإيدنا بـ server.ts
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
