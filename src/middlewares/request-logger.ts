import type { NextFunction, Request, Response } from 'express';

// Middleware بسيط بيسجّل كل request ومدته (بالمرحلة 7 بنستبدله بـ Pino)
export function requestLogger(req: Request, res: Response, next: NextFunction): void {
  const startedAt = performance.now();

  res.on('finish', () => {
    const ms = (performance.now() - startedAt).toFixed(1);
    console.log(`${req.method} ${req.originalUrl} -> ${res.statusCode} (${ms}ms)`);
  });

  next(); // ← "مرّر للي بعدي" (≈ return $next($request))
}
