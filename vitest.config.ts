import { defineConfig } from 'vitest/config';

// ≈ phpunit.xml
// منحمّل .env.test قبل ما تبلّش الاختبارات (process.loadEnvFile ما بيكتب فوق متغيرات موجودة)
process.loadEnvFile('.env.test');

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // بيتنفذ مرة وحدة قبل كل الاختبارات: بيجهّز قاعدة بيانات الاختبار
    globalSetup: ['tests/global-setup.ts'],
    // بيتنفذ قبل كل ملف اختبار: بيسكّر الاتصالات بالآخر
    setupFiles: ['tests/setup.ts'],
    // كل ملفات الاختبار بتشارك نفس قاعدة البيانات، فمنشغّلها ورا بعض مش بنفس الوقت
    fileParallelism: false,
    // أول اختبار بيحتاج وقت ليتصل بالـ DB، و Argon2 بطيء بقصد
    testTimeout: 15_000,
    hookTimeout: 30_000,
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      // هدول بيشتغلوا بس كـ processes (ما في شي نختبره جوّاهم)، والـ generated مش كودنا
      exclude: ['src/generated/**', 'src/server.ts', 'src/worker.ts', 'src/shared/types/**'],
      reporter: ['text', 'html'],
      // إذا نزلت التغطية تحت هالأرقام، الأمر بيفشل (مفيد بالـ CI بالمرحلة 8)
      thresholds: { lines: 80, statements: 80, functions: 75, branches: 65 },
    },
  },
});
