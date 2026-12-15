import swc from 'unplugin-swc';
import { defineConfig } from 'vitest/config';

// منحمّل .env.test قبل كل شي (≈ phpunit.xml)
process.loadEnvFile('.env.test');

export default defineConfig({
  // ⚠️ Vitest لحاله (esbuild) ما بيطلّع decorator metadata، فـ Nest ما بيعرف شو يعطي للـ constructors
  // منخليه يستعمل SWC بنفس إعدادات .swcrc تبع البناء
  plugins: [swc.vite()],
  test: {
    include: ['test/**/*.test.ts'],
    globalSetup: ['test/global-setup.ts'],
    setupFiles: ['reflect-metadata'],
    fileParallelism: false, // كل الملفات بتشارك نفس قاعدة البيانات
    testTimeout: 15_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['src/generated/**', 'src/main.ts'],
      reporter: ['text', 'html'],
      thresholds: { lines: 80, statements: 80, functions: 75, branches: 65 },
    },
  },
});
