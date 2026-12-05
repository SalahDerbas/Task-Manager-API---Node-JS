import { defineConfig, env } from 'prisma/config';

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
    url: env('DATABASE_URL'),
  },
});
