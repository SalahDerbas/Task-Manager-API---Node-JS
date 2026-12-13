import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.ts';
import { docsRoutes } from './docs/docs.routes.ts';
import { prisma } from './lib/prisma.ts';
import { redis } from './lib/redis.ts';
import { errorHandler } from './middlewares/error-handler.ts';
import { httpLogger } from './middlewares/http-logger.ts';
import { notFound } from './middlewares/not-found.ts';
import { apiRateLimit } from './middlewares/rate-limit.ts';
import { apiRoutes } from './routes.ts';
import { folderPath } from './shared/uploads/storage.ts';

// ≈ bootstrap/app.php: هون منركّب الـ middlewares والـ routes
// الترتيب مهم: Express بيمرّق الطلب على الـ middlewares من فوق لتحت
export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by'); // ما منقول للعالم إنه السيرفر Express
  // ورا Nginx أو load balancer، كل الطلبات بتجي من IP الـ proxy نفسه
  // بدون هالإعداد، الـ rate limit بيعتبر كل المستخدمين شخص واحد (≈ TrustProxies بـ Laravel)
  // ⚠️ لا تحطه أكبر من عدد الـ proxies الحقيقي، وإلا أي حدا بيقدر يزوّر الـ IP تبعه
  app.set('trust proxy', env.trustProxy);

  // 1) Security middlewares
  app.use(helmet()); // هيدرات أمان جاهزة: X-Content-Type-Options و Strict-Transport-Security...
  app.use(
    cors({
      // ≈ config/cors.php: مين من الـ frontends مسموحله يستدعي الـ API من المتصفح
      origin: env.corsOrigins,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  );

  // 2) Global middlewares (≈ $middleware->append(...))
  app.use(httpLogger);
  app.use(express.json({ limit: '1mb' }));

  // 3) Routes
  // Health check بدون rate limit وبدون توكن (بيستخدمه Docker و Load Balancer)
  app.get('/health', async (_req, res) => {
    const [database, cache] = await Promise.all([
      prisma.$queryRaw`SELECT 1`.then(
        () => 'up' as const,
        () => 'down' as const,
      ),
      redis.ping().then(
        () => 'up' as const,
        () => 'down' as const,
      ),
    ]);
    // بدون قاعدة البيانات الـ API ما بيشتغل (503). بدون Redis بيشتغل بس أبطأ وبدون queues (degraded)
    res.status(database === 'up' ? 200 : 503).json({
      status: database === 'up' && cache === 'up' ? 'ok' : 'degraded',
      database,
      redis: cache,
      uptime: process.uptime(),
    });
  });

  // ≈ php artisan storage:link: الصور الشخصية عامة، فمنخدمها كملفات static
  // ⚠️ المرفقات (attachments) لأ: هي خاصة وبتنزل بس عن طريق API بيتحقق من الصلاحيات
  app.use(
    '/uploads/avatars',
    express.static(folderPath('avatars'), {
      index: false, // ما في عرض لمحتوى المجلد
      dotfiles: 'deny',
      maxAge: '7d', // الاسم عشوائي وما بيتغير، فالمتصفح بيقدر يخزّنها
      setHeaders: (res) => {
        // helmet بيمنع صفحات من دومين تاني تعرض ملفاتنا. الـ frontend على بورت تاني، فمنسمحله هون بس
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      },
    }),
  );

  // ≈ /api/documentation بـ l5-swagger
  app.use('/docs', docsRoutes);

  app.use('/api', apiRateLimit, apiRoutes);

  // 4) آخر شي: 404 ثم error handler
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
