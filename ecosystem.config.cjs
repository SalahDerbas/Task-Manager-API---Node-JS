// PM2: لتشغيل المشروع على سيرفر (VPS) بدون Docker (≈ Supervisor بـ Laravel)
// إذا عم تستخدم Docker (compose.prod.yml)، ما بتحتاج هالملف: Docker نفسه بيعيد التشغيل لما يوقع التطبيق
//
//   npm ci && npm run build && npm run db:deploy
//   npx pm2 start ecosystem.config.cjs
//   npx pm2 logs            (≈ tail -f storage/logs/laravel.log)
//   npx pm2 reload all      (deploy بدون توقف: بيعيد تشغيل النسخ وحدة وحدة)
//   npx pm2 save && npx pm2 startup   (يرجع يشتغل لحاله بعد restart السيرفر)
//
// ملف .cjs لأنه PM2 بيقرأ الإعدادات بـ require()، ومشروعنا "type": "module"

module.exports = {
  apps: [
    {
      name: 'api',
      script: 'dist/server.js',
      // cluster = PM2 بيشغّل نسخة لكل CPU وبيوزّع الطلبات عليهم (Node بيستخدم core واحد بس بكل process)
      // هاد بيشتغل عنا لأنه ما في state بالـ memory: الـ rate limit والـ cache بـ Redis
      exec_mode: 'cluster',
      instances: 'max',
      node_args: '--env-file=.env',
      env: { NODE_ENV: 'production' },
      // إذا صرف أكتر من 512MB (غالباً memory leak)، PM2 بيعيد تشغيله
      max_memory_restart: '512M',
      // وقت للـ graceful shutdown قبل ما PM2 يقتل الـ process
      kill_timeout: 30000,
    },
    {
      name: 'worker',
      script: 'dist/worker.js',
      // ⚠️ worker واحد بس: الـ scheduler و الـ jobs ما بدهم نسخ كتير (BullMQ بيمنع التكرار، بس ما في داعي)
      exec_mode: 'fork',
      instances: 1,
      node_args: '--env-file=.env',
      env: { NODE_ENV: 'production' },
      kill_timeout: 30000,
    },
  ],
};
