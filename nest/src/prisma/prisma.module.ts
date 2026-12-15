import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.ts';

// @Global: أي module بيقدر يطلب PrismaService بدون ما يعمل imports: [PrismaModule]
// منستعملها للأشياء اللي كل التطبيق بيحتاجها (قاعدة البيانات، الـ config...)
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
