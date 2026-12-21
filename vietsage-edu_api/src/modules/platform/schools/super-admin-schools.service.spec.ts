import { ConflictException, NotFoundException } from '@nestjs/common';
import { SuperAdminSchoolsService } from './super-admin-schools.service';

describe('SuperAdminSchoolsService', () => {
  function makePrisma() {
    return {
      schoolProfile: {
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      account: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      student: { count: jest.fn().mockResolvedValue(0) },
      teacher: { count: jest.fn().mockResolvedValue(0) },
      schoolClass: { count: jest.fn().mockResolvedValue(0) },
      role: { findUnique: jest.fn().mockResolvedValue({ id: 'role-admin' }) },
      accountRoleAssignment: { create: jest.fn().mockResolvedValue(undefined) },
      accountPermission: {
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      refreshSession: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      $transaction: jest.fn(),
    };
  }

  it('creates a school and provisions an inline school admin atomically', async () => {
    const prisma = makePrisma();
    prisma.schoolProfile.findUnique.mockResolvedValue(null);
    prisma.$transaction.mockImplementation(
      async (cb: (tx: typeof prisma) => Promise<unknown>) => {
        prisma.schoolProfile.create.mockResolvedValue({
          id: 'school-a',
          code: 'THPTA',
          name: 'Trường THPT A',
          address: 'Hà Nội',
          phone: null,
          email: null,
          website: null,
          principalName: null,
          principalEmail: null,
          principalPhone: null,
          description: null,
          establishedYear: null,
          status: 'ACTIVE',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        prisma.account.create.mockResolvedValue({
          id: 'admin-a',
          username: 'admin_a',
          displayName: 'Admin Trường A',
          email: null,
          phone: null,
          role: 'admin',
          schoolId: 'school-a',
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        return cb(prisma);
      },
    );

    const service = new SuperAdminSchoolsService(prisma as never);
    const res = await service.createSchool({
      code: 'THPTA',
      name: 'Trường THPT A',
      address: 'Hà Nội',
      admin_account: {
        username: 'admin_a',
        display_name: 'Admin Trường A',
        password: 'Password123!',
        email: null,
        phone: null,
      },
    });

    expect(res.success).toBe(true);
    expect(res.data.school.code).toBe('THPTA');
    expect(res.data.admin_account?.username).toBe('admin_a');
    expect(prisma.accountPermission.createMany).toHaveBeenCalled();
  });

  it('rejects deleting a school that still has accounts', async () => {
    const prisma = makePrisma();
    prisma.schoolProfile.findUnique.mockResolvedValue({
      id: 'school-a',
      name: 'Trường A',
    });
    prisma.account.count.mockResolvedValue(2);

    const service = new SuperAdminSchoolsService(prisma as never);
    await expect(service.deleteSchool('school-a')).rejects.toThrow(
      ConflictException,
    );
  });

  it('throws NotFoundException when resetting password of non-existent school admin', async () => {
    const prisma = makePrisma();
    prisma.account.findFirst.mockResolvedValue(null);

    const service = new SuperAdminSchoolsService(prisma as never);
    await expect(
      service.resetSchoolAdminPassword('missing-id', {
        new_password: 'NewPassword123!',
      }),
    ).rejects.toThrow(NotFoundException);
  });
});
