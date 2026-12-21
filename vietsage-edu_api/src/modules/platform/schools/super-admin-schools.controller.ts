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
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/auth/current-user.decorator';
import { RequirePermission } from '../../../common/auth/require-permission.decorator';
import { RequireRole } from '../../../common/auth/require-role.decorator';
import { SuperAdminSchoolsService } from './super-admin-schools.service';
import {
  validateCreateSchool,
  validateCreateSchoolAdmin,
  validateResetSchoolAdminPassword,
  validateUpdateSchool,
  validateUpdateSchoolAdmin,
} from './super-admin-schools.validation';

@RequireRole('super_admin')
@Controller('api/v1/super-admin')
export class SuperAdminSchoolsController {
  constructor(private readonly schoolsService: SuperAdminSchoolsService) {}

  @Get('summary')
  @RequirePermission('schools.read')
  getSummary() {
    return this.schoolsService.getGlobalSummary();
  }

  @Get('schools')
  @RequirePermission('schools.read')
  listSchools(@Query('q') q?: string) {
    return this.schoolsService.listSchools(q);
  }

  @Post('schools')
  @RequirePermission('schools.manage')
  createSchool(
    @Body() body: unknown,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.schoolsService.createSchool(validateCreateSchool(body), actor);
  }

  @Patch('schools/:id')
  @RequirePermission('schools.manage')
  updateSchool(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.schoolsService.updateSchool(
      id,
      validateUpdateSchool(body),
      actor,
    );
  }

  @Delete('schools/:id')
  @RequirePermission('schools.manage')
  deleteSchool(@Param('id') id: string) {
    return this.schoolsService.deleteSchool(id);
  }

  @Get('school-admins')
  @RequirePermission('schools.read')
  listSchoolAdmins(
    @Query('school_id') school_id?: string,
    @Query('q') q?: string,
  ) {
    return this.schoolsService.listSchoolAdmins({ school_id, q });
  }

  @Post('school-admins')
  @RequirePermission('schools.manage')
  createSchoolAdmin(
    @Body() body: unknown,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.schoolsService.createSchoolAdmin(
      validateCreateSchoolAdmin(body),
      actor,
    );
  }

  @Patch('school-admins/:id')
  @RequirePermission('schools.manage')
  updateSchoolAdmin(
    @Param('id') id: string,
    @Body() body: unknown,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.schoolsService.updateSchoolAdmin(
      id,
      validateUpdateSchoolAdmin(body),
      actor,
    );
  }

  @Post('school-admins/:id/reset-password')
  @RequirePermission('schools.manage')
  resetSchoolAdminPassword(@Param('id') id: string, @Body() body: unknown) {
    return this.schoolsService.resetSchoolAdminPassword(
      id,
      validateResetSchoolAdminPassword(body),
    );
  }
}
