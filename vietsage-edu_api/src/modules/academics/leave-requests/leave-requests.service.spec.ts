import { ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service';
import type { AccessScopeResolver } from '../../identity-access/access-scope.resolver';
import type { AuditService } from '../../identity-access/audit/audit.service';
import { LeaveRequestsService } from './leave-requests.service';

describe('LeaveRequestsService', () => {
  it('blocks student-scoped user from creating leave request for another student', async () => {
    const prisma = { leaveRequest: { create: jest.fn() } };
    const audit = { recordEvent: jest.fn() };
    const scopeResolver = {
      resolve: jest.fn().mockResolvedValue({
        type: 'student',
        studentIds: ['stu-own'],
      }),
    };

    const service = new LeaveRequestsService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
      scopeResolver as unknown as AccessScopeResolver,
    );
    await expect(
      service.create(
        {
          student_id: 'stu-other',
          student_name: 'Other',
          class_name: '10A1',
          start_date: '2026-12-10',
          end_date: '2026-12-11',
          reason: 'Ốm',
          phone: '0988123456',
        },
        { id: 'acc-1', username: 'parent', role: 'parent' },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates leave request and returns snake_case DTO', async () => {
    const prisma = {
      leaveRequest: {
        create: jest.fn().mockResolvedValue({
          id: 'lr-1',
          studentId: 'stu-1',
          studentName: 'Nguyễn Minh Quân',
          className: '10A1',
          startDate: new Date('2026-12-10T00:00:00Z'),
          endDate: new Date('2026-12-11T00:00:00Z'),
          reason: 'Sốt cao',
          phone: '0988123456',
          status: 'PENDING',
          reviewNote: null,
          reviewedById: null,
          createdAt: new Date('2026-12-05T00:00:00Z'),
          updatedAt: new Date('2026-12-05T00:00:00Z'),
        }),
      },
    };
    const audit = { recordEvent: jest.fn() };
    const service = new LeaveRequestsService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
    );

    const res = await service.create({
      student_id: 'stu-1',
      student_name: 'Nguyễn Minh Quân',
      class_name: '10A1',
      start_date: '2026-12-10',
      end_date: '2026-12-11',
      reason: 'Sốt cao',
      phone: '0988123456',
    });

    expect(res.success).toBe(true);
    expect(res.data.student_name).toBe('Nguyễn Minh Quân');
    expect(res.data.start_date).toBe('2026-12-10');
    expect(res.data.status).toBe('PENDING');
  });
});
