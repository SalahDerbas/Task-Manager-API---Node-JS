import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator.ts';
import { apiBody, apiQuery } from '../../common/http/swagger.ts';
import { IdParam, zodBody, zodQuery } from '../../common/pipes/zod-validation.pipe.ts';
import {
  type CreateTaskInput,
  createTaskSchema,
  type TaskFilters,
  taskFiltersSchema,
  type UpdateTaskInput,
  updateTaskSchema,
} from './tasks.schemas.ts';
import { TasksService } from './tasks.service.ts';

// ≈ Route::apiResource('tasks', TaskController::class)
// كل method هون سطر أو سطرين: الـ validation بالـ pipes، والحماية بالـ guards، وشكل الرد بالـ interceptor
@ApiTags('Tasks')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  // GET /api/tasks?q=report&status=todo&sort=-dueDate&page=2
  @Get()
  @ApiOperation({ summary: 'List my tasks (paginated)' })
  @apiQuery(taskFiltersSchema)
  index(@Query(zodQuery(taskFiltersSchema)) filters: TaskFilters, @CurrentUser() user: AuthUser) {
    return this.tasks.list(filters, user);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Show a task' })
  show(@Param('id', IdParam) id: number, @CurrentUser() user: AuthUser) {
    return this.tasks.getById(id, user);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task' })
  @apiBody(createTaskSchema)
  store(@Body(zodBody(createTaskSchema)) input: CreateTaskInput, @CurrentUser() user: AuthUser) {
    return this.tasks.create(input, user);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task' })
  @apiBody(updateTaskSchema)
  update(
    @Param('id', IdParam) id: number,
    @Body(zodBody(updateTaskSchema)) input: UpdateTaskInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tasks.update(id, input, user);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a task' })
  async destroy(@Param('id', IdParam) id: number, @CurrentUser() user: AuthUser): Promise<void> {
    await this.tasks.remove(id, user);
  }
}
