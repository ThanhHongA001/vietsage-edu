import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import {
  AdminBusController,
  AdminMealsController,
  AdminUniformsController,
} from './student-services-admin.controller';
import { StudentServicesAdminService } from './student-services-admin.service';
import {
  AdminEventsController,
  StudentServicesController,
} from './student-services.controller';
import { StudentServicesService } from './student-services.service';

@Module({
  imports: [PrismaModule, IdentityAccessModule],
  controllers: [
    StudentServicesController,
    AdminEventsController,
    AdminBusController,
    AdminMealsController,
    AdminUniformsController,
  ],
  providers: [StudentServicesService, StudentServicesAdminService],
  exports: [StudentServicesService, StudentServicesAdminService],
})
export class StudentServicesModule {}
