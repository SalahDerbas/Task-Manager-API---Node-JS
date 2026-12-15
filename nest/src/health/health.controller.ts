import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import type { Response } from 'express';
import { Public } from '../common/decorators/public.decorator.ts';
import { RawResponse } from '../common/decorators/raw-response.decorator.ts';
import { PrismaService } from '../prisma/prisma.service.ts';

// GET /health: نفس نسخة Express بس بدون Redis (نسخة Nest ما بتستعمله)
// بـ Nest في كمان @nestjs/terminus للـ health checks الجاهزة
@ApiTags('Health')
@Public()
@SkipThrottle()
@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @RawResponse()
  async check(@Res({ passthrough: true }) res: Response) {
    // passthrough: منغيّر الـ status بس، والجواب بيضل يطلع من الـ return متل العادة
    const database = await this.prisma.$queryRaw`SELECT 1`.then(
      () => 'up' as const,
      () => 'down' as const,
    );
    res.status(database === 'up' ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return { status: database === 'up' ? 'ok' : 'degraded', database, uptime: process.uptime() };
  }
}
