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
import type {
  TuitionCreateDto,
  TuitionListQueryDto,
  TuitionUpdateDto,
} from './dto/tuition.dto';
import { TuitionService } from './tuition.service';
import {
  validateTuitionBatchCreate,
  validateTuitionCreate,
  validateTuitionList,
  validateTuitionUpdate,
} from './tuition.validation';

@Controller('api/v1/admin/tuition')
export class TuitionController {
  constructor(private readonly tuition: TuitionService) {}

  @Get()
  @RequirePermission('billing.tuition.read')
  list(
    @Query() query: TuitionListQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.tuition.listCharges(validateTuitionList(query), actor);
  }

  @Get('summary')
  @RequirePermission('billing.tuition.read')
  summary(
    @Query('semester_id') semesterId?: string,
    @Query('class_name') className?: string,
  ) {
    return this.tuition.getAdminSummary({ semesterId, className });
  }

  @Post()
  @RequirePermission('billing.tuition.manage')
  create(
    @Body() payload: Partial<TuitionCreateDto>,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.tuition.createCharge(validateTuitionCreate(payload), actor);
  }

  @Post('batch')
  @RequirePermission('billing.tuition.manage')
  createBatch(
    @Body() payload: unknown,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.tuition.createBatchForClass(
      validateTuitionBatchCreate(payload),
      actor,
    );
  }

  @Get(':id')
  @RequirePermission('billing.tuition.read')
  get(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    return this.tuition.getCharge(id, actor);
  }

  @Patch(':id')
  @RequirePermission('billing.tuition.manage')
  update(
    @Param('id') id: string,
    @Body() payload: TuitionUpdateDto,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.tuition.updateCharge(id, validateTuitionUpdate(payload), actor);
  }

  @Delete(':id')
  @RequirePermission('billing.tuition.manage')
  remove(
    @Param('id') id: string,
    @CurrentUser() actor: AuthenticatedUser | undefined,
  ) {
    return this.tuition.deleteCharge(id, actor);
  }
}

import { SkipAuthorization } from '../../../common/auth/skip-authorization.decorator';

@SkipAuthorization()
@Controller('api/v1/home/tuition')
export class AppTuitionSummaryController {
  constructor(private readonly tuition: TuitionService) {}

  @Get('summary')
  getSummary(@CurrentUser() actor: AuthenticatedUser | undefined) {
    return this.tuition.getTuitionSummary(
      actor?.activeStudentId ?? undefined,
      actor,
    );
  }
}

@SkipAuthorization()
@Controller('api/v1/services/tuition')
export class AppTuitionServicesController {
  constructor(private readonly tuition: TuitionService) {}

  @Get()
  getServicesTuition(@CurrentUser() actor: AuthenticatedUser | undefined) {
    return this.tuition.getStudentTuition(
      actor?.activeStudentId ?? undefined,
      actor,
    );
  }
}
