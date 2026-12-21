import { Controller, Get } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { RequireRole } from '../../common/auth/require-role.decorator';
import { DashboardService } from './dashboard.service';

@Controller('api/v1/admin/dashboard')
@RequireRole('super_admin', 'admin', 'teacher')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  @RequirePermission('dashboard.read')
  getSummary(@CurrentUser() actor?: AuthenticatedUser) {
    return this.dashboardService.getSummary(actor);
  }
}
