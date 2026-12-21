import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER } from '@nestjs/core';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { GlobalExceptionFilter } from './common/http/global-exception.filter';
import { HttpLoggerMiddleware } from './common/http/http-logger.middleware';
import { LoggerModule } from './common/logger/logger.module';
import { RealtimeModule } from './common/realtime/realtime.module';
import { AcademicsModule } from './modules/academics/academics.module';
import { BillingModule } from './modules/billing/billing.module';
import { CommunicationModule } from './modules/communication/communication.module';
import { DevicesModule } from './modules/devices/devices.module';
import { IdentityAccessModule } from './modules/identity-access/identity-access.module';
import { PlatformModule } from './modules/platform/platform.module';
import { StudentAdministrationModule } from './modules/student-administration/student-administration.module';
import { StudentServicesModule } from './modules/student-services/student-services.module';
import { TeachersModule } from './modules/teachers/teachers.module';
import { UserManagementModule } from './modules/user-management/user-management.module';
import { PrismaModule } from './prisma/prisma.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    LoggerModule,
    RealtimeModule,
    PrismaModule,
    IdentityAccessModule,
    StudentAdministrationModule,
    UserManagementModule,
    CommunicationModule,
    AcademicsModule,
    BillingModule,
    StudentServicesModule,
    PlatformModule,
    TeachersModule,
    DevicesModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(HttpLoggerMiddleware).forRoutes('*');
  }
}
