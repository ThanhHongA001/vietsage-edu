import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type TuitionChargeStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { ok } from '../../../common/http/api-response';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../identity-access/audit/audit.service';
import {
  AccessScopeResolver,
  type ResolvedAccessScope,
} from '../../identity-access/access-scope.resolver';
import type {
  TuitionCreateDto,
  TuitionListQueryDto,
  TuitionUpdateDto,
} from './dto/tuition.dto';
import type { TuitionBatchCreateDto } from './tuition.validation';

const include = {
  student: {
    select: {
      id: true,
      code: true,
      fullName: true,
      grade: true,
      className: true,
    },
  },
  semester: {
    select: {
      id: true,
      code: true,
      displayName: true,
      academicYear: {
        select: { id: true, code: true, displayName: true },
      },
    },
  },
} satisfies Prisma.TuitionChargeInclude;
type ChargeRecord = Prisma.TuitionChargeGetPayload<{ include: typeof include }>;

@Injectable()
export class TuitionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accessScopeResolver?: AccessScopeResolver,
  ) {}

  async listCharges(query: TuitionListQueryDto, actor?: AuthenticatedUser) {
    const page = positiveInt(query.page, 1);
    const pageSize = Math.min(positiveInt(query.page_size, 20), 100);
    const where = this.listWhere(query);

    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (scope.type === 'student' || scope.type === 'self') {
        where.studentId = { in: scope.studentIds };
      } else if (scope.type === 'class') {
        const homeroomClasses = await this.prisma.schoolClass.findMany({
          where: {
            OR: [
              ...(scope.classIds.length > 0
                ? [{ id: { in: scope.classIds } }]
                : []),
              { homeroomTeacherId: actor.id },
            ],
          },
          select: { id: true, displayName: true, code: true },
        });
        const classIds = homeroomClasses.map((c) => c.id);
        const classNames = homeroomClasses.flatMap((c) => [
          c.displayName,
          c.code,
        ]);
        where.student = {
          ...(where.student as Prisma.StudentWhereInput),
          OR: [
            ...(classIds.length > 0
              ? [
                  {
                    enrollments: {
                      some: { classId: { in: classIds }, isActive: true },
                    },
                  },
                ]
              : []),
            ...(classNames.length > 0
              ? [{ className: { in: classNames } }]
              : []),
          ],
        };
      }
    }

    const [items, total, aggregate] = await Promise.all([
      this.prisma.tuitionCharge.findMany({
        where,
        include,
        orderBy: [{ dueDate: 'asc' }, { createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.tuitionCharge.count({ where }),
      this.prisma.tuitionCharge.aggregate({
        where: { AND: [where, { isWaived: false }] },
        _sum: { amountDue: true, amountPaid: true },
      }),
    ]);
    const amountDue = aggregate._sum.amountDue ?? 0;
    const amountPaid = aggregate._sum.amountPaid ?? 0;
    return ok({
      items: items.map((item) => this.toDto(item)),
      page,
      page_size: pageSize,
      total,
      has_next: page * pageSize < total,
      summary: {
        amount_due: amountDue,
        amount_paid: amountPaid,
        amount_outstanding: Math.max(amountDue - amountPaid, 0),
      },
    });
  }

  async getAdminSummary(params?: { semesterId?: string; className?: string }) {
    const where: Prisma.TuitionChargeWhereInput = { isWaived: false };
    if (params?.semesterId && params.semesterId !== 'ALL') {
      where.semesterId = params.semesterId;
    }
    if (params?.className && params.className !== 'ALL') {
      where.student = { className: params.className };
    }

    const [
      aggregate,
      totalCharges,
      paidCharges,
      unpaidCharges,
      partialCharges,
    ] = await Promise.all([
      this.prisma.tuitionCharge.aggregate({
        where,
        _sum: { amountDue: true, amountPaid: true },
      }),
      this.prisma.tuitionCharge.count({ where }),
      this.prisma.tuitionCharge.count({ where: { ...where, status: 'paid' } }),
      this.prisma.tuitionCharge.count({
        where: { ...where, status: 'unpaid' },
      }),
      this.prisma.tuitionCharge.count({
        where: { ...where, status: 'partial' },
      }),
    ]);

    const totalAmountDue = aggregate._sum.amountDue ?? 0;
    const totalAmountPaid = aggregate._sum.amountPaid ?? 0;
    const totalOutstanding = Math.max(totalAmountDue - totalAmountPaid, 0);
    const collectionRate =
      totalAmountDue > 0
        ? Math.round((totalAmountPaid / totalAmountDue) * 1000) / 10
        : 0;

    return ok({
      total_amount_due: totalAmountDue,
      total_amount_paid: totalAmountPaid,
      total_outstanding: totalOutstanding,
      collection_rate: collectionRate,
      total_charges: totalCharges,
      paid_charges: paidCharges,
      unpaid_charges: unpaidCharges,
      partial_charges: partialCharges,
    });
  }

  async createBatchForClass(
    dto: TuitionBatchCreateDto,
    actor?: AuthenticatedUser,
  ) {
    const admin = requireActor(actor);
    const semester = dto.semester_id
      ? await this.prisma.semester.findUnique({
          where: { id: dto.semester_id },
        })
      : await this.prisma.semester.findFirst({ where: { isCurrent: true } });
    if (!semester) {
      throw new NotFoundException('Active semester not found');
    }

    const students = await this.prisma.student.findMany({
      where: { className: dto.class_name, isActive: true },
      select: { id: true, code: true, fullName: true },
    });
    if (students.length === 0) {
      throw new NotFoundException(
        `No active students found in class ${dto.class_name}`,
      );
    }

    const createdIds: string[] = [];
    let skipped = 0;
    for (const student of students) {
      const existing = await this.prisma.tuitionCharge.findUnique({
        where: {
          studentId_semesterId_title: {
            studentId: student.id,
            semesterId: semester.id,
            title: dto.title.trim(),
          },
        },
      });
      if (existing) {
        skipped += 1;
        continue;
      }
      const created = await this.prisma.tuitionCharge.create({
        data: {
          studentId: student.id,
          semesterId: semester.id,
          title: dto.title.trim(),
          amountDue: dto.amount_due,
          amountPaid: 0,
          status: 'unpaid',
          dueDate: nullableDate(dto.due_date ?? null),
          note: nullableTrim(dto.note ?? null),
          isWaived: false,
          createdById: admin.id,
        },
      });
      createdIds.push(created.id);
    }

    await this.auditMutation(admin.id, 'batch_create', semester.id);
    return ok({
      class_name: dto.class_name,
      semester_id: semester.id,
      created_count: createdIds.length,
      skipped_count: skipped,
    });
  }

  async deleteCharge(id: string, actor?: AuthenticatedUser) {
    const admin = requireActor(actor);
    const existing = await this.prisma.tuitionCharge.findUnique({
      where: { id },
    });
    if (!existing) throw new NotFoundException('Tuition charge not found');

    await this.prisma.tuitionCharge.delete({ where: { id } });
    await this.auditMutation(admin.id, 'delete', id);
    return ok({ deleted: true, id });
  }

  async getCharge(id: string, actor?: AuthenticatedUser) {
    const charge = await this.prisma.tuitionCharge.findUnique({
      where: { id },
      include,
    });
    if (!charge) throw new NotFoundException('Tuition charge not found');
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(
        charge.studentId,
        scope,
        actor.id,
      );
      if (!allowed)
        throw new ForbiddenException('Tuition charge is outside scope');
    }
    return ok(this.toDto(charge));
  }

  async createCharge(payload: TuitionCreateDto, actor?: AuthenticatedUser) {
    const admin = requireActor(actor);
    const scope = await this.resolveActorScope(admin);
    if (scope.type === 'student' || scope.type === 'self') {
      throw new ForbiddenException(
        'Tuition charge mutations require class or school scope',
      );
    }
    const allowed = await this.checkStudentInScope(
      payload.student_id,
      scope,
      admin.id,
    );
    if (!allowed)
      throw new ForbiddenException(
        'Cannot create tuition charge for student outside scope',
      );

    const amountDue = payload.amount_due;
    const amountPaid = payload.amount_paid ?? 0;
    const isWaived = payload.is_waived ?? false;
    const status = deriveStatus(amountDue, amountPaid, isWaived);

    try {
      const charge = await this.prisma.$transaction(
        async (tx) => {
          const student = await tx.student.findUnique({
            where: { id: payload.student_id },
            select: { id: true, isActive: true },
          });
          if (!student) throw new NotFoundException('Student not found');
          if (!student.isActive)
            throw new BadRequestException('Student is inactive');

          const semester = await tx.semester.findUnique({
            where: { id: payload.semester_id },
            select: { id: true },
          });
          if (!semester) throw new NotFoundException('Semester not found');

          return tx.tuitionCharge.create({
            data: {
              studentId: payload.student_id,
              semesterId: payload.semester_id,
              title: payload.title.trim(),
              amountDue,
              amountPaid,
              status,
              dueDate: nullableDate(payload.due_date),
              note: nullableTrim(payload.note),
              isWaived,
              createdById: admin.id,
            },
            include,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      await this.auditMutation(admin.id, 'create', charge.id);
      return ok(this.toDto(charge));
    } catch (error) {
      mapWriteError(error);
    }
  }

  async updateCharge(
    id: string,
    payload: TuitionUpdateDto,
    actor?: AuthenticatedUser,
  ) {
    const admin = requireActor(actor);
    const scope = await this.resolveActorScope(admin);
    if (scope.type === 'student' || scope.type === 'self') {
      throw new ForbiddenException(
        'Tuition charge mutations require class or school scope',
      );
    }

    try {
      const charge = await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.tuitionCharge.findUnique({
            where: { id },
            select: {
              amountDue: true,
              amountPaid: true,
              isWaived: true,
              studentId: true,
            },
          });
          if (!current) throw new NotFoundException('Tuition charge not found');

          const allowed = await this.checkStudentInScope(
            current.studentId,
            scope,
            admin.id,
          );
          if (!allowed)
            throw new ForbiddenException(
              'Cannot update tuition charge for student outside scope',
            );

          const amountDue = payload.amount_due ?? current.amountDue;
          const amountPaid = payload.amount_paid ?? current.amountPaid;
          const isWaived = payload.is_waived ?? current.isWaived;
          if (amountPaid > amountDue)
            throw new BadRequestException(
              'amount_paid cannot be greater than amount_due',
            );

          const status = deriveStatus(amountDue, amountPaid, isWaived);
          return tx.tuitionCharge.update({
            where: { id },
            data: {
              ...(payload.title !== undefined
                ? { title: payload.title.trim() }
                : {}),
              ...(payload.amount_due !== undefined
                ? { amountDue: payload.amount_due }
                : {}),
              ...(payload.amount_paid !== undefined
                ? { amountPaid: payload.amount_paid }
                : {}),
              ...(payload.due_date !== undefined
                ? { dueDate: nullableDate(payload.due_date) }
                : {}),
              ...(payload.note !== undefined
                ? { note: nullableTrim(payload.note) }
                : {}),
              ...(payload.is_waived !== undefined
                ? { isWaived: payload.is_waived }
                : {}),
              status,
            },
            include,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      await this.auditMutation(admin.id, 'update', charge.id);
      return ok(this.toDto(charge));
    } catch (error) {
      mapWriteError(error);
    }
  }

  async getTuitionSummary(studentId?: string, actor?: AuthenticatedUser) {
    const targetStudentId = studentId || 'default-student';
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(
        targetStudentId,
        scope,
        actor.id,
      );
      if (!allowed)
        throw new ForbiddenException('Student tuition is outside scope');
    }
    const charges = await this.prisma.tuitionCharge.findMany({
      where: { studentId: targetStudentId },
      include,
      orderBy: { createdAt: 'desc' },
    });
    const amountDue = charges.reduce((acc, c) => acc + c.amountDue, 0);
    const amountPaid = charges.reduce((acc, c) => acc + c.amountPaid, 0);
    const remaining = Math.max(amountDue - amountPaid, 0);
    const latest = charges[0];

    return ok({
      student_id: targetStudentId,
      title: latest?.title || 'Học phí Học kỳ 1',
      amount_due: amountDue || 10000000,
      amount_paid: amountPaid,
      remaining: remaining || (amountDue ? remaining : 10000000),
      due_date: latest?.dueDate?.toISOString().split('T')[0] || '2026-09-15',
      status: latest?.status || 'unpaid',
    });
  }

  async getStudentTuition(studentId?: string, actor?: AuthenticatedUser) {
    const targetStudentId = studentId || 'default-student';
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      const allowed = await this.checkStudentInScope(
        targetStudentId,
        scope,
        actor.id,
      );
      if (!allowed)
        throw new ForbiddenException('Student tuition is outside scope');
    }
    const charges = await this.prisma.tuitionCharge.findMany({
      where: { studentId: targetStudentId },
      include,
      orderBy: { createdAt: 'desc' },
    });
    return ok({
      student_id: targetStudentId,
      charges: charges.map((c) => this.toDto(c)),
    });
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
    if (scope.type === 'school') return true;
    if (scope.type === 'student' || scope.type === 'self') {
      return scope.studentIds.includes(studentId);
    }
    if (scope.type === 'class') {
      const homeroomClasses = await this.prisma.schoolClass.findMany({
        where: {
          OR: [
            ...(scope.classIds.length > 0
              ? [{ id: { in: scope.classIds } }]
              : []),
            { homeroomTeacherId: actorId },
          ],
        },
        select: { id: true, displayName: true, code: true },
      });
      const classIds = homeroomClasses.map((c) => c.id);
      const classNames = homeroomClasses.flatMap((c) => [
        c.displayName,
        c.code,
      ]);
      const count = await this.prisma.student.count({
        where: {
          id: studentId,
          OR: [
            ...(classIds.length > 0
              ? [
                  {
                    enrollments: {
                      some: { classId: { in: classIds }, isActive: true },
                    },
                  },
                ]
              : []),
            ...(classNames.length > 0
              ? [{ className: { in: classNames } }]
              : []),
          ],
        },
      });
      return count > 0;
    }
    return false;
  }

  private listWhere(
    query: TuitionListQueryDto,
  ): Prisma.TuitionChargeWhereInput {
    const where: Prisma.TuitionChargeWhereInput = {};
    if (query.semester_id) where.semesterId = query.semester_id;
    if (query.status) where.status = query.status;

    const studentWhere: Prisma.StudentWhereInput = {};
    if (query.class_name) studentWhere.className = query.class_name.trim();
    if (query.q) {
      studentWhere.OR = [
        { code: { contains: query.q, mode: 'insensitive' } },
        { fullName: { contains: query.q, mode: 'insensitive' } },
      ];
    }

    if (Object.keys(studentWhere).length > 0) {
      where.student = studentWhere;
    }
    return where;
  }

  private auditMutation(actorId: string, action: string, resourceId: string) {
    return this.audit.record({
      actorId,
      action: `billing.tuition.${action}`,
      boundedContext: 'Billing',
      resourceType: 'TuitionCharge',
      resourceId,
    });
  }

  private toDto(charge: ChargeRecord) {
    return {
      id: charge.id,
      student_id: charge.studentId,
      student_code: charge.student.code,
      student_name: charge.student.fullName,
      grade: charge.student.grade,
      class_name: charge.student.className,
      semester_id: charge.semesterId,
      semester_name: charge.semester.displayName,
      academic_year_id: charge.semester.academicYear.id,
      academic_year_name: charge.semester.academicYear.displayName,
      title: charge.title,
      amount_due: charge.amountDue,
      amount_paid: charge.amountPaid,
      amount_outstanding: charge.isWaived
        ? 0
        : Math.max(charge.amountDue - charge.amountPaid, 0),
      status: charge.status,
      due_date: charge.dueDate?.toISOString().slice(0, 10) ?? null,
      note: charge.note,
      is_waived: charge.isWaived,
      created_at: charge.createdAt.toISOString(),
      updated_at: charge.updatedAt.toISOString(),
    };
  }
}

function deriveStatus(
  amountDue: number,
  amountPaid: number,
  isWaived: boolean,
): TuitionChargeStatus {
  if (isWaived) return 'waived';
  if (amountPaid === 0) return 'unpaid';
  if (amountPaid >= amountDue) return 'paid';
  return 'partial';
}
function requireActor(actor?: AuthenticatedUser) {
  if (!actor) throw new BadRequestException('Authenticated actor is required');
  return actor;
}
function positiveInt(value: string | number | undefined, fallback: number) {
  const parsed = Number(value ?? fallback);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
function nullableTrim(value: string | null) {
  return value === null ? null : value.trim() || null;
}
function nullableDate(value: string | null) {
  return value === null ? null : new Date(`${value}T00:00:00.000Z`);
}
function mapWriteError(error: unknown): never {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  )
    throw new ConflictException('Tuition charge already exists');
  throw error;
}
