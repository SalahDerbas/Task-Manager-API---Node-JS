import type { Prisma, Role } from '../../generated/prisma/client.ts';
import { prisma } from '../../lib/prisma.ts';

type Db = Prisma.TransactionClient;

// ≈ protected $hidden = ['password'] بـ Laravel
// ⚠️ بـ Prisma ما في $hidden: لازم نختار الحقول بإيدنا، وإلا passwordHash بيطلع بالـ JSON
export const publicUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export const userRepository = {
  findById(id: number, db: Db = prisma) {
    return db.user.findUnique({ where: { id }, select: publicUserSelect });
  },

  // الوحيدة اللي بترجّع passwordHash، ومنستخدمها بالـ login بس
  findByEmailWithPassword(email: string, db: Db = prisma) {
    return db.user.findUnique({ where: { email }, select: { ...publicUserSelect, passwordHash: true } });
  },

  findMany(db: Db = prisma) {
    return db.user.findMany({
      select: { ...publicUserSelect, _count: { select: { tasks: true } } },
      orderBy: { createdAt: 'desc' },
    });
  },

  updateAvatar(id: number, avatarUrl: string | null, db: Db = prisma) {
    return db.user.update({ where: { id }, data: { avatarUrl }, select: publicUserSelect });
  },

  create(data: { name: string; email: string; passwordHash: string; role?: Role }, db: Db = prisma) {
    return db.user.create({ data, select: publicUserSelect });
  },
};
