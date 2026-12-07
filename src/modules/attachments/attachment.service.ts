import { AppError } from '../../shared/errors/app-error.ts';
import { deleteFile, filePath, saveFile } from '../../shared/uploads/storage.ts';
import type { ValidFile } from '../../shared/uploads/upload.ts';
import { taskService } from '../tasks/task.service.ts';
import type { Actor } from '../tasks/task.types.ts';
import { attachmentRepository } from './attachment.repository.ts';

const MAX_ATTACHMENTS_PER_TASK = 10;

// كل عملية بتبلّش بـ taskService.getById: هي اللي بتتحقق إنه المهمة إلك (وإلا 404)
// هيك ما منكرر منطق الصلاحيات، والمرفقات بتورث صلاحيات المهمة (≈ نفس الـ TaskPolicy)

async function findOwnedAttachment(taskId: number, attachmentId: number, actor: Actor) {
  await taskService.getById(taskId, actor);
  const attachment = await attachmentRepository.findInTask(attachmentId, taskId);
  if (!attachment) throw AppError.notFound('Attachment not found');
  return attachment;
}

export const attachmentService = {
  async list(taskId: number, actor: Actor) {
    await taskService.getById(taskId, actor);
    return attachmentRepository.findByTask(taskId);
  },

  async upload(taskId: number, file: ValidFile, actor: Actor) {
    await taskService.getById(taskId, actor);

    const count = await attachmentRepository.countByTask(taskId);
    if (count >= MAX_ATTACHMENTS_PER_TASK) {
      throw AppError.unprocessable('Validation failed', {
        file: `A task can have at most ${MAX_ATTACHMENTS_PER_TASK} attachments`,
      });
    }

    // أول شي الملف على القرص، بعدين السجل بالـ DB
    // إذا فشل الـ DB، منمسح الملف مشان ما يضل ملف يتيم ما حدا بيعرف عنه
    const storedName = await saveFile('attachments', file.buffer, file.ext);
    try {
      return await attachmentRepository.create({
        taskId,
        originalName: file.originalName,
        storedName,
        mimeType: file.mime,
        size: file.size,
      });
    } catch (error) {
      await deleteFile('attachments', storedName);
      throw error;
    }
  },

  // بيرجّع وين الملف على القرص وشو اسمه، والـ controller بيبعته
  async getForDownload(taskId: number, attachmentId: number, actor: Actor) {
    const attachment = await findOwnedAttachment(taskId, attachmentId, actor);
    return {
      path: filePath('attachments', attachment.storedName),
      originalName: attachment.originalName,
      mimeType: attachment.mimeType,
    };
  },

  async remove(taskId: number, attachmentId: number, actor: Actor): Promise<void> {
    const attachment = await findOwnedAttachment(taskId, attachmentId, actor);
    await attachmentRepository.delete(attachment.id);
    await deleteFile('attachments', attachment.storedName);
  },
};
