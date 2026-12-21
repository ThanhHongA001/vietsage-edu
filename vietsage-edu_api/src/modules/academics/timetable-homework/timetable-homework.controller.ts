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
import {
  SubmitHomeworkDto,
  TimetableHomeworkService,
} from './timetable-homework.service';
import {
  CreateHomeworkDto,
  ListAdminTimetableQueryDto,
  ListHomeworksQueryDto,
  SaveAdminTimetableDto,
  UpdateHomeworkDto,
  validateCreateHomework,
  validateListAdminTimetable,
  validateListHomeworks,
  validateSaveAdminTimetable,
  validateUpdateHomework,
} from './timetable-homework.validation';

@SkipAuthorization()
@Controller('api/v1/students')
export class AppTimetableHomeworkController {
  constructor(private readonly service: TimetableHomeworkService) {}
  @Get(':student_id/timetable') getTimetable(
    @Param('student_id') studentId: string,
    @Query('week_start') weekStart?: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.getTimetable(studentId, weekStart, actor);
  }
  @Get(':student_id/homeworks') getHomeworks(
    @Param('student_id') studentId: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
    @Query('status') status?: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.getHomeworks(
      studentId,
      page ? Number(page) : 1,
      limit ? Number(limit) : 20,
      status,
      actor,
    );
  }
  @Post(':student_id/homeworks/:homework_id/submit') submitHomework(
    @Param('student_id') studentId: string,
    @Param('homework_id') homeworkId: string,
    @Body() body: SubmitHomeworkDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.submitHomework(studentId, homeworkId, body, actor);
  }
  @Get(':student_id/online-study') getOnlineStudy(
    @Param('student_id') studentId: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.getOnlineStudy(studentId, actor);
  }
}

@Controller('api/v1/admin')
export class AdminTimetableHomeworkController {
  constructor(private readonly service: TimetableHomeworkService) {}

  @Get('timetable')
  @RequirePermission('academics.timetable.read')
  getTimetable(
    @Query() query: ListAdminTimetableQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.getAdminTimetable(
      validateListAdminTimetable(query),
      actor,
    );
  }

  @Post('timetable')
  @RequirePermission('academics.timetable.manage')
  saveTimetable(
    @Body() body: SaveAdminTimetableDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.saveTimetable(validateSaveAdminTimetable(body), actor);
  }
  @Get('homeworks') @RequirePermission('academics.homework.read') listHomeworks(
    @Query() query: ListHomeworksQueryDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.listHomeworks(validateListHomeworks(query), actor);
  }
  @Get('homeworks/:id')
  @RequirePermission('academics.homework.read')
  getHomework(
    @Param('id') id: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.getHomework(id, actor);
  }
  @Post('homeworks')
  @RequirePermission('academics.homework.manage')
  createHomework(
    @Body() body: CreateHomeworkDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.createHomework(validateCreateHomework(body), actor);
  }
  @Patch('homeworks/:id')
  @RequirePermission('academics.homework.manage')
  updateHomework(
    @Param('id') id: string,
    @Body() body: UpdateHomeworkDto,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.updateHomework(id, validateUpdateHomework(body), actor);
  }
  @Post('homeworks/:id/archive')
  @RequirePermission('academics.homework.manage')
  archiveHomework(
    @Param('id') id: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.service.archiveHomework(id, actor);
  }
}
