import type { AppLogger } from '../../common/logger/app-logger.service';
import type { PrismaService } from '../../prisma/prisma.service';
import { Hn212AdapterService } from './hn212-adapter.service';

describe('Hn212AdapterService', () => {
  it('stores incoming HN212 scan event in Prisma and updates device counters', async () => {
    const prisma = {
      device: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'dev-1',
          deviceCode: 'HN212-01',
          isActive: true,
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      deviceAttendanceEvent: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'evt-row-1',
          eventId: 'evt-001',
          studentId: 'stu-1',
          studentCode: 'HS001',
          studentName: 'Nguyễn Minh Quân',
          className: '10A1',
          occurredAt: new Date('2026-12-05T07:15:00Z'),
          method: 'face',
          direction: 'check_in',
        }),
      },
      student: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'stu-1',
          code: 'HS001',
          fullName: 'Nguyễn Minh Quân',
          className: '10A1',
        }),
      },
    };

    const logger = { logHn212Event: jest.fn() };
    const adapter = new Hn212AdapterService(
      prisma as unknown as PrismaService,
      logger as unknown as AppLogger,
    );

    const res = await adapter.handleIncomingEvent({
      event_id: 'evt-001',
      device_code: 'HN212-01',
      student_code: 'HS001',
      occurred_at: '2026-12-05T07:15:00Z',
      method: 'FACE',
      direction: 'CHECK_IN',
    });

    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({
      duplicate: false,
      student_code: 'HS001',
    });
    expect(prisma.device.update).toHaveBeenCalledTimes(1);
    expect(prisma.deviceAttendanceEvent.create).toHaveBeenCalledTimes(1);
  });

  it('detects duplicate event_id idempotently', async () => {
    const prisma = {
      device: { findUnique: jest.fn().mockResolvedValue(null) },
      deviceAttendanceEvent: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'evt-row-1', eventId: 'evt-dup' }),
      },
    };
    const logger = { logHn212Event: jest.fn() };
    const adapter = new Hn212AdapterService(
      prisma as unknown as PrismaService,
      logger as unknown as AppLogger,
    );

    const res = await adapter.handleIncomingEvent({
      event_id: 'evt-dup',
      occurred_at: '2026-12-05T07:15:00Z',
    });

    expect(res.success).toBe(true);
    expect(res.data.duplicate).toBe(true);
  });
});
