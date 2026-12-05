import { createApp } from './app.ts';
import { env } from './config/env.ts';
import { prisma } from './lib/prisma.ts';

const app = createApp();

const server = app.listen(env.port, () => {
  console.log(`Server running on http://localhost:${env.port} [${env.nodeEnv}] pid=${process.pid}`);
});

// Graceful shutdown: نوقف استقبال requests جديدة، نخلّص الحالية، ونسكّر اتصال قاعدة البيانات
function shutdown(signal: string): void {
  console.log(`\n${signal} received, closing server...`);

  server.close(async (err) => {
    await prisma.$disconnect();
    if (err) {
      console.error('Error while closing server:', err);
      process.exit(1);
    }
    console.log('Server and database connections closed cleanly.');
    process.exit(0);
  });

  setTimeout(() => process.exit(1), 10_000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason);
  process.exit(1);
});
