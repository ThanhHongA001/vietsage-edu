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
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import { CurrentUser } from '../../common/auth/current-user.decorator';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import { DevicesService } from './devices.service';
import {
  validateCreateDevice,
  validateDeviceListQuery,
  validateUpdateDevice,
} from './devices.validation';

@Controller('api/v1/admin/devices')
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Get()
  @RequirePermission('devices.read')
  list(
    @Query() query: Record<string, unknown>,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.devicesService.list(validateDeviceListQuery(query), actor);
  }

  @Get(':id')
  @RequirePermission('devices.read')
  getById(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    return this.devicesService.getById(id, actor);
  }

  @Post()
  @RequirePermission('devices.manage')
  create(@Body() payload: unknown, @CurrentUser() actor?: AuthenticatedUser) {
    return this.devicesService.create(validateCreateDevice(payload), actor);
  }

  @Patch(':id')
  @RequirePermission('devices.manage')
  update(
    @Param('id') id: string,
    @Body() payload: unknown,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.devicesService.update(id, validateUpdateDevice(payload), actor);
  }

  @Delete(':id')
  @RequirePermission('devices.manage')
  remove(@Param('id') id: string, @CurrentUser() actor?: AuthenticatedUser) {
    return this.devicesService.remove(id, actor);
  }

  @Post(':device_code/ping')
  @RequirePermission('devices.manage')
  ping(
    @Param('device_code') deviceCode: string,
    @CurrentUser() actor?: AuthenticatedUser,
  ) {
    return this.devicesService.ping(deviceCode, actor);
  }
}
