import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Teacher } from '@prisma/client';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import {
  assertSameSchool,
  getActorSchoolId,
  schoolScopeWhere,
} from '../../common/auth/tenant-scope';
import { ok } from '../../common/http/api-response';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../identity-access/audit/audit.service';
import type {
  CreateTeacherDto,
  TeacherListQueryDto,
  UpdateTeacherDto,
} from './teachers.validation';

@Injectable()
export class TeachersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(query: TeacherListQueryDto, actor?: AuthenticatedUser) {
    const where: Prisma.TeacherWhereInput = { ...schoolScopeWhere(actor) };
    if (query.department && query.department !== 'ALL') {
      where.department = query.department;
    }
    if (query.status && query.status !== 'ALL') {
      where.status = query.status;
    }
    if (query.school_level && query.school_level !== 'ALL') {
      where.schoolLevel = query.school_level;
    }
    if (query.search) {
      where.OR = [
        { fullName: { contains: query.search, mode: 'insensitive' } },
        { code: { contains: query.search, mode: 'insensitive' } },
        { email: { contains: query.search, mode: 'insensitive' } },
        { phone: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const items = await this.prisma.teacher.findMany({
      where,
      orderBy: { code: 'asc' },
    });

    return ok({
      items: items.map((t) => this.toDto(t)),
      total: items.length,
    });
  }

  async getById(id: string, actor?: AuthenticatedUser) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!teacher) {
      throw new NotFoundException('Teacher not found');
    }
    assertSameSchool(actor, teacher.schoolId, 'giáo viên');
    return ok(this.toDto(teacher));
  }

  async create(dto: CreateTeacherDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.teacher.findFirst({
      where: { OR: [{ code: dto.code }, { email: dto.email }] },
    });
    if (existing) {
      throw new ConflictException('Teacher code or email already exists');
    }

    const actorSchoolId = getActorSchoolId(actor);
    const created = await this.prisma.teacher.create({
      data: {
        ...(actorSchoolId ? { schoolId: actorSchoolId } : {}),
        code: dto.code,
        fullName: dto.full_name,
        email: dto.email,
        phone: dto.phone,
        department: dto.department,
        schoolLevel: dto.school_level,
        homeroomClass: dto.homeroom_class ?? null,
        subjectsJson: dto.subjects,
        status: dto.status,
        avatarUrl: dto.avatar_url ?? null,
        joinDate: dto.join_date ?? null,
        accountId: dto.account_id ?? null,
      },
    });

    await this.recordAudit(actor?.id, 'teachers.create', created.id, {
      code: created.code,
    });
    return ok(this.toDto(created));
  }

  async update(id: string, dto: UpdateTeacherDto, actor?: AuthenticatedUser) {
    const existing = await this.prisma.teacher.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!existing) {
      throw new NotFoundException('Teacher not found');
    }
    assertSameSchool(actor, existing.schoolId, 'giáo viên');

    const updated = await this.prisma.teacher.update({
      where: { id: existing.id },
      data: {
        ...(dto.code !== undefined ? { code: dto.code } : {}),
        ...(dto.full_name !== undefined ? { fullName: dto.full_name } : {}),
        ...(dto.email !== undefined ? { email: dto.email } : {}),
        ...(dto.phone !== undefined ? { phone: dto.phone } : {}),
        ...(dto.department !== undefined ? { department: dto.department } : {}),
        ...(dto.school_level !== undefined
          ? { schoolLevel: dto.school_level }
          : {}),
        ...(dto.homeroom_class !== undefined
          ? { homeroomClass: dto.homeroom_class }
          : {}),
        ...(dto.subjects !== undefined ? { subjectsJson: dto.subjects } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.avatar_url !== undefined ? { avatarUrl: dto.avatar_url } : {}),
        ...(dto.join_date !== undefined ? { joinDate: dto.join_date } : {}),
        ...(dto.account_id !== undefined ? { accountId: dto.account_id } : {}),
      },
    });

    await this.recordAudit(actor?.id, 'teachers.update', updated.id, {
      code: updated.code,
    });
    return ok(this.toDto(updated));
  }

  async remove(id: string, actor?: AuthenticatedUser) {
    const existing = await this.prisma.teacher.findFirst({
      where: { OR: [{ id }, { code: id }] },
    });
    if (!existing) {
      throw new NotFoundException('Teacher not found');
    }
    assertSameSchool(actor, existing.schoolId, 'giáo viên');

    await this.prisma.teacher.delete({ where: { id: existing.id } });
    await this.recordAudit(actor?.id, 'teachers.delete', existing.id, {
      code: existing.code,
    });
    return ok({ deleted: true, id: existing.id });
  }

  private toDto(t: Teacher) {
    return {
      id: t.id,
      code: t.code,
      full_name: t.fullName,
      email: t.email,
      phone: t.phone,
      department: t.department,
      school_level: t.schoolLevel,
      homeroom_class: t.homeroomClass,
      subjects: Array.isArray(t.subjectsJson)
        ? (t.subjectsJson as string[])
        : [],
      status: t.status,
      avatar_url: t.avatarUrl,
      join_date: t.joinDate,
      account_id: t.accountId,
      created_at: t.createdAt.toISOString(),
      updated_at: t.updatedAt.toISOString(),
    };
  }

  private async recordAudit(
    actorId: string | undefined,
    action: string,
    resourceId: string,
    metadata?: Record<string, unknown>,
  ) {
    if (!actorId) return;
    await this.audit.record({
      actorId,
      action,
      boundedContext: 'User Management',
      resourceType: 'teacher',
      resourceId,
      metadata: metadata as Prisma.InputJsonValue | undefined,
    });
  }
}
