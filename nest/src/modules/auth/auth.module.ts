import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../config/env.ts';
import { UsersModule } from '../users/users.module.ts';
import { AuthController } from './auth.controller.ts';
import { AuthService } from './auth.service.ts';
import { RefreshTokensRepository } from './refresh-tokens.repository.ts';

@Module({
  imports: [
    // UsersModule بيصدّر UsersRepository، فـ AuthService بيقدر يطلبه
    UsersModule,
    // ≈ config/sanctum.php: إعدادات الـ JWT بمكان واحد
    // global: true مشان الـ JwtAuthGuard (المسجّل بـ AppModule) يقدر يستعمل JwtService كمان
    JwtModule.register({
      global: true,
      secret: env.jwt.accessSecret,
      signOptions: {
        algorithm: 'HS256',
        expiresIn: `${env.jwt.accessTtlMinutes}m`,
        issuer: env.jwt.issuer,
        audience: env.jwt.audience,
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, RefreshTokensRepository],
})
export class AuthModule {}
