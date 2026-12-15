import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module.ts';
import { env } from './config/env.ts';
import { setupApp } from './setup-app.ts';

// ≈ server.ts بنسخة Express
// 'reflect-metadata' لازم يكون أول import: هو اللي بيخلّي Nest يقرا أنواع الـ constructor parameters
const app = await NestFactory.create<NestExpressApplication>(AppModule, {
  logger: env.isProduction ? ['error', 'warn', 'log'] : ['error', 'warn', 'log', 'debug'],
});
setupApp(app);

// Nest بيسكّر لحاله لما يجي SIGTERM أو SIGINT: بينادي onModuleDestroy (منها سكّرة Prisma)
// بنسخة Express كتبنا الـ graceful shutdown بإيدنا
app.enableShutdownHooks();

await app.listen(env.port);
new Logger('Bootstrap').log(`NestJS API running on http://localhost:${env.port} [${env.nodeEnv}] · docs: /docs`);
