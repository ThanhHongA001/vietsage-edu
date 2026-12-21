import {
  Controller,
  Headers,
  Query,
  Sse,
  UnauthorizedException,
  type MessageEvent,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Observable } from 'rxjs';
import { Public } from '../auth/public.decorator';
import { AuthConfigService } from '../../modules/identity-access/config/auth-config.service';
import { RealtimeService } from './realtime.service';

@Controller('api/v1/realtime')
export class RealtimeController {
  constructor(
    private readonly realtime: RealtimeService,
    private readonly jwtService: JwtService,
    private readonly authConfig: AuthConfigService,
  ) {}

  @Public()
  @Sse('events')
  async events(
    @Query('token') queryToken?: string,
    @Headers('authorization') authHeader?: string,
  ): Promise<Observable<MessageEvent>> {
    const bearerToken = authHeader?.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : undefined;
    const token = queryToken?.trim() || bearerToken;

    if (!token) {
      throw new UnauthorizedException('Realtime stream requires access token');
    }

    let payload: { role?: string; school_id?: string | null };
    try {
      payload = await this.jwtService.verifyAsync<{
        role?: string;
        school_id?: string | null;
      }>(token, {
        secret: this.authConfig.jwtSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    return this.realtime.stream({
      role: payload.role,
      schoolId: payload.school_id ?? null,
    });
  }
}
