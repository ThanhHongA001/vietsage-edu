import { Injectable, ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import {
  getActorSchoolId,
  schoolScopeWhere,
} from '../../../common/auth/tenant-scope';
import { ok } from '../../../common/http/api-response';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../identity-access/audit/audit.service';
import type { UpdateSchoolProfileDto } from './school-profile.validation';

const DEFAULT_PROFILE_ID = 'school-default';

@Injectable()
export class SchoolProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async getOrCreateProfile(actor?: AuthenticatedUser) {
    const actorSchoolId = getActorSchoolId(actor);
    let profile = actorSchoolId
      ? await this.prisma.schoolProfile.findFirst({
          where: { id: actorSchoolId },
        })
      : await this.prisma.schoolProfile.findFirst();
    if (!profile) {
      profile = await this.prisma.schoolProfile.create({
        data: {
          id: actorSchoolId ?? DEFAULT_PROFILE_ID,
          code: actorSchoolId
            ? `SCHOOL-${actorSchoolId.slice(0, 6)}`
            : 'SCHOOL',
          name: '',
          address: null,
          phone: null,
          email: null,
          website: null,
          principalName: null,
          principalEmail: null,
          principalPhone: null,
          establishedYear: null,
        },
      });
    }
    return profile;
  }

  async getProfile(actor?: AuthenticatedUser) {
    const profile = await this.getOrCreateProfile(actor);
    const scope = schoolScopeWhere(actor);

    const [
      currentYear,
      currentSemester,
      studentsCount,
      teachersCount,
      classesCount,
      subjectAssignments,
    ] = await Promise.all([
      this.prisma.academicYear.findFirst({ where: { isCurrent: true } }),
      this.prisma.semester.findFirst({ where: { isCurrent: true } }),
      this.prisma.student.count({ where: { ...scope, isActive: true } }),
      this.prisma.account.count({
        where: {
          ...scope,
          isActive: true,
          roleAssignments: {
            some: { role: { code: 'teacher', isActive: true } },
          },
        },
      }),
      this.prisma.schoolClass.count({ where: { ...scope, isActive: true } }),
      this.prisma.subjectTeacherAssignment.findMany({
        select: { subjectId: true },
        distinct: ['subjectId'],
      }),
    ]);

    const subjectsCount = subjectAssignments.length;

    return ok({
      school_info: {
        id: profile.id,
        code: profile.code,
        name: profile.name,
        logo_url: profile.logoUrl,
        description: profile.description,
        established_year: profile.establishedYear,
      },
      contact: {
        address: profile.address,
        phone: profile.phone,
        email: profile.email,
        website: profile.website,
      },
      principal_info: {
        name: profile.principalName,
        email: profile.principalEmail,
        phone: profile.principalPhone,
      },
      academic_context: {
        academic_year: currentYear
          ? {
              id: currentYear.id,
              code: currentYear.code,
              display_name: currentYear.displayName,
              is_current: currentYear.isCurrent,
            }
          : null,
        semester: currentSemester
          ? {
              id: currentSemester.id,
              code: currentSemester.code,
              display_name: currentSemester.displayName,
              is_current: currentSemester.isCurrent,
            }
          : null,
      },
      quick_stats: {
        students_count: studentsCount,
        teachers_count: teachersCount,
        classes_count: classesCount,
        subjects_count: subjectsCount,
      },
    });
  }

  async updateProfile(dto: UpdateSchoolProfileDto, actor: AuthenticatedUser) {
    const isAdmin = actor.role === 'admin' || actor.role === 'super_admin';
    const canManage = (actor.permissions ?? []).includes(
      'school.profile.manage',
    );

    if (!isAdmin && !canManage) {
      throw new ForbiddenException(
        'Bạn không có quyền cập nhật thông tin nhà trường.',
      );
    }

    const profile = await this.getOrCreateProfile(actor);

    const updated = await this.prisma.schoolProfile.update({
      where: { id: profile.id },
      data: {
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
        ...(dto.logo_url !== undefined && { logoUrl: dto.logo_url }),
        ...(dto.description !== undefined && { description: dto.description }),
        ...(dto.established_year !== undefined && {
          establishedYear: dto.established_year,
        }),
      },
    });

    await this.auditService.record({
      actorId: actor.id,
      action: 'academics.school_profile.update',
      boundedContext: 'Academics',
      resourceType: 'SchoolProfile',
      resourceId: updated.id,
      metadata: dto,
    });

    return this.getProfile(actor);
  }
}
