import pino from 'pino';
import { env } from '../config/env.ts';

// ≈ Log facade + config/logging.php
// Pino بيكتب كل سطر كـ JSON: سهل تبحث فيه وتفلتره بأدوات متل Grafana Loki أو Datadog أو CloudWatch
// بالتطوير منستخدم pino-pretty مشان تقراه بعينك بالـ terminal بألوان، وسطر واحد لكل request
export const logger = pino({
  level: env.logLevel,
  // ⚠️ ما في كلمة سر ولا توكن لازم توصل للـ logs أبداً. Pino بيستبدلها بـ [REDACTED]
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      '*.password',
      '*.passwordHash',
      '*.refreshToken',
      '*.accessToken',
    ],
    censor: '[REDACTED]',
  },
  ...(env.nodeEnv === 'development' && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'HH:MM:ss',
        // الحقول الإضافية بتضل بالـ JSON، بس بالتطوير منعرض سطر واحد مقروء
        ignore: 'pid,hostname,req,res,responseTime,component,queue,job,jobId,attempt',
        messageFormat: '{if component}[{component}] {end}{if queue}[{queue}] {end}{msg}',
      },
    },
  }),
});
