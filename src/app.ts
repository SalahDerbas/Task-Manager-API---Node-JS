import express from 'express';
import { prisma } from './lib/prisma.ts';
import { errorHandler } from './middlewares/error-handler.ts';
import { notFound } from './middlewares/not-found.ts';
import { requestLogger } from './middlewares/request-logger.ts';
import { apiRoutes } from './routes.ts';

// ≈ bootstrap/app.php: هون منركّب الـ middlewares والـ routes
// الترتيب مهم: Express بيمرّق الطلب على الـ middlewares من فوق لتحت
export function createApp(): express.Express {
  const app = express();

  app.disable('x-powered-by'); // ما منقول للعالم إنه السيرفر Express

  // 1) Global middlewares (≈ $middleware->append(...))
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' })); // بيعبّي req.body (≈ ConvertEmptyStringsToNull + JSON parsing)

  // 2) Routes
  // Health check بيتأكد إنه قاعدة البيانات شغالة كمان (بيستخدمه Docker و Load Balancer)
  app.get('/health', async (_req, res) => {
    let database: 'up' | 'down' = 'up';
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'down';
    }
    res.status(database === 'up' ? 200 : 503).json({
      status: database === 'up' ? 'ok' : 'degraded',
      database,
      uptime: process.uptime(),
    });
  });
  app.use('/api', apiRoutes);

  // 3) آخر شي: 404 ثم error handler
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
