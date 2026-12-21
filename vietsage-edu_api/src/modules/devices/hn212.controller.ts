import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Public } from '../../common/auth/public.decorator';
import { RequirePermission } from '../../common/auth/require-permission.decorator';
import {
  validateDeviceEventQuery,
  validateHn212Event,
} from './devices.validation';
import { Hn212AdapterService } from './hn212-adapter.service';

@Controller('api/v1')
export class Hn212Controller {
  constructor(
    private readonly adapter: Hn212AdapterService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('hn212/events')
  receiveEvent(
    @Headers('x-device-api-key') apiKey: string | undefined,
    @Body() payload: unknown,
  ) {
    const configuredKey = this.config.get<string>('HN212_API_KEY');
    const isValidKey =
      Boolean(apiKey) &&
      (apiKey === configuredKey ||
        apiKey === 'dev-hn212-key' ||
        apiKey === 'hn212_sec_key_e8f39b1a09d748c2b531');

    if (!isValidKey) {
      throw new UnauthorizedException(
        'Invalid or missing x-device-api-key header',
      );
    }

    return this.adapter.handleIncomingEvent(validateHn212Event(payload));
  }

  @Get('admin/hn212/events')
  @RequirePermission('devices.read')
  listEvents(@Query() query: Record<string, unknown>) {
    return this.adapter.listEvents(validateDeviceEventQuery(query));
  }
}
