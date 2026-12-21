import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../identity-access/audit/audit.service';
import { SchoolProfileService } from './school-profile.service';

describe('SchoolProfileService', () => {
  let service: SchoolProfileService;
  let prisma: {
    schoolProfile: {
      findFirst: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    academicYear: { findFirst: jest.Mock };
    semester: { findFirst: jest.Mock };
    student: { count: jest.Mock };
    account: { count: jest.Mock };
    schoolClass: { count: jest.Mock };
    subjectTeacherAssignment: { findMany: jest.Mock };
  };
  let auditService: { record: jest.Mock };

  const mockActor: AuthenticatedUser = {
    id: 'usr-admin',
    username: 'admin_test',
    role: 'school_principal',
    permissions: ['school.profile.read', 'school.profile.manage'],
  };

  const mockProfile = {
    id: 'school-default',
    code: 'MYLTV',
    name: 'Trường THCS & THPT Lương Thế Vinh',
    address: 'Tân Triều, Thanh Trì, Hà Nội',
    phone: '024 3568 2603',
    email: 'c3luongthevinh@hanoiedu.vn',
    website: 'https://luongthevinh.com.vn',
    principalName: 'Nguyễn Quốc Bình',
    principalEmail: 'hieu-truong@luongthevinh.com.vn',
    principalPhone: '0912 345 678',
    logoUrl: null,
    description: null,
    establishedYear: 1989,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    prisma = {
      schoolProfile: {
        findFirst: jest.fn().mockResolvedValue(mockProfile),
        create: jest.fn().mockResolvedValue(mockProfile),
        update: jest.fn().mockResolvedValue(mockProfile),
      },
      academicYear: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'year-1',
          code: '2025-2026',
          displayName: 'Năm học 2025-2026',
          isCurrent: true,
        }),
      },
      semester: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sem-2',
          code: 'semester-2',
          displayName: 'Học kỳ 2',
          isCurrent: true,
        }),
      },
      student: { count: jest.fn().mockResolvedValue(1250) },
      account: { count: jest.fn().mockResolvedValue(85) },
      schoolClass: { count: jest.fn().mockResolvedValue(32) },
      subjectTeacherAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue(new Array(14).fill({ subjectId: 'sub-1' })),
      },
    };

    auditService = {
      record: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SchoolProfileService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: auditService },
      ],
    }).compile();

    service = module.get<SchoolProfileService>(SchoolProfileService);
  });

  it('gets single-school profile with academic context and quick stats', async () => {
    const result = await service.getProfile(mockActor);

    expect(result.success).toBe(true);
    expect(result.data.school_info.code).toBe('MYLTV');
    expect(result.data.contact.phone).toBe('024 3568 2603');
    expect(result.data.principal_info.name).toBe('Nguyễn Quốc Bình');
    expect(result.data.quick_stats).toEqual({
      students_count: 1250,
      teachers_count: 85,
      classes_count: 32,
      subjects_count: 14,
    });
  });

  it('updates school profile when actor has principal or super_admin role', async () => {
    const updateDto = { address: 'Cơ sở mới, Hà Nội', phone: '024 9999 8888' };
    const result = await service.updateProfile(updateDto, mockActor);

    expect(result.success).toBe(true);
    expect(prisma.schoolProfile.update).toHaveBeenCalledWith({
      where: { id: 'school-default' },
      data: { address: 'Cơ sở mới, Hà Nội', phone: '024 9999 8888' },
    });
    expect(auditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'academics.school_profile.update',
      }),
    );
  });

  it('rejects update if actor lacks permission', async () => {
    const unauthorizedActor: AuthenticatedUser = {
      id: 'usr-student',
      username: 'student_test',
      role: 'student',
      permissions: [],
    };

    await expect(
      service.updateProfile({ name: 'Hacked School' }, unauthorizedActor),
    ).rejects.toThrow(ForbiddenException);
  });
});
