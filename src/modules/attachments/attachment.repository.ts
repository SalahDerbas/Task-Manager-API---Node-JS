import type { Prisma } from '../../generated/prisma/client.ts';
import { prisma } from '../../lib/prisma.ts';

type Db = Prisma.TransactionClient;

// اللي منرجّعه بالـ JSON: storedName (اسم الملف على القرص) ما بيطلع للمستخدم
const publicAttachmentSelect = {
  id: true,
  originalName: true,
  mimeType: true,
  size: true,
  createdAt: true,
  taskId: true,
} satisfies Prisma.AttachmentSelect;

export const attachmentRepository = {
  findByTask(taskId: number, db: Db = prisma) {
    return db.attachment.findMany({ where: { taskId }, select: publicAttachmentSelect, orderBy: { id: 'asc' } });
  },

  // للتحميل والحذف منحتاج storedName كمان
  findInTask(id: number, taskId: number, db: Db = prisma) {
    return db.attachment.findFirst({ where: { id, taskId } });
  },

  countByTask(taskId: number, db: Db = prisma) {
    return db.attachment.count({ where: { taskId } });
  },

  async findStoredNamesByTask(taskId: number, db: Db = prisma): Promise<string[]> {
    const rows = await db.attachment.findMany({ where: { taskId }, select: { storedName: true } });
    return rows.map((row) => row.storedName);
  },

  create(
    data: { taskId: number; originalName: string; storedName: string; mimeType: string; size: number },
    db: Db = prisma,
  ) {
    return db.attachment.create({ data, select: publicAttachmentSelect });
  },

  delete(id: number, db: Db = prisma) {
    return db.attachment.delete({ where: { id } });
  },
};
