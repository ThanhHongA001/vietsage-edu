import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma, Student } from '@prisma/client';
import { ok } from '../../common/http/api-response';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import {
  assertSameSchool,
  getActorSchoolId,
  schoolScopeWhere,
} from '../../common/auth/tenant-scope';
import { PrismaService } from '../../prisma/prisma.service';
import {
  AccessScopeResolver,
  type ResolvedAccessScope,
} from '../identity-access/access-scope.resolver';
import type {
  ReplaceStudentAccountsRequestDto,
  ReplaceStudentAccountsResponseDto,
  StudentListQueryDto,
  StudentListResponseDto,
  StudentDetailDto,
  StudentGuardianContactDto,
  StudentSummaryDto,
  StudentWriteRequestDto,
} from './dto/student-administration.dto';

const studentSelect = {
  id: true,
  schoolId: true,
  code: true,
  fullName: true,
  avatarUrl: true,
  grade: true,
  className: true,
  schoolName: true,
  isActive: true,
  academicStatus: true,
  statusReason: true,
  statusChangedAt: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.StudentSelect;

const studentDetailInclude = {
  guardianContacts: {
    orderBy: [
      { isEmergencyContact: 'desc' as const },
      { createdAt: 'asc' as const },
    ],
  },
} satisfies Prisma.StudentInclude;

type StudentRecord = Pick<
  Student,
  | 'id'
  | 'code'
  | 'fullName'
  | 'avatarUrl'
  | 'grade'
  | 'className'
  | 'schoolName'
  | 'isActive'
  | 'createdAt'
  | 'updatedAt'
> & {
  schoolId?: string | null;
  academicStatus?: Student['academicStatus'];
  statusReason?: string | null;
  statusChangedAt?: Date | null;
};
type CreateStudentFields = StudentWriteRequestDto & {
  code: string;
  full_name: string;
  class_name: string;
};

@Injectable()
export class StudentAdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly accessScopeResolver?: AccessScopeResolver,
  ) {}

  async listStudents(query: StudentListQueryDto, actor?: AuthenticatedUser) {
    const page = this.positiveInt(query.page, 1);
    const pageSize = Math.min(this.positiveInt(query.page_size, 20), 100);
    const where: Prisma.StudentWhereInput = { ...schoolScopeWhere(actor) };

    if (query.q) {
      where.OR = [
        { code: { contains: query.q, mode: 'insensitive' } },
        { fullName: { contains: query.q, mode: 'insensitive' } },
        { className: { contains: query.q, mode: 'insensitive' } },
      ];
    }
    if (query.grade) {
      where.grade = query.grade;
    }
    if (query.class_name) {
      where.className = query.class_name;
    }
    if (query.is_active !== undefined) {
      where.isActive = this.booleanQuery(query.is_active);
    }
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (scope.type === 'class') {
        const classConditions: Prisma.ClassEnrollmentWhereInput[] = [];
        if (scope.classIds.length > 0) {
          classConditions.push({
            classId: { in: scope.classIds },
            isActive: true,
          });
        }
        const teacherOrConditions: Prisma.StudentWhereInput[] = [
          {
            accountLinks: {
              some: {
                accountId: actor.id,
                relationship: 'teacher',
                isActive: true,
              },
            },
          },
        ];
        if (classConditions.length > 0) {
          teacherOrConditions.unshift({
            enrollments: { some: { OR: classConditions } },
          });
        }
        where.AND = [
          ...(where.AND
            ? Array.isArray(where.AND)
              ? where.AND
              : [where.AND]
            : []),
          { OR: teacherOrConditions },
        ];
      } else if (scope.type === 'student' || scope.type === 'self') {
        where.id = { in: scope.studentIds };
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.student.findMany({
        where,
        select: studentSelect,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.student.count({ where }),
    ]);

    return ok<StudentListResponseDto>({
      items: items.map((student) => this.toSummaryDto(student)),
      page,
      page_size: pageSize,
      total,
      has_next: page * pageSize < total,
    });
  }

  async getStudent(id: string, actor?: AuthenticatedUser) {
    const student = await this.prisma.student.findUnique({
      where: { id },
      include: studentDetailInclude,
    });
    if (!student) throw new NotFoundException('Student not found');
    assertSameSchool(actor, student.schoolId, 'học sinh');
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(id, scope, actor.id);
      if (!allowed) {
        throw new ForbiddenException('Student is outside scope');
      }
    }
    return ok<StudentDetailDto>(this.toDetailDto(student));
  }

  async createStudent(
    payload: StudentWriteRequestDto,
    actor?: AuthenticatedUser,
  ) {
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (
        scope.type !== 'school' &&
        actor.role !== 'admin' &&
        actor.role !== 'super_admin'
      ) {
        throw new ForbiddenException('Student creation requires school scope');
      }
    }
    const code = this.requiredString(payload.code, 'code');
    const fullName = this.requiredString(payload.full_name, 'full_name');
    const className = this.requiredString(payload.class_name, 'class_name');
    const createPayload: CreateStudentFields = {
      ...payload,
      code,
      full_name: fullName,
      class_name: className,
    };

    const guardianAccountIds = this.uniqueIds(
      createPayload.guardian_account_ids ?? [],
    );
    await this.assertAccountsExist(guardianAccountIds);

    try {
      const actorSchoolId = getActorSchoolId(actor);
      const student = await this.prisma.$transaction(async (tx) => {
        const created = await tx.student.create({
          data: {
            ...(actorSchoolId ? { schoolId: actorSchoolId } : {}),
            code: createPayload.code,
            fullName: createPayload.full_name,
            className: createPayload.class_name,
            avatarUrl: createPayload.avatar_url ?? null,
            grade: createPayload.grade ?? null,
            ...(createPayload.school_name !== undefined
              ? { schoolName: createPayload.school_name }
              : {}),
            isActive: createPayload.is_active ?? true,
          },
          select: { id: true },
        });

        if (guardianAccountIds.length > 0) {
          await tx.studentAccountLink.createMany({
            data: guardianAccountIds.map((accountId) => ({
              studentId: created.id,
              accountId,
              relationship: 'guardian',
            })),
            skipDuplicates: true,
          });
        }

        return tx.student.findUnique({
          where: { id: created.id },
          select: studentSelect,
        });
      });

      if (!student) {
        throw new NotFoundException('Student was not created');
      }
      return ok(this.toSummaryDto(student));
    } catch (error) {
      this.mapPrismaWriteError(error);
    }
  }

  async updateStudent(
    id: string,
    payload: StudentWriteRequestDto,
    actor?: AuthenticatedUser,
  ) {
    const existingStudent = await this.findStudentOrThrow(id);
    assertSameSchool(actor, existingStudent.schoolId, 'học sinh');
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(id, scope, actor.id);
      if (!allowed) {
        throw new ForbiddenException('Student is outside scope');
      }
    }

    const data: Prisma.StudentUpdateInput = {};
    if (payload.code !== undefined) {
      this.assertRequiredString(payload.code, 'code');
      data.code = payload.code;
    }
    if (payload.full_name !== undefined) {
      this.assertRequiredString(payload.full_name, 'full_name');
      data.fullName = payload.full_name;
    }
    if (payload.class_name !== undefined) {
      this.assertRequiredString(payload.class_name, 'class_name');
      data.className = payload.class_name;
    }
    if (payload.avatar_url !== undefined) {
      data.avatarUrl = payload.avatar_url;
    }
    if (payload.grade !== undefined) {
      data.grade = payload.grade;
    }
    if (payload.school_name !== undefined) {
      data.schoolName = payload.school_name;
    }
    if (payload.is_active !== undefined) data.isActive = payload.is_active;
    if (payload.academic_status !== undefined) {
      data.academicStatus = payload.academic_status;
      data.isActive = payload.academic_status === 'active';
      data.statusChangedAt = new Date();
    }
    if (payload.status_reason !== undefined) {
      data.statusReason = this.nullableTrim(payload.status_reason);
    }
    if (payload.date_of_birth !== undefined)
      data.dateOfBirth = payload.date_of_birth
        ? new Date(`${payload.date_of_birth}T00:00:00.000Z`)
        : null;
    if (payload.gender !== undefined) data.gender = payload.gender;
    if (payload.ethnicity !== undefined)
      data.ethnicity = this.nullableTrim(payload.ethnicity);
    if (payload.birth_place !== undefined)
      data.birthPlace = this.nullableTrim(payload.birth_place);
    if (payload.permanent_address !== undefined)
      data.permanentAddress = this.nullableTrim(payload.permanent_address);
    if (payload.cohort_start_year !== undefined)
      data.cohortStartYear = payload.cohort_start_year;
    if (payload.cohort_end_year !== undefined)
      data.cohortEndYear = payload.cohort_end_year;

    try {
      if (payload.guardian_contacts !== undefined) {
        const student = await this.prisma.$transaction(async (tx) => {
          await tx.student.update({
            where: { id },
            data,
            select: studentSelect,
          });
          await tx.studentGuardianContact.deleteMany({
            where: { studentId: id },
          });
          if (payload.guardian_contacts!.length)
            await tx.studentGuardianContact.createMany({
              data: payload.guardian_contacts!.map((contact) =>
                this.toGuardianCreate(id, contact),
              ),
            });
          return tx.student.findUnique({
            where: { id },
            include: studentDetailInclude,
          });
        });
        if (!student) throw new NotFoundException('Student not found');
        await this.syncAcademicStatusSideEffects(id, payload);
        return ok<StudentDetailDto>(this.toDetailDto(student));
      }
      const student = await this.prisma.student.update({
        where: { id },
        data,
        select: studentSelect,
      });
      await this.syncAcademicStatusSideEffects(id, payload);
      return ok<StudentDetailDto>(this.toDetailDto(student));
    } catch (error) {
      this.mapPrismaWriteError(error);
    }
  }

  async replaceStudentAccounts(
    id: string,
    payload: ReplaceStudentAccountsRequestDto,
    actor?: AuthenticatedUser,
  ) {
    const existingStudent = await this.findStudentOrThrow(id);
    assertSameSchool(actor, existingStudent.schoolId, 'học sinh');
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(id, scope, actor.id);
      if (!allowed) {
        throw new ForbiddenException('Student is outside scope');
      }
    }
    if (!Array.isArray(payload.account_ids)) {
      throw new BadRequestException('account_ids must be an array');
    }

    const accountIds = this.uniqueIds(payload.account_ids);
    await this.assertAccountsExist(accountIds);

    await this.prisma.$transaction(async (tx) => {
      await tx.studentAccountLink.deleteMany({
        where: { studentId: id, relationship: 'guardian' },
      });
      if (accountIds.length > 0) {
        await tx.studentAccountLink.createMany({
          data: accountIds.map((accountId) => ({
            studentId: id,
            accountId,
            relationship: 'guardian',
          })),
          skipDuplicates: true,
        });
      }
    });

    return ok<ReplaceStudentAccountsResponseDto>({ updated: true });
  }

  private async resolveActorScope(
    actor?: AuthenticatedUser,
  ): Promise<ResolvedAccessScope> {
    if (!actor) {
      return {
        type: 'school',
        classIds: [],
        classSubjects: [],
        studentIds: [],
      };
    }
    if (!this.accessScopeResolver) {
      if (actor.role === 'admin' || actor.role === 'super_admin') {
        return {
          type: 'school',
          classIds: [],
          classSubjects: [],
          studentIds: [],
        };
      }
      return {
        type: 'class',
        classIds: [],
        classSubjects: [],
        studentIds: [],
      };
    }
    return this.accessScopeResolver.resolve(actor.id);
  }

  private async checkStudentInScope(
    studentId: string,
    scope: ResolvedAccessScope,
    actorId: string,
  ): Promise<boolean> {
    if (scope.type === 'school') {
      return true;
    }
    if (scope.type === 'student' || scope.type === 'self') {
      return scope.studentIds.includes(studentId);
    }
    if (scope.type === 'class') {
      const classConditions: Prisma.ClassEnrollmentWhereInput[] = [];
      if (scope.classIds.length > 0) {
        classConditions.push({
          classId: { in: scope.classIds },
          isActive: true,
        });
      }
      const count = await this.prisma.student.count({
        where: {
          id: studentId,
          OR: [
            ...(classConditions.length > 0
              ? [{ enrollments: { some: { OR: classConditions } } }]
              : []),
            {
              accountLinks: {
                some: {
                  accountId: actorId,
                  relationship: 'teacher',
                  isActive: true,
                },
              },
            },
          ],
        },
      });
      return count > 0;
    }
    return false;
  }

  private async findStudentOrThrow(id: string): Promise<StudentRecord> {
    const student = await this.prisma.student.findUnique({
      where: { id },
      select: studentSelect,
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    return student;
  }

  private async assertAccountsExist(accountIds: string[]): Promise<void> {
    if (accountIds.length === 0) {
      return;
    }
    const accounts = await this.prisma.account.findMany({
      where: { id: { in: accountIds }, isActive: true },
      select: { id: true },
    });
    if (accounts.length !== accountIds.length) {
      throw new BadRequestException('One or more account IDs are invalid');
    }
  }

  private async syncAcademicStatusSideEffects(
    studentId: string,
    payload: StudentWriteRequestDto,
  ): Promise<void> {
    if (
      payload.academic_status === undefined ||
      payload.academic_status === 'active'
    ) {
      return;
    }

    const terminalOutcomes = new Set([
      'transferred',
      'dropped_out',
      'expelled',
      'graduated',
    ]);
    if (
      terminalOutcomes.has(payload.academic_status) &&
      this.prisma.classEnrollment?.updateMany
    ) {
      await this.prisma.classEnrollment.updateMany({
        where: { studentId, isActive: true },
        data: {
          isActive: false,
          endsOn: new Date(),
          outcome: payload.academic_status as
            'transferred' | 'dropped_out' | 'expelled' | 'graduated',
          outcomeNote: payload.status_reason ?? null,
        },
      });
    }

    const shouldDisableOrphans =
      payload.disable_orphan_parent_accounts === true ||
      payload.academic_status === 'expelled';

    if (
      !shouldDisableOrphans ||
      !this.prisma.studentAccountLink?.findMany ||
      !this.prisma.account?.update
    ) {
      return;
    }

    const guardianLinks = await this.prisma.studentAccountLink.findMany({
      where: { studentId, relationship: 'guardian', isActive: true },
      select: { accountId: true },
    });

    for (const link of guardianLinks) {
      const otherActiveKids = await this.prisma.studentAccountLink.count({
        where: {
          accountId: link.accountId,
          relationship: 'guardian',
          isActive: true,
          studentId: { not: studentId },
          student: { isActive: true, academicStatus: 'active' },
        },
      });

      if (otherActiveKids === 0) {
        await this.prisma.account.update({
          where: { id: link.accountId },
          data: { isActive: false },
        });
        await this.prisma.refreshSession?.updateMany?.({
          where: { accountId: link.accountId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
    }
  }

  private toSummaryDto(student: StudentRecord): StudentSummaryDto {
    return {
      id: student.id,
      code: student.code,
      full_name: student.fullName,
      avatar_url: student.avatarUrl,
      grade: student.grade,
      class_name: student.className,
      school_name: student.schoolName,
      is_active: student.isActive,
      academic_status:
        student.academicStatus ?? (student.isActive ? 'active' : 'dropped_out'),
      status_reason: student.statusReason ?? null,
      status_changed_at: student.statusChangedAt
        ? student.statusChangedAt.toISOString()
        : null,
      created_at: student.createdAt.toISOString(),
      updated_at: student.updatedAt.toISOString(),
    };
  }

  private toDetailDto(
    student: StudentRecord & {
      dateOfBirth?: Date | null;
      gender?: 'male' | 'female' | 'other' | null;
      ethnicity?: string | null;
      birthPlace?: string | null;
      permanentAddress?: string | null;
      cohortStartYear?: number | null;
      cohortEndYear?: number | null;
      guardianContacts?: Array<{
        id: string;
        relationship:
          | 'father'
          | 'mother'
          | 'grandfather'
          | 'grandmother'
          | 'guardian'
          | 'other';
        relationshipLabel: string | null;
        fullName: string;
        phone: string;
        isEmergencyContact: boolean;
      }>;
    },
  ): StudentDetailDto {
    return {
      ...this.toSummaryDto(student),
      date_of_birth: student.dateOfBirth?.toISOString().slice(0, 10) ?? null,
      gender: student.gender ?? null,
      ethnicity: student.ethnicity ?? null,
      birth_place: student.birthPlace ?? null,
      permanent_address: student.permanentAddress ?? null,
      cohort_start_year: student.cohortStartYear ?? null,
      cohort_end_year: student.cohortEndYear ?? null,
      guardian_contacts: (student.guardianContacts ?? []).map((contact) => ({
        id: contact.id,
        relationship: contact.relationship,
        relationship_label: contact.relationshipLabel,
        full_name: contact.fullName,
        phone: contact.phone,
        is_emergency_contact: contact.isEmergencyContact,
      })),
    };
  }

  private toGuardianCreate(
    studentId: string,
    contact: StudentGuardianContactDto,
  ) {
    return {
      studentId,
      relationship: contact.relationship,
      relationshipLabel: contact.relationship_label,
      fullName: contact.full_name.trim(),
      phone: contact.phone.trim(),
      isEmergencyContact: contact.is_emergency_contact,
    };
  }

  private nullableTrim(value: string | null): string | null {
    return value === null ? null : value.trim();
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

  private uniqueIds(ids: string[]): string[] {
    return [
      ...new Set(ids.filter((id) => typeof id === 'string' && id !== '')),
    ];
  }

  private assertRequiredString(value: unknown, field: string): void {
    this.requiredString(value, field);
  }

  private requiredString(value: unknown, field: string): string {
    if (typeof value !== 'string' || value.trim() === '') {
      throw new BadRequestException(`${field} is required`);
    }
    return value;
  }

  private mapPrismaWriteError(error: unknown): never {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      error.code === 'P2002'
    ) {
      throw new ConflictException('Student code already exists');
    }
    throw error;
  }

  async getStudentContext(id: string, actor?: AuthenticatedUser) {
    const student = await this.prisma.student.findFirst({
      where: { OR: [{ id }, { code: id }] },
      include: studentDetailInclude,
    });
    if (!student) {
      throw new NotFoundException('Student not found');
    }
    assertSameSchool(actor, student.schoolId, 'học sinh');
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(
        student.id,
        scope,
        actor.id,
      );
      if (!allowed) {
        throw new ForbiddenException('Student is outside scope');
      }
    }

    const [
      tuitionCharges,
      attendanceRecords,
      leaveRequests,
      scores,
      busInfo,
      mealRegistrations,
    ] = await Promise.all([
      this.prisma.tuitionCharge.findMany({
        where: { studentId: student.id },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.attendanceRecord.findMany({
        where: { studentId: student.id },
        include: { session: true },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      this.prisma.leaveRequest.findMany({
        where: { studentId: student.id },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      this.prisma.studentScoreRecord.findMany({
        where: { studentId: student.id },
        orderBy: { subjectName: 'asc' },
      }),
      this.prisma.busRouteInfo.findFirst({
        where: { studentId: student.id },
      }),
      this.prisma.mealRegistration.findMany({
        where: { studentId: student.id },
        orderBy: { date: 'desc' },
        take: 14,
      }),
    ]);

    const nonWaived = tuitionCharges.filter((t) => !t.isWaived);
    const totalDue = nonWaived.reduce((s, t) => s + t.amountDue, 0);
    const totalPaid = nonWaived.reduce((s, t) => s + t.amountPaid, 0);

    const avgGpa =
      scores.length > 0
        ? Math.round(
            (scores.reduce((s, r) => s + (r.averageScore ?? 0), 0) /
              scores.length) *
              10,
          ) / 10
        : null;

    return ok({
      student: this.toDetailDto(student),
      tuition: {
        summary: {
          total_due: totalDue,
          total_paid: totalPaid,
          outstanding: Math.max(totalDue - totalPaid, 0),
          is_cleared: Math.max(totalDue - totalPaid, 0) === 0,
          charges_count: tuitionCharges.length,
        },
        charges: tuitionCharges.map((t) => ({
          id: t.id,
          title: t.title,
          semester_id: t.semesterId,
          amount_due: t.amountDue,
          amount_paid: t.amountPaid,
          amount_outstanding: t.isWaived
            ? 0
            : Math.max(t.amountDue - t.amountPaid, 0),
          status: t.status,
          due_date: t.dueDate?.toISOString().slice(0, 10) ?? null,
          is_waived: t.isWaived,
        })),
      },
      attendance: {
        summary: {
          total: attendanceRecords.length,
          present: attendanceRecords.filter((a) => a.status === 'present')
            .length,
          late: attendanceRecords.filter((a) => a.status === 'late').length,
          excused: attendanceRecords.filter((a) => a.status === 'excused')
            .length,
          absent: attendanceRecords.filter((a) => a.status === 'absent').length,
          leave_requests_count: leaveRequests.length,
        },
        recent: attendanceRecords.map((a) => ({
          id: a.id,
          date: a.session.attendanceDate.toISOString().slice(0, 10),
          period: a.session.period,
          status: a.status,
          note: a.note,
        })),
        leave_requests: leaveRequests.map((l) => ({
          id: l.id,
          start_date: l.startDate.toISOString().slice(0, 10),
          end_date: l.endDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        })),
      },
      grades: {
        average_score: avgGpa,
        subjects: scores.map((s) => ({
          id: s.id,
          subject_id: s.subjectId,
          subject_name: s.subjectName,
          semester_id: s.semesterId,
          midterm_score: s.midtermScore,
          final_score: s.finalScore,
          average_score: s.averageScore,
        })),
      },
      bus: busInfo
        ? {
            route_id: busInfo.routeId,
            route_name: busInfo.routeName,
            pickup_point: busInfo.pickupPoint,
            pickup_time: busInfo.pickupTime,
            driver_name: busInfo.driverName,
            driver_phone: busInfo.driverPhone,
            bus_plate: busInfo.busPlate,
          }
        : null,
      canteen: {
        registered: student.canteenRegistered || mealRegistrations.length > 0,
        recent_meals: mealRegistrations.map((m) => ({
          date: m.date.toISOString().slice(0, 10),
          status: m.status,
          lunch: m.lunch,
        })),
      },
    });
  }
}
