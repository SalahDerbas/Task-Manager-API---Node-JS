import { Module } from '@nestjs/common';
import { UsersController } from './users.controller.ts';
import { UsersRepository } from './users.repository.ts';
import { UsersService } from './users.service.ts';

// Module = علبة بتجمع كل شي بيخص ميزة وحدة (≈ ServiceProvider + routes الميزة)
// providers: الـ classes اللي Nest بيعمل منها نسخ وبيوزعها (services, repositories...)
// exports: شو مسموح لـ modules تانية تستعمل. AuthModule بيحتاج UsersRepository ليعمل login
@Module({
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersRepository],
})
export class UsersModule {}
