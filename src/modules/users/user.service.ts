import path from 'node:path';
import { env } from '../../config/env.ts';
import { AppError } from '../../shared/errors/app-error.ts';
import { deleteFile, saveFile } from '../../shared/uploads/storage.ts';
import type { ValidFile } from '../../shared/uploads/upload.ts';
import { userRepository } from './user.repository.ts';

// ≈ Storage::url(): الرابط العام للصورة (الـ app.ts بيخدم مجلد avatars بشكل static)
const avatarUrlFor = (storedName: string) => `${env.appUrl}/uploads/avatars/${storedName}`;
// من الرابط منرجع لاسم الملف مشان نمسحه
const storedNameFrom = (avatarUrl: string) => path.basename(new URL(avatarUrl).pathname);

export const userService = {
  async getById(id: number) {
    const user = await userRepository.findById(id);
    // التوكن صالح بس المستخدم انحذف بعد ما أخد التوكن
    if (!user) throw AppError.unauthorized('User no longer exists');
    return user;
  },

  list() {
    return userRepository.findMany();
  },

  // الصورة الجديدة أول، بعدين منحدّث الـ DB، وآخر شي منمسح القديمة
  // هيك إذا صار أي خطأ بالنص، المستخدم ما بيضل بدون صورة
  async updateAvatar(userId: number, file: ValidFile) {
    const user = await this.getById(userId);
    const storedName = await saveFile('avatars', file.buffer, file.ext);
    try {
      const updated = await userRepository.updateAvatar(userId, avatarUrlFor(storedName));
      if (user.avatarUrl) await deleteFile('avatars', storedNameFrom(user.avatarUrl));
      return updated;
    } catch (error) {
      await deleteFile('avatars', storedName);
      throw error;
    }
  },

  async removeAvatar(userId: number): Promise<void> {
    const user = await this.getById(userId);
    if (!user.avatarUrl) return; // ما في صورة أصلاً: 204 عادي (idempotent)
    await userRepository.updateAvatar(userId, null);
    await deleteFile('avatars', storedNameFrom(user.avatarUrl));
  },
};
