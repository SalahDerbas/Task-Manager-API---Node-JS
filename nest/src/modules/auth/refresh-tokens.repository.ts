import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../generated/prisma/client.ts';
import { PrismaService } from '../../prisma/prisma.service.ts';

type Db = Prisma.TransactionClient;

@Injectable()
export class RefreshTokensRepository {
  constructor(private readonly prisma: PrismaService) {}

  create(data: { tokenHash: string; familyId: string; userId: number; expiresAt: Date }, db: Db = this.prisma) {
    return db.refreshToken.create({ data });
  }

  findByHash(tokenHash: string) {
    return this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { select: { id: true, role: true } } },
    });
  }

  // بيلغي التوكن بس إذا لسا مش ملغي: طلبين refresh بنفس اللحظة، واحد بس بينجح
  async revokeIfActive(id: number, db: Db = this.prisma): Promise<boolean> {
    const result = await db.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return result.count === 1;
  }

  revokeFamily(familyId: string) {
    return this.prisma.refreshToken.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
