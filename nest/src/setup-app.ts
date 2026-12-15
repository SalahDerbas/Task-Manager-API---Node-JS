import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { env } from './config/env.ts';

// الإعدادات اللي ما بتنحط بـ AppModule (middlewares تبع Express نفسه، و Swagger)
// بملف لحالها مشان main.ts والاختبارات يستعملوا نفس الإعدادات بالضبط
export function setupApp(app: NestExpressApplication): void {
  app.disable('x-powered-by');
  // ≈ app.use(helmet()) بنسخة Express: Nest مبني فوق Express، فأي middleware تبع Express بيشتغل
  app.use(helmet());
  app.enableCors({
    origin: env.corsOrigins,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
  app.useBodyParser('json', { limit: '1mb' });

  // كل الـ routes بتبلّش بـ /api، إلا /health و /docs (متل نسخة Express)
  app.setGlobalPrefix('api', { exclude: ['health'] });

  // ≈ l5-swagger. @nestjs/swagger بيقرا الـ decorators (@ApiTags، @ApiOperation...) وبيبني الـ OpenAPI لحاله
  // بنسخة Express كتبنا docs/openapi.ts بإيدنا (25 operation)
  const config = new DocumentBuilder()
    .setTitle('Task Manager API (NestJS)')
    .setDescription('The Stage 9 NestJS rebuild of the Express Task Manager API')
    .setVersion('0.9.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup('docs', app, () => SwaggerModule.createDocument(app, config), {
    jsonDocumentUrl: 'docs/openapi.json',
  });
}
