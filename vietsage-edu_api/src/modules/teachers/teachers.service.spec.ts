import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from '../identity-access/audit/audit.service';
import { TeachersService } from './teachers.service';

describe('TeachersService', () => {
  const sampleTeacher = {
    id: 'teacher-1',
    code: 'GV001',
    fullName: 'Cô Vũ Thị Hằng',
    email: 'hang.vt@vietsage.edu.vn',
    phone: '0912345678',
    department: 'Toán - Tin',
    schoolLevel: 'THPT',
    homeroomClass: '10A1',
    subjectsJson: ['Toán học'],
    status: 'ACTIVE',
    avatarUrl: null,
    joinDate: '2021-08-15',
    accountId: null,
    createdAt: new Date('2026-10-01T00:00:00Z'),
    updatedAt: new Date('2026-10-01T00:00:00Z'),
  };

  it('lists teachers in snake_case envelope', async () => {
    const prisma = {
      teacher: { findMany: jest.fn().mockResolvedValue([sampleTeacher]) },
    };
    const audit = { recordEvent: jest.fn() };
    const service = new TeachersService(
      prisma as unknown as PrismaService,
      audit as unknown as AuditService,
    );

    const res = await service.list({ department: 'Toán - Tin' });
    expect(res.success).toBe(true);
    expect(res.data.total).toBe(1);
    expect(res.data.items[0].full_name).toBe('Cô Vũ Thị Hằng');
    expect(res.data.items[0].homeroom_class).toBe('10A1');
  });

  it('throws ConflictException when creating duplicate teacher code/email', async () => {
    const prisma = {
      teacher: { findFirst: jest.fn().mockResolvedValue(sampleTeacher) },
    };
    const service = new TeachersService(
      prisma as unknown as PrismaService,
      { recordEvent: jest.fn() } as unknown as AuditService,
    );

    await expect(
      service.create({
        code: 'GV001',
        full_name: 'Duplicate',
        email: 'hang.vt@vietsage.edu.vn',
        phone: '0912345678',
        department: 'Toán',
        school_level: 'THPT',
        subjects: ['Toán'],
        status: 'ACTIVE',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('throws NotFoundException for unknown teacher id', async () => {
    const prisma = {
      teacher: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const service = new TeachersService(
      prisma as unknown as PrismaService,
      { recordEvent: jest.fn() } as unknown as AuditService,
    );

    await expect(service.getById('missing')).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});
