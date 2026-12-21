import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcrypt';
import type { Prisma } from '@prisma/client';
import { ok } from '../../../common/http/api-response';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { PrismaService } from '../../../prisma/prisma.service';
import { ADMIN_DEFAULT_PERMISSIONS } from '../../identity-access/roles/default-roles';
import type {
  CreateSchoolAdminDto,
  CreateSchoolDto,
  ResetSchoolAdminPasswordDto,
  UpdateSchoolAdminDto,
  UpdateSchoolDto,
} from './super-admin-schools.validation';

@Injectable()
export class SuperAdminSchoolsService {
  constructor(private readonly prisma: PrismaService) {}

  async getGlobalSummary() {
    const [
      schools,
      totalSchoolAdmins,
      totalTeachers,
      totalParents,
      totalStudents,
      totalClasses,
    ] = await Promise.all([
      this.prisma.schoolProfile.findMany({
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.account.count({ where: { role: 'admin' } }),
      this.prisma.account.count({ where: { role: 'teacher' } }),
      this.prisma.account.count({ where: { role: 'parent' } }),
      this.prisma.student.count({ where: { isActive: true } }),
      this.prisma.schoolClass.count({ where: { isActive: true } }),
    ]);

    const breakdown = await Promise.all(
      schools.map(async (school) => {
        const [
          adminsCount,
          teachersCount,
          parentsCount,
          studentsCount,
          classesCount,
        ] = await Promise.all([
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'admin' },
          }),
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'teacher' },
          }),
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'parent' },
          }),
          this.prisma.student.count({
            where: { schoolId: school.id, isActive: true },
          }),
          this.prisma.schoolClass.count({
            where: { schoolId: school.id, isActive: true },
          }),
        ]);

        return {
          id: school.id,
          code: school.code,
          name: school.name,
          status: school.status,
          is_active: school.isActive,
          admins_count: adminsCount,
          teachers_count: teachersCount,
          parents_count: parentsCount,
          students_count: studentsCount,
          classes_count: classesCount,
          created_at: school.createdAt.toISOString(),
        };
      }),
    );

    const activeSchools = schools.filter((s) => s.isActive).length;

    return ok({
      total_schools: schools.length,
      active_schools: activeSchools,
      suspended_schools: schools.length - activeSchools,
      total_school_admins: totalSchoolAdmins,
      total_teachers: totalTeachers,
      total_parents: totalParents,
      total_students: totalStudents,
      total_classes: totalClasses,
      schools: breakdown,
      server_time: new Date().toISOString(),
    });
  }

  async listSchools(q?: string) {
    const trimmed = q?.trim();
    const where: Prisma.SchoolProfileWhereInput = trimmed
      ? {
          OR: [
            { code: { contains: trimmed, mode: 'insensitive' } },
            { name: { contains: trimmed, mode: 'insensitive' } },
            { address: { contains: trimmed, mode: 'insensitive' } },
          ],
        }
      : {};

    const schools = await this.prisma.schoolProfile.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });

    const items = await Promise.all(
      schools.map(async (school) => {
        const [
          adminsCount,
          teachersCount,
          parentsCount,
          studentsCount,
          classesCount,
        ] = await Promise.all([
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'admin' },
          }),
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'teacher' },
          }),
          this.prisma.account.count({
            where: { schoolId: school.id, role: 'parent' },
          }),
          this.prisma.student.count({
            where: { schoolId: school.id, isActive: true },
          }),
          this.prisma.schoolClass.count({
            where: { schoolId: school.id, isActive: true },
          }),
        ]);

        return this.toSchoolDto(school, {
          adminsCount,
          teachersCount,
          parentsCount,
          studentsCount,
          classesCount,
        });
      }),
    );

    return ok({ items, total: items.length });
  }

  async createSchool(dto: CreateSchoolDto, _actor?: AuthenticatedUser) {
    void _actor;
    const existingCode = await this.prisma.schoolProfile.findUnique({
      where: { code: dto.code },
      select: { id: true },
    });
    if (existingCode) {
      throw new ConflictException(`Mã trường "${dto.code}" đã tồn tại.`);
    }

    if (dto.admin_account) {
      await this.assertUniqueAccountFields(
        dto.admin_account.username,
        dto.admin_account.email,
        dto.admin_account.phone,
      );
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const school = await tx.schoolProfile.create({
        data: {
          code: dto.code,
          name: dto.name,
          address: dto.address ?? null,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
          website: dto.website ?? null,
          principalName: dto.principal_name ?? null,
          principalEmail: dto.principal_email ?? null,
          principalPhone: dto.principal_phone ?? null,
          description: dto.description ?? null,
          establishedYear: dto.established_year ?? null,
          status: 'ACTIVE',
          isActive: true,
        },
      });

      let adminAccount: {
        id: string;
        username: string;
        display_name: string;
      } | null = null;

      if (dto.admin_account) {
        const createdAdmin = await this.createAdminInTransaction(tx, {
          schoolId: school.id,
          username: dto.admin_account.username,
          displayName: dto.admin_account.display_name,
          password: dto.admin_account.password,
          email: dto.admin_account.email ?? null,
          phone: dto.admin_account.phone ?? null,
        });
        adminAccount = {
          id: createdAdmin.id,
          username: createdAdmin.username,
          display_name: createdAdmin.displayName,
        };
      }

      return { school, adminAccount };
    });

    return ok({
      school: this.toSchoolDto(result.school, {
        adminsCount: result.adminAccount ? 1 : 0,
        teachersCount: 0,
        parentsCount: 0,
        studentsCount: 0,
        classesCount: 0,
      }),
      admin_account: result.adminAccount,
    });
  }

  async updateSchool(
    id: string,
    dto: UpdateSchoolDto,
    _actor?: AuthenticatedUser,
  ) {
    void _actor;
    const existing = await this.prisma.schoolProfile.findUnique({
      where: { id },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy trường học.');
    }

    if (dto.code && dto.code !== existing.code) {
      const dup = await this.prisma.schoolProfile.findUnique({
        where: { code: dto.code },
        select: { id: true },
      });
      if (dup) {
        throw new ConflictException(`Mã trường "${dto.code}" đã tồn tại.`);
      }
    }

    const nextIsActive =
      dto.is_active !== undefined
        ? dto.is_active
        : dto.status !== undefined
          ? dto.status === 'ACTIVE'
          : undefined;
    const nextStatus =
      dto.status !== undefined
        ? dto.status
        : dto.is_active !== undefined
          ? dto.is_active
            ? 'ACTIVE'
            : 'SUSPENDED'
          : undefined;

    const updated = await this.prisma.schoolProfile.update({
      where: { id },
      data: {
        ...(dto.code !== undefined && { code: dto.code }),
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.website !== undefined && { website: dto.website }),
        ...(dto.principal_name !== undefined && {
          principalName: dto.principal_name,
        }),
        ...(dto.principal_email !== undefined && {
          principalEmail: dto.principal_email,
        }),
        ...(dto.principal_phone !== undefined && {
          principalPhone: dto.principal_phone,
        }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.established_year !== undefined && {
          establishedYear: dto.established_year,
        }),
        ...(nextStatus !== undefined && { status: nextStatus }),
        ...(nextIsActive !== undefined && { isActive: nextIsActive }),
      },
    });

    if (nextIsActive === false) {
      const schoolAccounts = await this.prisma.account.findMany({
        where: { schoolId: id },
        select: { id: true },
      });
      if (schoolAccounts.length > 0) {
        await this.prisma.refreshSession.updateMany({
          where: {
            accountId: { in: schoolAccounts.map((a) => a.id) },
            revokedAt: null,
          },
          data: { revokedAt: new Date() },
        });
      }
    }

    return ok({ school: this.toSchoolDto(updated) });
  }

  async deleteSchool(id: string) {
    const existing = await this.prisma.schoolProfile.findUnique({
      where: { id },
      select: { id: true, name: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy trường học.');
    }

    const [accountsCount, studentsCount, teachersCount] = await Promise.all([
      this.prisma.account.count({ where: { schoolId: id } }),
      this.prisma.student.count({ where: { schoolId: id } }),
      this.prisma.teacher.count({ where: { schoolId: id } }),
    ]);

    if (accountsCount > 0 || studentsCount > 0 || teachersCount > 0) {
      throw new ConflictException(
        'Trường đang có tài khoản hoặc học sinh/giáo viên. Hãy tạm khóa trường thay vì xóa.',
      );
    }

    await this.prisma.schoolProfile.delete({ where: { id } });
    return ok({ deleted: true, id });
  }

  async listSchoolAdmins(query: { school_id?: string; q?: string }) {
    const trimmed = query.q?.trim();
    const where: Prisma.AccountWhereInput = {
      role: 'admin',
      ...(query.school_id ? { schoolId: query.school_id } : {}),
      ...(trimmed
        ? {
            OR: [
              { username: { contains: trimmed, mode: 'insensitive' } },
              { displayName: { contains: trimmed, mode: 'insensitive' } },
              { email: { contains: trimmed, mode: 'insensitive' } },
              { phone: { contains: trimmed, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const admins = await this.prisma.account.findMany({
      where,
      include: {
        school: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            isActive: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return ok({
      items: admins.map((a) => this.toSchoolAdminDto(a)),
      total: admins.length,
    });
  }

  async createSchoolAdmin(
    dto: CreateSchoolAdminDto,
    _actor?: AuthenticatedUser,
  ) {
    void _actor;
    const school = await this.prisma.schoolProfile.findUnique({
      where: { id: dto.school_id },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        isActive: true,
      },
    });
    if (!school) {
      throw new BadRequestException('Trường học không tồn tại.');
    }

    await this.assertUniqueAccountFields(dto.username, dto.email, dto.phone);

    const created = await this.prisma.$transaction((tx) =>
      this.createAdminInTransaction(tx, {
        schoolId: school.id,
        username: dto.username,
        displayName: dto.display_name,
        password: dto.password,
        email: dto.email ?? null,
        phone: dto.phone ?? null,
      }),
    );

    return ok({
      admin: this.toSchoolAdminDto({ ...created, school }),
    });
  }

  async updateSchoolAdmin(
    id: string,
    dto: UpdateSchoolAdminDto,
    _actor?: AuthenticatedUser,
  ) {
    void _actor;
    const existing = await this.prisma.account.findFirst({
      where: { id, role: 'admin' },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản Admin trường.');
    }

    if (dto.school_id && dto.school_id !== existing.schoolId) {
      const school = await this.prisma.schoolProfile.findUnique({
        where: { id: dto.school_id },
        select: { id: true },
      });
      if (!school) {
        throw new BadRequestException('Trường học đích không tồn tại.');
      }
    }

    const updated = await this.prisma.account.update({
      where: { id },
      data: {
        ...(dto.school_id !== undefined && { schoolId: dto.school_id }),
        ...(dto.display_name !== undefined && {
          displayName: dto.display_name,
        }),
        ...(dto.email !== undefined && { email: dto.email }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.is_active !== undefined && { isActive: dto.is_active }),
      },
      include: {
        school: {
          select: {
            id: true,
            code: true,
            name: true,
            status: true,
            isActive: true,
          },
        },
      },
    });

    if (dto.is_active === false) {
      await this.prisma.refreshSession.updateMany({
        where: { accountId: id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    return ok({ admin: this.toSchoolAdminDto(updated) });
  }

  async resetSchoolAdminPassword(id: string, dto: ResetSchoolAdminPasswordDto) {
    const existing = await this.prisma.account.findFirst({
      where: { id, role: 'admin' },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy tài khoản Admin trường.');
    }

    await this.prisma.account.update({
      where: { id },
      data: { passwordHash: await hash(dto.new_password, 12) },
    });
    await this.prisma.refreshSession.updateMany({
      where: { accountId: id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return ok({ reset: true, id });
  }

  private async assertUniqueAccountFields(
    username: string,
    email?: string | null,
    phone?: string | null,
  ) {
    const dupUser = await this.prisma.account.findUnique({
      where: { username },
      select: { id: true },
    });
    if (dupUser) {
      throw new ConflictException(`Tên đăng nhập "${username}" đã tồn tại.`);
    }
    if (email) {
      const dupEmail = await this.prisma.account.findUnique({
        where: { email },
        select: { id: true },
      });
      if (dupEmail) {
        throw new ConflictException(`Email "${email}" đã được sử dụng.`);
      }
    }
    if (phone) {
      const dupPhone = await this.prisma.account.findUnique({
        where: { phone },
        select: { id: true },
      });
      if (dupPhone) {
        throw new ConflictException(
          `Số điện thoại "${phone}" đã được sử dụng.`,
        );
      }
    }
  }

  private async createAdminInTransaction(
    tx: Prisma.TransactionClient,
    params: {
      schoolId: string;
      username: string;
      displayName: string;
      password: string;
      email: string | null;
      phone: string | null;
    },
  ) {
    const created = await tx.account.create({
      data: {
        username: params.username,
        displayName: params.displayName,
        email: params.email,
        phone: params.phone,
        passwordHash: await hash(params.password, 12),
        role: 'admin',
        schoolId: params.schoolId,
        isActive: true,
      },
    });

    const adminRole = await tx.role.findUnique({
      where: { code: 'admin' },
      select: { id: true },
    });
    if (adminRole) {
      await tx.accountRoleAssignment.create({
        data: {
          accountId: created.id,
          roleId: adminRole.id,
        },
      });
    }

    await tx.accountPermission.createMany({
      data: ADMIN_DEFAULT_PERMISSIONS.map((permissionKey) => ({
        accountId: created.id,
        permissionKey,
      })),
      skipDuplicates: true,
    });

    return created;
  }

  private toSchoolDto(
    school: {
      id: string;
      code: string;
      name: string;
      address: string | null;
      phone: string | null;
      email: string | null;
      website: string | null;
      principalName: string | null;
      principalEmail: string | null;
      principalPhone: string | null;
      description: string | null;
      establishedYear: number | null;
      status: string;
      isActive: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    counts?: {
      adminsCount: number;
      teachersCount: number;
      parentsCount: number;
      studentsCount: number;
      classesCount: number;
    },
  ) {
    return {
      id: school.id,
      code: school.code,
      name: school.name,
      address: school.address,
      phone: school.phone,
      email: school.email,
      website: school.website,
      principal_name: school.principalName,
      principal_email: school.principalEmail,
      principal_phone: school.principalPhone,
      description: school.description,
      established_year: school.establishedYear,
      status: school.status,
      is_active: school.isActive,
      ...(counts
        ? {
            admins_count: counts.adminsCount,
            teachers_count: counts.teachersCount,
            parents_count: counts.parentsCount,
            students_count: counts.studentsCount,
            classes_count: counts.classesCount,
          }
        : {}),
      created_at: school.createdAt.toISOString(),
      updated_at: school.updatedAt.toISOString(),
    };
  }

  private toSchoolAdminDto(account: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    phone: string | null;
    role: string;
    schoolId: string | null;
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
    school?: {
      id: string;
      code: string;
      name: string;
      status: string;
      isActive: boolean;
    } | null;
  }) {
    return {
      id: account.id,
      username: account.username,
      display_name: account.displayName,
      email: account.email,
      phone: account.phone,
      role: account.role,
      school_id: account.schoolId,
      school: account.school
        ? {
            id: account.school.id,
            code: account.school.code,
            name: account.school.name,
            status: account.school.status,
            is_active: account.school.isActive,
          }
        : null,
      is_active: account.isActive,
      created_at: account.createdAt.toISOString(),
      updated_at: account.updatedAt.toISOString(),
    };
  }
}
