import { Module } from '@nestjs/common';
import { CategoriesModule } from '../categories/categories.module.ts';
import { TasksController } from './tasks.controller.ts';
import { TasksRepository } from './tasks.repository.ts';
import { TasksService } from './tasks.service.ts';

@Module({
  // TasksService بيحتاج CategoriesRepository ليتأكد إنه التصنيفات موجودة
  imports: [CategoriesModule],
  controllers: [TasksController],
  providers: [TasksService, TasksRepository],
})
export class TasksModule {}
