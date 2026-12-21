import { BadRequestException, Injectable } from '@nestjs/common';
import type { DeviceDirection, DeviceMethod, Prisma } from '@prisma/client';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';
import { AppLogger } from '../../common/logger/app-logger.service';
import type {
  DeviceEventQueryDto,
  Hn212EventPayloadDto,
} from './devices.validation';

@Injectable()
export class Hn212AdapterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLogger,
  ) {}

  async handleIncomingEvent(payload: Hn212EventPayloadDto) {
    const eventId =
      payload.event_id ?? payload.eventId ?? payload.recordId ?? payload.id;
    const deviceCode =
      payload.device_code ?? payload.deviceCode ?? payload.serialNumber;
    const occurredAtRaw =
      payload.occurred_at ??
      payload.occurredAt ??
      payload.timestamp ??
      payload.time;
    const studentCode =
      payload.student_code ??
      payload.studentCode ??
      payload.user_code ??
      payload.userCode ??
      payload.user_id ??
      payload.userId;

    if (!eventId || !occurredAtRaw) {
      throw new BadRequestException({
        message: 'event_id and occurred_at are required',
        details: [
          {
            source: 'body',
            path: !eventId ? 'event_id' : 'occurred_at',
            message: 'Required field is missing',
          },
        ],
      });
    }

    const occurredAt = new Date(occurredAtRaw);
    if (Number.isNaN(occurredAt.getTime())) {
      throw new BadRequestException({
        message: 'occurred_at must be a valid ISO-8601 timestamp',
        details: [
          {
            source: 'body',
            path: 'occurred_at',
            message: 'Invalid timestamp',
          },
        ],
      });
    }

    const method = this.mapMethod(payload.method);
    const direction = this.mapDirection(payload.direction);

    let deviceId: string | undefined;
    if (deviceCode) {
      const device = await this.prisma.device.findUnique({
        where: { deviceCode },
      });
      if (device && device.isActive) {
        deviceId = device.id;
        await this.prisma.device.update({
          where: { id: device.id },
          data: {
            status: 'ONLINE',
            lastSeenAt: new Date(),
            totalScansToday: { increment: 1 },
          },
        });
      }
    }

    const existing = await this.prisma.deviceAttendanceEvent.findUnique({
      where: { eventId },
    });
    if (existing) {
      this.logger.logHn212Event({
        eventId: existing.eventId,
        deviceCode,
        method,
        direction,
        duplicate: true,
        raw: payload,
      });
      return ok({
        duplicate: true,
        event_id: existing.eventId,
        id: existing.id,
      });
    }

    const student = studentCode
      ? await this.prisma.student.findFirst({
          where: { OR: [{ code: studentCode }, { id: studentCode }] },
        })
      : null;

    const created = await this.prisma.deviceAttendanceEvent.create({
      data: {
        eventId,
        deviceId,
        studentId: student?.id ?? null,
        studentCode: student?.code ?? studentCode ?? null,
        studentName: student?.fullName ?? null,
        className: student?.className ?? null,
        occurredAt,
        method,
        direction,
        status: 'present',
        rawPayload: JSON.parse(
          JSON.stringify(payload),
        ) as Prisma.InputJsonValue,
      },
    });

    this.logger.logHn212Event({
      eventId: created.eventId,
      deviceCode,
      method,
      direction,
      duplicate: false,
      raw: payload,
    });

    return ok({
      duplicate: false,
      id: created.id,
      event_id: created.eventId,
      student_id: created.studentId,
      student_code: created.studentCode,
      student_name: created.studentName,
      class_name: created.className,
      method: created.method,
      direction: created.direction,
      occurred_at: created.occurredAt.toISOString(),
    });
  }

  async listEvents(query: DeviceEventQueryDto) {
    const where: Prisma.DeviceAttendanceEventWhereInput = {};
    if (query.class_name && query.class_name !== 'ALL') {
      where.className = query.class_name;
    }
    if (query.device_code) {
      where.device = { deviceCode: query.device_code };
    }

    const events = await this.prisma.deviceAttendanceEvent.findMany({
      where,
      include: {
        device: { select: { id: true, deviceCode: true, name: true } },
      },
      orderBy: { occurredAt: 'desc' },
      take: query.limit,
    });

    return ok({
      items: events.map((e) => ({
        id: e.id,
        event_id: e.eventId,
        device_id: e.deviceId,
        device_code: e.device?.deviceCode ?? null,
        device_name: e.device?.name ?? null,
        student_id: e.studentId,
        student_code: e.studentCode,
        student_name: e.studentName,
        class_name: e.className,
        occurred_at: e.occurredAt.toISOString(),
        method: e.method,
        direction: e.direction,
        status: e.status,
        created_at: e.createdAt.toISOString(),
      })),
      total: events.length,
    });
  }

  private mapMethod(raw?: string): DeviceMethod {
    const val = (raw ?? '').toLowerCase();
    if (val.includes('face')) return 'face';
    if (val.includes('finger')) return 'fingerprint';
    if (val.includes('card') || val.includes('rfid')) return 'card';
    if (val.includes('manual')) return 'manual';
    return 'unknown';
  }

  private mapDirection(raw?: string): DeviceDirection {
    const val = (raw ?? '').toLowerCase();
    if (val.includes('in')) return 'check_in';
    if (val.includes('out')) return 'check_out';
    return 'unknown';
  }
}
