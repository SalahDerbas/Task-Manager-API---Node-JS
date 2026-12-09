import type { Prisma } from '../../generated/prisma/client.ts';
import { prisma } from '../../lib/prisma.ts';

type Db = Prisma.TransactionClient;

export const refreshTokenRepository = {
  create(data: { tokenHash: string; familyId: string; userId: number; expiresAt: Date }, db: Db = prisma) {
    return db.refreshToken.create({ data });
  },

  findByHash(tokenHash: string, db: Db = prisma) {
    return db.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, role: true } } },
    });
  },

  // بيلغي التوكن بس إذا لسا مش ملغي. بيرجّع true إذا هو اللي لغاه
  // إذا وصل طلبين refresh بنفس التوكن بنفس اللحظة، واحد بس بينجح (ما في race condition)
  async revokeIfActive(id: number, db: Db = prisma): Promise<boolean> {
    const result = await db.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count === 1;
  },

  revokeFamily(familyId: string, db: Db = prisma) {
    return db.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  },
};
