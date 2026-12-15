import { Injectable } from '@nestjs/common';
import type { Prisma, Role } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';

type Db = Prisma.TransactionClient;

// ≈ protected $hidden = ['password']: منختار الحقول بإيدنا
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

// بـ Express: export const userRepository = { ... } (object عادي، و prisma مستورد مباشرة)
// بـ Nest: class عليه @Injectable()، و PrismaService بيجي من الـ constructor
// الفايدة: بالاختبارات فيك تبدّل PrismaService بنسخة وهمية بسطر واحد (overrideProvider)
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findById(id: number) {
    return this.prisma.user.findUnique({ where: { id }, select: publicUserSelect });
  }

  findByEmailWithPassword(email: string) {
    return this.prisma.user.findUnique({ where: { email }, select: { ...publicUserSelect, passwordHash: true } });
  }

  findMany() {
    return this.prisma.user.findMany({
      select: { ...publicUserSelect, _count: { select: { tasks: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // db اختياري: الـ prisma العادي، أو tx جوّا transaction (متل نسخة Express)
  create(data: { name: string; email: string; passwordHash: string; role?: Role }, db: Db = this.prisma) {
    return db.user.create({ data, select: publicUserSelect });
  }
}
