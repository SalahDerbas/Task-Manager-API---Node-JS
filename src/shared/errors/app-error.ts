// ≈ abort(404) / HttpException بـ Laravel
// أي مكان بالكود بيرمي AppError، والـ error handler المركزي بيحوّله لـ JSON
export class AppError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }

  static badRequest(message = 'Bad request', details?: unknown): AppError {
    return new AppError(400, message, details);
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError(404, message);
  }

  static conflict(message = 'Conflict', details?: unknown): AppError {
    return new AppError(409, message, details);
  }

  static unprocessable(message = 'Validation failed', details?: unknown): AppError {
    return new AppError(422, message, details);
  }
}
