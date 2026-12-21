import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { HealthController } from './health.controller';
import { SuperAdminSchoolsController } from './schools/super-admin-schools.controller';
import { SuperAdminSchoolsService } from './schools/super-admin-schools.service';

@Module({
  imports: [PrismaModule, IdentityAccessModule],
  controllers: [
    HealthController,
    DashboardController,
    SuperAdminSchoolsController,
  ],
  providers: [DashboardService, SuperAdminSchoolsService],
  exports: [DashboardService, SuperAdminSchoolsService],
})
export class PlatformModule {}
