import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { CurrentUser } from '../../../common/auth/current-user.decorator';
import { RequirePermission } from '../../../common/auth/require-permission.decorator';
import { SkipAuthorization } from '../../../common/auth/skip-authorization.decorator';
import { LeaveRequestsService } from './leave-requests.service';
import {
  validateCreateLeaveRequest,
  validateLeaveRequestListQuery,
  validateUpdateLeaveRequestStatus,
} from './leave-requests.validation';

@Controller('api/v1/admin/leave-requests')
export class AdminLeaveRequestsController {
  constructor(private readonly service: LeaveRequestsService) {}

  @Get()
  @RequirePermission('academics.attendance.read')
  list(
    @Query() query: Record<string, unknown>,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.list(validateLeaveRequestListQuery(query), actor);
  }

  @Get(':id')
  @RequirePermission('academics.attendance.read')
  getById(@Param('id') id: string) {
    return this.service.getById(id);
  }

  @Patch(':id/status')
  @RequirePermission('academics.attendance.manage')
  updateStatus(
    @Param('id') id: string,
    @Body() payload: unknown,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.updateStatus(
      id,
      validateUpdateLeaveRequestStatus(payload),
      actor,
    );
  }
}

@SkipAuthorization()
@Controller('api/v1/leave-requests')
export class AppLeaveRequestsController {
  constructor(private readonly service: LeaveRequestsService) {}

  @Get()
  list(
    @Query() query: Record<string, unknown>,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.list(validateLeaveRequestListQuery(query), actor);
  }

  @Post()
  create(@Body() payload: unknown, @CurrentUser() actor?: AuthenticatedUser) {
    return this.service.create(validateCreateLeaveRequest(payload), actor);
  }
}
