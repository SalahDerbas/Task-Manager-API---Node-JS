// قراءة متغيرات البيئة مرة وحدة عند الإقلاع (بالمرحلة 4 رح نستبدلها بـ Zod)
// Fail fast: إذا ناقص شي، السيرفر ما بيقلع أصلاً

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  throw new Error(`Invalid PORT value: "${process.env.PORT}"`);
}

export const env = {
  port,
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: required('DATABASE_URL'),
} as const;
