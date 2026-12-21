import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { TeachersService } from './teachers.service';
import {
  validateCreateTeacher,
  validateTeacherListQuery,
  validateUpdateTeacher,
} from './teachers.validation';

@Controller('api/v1/admin/teachers')
export class TeachersController {
  constructor(private readonly teachersService: TeachersService) {}

  @Get()
  @RequirePermission('teachers.read')
  list(
    @Query() query: Record<string, unknown>,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.teachersService.list(validateTeacherListQuery(query), actor);
  }

  @Get(':id')
  @RequirePermission('teachers.read')
  getById(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    return this.teachersService.getById(id, actor);
  }

  @Post()
  @RequirePermission('teachers.manage')
  create(@Body() payload: unknown, @CurrentUser() actor?: AuthenticatedUser) {
    return this.teachersService.create(validateCreateTeacher(payload), actor);
  }

  @Patch(':id')
  @RequirePermission('teachers.manage')
  update(
    @Param('id') id: string,
    @Body() payload: unknown,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.teachersService.update(
      id,
      validateUpdateTeacher(payload),
      actor,
    );
  }

  @Delete(':id')
  @RequirePermission('teachers.manage')
  remove(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    return this.teachersService.remove(id, actor);
  }
}
