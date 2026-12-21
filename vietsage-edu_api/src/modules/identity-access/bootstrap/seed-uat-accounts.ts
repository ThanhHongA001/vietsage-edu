import { hash } from 'bcrypt';
import type { AccountRole, PrismaClient } from '@prisma/client';
import type { PermissionKey } from '../permissions/permission.registry';
import {
  PARENT_DEFAULT_PERMISSIONS,
  TEACHER_DEFAULT_PERMISSIONS,
} from '../roles/default-roles';

const OBSOLETE_UAT_USERNAMES = [
  'uat-super-admin',
  'uat-principal',
  'uat-academic-mgr',
  'uat-academic-mgr-2',
  'uat-accountant',
  'uat-accountant-1',
  'uat-accountant-2',
  'uat-student',
];

const roleSeeds: Array<{
  username: string;
  displayName: string;
  role: Extract<AccountRole, 'admin' | 'teacher' | 'parent'>;
  customPassword?: string;
  permissionKeys: PermissionKey[];
  studentCode?: string;
  relationship?: 'guardian';
  homeroomClassCode?: string;
}> = [
  {
    username: 'uat-homeroom-teacher',
    displayName: 'Nguyễn Minh Quân (GVCN 6A1)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '6A1',
  },
  {
    username: 'uat-teacher-6a2',
    displayName: 'Trần Văn Bằng (GVCN 6A2)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '6A2',
  },
  {
    username: 'uat-teacher-7a1',
    displayName: 'Lê Thị Cúc (GVCN 7A1)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '7A1',
  },
  {
    username: 'uat-teacher-7a2',
    displayName: 'Phạm Văn Dung (GVCN 7A2)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '7A2',
  },
  {
    username: 'uat-teacher-8a1',
    displayName: 'Hoàng Thị Em (GVCN 8A1)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '8A1',
  },
  {
    username: 'uat-teacher-8a2',
    displayName: 'Vũ Văn Giang (GVCN 8A2)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '8A2',
  },
  {
    username: 'uat-teacher-9a1',
    displayName: 'Đặng Thị Hoa (GVCN 9A1)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
    homeroomClassCode: '9A1',
  },
  {
    username: 'uat-subject-teacher',
    displayName: 'Nguyễn Thu Hà (GV Bộ Môn Toán)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
  },
  {
    username: 'uat-teacher-english',
    displayName: 'Bùi Thị Yến (GV Tiếng Anh)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
  },
  {
    username: 'uat-teacher-physics',
    displayName: 'Ngô Văn Khoa (GV Vật Lý)',
    role: 'teacher',
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
  },
  {
    username: 'uat-parent',
    displayName: 'Phụ huynh HS-001',
    role: 'parent',
    permissionKeys: PARENT_DEFAULT_PERMISSIONS,
    studentCode: 'UAT-HS-001',
    relationship: 'guardian',
  },
];

export async function seedUatAccounts(
  prisma: PrismaClient,
  password: string,
): Promise<void> {
  if (password.length < 12) {
    throw new Error('UAT_ACCOUNT_PASSWORD must contain at least 12 characters');
  }

  // Cleanup obsolete test accounts from legacy roles
  await prisma.account.deleteMany({
    where: {
      OR: [
        { username: { in: OBSOLETE_UAT_USERNAMES } },
        { id: 'd6c396ef-ad3c-4bca-bdb8-99c61ee45b5c' },
      ],
    },
  });

  const defaultPasswordHash = await hash(password, 12);
  for (const seed of roleSeeds) {
    const passwordHash = seed.customPassword
      ? await hash(seed.customPassword, 12)
      : defaultPasswordHash;

    const permissionKeys = seed.permissionKeys;

    const account = await prisma.$transaction(async (tx) => {
      const persisted = await tx.permission.findMany({
        where: { key: { in: permissionKeys } },
        select: { key: true },
      });
      if (persisted.length !== permissionKeys.length) {
        throw new Error(`Missing permissions for ${seed.username}`);
      }
      const result = await tx.account.upsert({
        where: { username: seed.username },
        update: {
          displayName: seed.displayName,
          role: seed.role,
          isActive: true,
          passwordHash,
        },
        create: {
          username: seed.username,
          displayName: seed.displayName,
          role: seed.role,
          isActive: true,
          passwordHash,
        },
        select: { id: true },
      });

      await tx.accountPermission.deleteMany({
        where: { accountId: result.id },
      });

      if (permissionKeys.length > 0) {
        await tx.accountPermission.createMany({
          data: permissionKeys.map((permissionKey) => ({
            accountId: result.id,
            permissionKey,
          })),
        });
      }
      return result;
    });

    const targetRole = await prisma.role.findUnique({
      where: { code: seed.role },
      select: { id: true },
    });
    if (targetRole) {
      await prisma.accountRoleAssignment.deleteMany({
        where: { accountId: account.id },
      });
      await prisma.accountRoleAssignment.create({
        data: {
          accountId: account.id,
          roleId: targetRole.id,
        },
      });
    }

    if (seed.homeroomClassCode) {
      const targetClass = await prisma.schoolClass.findFirst({
        where: { code: seed.homeroomClassCode },
        select: { id: true },
      });
      if (targetClass) {
        await prisma.schoolClass.update({
          where: { id: targetClass.id },
          data: { homeroomTeacherId: account.id },
        });
      }
    }

    if (seed.studentCode) {
      const targetStudent = await prisma.student.findUnique({
        where: { code: seed.studentCode },
        select: { id: true },
      });

      if (targetStudent && seed.relationship) {
        const existingLink = await prisma.studentAccountLink.findFirst({
          where: {
            studentId: targetStudent.id,
            accountId: account.id,
          },
        });

        if (!existingLink) {
          await prisma.studentAccountLink.create({
            data: {
              studentId: targetStudent.id,
              accountId: account.id,
              relationship: seed.relationship,
            },
          });
        }
      }
    }
  }
}
