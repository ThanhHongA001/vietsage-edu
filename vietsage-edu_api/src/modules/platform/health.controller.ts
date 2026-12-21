import { Controller, Get } from '@nestjs/common';
import * as os from 'node:os';
import { Public } from '../../common/auth/public.decorator';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';

@Public()
@Controller('api/v1/health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async check() {
    let dbStatus: 'ok' | 'error' = 'ok';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      dbStatus = 'error';
    }

    const mem = process.memoryUsage();
    return ok({
      status: dbStatus === 'ok' ? 'ok' : 'degraded',
      database: dbStatus,
      version: '2.0.0',
      service: 'VietSage Education Backend API',
      system: {
        uptime_seconds: Math.floor(process.uptime()),
        cpu_cores: os.cpus().length,
        memory_heap_used_mb:
          Math.round((mem.heapUsed / 1024 / 1024) * 100) / 100,
        memory_heap_total_mb:
          Math.round((mem.heapTotal / 1024 / 1024) * 100) / 100,
        memory_rss_mb: Math.round((mem.rss / 1024 / 1024) * 100) / 100,
        platform: process.platform,
        node_version: process.version,
      },
      timestamp: new Date().toISOString(),
    });
  }
}
