import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../shared/errors/app-error.ts';

// ≈ app/Exceptions/Handler.php (أو withExceptions بـ bootstrap/app.php)
// Express بيعرف إنه error handler لأنه عنده 4 parameters بالضبط: (err, req, res, next)
export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err); // الرد بلّش ينبعت، خلّي Express يسكّر الاتصال
    return;
  }

  // JSON غلط بالـ body: بيرميه express.json() نفسه
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ success: false, error: { message: 'Invalid JSON' } });
    return;
  }

  if (err instanceof AppError) {
    res.status(err.status).json({
      success: false,
      error: { message: err.message, ...(err.details !== undefined && { details: err.details }) },
    });
    return;
  }

  console.error('Unexpected error:', err);
  res.status(500).json({ success: false, error: { message: 'Internal Server Error' } });
}
