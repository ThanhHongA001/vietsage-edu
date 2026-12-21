import { Global, Module } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthConfigService } from '../../modules/identity-access/config/auth-config.service';
import { RealtimeController } from './realtime.controller';
import { RealtimeMutationInterceptor } from './realtime-mutation.interceptor';
import { RealtimeService } from './realtime.service';

@Global()
@Module({
  imports: [JwtModule.register({})],
  controllers: [RealtimeController],
  providers: [
    AuthConfigService,
    RealtimeService,
    {
      provide: APP_INTERCEPTOR,
      useClass: RealtimeMutationInterceptor,
    },
  ],
  exports: [RealtimeService],
})
export class RealtimeModule {}
