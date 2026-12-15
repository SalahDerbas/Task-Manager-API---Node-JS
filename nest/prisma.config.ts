import { defineConfig } from 'prisma/config';

// Prisma CLI ما بيقرأ .env لحاله
try {
  process.loadEnvFile();
} catch {
  // ما في .env (CI أو Docker): المتغيرات جاية من البيئة نفسها
}

// ⚠️ نسخة Nest ما إلها migrations خاصة فيها: الجداول نفسها تبع نسخة Express
// prisma/schema.prisma هون نسخة طبق الأصل من ../prisma/schema.prisma (في اختبار بيتأكد إنهم متطابقين)
// والـ migrations منقراها من مجلد Express مباشرة، مشان يضل في مصدر واحد للحقيقة
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: '../prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
