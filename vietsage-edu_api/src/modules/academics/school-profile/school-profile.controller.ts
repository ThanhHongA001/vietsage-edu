import { Body, Controller, Get, Patch } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/auth/current-user.decorator';
import { RequirePermission } from '../../../common/auth/require-permission.decorator';
import { SchoolProfileService } from './school-profile.service';
import { validateUpdateSchoolProfile } from './school-profile.validation';

@Controller('api/v1/admin/school-profile')
export class SchoolProfileController {
  constructor(private readonly schoolProfileService: SchoolProfileService) {}

  @Get()
  @RequirePermission('school.profile.read')
  async getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.schoolProfileService.getProfile(user);
  }

  @Patch()
  @RequirePermission('school.profile.manage')
  async updateProfile(
    @Body() body: unknown,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    const dto = validateUpdateSchoolProfile(body);
    return this.schoolProfileService.updateProfile(dto, user);
  }
}
