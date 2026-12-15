import { Injectable, NotFoundException } from '@nestjs/common';
import { UsersRepository } from './users.repository.ts';

@Injectable()
export class UsersService {
  constructor(private readonly users: UsersRepository) {}

  async getById(id: number) {
    const user = await this.users.findById(id);
    // ≈ abort(404). بـ Express كان AppError.notFound()
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  list() {
    return this.users.findMany();
  }
}
