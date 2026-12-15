import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../../common/decorators/roles.decorator.ts';
import { apiBody } from '../../common/http/swagger.ts';
import { IdParam, zodBody } from '../../common/pipes/zod-validation.pipe.ts';
import {
  type CreateCategoryInput,
  createCategorySchema,
  type UpdateCategoryInput,
  updateCategorySchema,
} from './categories.schemas.ts';
import { CategoriesService } from './categories.service.ts';

// القراءة لأي مستخدم مسجّل، والتعديل للـ admin بس (@Roles('admin') فوق كل method بتعدّل)
// بـ Express كانت: categoryRoutes.post('/', authorize('admin'), categoryController.store)
@ApiTags('Categories')
@ApiBearerAuth()
@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'List categories with task counts' })
  index() {
    return this.categories.list();
  }

  @Get(':id')
  @ApiOperation({ summary: 'Show a category' })
  show(@Param('id', IdParam) id: number) {
    return this.categories.getById(id);
  }

  @Post()
  @Roles('admin')
  @ApiOperation({ summary: 'Create a category (admin)' })
  @apiBody(createCategorySchema)
  store(@Body(zodBody(createCategorySchema)) input: CreateCategoryInput) {
    return this.categories.create(input);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Update a category (admin)' })
  @apiBody(updateCategorySchema)
  update(@Param('id', IdParam) id: number, @Body(zodBody(updateCategorySchema)) input: UpdateCategoryInput) {
    return this.categories.update(id, input);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a category (admin)' })
  async destroy(@Param('id', IdParam) id: number): Promise<void> {
    await this.categories.remove(id);
  }
}
