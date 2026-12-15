import { Controller, Get } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator.ts';
import { Roles } from '../../common/decorators/roles.decorator.ts';
import { UsersService } from './users.service.ts';

// @Controller('users') ≈ Route::prefix('users')->group(...)
// بـ Express كانوا 3 ملفات: user.routes.ts (الـ URLs) + user.controller.ts + التسجيل بـ routes.ts
// بـ Nest الـ URL مكتوب فوق كل method مباشرة
@ApiTags('Users')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  // GET /api/users/me ≈ return $request->user()
  @Get('me')
  @ApiOperation({ summary: 'Current user' })
  me(@CurrentUser() user: AuthUser) {
    return this.users.getById(user.id);
  }

  // GET /api/users (admin بس)
  @Get()
  @Roles('admin')
  @ApiOperation({ summary: 'List users (admin)' })
  index() {
    return this.users.list();
  }
}
