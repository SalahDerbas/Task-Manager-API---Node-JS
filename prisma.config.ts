import { defineConfig } from 'prisma/config';

// Prisma CLI ما بيقرأ .env لحاله. Node فيه دالة مدمجة لهالشغلة، فما منحتاج dotenv
try {
  process.loadEnvFile();
} catch {
  // ما في .env (مثلاً بالـ CI أو Docker، والمتغيرات جاية من البيئة نفسها)
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.ts', // ≈ php artisan db:seed
  },
  datasource: {
    // prisma generate (اللي بيشتغل مع npm install) ما بيحتاج قاعدة بيانات أصلاً
    // بس env('DATABASE_URL') كان بيرمي خطأ إذا المتغير مش موجود، متل وقت بناء الـ Docker image
    // فمنقرأه مباشرة: إذا مش موجود، generate بيشتغل عادي، و migrate بيفشل برسالة واضحة
    url: process.env.DATABASE_URL ?? '',
  },
});
