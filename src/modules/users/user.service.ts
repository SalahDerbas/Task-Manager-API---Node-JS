import { AppError } from '../../shared/errors/app-error.ts';
import { userRepository } from './user.repository.ts';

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
};
