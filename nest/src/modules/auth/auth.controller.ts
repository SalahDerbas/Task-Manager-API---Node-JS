import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator.ts';
import { apiBody } from '../../common/http/swagger.ts';
import { zodBody } from '../../common/pipes/zod-validation.pipe.ts';
import { env } from '../../config/env.ts';
import {
  type LoginInput,
  loginSchema,
  type RefreshInput,
  type RegisterInput,
  refreshSchema,
  registerSchema,
} from './auth.schemas.ts';
import { AuthService } from './auth.service.ts';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
// حد أقسى على routes تسجيل الدخول (≈ throttle:10,15). بيبدّل الحد العام لهالـ controller بس
const AUTH_LIMIT = { default: { limit: env.isProduction ? 10 : 50, ttl: FIFTEEN_MINUTES } };

// قارن مع auth.controller.ts + auth.routes.ts بنسخة Express:
//   authRoutes.post('/login', authRateLimit, authController.login)
//   ok(res, await authService.login(parse(loginSchema, req.body)))
// هون كل هالشي decorators: الـ URL، والحد، والـ validation، وكود الرد
@ApiTags('Auth')
@Public() // كل الـ controller مفتوح: هون بياخد المستخدم الـ token أصلاً
@Throttle(AUTH_LIMIT)
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // POST بـ Nest بيرجّع 201 افتراضياً، وهون صح (انعمل مستخدم جديد)
  @Post('register')
  @ApiOperation({ summary: 'Register a new user' })
  @apiBody(registerSchema)
  register(@Body(zodBody(registerSchema)) input: RegisterInput) {
    return this.auth.register(input);
  }

  // login ما بيعمل شي جديد، فمنرجّع 200 بدل 201
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in and get tokens' })
  @apiBody(loginSchema)
  login(@Body(zodBody(loginSchema)) input: LoginInput) {
    return this.auth.login(input);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Rotate the refresh token' })
  @apiBody(refreshSchema)
  refresh(@Body(zodBody(refreshSchema)) { refreshToken }: RefreshInput) {
    return this.auth.refresh(refreshToken);
  }

  // 204: الـ method بترجّع undefined، والـ ResponseInterceptor ما بيحط body
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Revoke the current session' })
  @apiBody(refreshSchema)
  async logout(@Body(zodBody(refreshSchema)) { refreshToken }: RefreshInput): Promise<void> {
    await this.auth.logout(refreshToken);
  }
}
