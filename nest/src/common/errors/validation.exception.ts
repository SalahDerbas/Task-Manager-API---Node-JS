import { HttpException, HttpStatus } from '@nestjs/common';

// بـ Express كان عنا AppError واحد. Nest فيه exceptions جاهزة لكل كود:
// NotFoundException (404)، UnauthorizedException (401)، ForbiddenException (403)، ConflictException (409)...
// ≈ abort(404) أو throw new AuthorizationException بـ Laravel
//
// هاد الوحيد اللي عملناه بإيدنا: خطأ validation مع تفاصيل كل حقل { title: '...' }
// ≈ ValidationException بـ Laravel
export class ValidationException extends HttpException {
  readonly details: Record<string, string>;

  constructor(details: Record<string, string>, status: 400 | 422 = HttpStatus.UNPROCESSABLE_ENTITY) {
    super('Validation failed', status);
    this.details = details;
  }
}
