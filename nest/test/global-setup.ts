import { execSync } from 'node:child_process';

// مرة وحدة قبل كل الاختبارات: منتأكد إنه قاعدة البيانات للاختبار، ومنطبّق الـ migrations
// (نفس الـ migrations تبع نسخة Express، شوف prisma.config.ts)
export default function setup(): void {
  const database = new URL(process.env.DATABASE_URL ?? '').pathname.slice(1);
  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to run tests against "${database}". The test database name must end with _test.`);
  }
  if (process.env.TEST_SKIP_MIGRATE !== '1') {
    execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
  }
}
