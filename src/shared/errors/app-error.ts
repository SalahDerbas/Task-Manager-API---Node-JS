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

  // 401 = "مين إنت؟" ما في توكن، أو التوكن غلط أو منتهي (≈ AuthenticationException)
  static unauthorized(message = 'Authentication required'): AppError {
    return new AppError(401, message);
  }

  // 403 = "بعرف مين إنت، بس ما إلك صلاحية" (≈ AuthorizationException)
  static forbidden(message = 'You do not have permission to perform this action'): AppError {
    return new AppError(403, message);
  }

  static notFound(message = 'Resource not found'): AppError {
    return new AppError(404, message);
  }

  static conflict(message = 'Conflict', details?: unknown): AppError {
    return new AppError(409, message, details);
  }

  static payloadTooLarge(message = 'Request is too large'): AppError {
    return new AppError(413, message);
  }

  // 415 = نوع الملف مش مسموح
  static unsupportedMediaType(message = 'Unsupported file type', details?: unknown): AppError {
    return new AppError(415, message, details);
  }

  static unprocessable(message = 'Validation failed', details?: unknown): AppError {
    return new AppError(422, message, details);
  }

  static tooManyRequests(message = 'Too many requests, please try again later'): AppError {
    return new AppError(429, message);
  }
}
