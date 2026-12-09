import { execSync } from 'node:child_process';
import pg from 'pg';

// ≈ RefreshDatabase بـ Laravel (الجزء اللي بيعمل migrate مرة وحدة بالبداية)
// 1. منعمل قاعدة بيانات task_manager_test إذا مش موجودة
// 2. منطبّق عليها نفس الـ migrations تبع التطوير (prisma migrate deploy)
export default async function setup(): Promise<void> {
  const url = new URL(process.env.DATABASE_URL ?? '');
  const database = url.pathname.slice(1);
  if (!database.endsWith('_test')) {
    // حماية: ما منسمح نشغّل الاختبارات على قاعدة بيانات التطوير بالغلط، لأنها رح تنمسح
    throw new Error(`Refusing to run tests against "${database}". The test database name must end with _test.`);
  }

  // منتصل بقاعدة postgres الافتراضية (موجودة دايماً) مشان نقدر نعمل CREATE DATABASE
  const adminUrl = new URL(url);
  adminUrl.pathname = '/postgres';
  adminUrl.search = '';
  const admin = new pg.Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [database]);
  if (rowCount === 0) await admin.query(`CREATE DATABASE "${database}"`);
  await admin.end();

  // TEST_SKIP_MIGRATE=1 إذا الجداول جاهزة وبدك توفّر ثانيتين
  if (process.env.TEST_SKIP_MIGRATE !== '1') {
    execSync('npx prisma migrate deploy', { stdio: 'inherit', env: process.env });
  }
}
