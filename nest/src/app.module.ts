import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter.ts';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard.ts';
import { RolesGuard } from './common/guards/roles.guard.ts';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.ts';
import { env } from './config/env.ts';
import { HealthController } from './health/health.controller.ts';
import { AuthModule } from './modules/auth/auth.module.ts';
import { CategoriesModule } from './modules/categories/categories.module.ts';
import { TasksModule } from './modules/tasks/tasks.module.ts';
import { UsersModule } from './modules/users/users.module.ts';
import { PrismaModule } from './prisma/prisma.module.ts';

// الـ module الجذر: بيجمع كل الـ modules (≈ config/app.php → providers + app/Http/Kernel.php)
// بـ Express كان هالدور مقسوم بين app.ts (الـ middlewares) و routes.ts (الـ routes)
@Module({
  imports: [
    PrismaModule,
    // ≈ throttle:300,15 على كل الـ API. العدّاد بالذاكرة هون (بـ Express كان بـ Redis)
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'default', ttl: 15 * 60 * 1000, limit: env.isProduction ? 300 : 1000 }],
    }),
    AuthModule,
    UsersModule,
    TasksModule,
    CategoriesModule,
  ],
  controllers: [HealthController],
  providers: [
    // APP_GUARD = guard بيشتغل على كل الـ routes (≈ middleware بالـ $middleware العام بـ Kernel)
    // الترتيب مهم: الحد أول شي، بعدين مين انت، بعدين مسموحلك؟
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    // كل جواب ناجح بيطلع { success: true, data }
    { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
    // وكل خطأ بيطلع { success: false, error }
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
