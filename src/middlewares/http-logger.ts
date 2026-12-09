import { randomUUID } from 'node:crypto';
import { pinoHttp } from 'pino-http';
import { logger } from '../lib/logger.ts';

// كل request بياخد id فريد، ومنرجّعه بـ header اسمه X-Request-Id
// إذا مستخدم اشتكى من خطأ، بيعطيك هالـ id وبتلاقي كل الـ logs تبعه بثانية
// وإذا الـ request جاي من خدمة تانية ومعه id، منكمل فيه (مفيد لما يكون عندك أكتر من service)
const SAFE_ID = /^[\w-]{1,64}$/;

// Express بيقص بداية الـ URL جوّا الـ routers الفرعية (/api/auth/login بتصير /login)
// originalUrl بيضل كامل
const fullUrl = (req: { url?: string; originalUrl?: string }) => req.originalUrl ?? req.url;

export const httpLogger = pinoHttp({
  logger,
  genReqId(req, res) {
    const incoming = req.headers['x-request-id'];
    const id = typeof incoming === 'string' && SAFE_ID.test(incoming) ? incoming : randomUUID();
    res.setHeader('X-Request-Id', id);
    return id;
  },
  // 2xx/3xx = info، 4xx = warn، 5xx = error. هيك بتقدر تفلتر الأخطاء بس
  customLogLevel(_req, res, error) {
    if (error || res.statusCode >= 500) return 'error';
    if (res.statusCode >= 400) return 'warn';
    return 'info';
  },
  customSuccessMessage: (req, res, responseTime) =>
    `${req.method} ${fullUrl(req)} -> ${res.statusCode} (${Math.round(responseTime)}ms)`,
  customErrorMessage: (req, res, error) => `${req.method} ${fullUrl(req)} -> ${res.statusCode} (${error.message})`,
  // منسجّل اللي منحتاجه بس، مش كل الـ headers
  serializers: {
    req: (req) => ({ id: req.id, method: req.method, url: fullUrl(req.raw ?? req) }),
    res: (res) => ({ statusCode: res.statusCode }),
  },
  // الـ health check بيتنادى كل كم ثانية من Docker/Kubernetes: ما في داعي يعبّي الـ logs
  autoLogging: { ignore: (req) => req.url === '/health' },
});
