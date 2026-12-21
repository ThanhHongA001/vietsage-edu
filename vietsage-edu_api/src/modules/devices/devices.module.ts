import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { LoggerModule } from '../../common/logger/logger.module';
import { IdentityAccessModule } from '../identity-access/identity-access.module';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';
import { Hn212Controller } from './hn212.controller';
import { Hn212AdapterService } from './hn212-adapter.service';

@Module({
  imports: [PrismaModule, LoggerModule, IdentityAccessModule],
  controllers: [DevicesController, Hn212Controller],
  providers: [DevicesService, Hn212AdapterService],
  exports: [DevicesService, Hn212AdapterService],
})
export class DevicesModule {}
