import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcrypt';
import type { AccountRole, Prisma } from '@prisma/client';
import { ok } from '../../common/http/api-response';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import {
  assertSameSchool,
  getActorSchoolId,
} from '../../common/auth/tenant-scope';
import { PrismaService } from '../../prisma/prisma.service';
import { isPermissionKey } from '../identity-access/permissions/permission.registry';
import type { PermissionKey } from '../identity-access/permissions/permission.registry';
import type {
  CreateUserRequestDto,
  DisableUserResponseDto,
  ResetPasswordRequestDto,
  ResetPasswordResponseDto,
  UpdateUserRequestDto,
  UserDetailDto,
  UserListQueryDto,
  UserListResponseDto,
  UserSummaryDto,
} from './dto/user-management.dto';

type AccountStudentLinkRow = {
  relationship: 'guardian' | 'student' | 'teacher';
  student: {
    id: string;
    code: string;
    fullName: string;
    grade: string | null;
    className: string;
    isActive: boolean;
    academicStatus?: string;
    enrollments?: Array<{
      class: {
        id: string;
        code: string;
        displayName: string;
        academicYearId: string;
        academicYear?: { code: string };
      };
    }>;
  };
};

type AccountClassRow = {
  id: string;
  code: string;
  displayName: string;
  academicYearId: string;
};

type AccountWithPermissions = {
  id: string;
  username: string;
  displayName: string;
  role: AccountRole;
  schoolId?: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  permissions: Array<{ permissionKey: string }>;
  roleAssignments?: Array<{ role?: { code: string } }>;
  studentLinks?: AccountStudentLinkRow[];
  homeroomClasses?: AccountClassRow[];
  subjectTeacherAssignments?: Array<{ class: AccountClassRow }>;
};

const BASE_ACCOUNT_ROLES = new Set<string>(['admin', 'teacher', 'parent']);
const SCHOOL_ADMIN_MANAGED_ROLES = new Set<string>(['teacher', 'parent']);

const userSummarySelect = {
  id: true,
  username: true,
  displayName: true,
  role: true,
  schoolId: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  roleAssignments: {
    select: {
      role: {
        select: {
          code: true,
        },
      },
    },
  },
  studentLinks: {
    where: { isActive: true },
    select: {
      relationship: true,
      student: {
        select: {
          id: true,
          code: true,
          fullName: true,
          grade: true,
          className: true,
          isActive: true,
          academicStatus: true,
          enrollments: {
            where: { isActive: true },
            take: 1,
            orderBy: { createdAt: 'desc' },
            select: {
              class: {
                select: {
                  id: true,
                  code: true,
                  displayName: true,
                  academicYearId: true,
                  academicYear: { select: { code: true } },
                },
              },
            },
          },
        },
      },
    },
  },
  homeroomClasses: {
    where: { isActive: true },
    select: {
      id: true,
      code: true,
      displayName: true,
      academicYearId: true,
    },
  },
  subjectTeacherAssignments: {
    where: { isActive: true },
    select: {
      class: {
        select: {
          id: true,
          code: true,
          displayName: true,
          academicYearId: true,
        },
      },
    },
  },
} satisfies Prisma.AccountSelect;

const userDetailSelect = {
  ...userSummarySelect,
  permissions: { select: { permissionKey: true } },
} satisfies Prisma.AccountSelect;

@Injectable()
export class UserManagementService {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(query: UserListQueryDto, actor?: AuthenticatedUser) {
    const page = this.positiveInt(query.page, 1);
    const pageSize = Math.min(this.positiveInt(query.page_size, 20), 100);
    const where: Prisma.AccountWhereInput = {};
    const andFilters: Prisma.AccountWhereInput[] = [];
    const actorSchoolId = getActorSchoolId(actor);
    if (actorSchoolId) {
      where.schoolId = actorSchoolId;
      where.role = { not: 'super_admin' };
    }

    if (query.q) {
      andFilters.push({
        OR: [
          { username: { contains: query.q, mode: 'insensitive' } },
          { displayName: { contains: query.q, mode: 'insensitive' } },
          {
            studentLinks: {
              some: {
                isActive: true,
                student: {
                  OR: [
                    { fullName: { contains: query.q, mode: 'insensitive' } },
                    { code: { contains: query.q, mode: 'insensitive' } },
                    { className: { contains: query.q, mode: 'insensitive' } },
                  ],
                },
              },
            },
          },
        ],
      });
    }
    if (query.role) {
      if (BASE_ACCOUNT_ROLES.has(query.role)) {
        andFilters.push({
          OR: [
            { role: query.role as AccountRole },
            {
              roleAssignments: {
                some: {
                  role: {
                    code: query.role,
                  },
                },
              },
            },
          ],
        });
      } else {
        andFilters.push({
          roleAssignments: {
            some: {
              role: {
                code: query.role,
              },
            },
          },
        });
      }
    }

    const effectiveStudentStatus =
      query.student_status ??
      (query.class_id || query.class_name ? 'active' : undefined);

    if (
      query.class_id ||
      query.class_name ||
      effectiveStudentStatus === 'active' ||
      effectiveStudentStatus === 'inactive'
    ) {
      const studentCondition: Prisma.StudentWhereInput = {};
      if (effectiveStudentStatus === 'active') {
        studentCondition.isActive = true;
        studentCondition.academicStatus = 'active';
      } else if (effectiveStudentStatus === 'inactive') {
        studentCondition.OR = [
          { isActive: false },
          { academicStatus: { not: 'active' } },
        ];
      }

      if (query.class_id) {
        studentCondition.enrollments = {
          some: {
            classId: query.class_id,
            isActive: true,
            ...(query.academic_year_id
              ? { class: { academicYearId: query.academic_year_id } }
              : {}),
          },
        };
      } else if (query.class_name) {
        const classMatchOr: Prisma.StudentWhereInput[] = [
          {
            enrollments: {
              some: {
                isActive: true,
                class: {
                  code: query.class_name,
                  ...(query.academic_year_id
                    ? { academicYearId: query.academic_year_id }
                    : {}),
                },
              },
            },
          },
          ...(query.academic_year_id ? [] : [{ className: query.class_name }]),
        ];
        studentCondition.AND = [{ OR: classMatchOr }];
      }

      if (query.class_id || query.class_name) {
        const classTargetWhere: Prisma.SchoolClassWhereInput = {
          ...(query.class_id
            ? { id: query.class_id }
            : { code: query.class_name }),
          ...(query.academic_year_id
            ? { academicYearId: query.academic_year_id }
            : {}),
        };
        andFilters.push({
          OR: [
            {
              studentLinks: {
                some: {
                  isActive: true,
                  student: studentCondition,
                },
              },
            },
            {
              homeroomClasses: {
                some: {
                  isActive: true,
                  ...classTargetWhere,
                },
              },
            },
            {
              subjectTeacherAssignments: {
                some: {
                  isActive: true,
                  class: classTargetWhere,
                },
              },
            },
          ],
        });
      } else {
        andFilters.push({
          studentLinks: {
            some: {
              isActive: true,
              student: studentCondition,
            },
          },
        });
      }
    }

    if (andFilters.length > 0) {
      where.AND = andFilters;
    }
    if (query.is_active !== undefined) {
      where.isActive = this.booleanQuery(query.is_active);
    }

    const [items, total] = await Promise.all([
      this.prisma.account.findMany({
        where,
        select: userSummarySelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.account.count({ where }),
    ]);

    return ok<UserListResponseDto>({
      items: items.map((account) => this.toSummaryDto(account)),
      page,
      page_size: pageSize,
      total,
    });
  }

  async getUser(id: string, actor?: AuthenticatedUser) {
    const account = await this.findAccountOrThrow(id);
    assertSameSchool(actor, account.schoolId, 'tài khoản');
    return ok(this.toDetailDto(account));
  }

  async createUser(payload: CreateUserRequestDto, actor?: AuthenticatedUser) {
    this.assertCanManageRole(actor, payload.role);
    const actorSchoolId = getActorSchoolId(actor);
    const permissionKeys = await this.validPermissionKeys(
      payload.permission_keys,
    );

    const baseRole = this.resolveBaseRole(payload.role);
    const studentIds =
      payload.student_ids !== undefined
        ? [...new Set(payload.student_ids.filter(Boolean))]
        : undefined;
    if (studentIds && studentIds.length > 0) {
      const foundStudents = await this.prisma.student.findMany({
        where: {
          id: { in: studentIds },
          ...(actorSchoolId ? { schoolId: actorSchoolId } : {}),
        },
        select: { id: true },
      });
      if (foundStudents.length !== studentIds.length) {
        throw new BadRequestException('One or more student IDs are invalid');
      }
    }

    try {
      const account = await this.prisma.$transaction(async (tx) => {
        const created = await tx.account.create({
          data: {
            username: payload.username,
            displayName: payload.display_name,
            role: baseRole,
            ...(actorSchoolId ? { schoolId: actorSchoolId } : {}),
            passwordHash: await hash(payload.password, 12),
          },
          select: { id: true },
        });

        if (tx.role) {
          const targetRoleRecord = await tx.role.findUnique({
            where: { code: payload.role },
            select: { id: true },
          });

          if (targetRoleRecord) {
            await tx.accountRoleAssignment.create({
              data: {
                accountId: created.id,
                roleId: targetRoleRecord.id,
              },
            });
          }
        }

        await tx.accountPermission.createMany({
          data: permissionKeys.map((permissionKey) => ({
            accountId: created.id,
            permissionKey,
          })),
          skipDuplicates: true,
        });

        if (studentIds && studentIds.length > 0 && tx.studentAccountLink) {
          await tx.studentAccountLink.createMany({
            data: studentIds.map((studentId) => ({
              studentId,
              accountId: created.id,
              relationship: 'guardian',
              isActive: true,
            })),
            skipDuplicates: true,
          });
        }

        return tx.account.findUnique({
          where: { id: created.id },
          select: userDetailSelect,
        });
      });

      if (!account) {
        throw new NotFoundException('User was not created');
      }

      return ok(this.toDetailDto(account));
    } catch (error) {
      this.mapPrismaWriteError(error);
    }
  }

  async updateUser(
    id: string,
    payload: UpdateUserRequestDto,
    actor: AuthenticatedUser | undefined,
  ) {
    const existing = await this.findAccountOrThrow(id);
    assertSameSchool(actor, existing.schoolId, 'tài khoản');
    const effectiveExistingRole =
      existing.roleAssignments?.[0]?.role?.code || existing.role;
    this.assertCanManageRole(actor, effectiveExistingRole);

    if (payload.role !== undefined) {
      this.assertCanManageRole(actor, payload.role);
    }

    const permissionKeys =
      payload.permission_keys === undefined
        ? undefined
        : await this.validPermissionKeys(payload.permission_keys);

    if (
      effectiveExistingRole === 'admin' &&
      existing.isActive &&
      ((payload.role !== undefined && payload.role !== 'admin') ||
        payload.is_active === false ||
        (permissionKeys !== undefined &&
          !permissionKeys.includes('users.manage')))
    ) {
      await this.assertNotLastActiveAdmin(id);
    }

    const studentIds =
      payload.student_ids !== undefined
        ? [...new Set(payload.student_ids.filter(Boolean))]
        : undefined;
    if (studentIds && studentIds.length > 0) {
      const foundStudents = await this.prisma.student.findMany({
        where: { id: { in: studentIds } },
        select: { id: true },
      });
      if (foundStudents.length !== studentIds.length) {
        throw new BadRequestException('One or more student IDs are invalid');
      }
    }

    const account = await this.prisma.$transaction(async (tx) => {
      if (permissionKeys !== undefined) {
        await tx.accountPermission.deleteMany({ where: { accountId: id } });
        await tx.accountPermission.createMany({
          data: permissionKeys.map((permissionKey) => ({
            accountId: id,
            permissionKey,
          })),
          skipDuplicates: true,
        });
      }

      let baseRole: AccountRole | undefined = undefined;
      if (payload.role !== undefined) {
        baseRole = this.resolveBaseRole(payload.role);

        if (tx.role) {
          const targetRoleRecord = await tx.role.findUnique({
            where: { code: payload.role },
            select: { id: true },
          });

          if (targetRoleRecord) {
            await tx.accountRoleAssignment.deleteMany({
              where: { accountId: id },
            });
            await tx.accountRoleAssignment.create({
              data: {
                accountId: id,
                roleId: targetRoleRecord.id,
              },
            });
          }
        }
      }

      await tx.account.update({
        where: { id },
        data: {
          ...(payload.display_name !== undefined
            ? { displayName: payload.display_name }
            : {}),
          ...(baseRole !== undefined ? { role: baseRole } : {}),
          ...(payload.is_active !== undefined
            ? { isActive: payload.is_active }
            : {}),
        },
      });

      if (studentIds !== undefined && tx.studentAccountLink) {
        await tx.studentAccountLink.deleteMany({
          where: { accountId: id, relationship: 'guardian' },
        });
        if (studentIds.length > 0) {
          await tx.studentAccountLink.createMany({
            data: studentIds.map((studentId) => ({
              studentId,
              accountId: id,
              relationship: 'guardian',
              isActive: true,
            })),
            skipDuplicates: true,
          });
        }
      }

      return tx.account.findUnique({
        where: { id },
        select: userDetailSelect,
      });
    });

    if (!account) {
      throw new NotFoundException('User not found');
    }

    return ok(this.toDetailDto(account));
  }

  async disableUser(id: string, actor: AuthenticatedUser | undefined) {
    if (actor?.id === id) {
      throw new ForbiddenException('Users cannot disable their own account');
    }

    const account = await this.findAccountOrThrow(id);
    assertSameSchool(actor, account.schoolId, 'tài khoản');
    const effectiveRole =
      account.roleAssignments?.[0]?.role?.code || account.role;
    this.assertCanManageRole(actor, effectiveRole);
    if (effectiveRole === 'admin') {
      await this.assertNotLastActiveAdmin(id);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.account.update({ where: { id }, data: { isActive: false } });
      await tx.refreshSession.updateMany({
        where: { accountId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return ok<DisableUserResponseDto>({ disabled: true });
  }

  async resetPassword(
    id: string,
    payload: ResetPasswordRequestDto,
    actor?: AuthenticatedUser,
  ) {
    const account = await this.findAccountOrThrow(id);
    assertSameSchool(actor, account.schoolId, 'tài khoản');
    const effectiveRole =
      account.roleAssignments?.[0]?.role?.code || account.role;
    this.assertCanManageRole(actor, effectiveRole);
    const passwordHash = await hash(payload.password, 12);

    await this.prisma.$transaction(async (tx) => {
      await tx.account.update({
        where: { id },
        data: { passwordHash },
      });
      await tx.refreshSession.updateMany({
        where: { accountId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });

    return ok<ResetPasswordResponseDto>({ reset: true });
  }

  private validPermissionKeys(keys: string[]): Promise<PermissionKey[]> {
    const permissionKeys = keys.filter(isPermissionKey);
    if (permissionKeys.length !== keys.length) {
      throw new BadRequestException('One or more permission keys are invalid');
    }

    return this.prisma.permission
      .findMany({
        where: { key: { in: permissionKeys } },
        select: { key: true },
      })
      .then((permissions) => {
        const persistedKeys = new Set(
          permissions.map((permission) => permission.key),
        );
        if (persistedKeys.size !== permissionKeys.length) {
          throw new BadRequestException(
            'One or more permission keys do not exist',
          );
        }
        return permissionKeys;
      });
  }

  private assertCanManageRole(
    actor: AuthenticatedUser | undefined,
    targetRole: string,
  ): void {
    if (!BASE_ACCOUNT_ROLES.has(targetRole)) {
      throw new BadRequestException(
        'Vai trò không hợp lệ. Hệ thống chỉ hỗ trợ: admin, teacher, parent',
      );
    }
    if (
      actor &&
      actor.role !== 'super_admin' &&
      actor.schoolId &&
      !SCHOOL_ADMIN_MANAGED_ROLES.has(targetRole)
    ) {
      throw new ForbiddenException(
        'Admin trường chỉ được cấp phát và quản lý tài khoản Giáo viên (teacher) và Phụ huynh (parent).',
      );
    }
  }

  private async findAccountOrThrow(
    id: string,
  ): Promise<AccountWithPermissions> {
    const account = await this.prisma.account.findUnique({
      where: { id },
      select: userDetailSelect,
    });

    if (!account) {
      throw new NotFoundException('User not found');
    }

    return account;
  }

  private async assertNotLastActiveAdmin(id: string): Promise<void> {
    const activeAdmins = await this.prisma.account.count({
      where: { role: 'admin', isActive: true, NOT: { id } },
    });
    if (activeAdmins === 0) {
      throw new ForbiddenException('Cannot remove the last active admin');
    }
  }

  private resolveBaseRole(roleCode: string): AccountRole {
    if (roleCode === 'admin') return 'admin';
    if (roleCode === 'teacher') return 'teacher';
    if (roleCode === 'parent') return 'parent';
    throw new BadRequestException(
      'Vai trò không hợp lệ. Hệ thống chỉ hỗ trợ: admin, teacher, parent',
    );
  }

  private toSummaryDto(
    account: Omit<AccountWithPermissions, 'permissions'>,
  ): UserSummaryDto {
    const effectiveRole =
      account.roleAssignments?.[0]?.role?.code || account.role;
    const linkedStudents: NonNullable<UserSummaryDto['linked_students']> = (
      account.studentLinks ?? []
    ).map((link) => {
      const activeEnrollment = link.student.enrollments?.[0]?.class;
      return {
        student_id: link.student.id,
        student_code: link.student.code,
        full_name: link.student.fullName,
        grade: link.student.grade,
        class_name: activeEnrollment?.code || link.student.className,
        is_active: link.student.isActive,
        academic_status:
          link.student.academicStatus ??
          (link.student.isActive ? 'active' : 'dropped_out'),
        relationship: link.relationship,
        active_class: activeEnrollment
          ? {
              id: activeEnrollment.id,
              code: activeEnrollment.code,
              display_name: activeEnrollment.displayName,
              academic_year_id: activeEnrollment.academicYearId,
              academic_year_code: activeEnrollment.academicYear?.code ?? '',
            }
          : null,
      };
    });

    const homeroomClasses = (account.homeroomClasses ?? []).map((cls) => ({
      id: cls.id,
      code: cls.code,
      display_name: cls.displayName,
      academic_year_id: cls.academicYearId,
    }));

    const teachingMap = new Map<
      string,
      NonNullable<UserSummaryDto['teaching_classes']>[number]
    >();
    for (const assignment of account.subjectTeacherAssignments ?? []) {
      if (assignment.class && !teachingMap.has(assignment.class.id)) {
        teachingMap.set(assignment.class.id, {
          id: assignment.class.id,
          code: assignment.class.code,
          display_name: assignment.class.displayName,
          academic_year_id: assignment.class.academicYearId,
        });
      }
    }

    return {
      id: account.id,
      username: account.username,
      display_name: account.displayName,
      role: effectiveRole,
      base_role: account.role,
      is_active: account.isActive,
      linked_students: linkedStudents,
      homeroom_classes: homeroomClasses,
      teaching_classes: Array.from(teachingMap.values()),
      created_at: account.createdAt.toISOString(),
      updated_at: account.updatedAt.toISOString(),
    };
  }

  private toDetailDto(account: AccountWithPermissions): UserDetailDto {
    return {
      ...this.toSummaryDto(account),
      permission_keys: account.permissions
        .map((permission) => permission.permissionKey)
        .filter(isPermissionKey),
    };
  }

  private positiveInt(
    value: string | number | undefined,
    fallback: number,
  ): number {
    const parsed = Number(value ?? fallback);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
  }

  private booleanQuery(value: string | boolean): boolean {
    return value === true || value === 'true';
  }

  private mapPrismaWriteError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Username already exists');
    }
    throw error;
  }
}
