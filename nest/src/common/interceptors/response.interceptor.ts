import { type CallHandler, type ExecutionContext, Injectable, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { map, type Observable } from 'rxjs';
import { RAW_RESPONSE } from '../decorators/raw-response.decorator.ts';
import { Paginated } from '../http/pagination.ts';

// Interceptor = كود بيلفّ حوالين الـ controller: قبل ما يشتغل وبعد ما يرجّع
// هون منستعمله لنلف كل جواب ناجح بنفس الشكل: { success: true, data } (≈ API Resources / ->additional())
//
// بـ Express كان كل controller ينادي ok(res, data) أو paginated(res, items, meta) بإيده
// بـ Nest الـ controller بيرجّع البيانات بس (return task)، والـ interceptor بيكمّل الباقي
//
// Observable (من مكتبة rxjs): Nest بيعامل الجواب كـ "stream". لهون بيكفي تعرف إنه
// pipe(map(...)) = "لما يجي الجواب، غيّره هيك"
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const raw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE, [context.getHandler(), context.getClass()]);
    if (raw) return next.handle();

    return next.handle().pipe(
      map((result: unknown) => {
        if (result === undefined) return undefined; // 204 No Content: ما في body
        if (result instanceof Paginated) return { success: true, data: result.items, meta: result.meta };
        return { success: true, data: result };
      }),
    );
  }
}
