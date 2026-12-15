import { Injectable, NotFoundException } from '@nestjs/common';
import { CategoriesRepository } from './categories.repository.ts';
import type { CreateCategoryInput, UpdateCategoryInput } from './categories.schemas.ts';

// بنسخة Express القائمة كانت بالـ Redis cache (remember / forget)
// بـ Nest الطريقة الرسمية: CacheModule من @nestjs/cache-manager، ومنحط @UseInterceptors(CacheInterceptor) فوق الـ GET
// هون ما نقلناها مشان نخلّي المقارنة على الأساسيات
@Injectable()
export class CategoriesService {
  constructor(private readonly categories: CategoriesRepository) {}

  list() {
    return this.categories.findMany();
  }

  async getById(id: number) {
    const category = await this.categories.findById(id);
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  create(input: CreateCategoryInput) {
    return this.categories.create(input);
  }

  update(id: number, input: UpdateCategoryInput) {
    return this.categories.update(id, input);
  }

  async remove(id: number): Promise<void> {
    await this.categories.delete(id);
  }
}
