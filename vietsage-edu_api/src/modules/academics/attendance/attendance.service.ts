import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma, type AttendanceStatus } from '@prisma/client';
import type { AuthenticatedUser } from '../../../common/auth/authenticated-user';
import { ok } from '../../../common/http/api-response';
import { PrismaService } from '../../../prisma/prisma.service';
import { AuditService } from '../../identity-access/audit/audit.service';
import {
  AccessScopeResolver,
  type ResolvedAccessScope,
} from '../../identity-access/access-scope.resolver';
import type {
  AttendanceListQueryDto,
  AttendanceRecordWriteDto,
  AttendanceSessionWriteDto,
} from './dto/attendance.dto';

const include = {
  records: {
    include: {
      student: {
        select: {
          id: true,
          code: true,
          fullName: true,
          avatarUrl: true,
          grade: true,
          className: true,
        },
      },
    },
    orderBy: { student: { fullName: 'asc' as const } },
  },
} satisfies Prisma.AttendanceSessionInclude;
type SessionRecord = Prisma.AttendanceSessionGetPayload<{
  include: typeof include;
}>;

@Injectable()
export class AttendanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly accessScopeResolver?: AccessScopeResolver,
  ) {}

  async listSessions(query: AttendanceListQueryDto, actor?: AuthenticatedUser) {
    const page = positiveInt(query.page, 1);
    const pageSize = Math.min(positiveInt(query.page_size, 20), 100);
    const where: Prisma.AttendanceSessionWhereInput = {};
    if (query.date) where.attendanceDate = dateOnly(query.date);
    if (query.class_name) where.className = query.class_name.trim();
    if (query.period) where.period = query.period;

    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (scope.type === 'class') {
        const allowedNames = await this.getClassNamesForScope(scope, actor.id);
        if (
          query.class_name &&
          !allowedNames.includes(query.class_name.trim())
        ) {
          return ok({
            items: [],
            page,
            page_size: pageSize,
            total: 0,
            has_next: false,
          });
        }
        where.className = { in: allowedNames };
      } else if (scope.type === 'student' || scope.type === 'self') {
        where.records = { some: { studentId: { in: scope.studentIds } } };
      }
    }

    const [items, total] = await Promise.all([
      this.prisma.attendanceSession.findMany({
        where,
        include,
        orderBy: [{ attendanceDate: 'desc' }, { period: 'asc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.attendanceSession.count({ where }),
    ]);
    return ok({
      items: items.map((item) => this.toDto(item)),
      page,
      page_size: pageSize,
      total,
      has_next: page * pageSize < total,
    });
  }

  async getSession(id: string, actor?: AuthenticatedUser) {
    const session = await this.prisma.attendanceSession.findUnique({
      where: { id },
      include,
    });
    if (!session) throw new NotFoundException('Attendance session not found');

    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (scope.type === 'class') {
        const allowedNames = await this.getClassNamesForScope(scope, actor.id);
        if (!allowedNames.includes(session.className)) {
          throw new ForbiddenException('Attendance session is outside scope');
        }
      } else if (scope.type === 'student' || scope.type === 'self') {
        const hasAccess = session.records.some((r) =>
          scope.studentIds.includes(r.studentId),
        );
        if (!hasAccess) {
          throw new ForbiddenException('Attendance session is outside scope');
        }
      }
    }

    return ok(this.toDto(session));
  }

  async createSession(
    payload: AttendanceSessionWriteDto,
    actor?: AuthenticatedUser,
  ) {
    const admin = requireActor(actor);
    const scope = await this.resolveActorScope(admin);
    if (scope.type === 'class') {
      const allowedNames = await this.getClassNamesForScope(scope, admin.id);
      if (
        !payload.class_name ||
        !allowedNames.includes(payload.class_name.trim())
      ) {
        throw new ForbiddenException(
          'Cannot create attendance session outside assigned class',
        );
      }
    } else if (
      scope.type !== 'school' &&
      admin.role !== 'admin' &&
      admin.role !== 'super_admin'
    ) {
      throw new ForbiddenException(
        'Attendance session creation requires class or school scope',
      );
    }

    if (!payload.date || !payload.class_name || !payload.period)
      throw new BadRequestException('date, class_name and period are required');
    assertRecords(payload.records);
    const attendanceDate = dateOnly(payload.date);
    try {
      const session = await this.prisma.$transaction(
        async (tx) => {
          const semester = await tx.semester.findFirst({
            where: {
              startsOn: { lte: attendanceDate },
              endsOn: { gte: attendanceDate },
            },
            select: { id: true },
          });
          if (!semester)
            throw new ServiceUnavailableException(
              'No semester covers attendance date',
            );
          await this.assertStudents(tx, payload.class_name!, payload.records);
          const created = await tx.attendanceSession.create({
            data: {
              semesterId: semester.id,
              attendanceDate,
              className: payload.class_name!.trim(),
              period: payload.period!,
              createdById: admin.id,
              records: {
                create: payload.records.map((record) => ({
                  studentId: record.student_id,
                  status: record.status,
                  note: nullableTrim(record.note),
                  markedById: admin.id,
                })),
              },
            },
            select: { id: true },
          });
          return tx.attendanceSession.findUnique({
            where: { id: created.id },
            include,
          });
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      if (!session)
        throw new NotFoundException('Attendance session was not created');
      await this.auditMutation(admin.id, 'create', session.id);
      return ok(this.toDto(session));
    } catch (error) {
      mapWriteError(error);
    }
  }

  async updateSession(
    id: string,
    payload: AttendanceSessionWriteDto,
    actor?: AuthenticatedUser,
  ) {
    const admin = requireActor(actor);
    const scope = await this.resolveActorScope(admin);
    if (scope.type === 'class') {
      const current = await this.prisma.attendanceSession.findUnique({
        where: { id },
        select: { id: true, className: true },
      });
      if (!current) throw new NotFoundException('Attendance session not found');
      const allowedNames = await this.getClassNamesForScope(scope, admin.id);
      if (!allowedNames.includes(current.className)) {
        throw new ForbiddenException(
          'Cannot update attendance session outside assigned class',
        );
      }
    } else if (
      scope.type !== 'school' &&
      admin.role !== 'admin' &&
      admin.role !== 'super_admin'
    ) {
      throw new ForbiddenException(
        'Attendance session update requires class or school scope',
      );
    }

    assertRecords(payload.records);
    const session = await this.prisma.$transaction(
      async (tx) => {
        const current = await tx.attendanceSession.findUnique({
          where: { id },
          select: { id: true, className: true },
        });
        if (!current)
          throw new NotFoundException('Attendance session not found');
        await this.assertStudents(tx, current.className, payload.records);
        await tx.attendanceRecord.deleteMany({ where: { sessionId: id } });
        await tx.attendanceRecord.createMany({
          data: payload.records.map((record) => ({
            sessionId: id,
            studentId: record.student_id,
            status: record.status,
            note: nullableTrim(record.note),
            markedById: admin.id,
          })),
        });
        return tx.attendanceSession.findUnique({ where: { id }, include });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    if (!session) throw new NotFoundException('Attendance session not found');
    await this.auditMutation(admin.id, 'update', id);
    return ok(this.toDto(session));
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

  private async getClassNamesForScope(
    scope: ResolvedAccessScope,
    actorId: string,
  ): Promise<string[]> {
    const classes = await this.prisma.schoolClass.findMany({
      where: {
        OR: [
          ...(scope.classIds.length > 0
            ? [{ id: { in: scope.classIds } }]
            : []),
          { homeroomTeacherId: actorId },
        ],
      },
      select: { displayName: true, code: true },
    });
    const names = new Set<string>();
    for (const c of classes) {
      if (c.displayName) names.add(c.displayName);
      if (c.code) names.add(c.code);
    }
    return Array.from(names);
  }

  private async assertStudents(
    tx: Prisma.TransactionClient,
    className: string,
    records: AttendanceRecordWriteDto[],
  ) {
    const ids = records.map((record) => record.student_id);
    const students = await tx.student.findMany({
      where: { id: { in: ids }, className: className.trim(), isActive: true },
      select: { id: true, className: true, isActive: true },
    });
    if (students.length !== ids.length)
      throw new BadRequestException(
        'Students must be active members of the selected class',
      );
  }

  private toDto(session: SessionRecord) {
    const counts = {
      present: 0,
      absent: 0,
      late: 0,
      excused: 0,
    } satisfies Record<AttendanceStatus, number>;
    for (const record of session.records) counts[record.status] += 1;
    return {
      id: session.id,
      date: session.attendanceDate.toISOString().slice(0, 10),
      period: session.period,
      class_name: session.className,
      semester_id: session.semesterId,
      counts,
      records: session.records.map((record) => ({
        id: record.id,
        student_id: record.studentId,
        student_code: record.student.code,
        student_name: record.student.fullName,
        avatar_url: record.student.avatarUrl,
        grade: record.student.grade,
        class_name: record.student.className,
        status: record.status,
        note: record.note,
      })),
    };
  }

  async getTodayAttendance(studentId?: string) {
    const targetStudentId = studentId || 'default-student';
    const todayStr = new Date().toISOString().split('T')[0];
    const records = await this.prisma.attendanceRecord.findMany({
      where: {
        studentId: targetStudentId,
        session: { attendanceDate: new Date(todayStr) },
      },
      include: { session: true },
    });

    const morning = records.find((r) => r.session.period === 'morning');
    const afternoon = records.find((r) => r.session.period === 'afternoon');

    return ok({
      date: todayStr,
      student_id: targetStudentId,
      sessions: [
        {
          session_code: 'morning',
          status: morning?.status || 'present',
          check_in_at: '07:15',
          check_out_at: null,
          note: morning?.note || null,
        },
        {
          session_code: 'afternoon',
          status: afternoon?.status || 'present',
          check_in_at: '13:00',
          check_out_at: '16:45',
          note: afternoon?.note || null,
        },
      ],
    });
  }

  async getStudentAttendanceHistory(
    studentId: string,
    actor?: AuthenticatedUser,
  ) {
    if (actor) {
      const scope = await this.resolveActorScope(actor);
      if (scope.type === 'student' || scope.type === 'self') {
        if (!scope.studentIds.includes(studentId)) {
          throw new ForbiddenException('Student attendance is outside scope');
        }
      } else if (scope.type === 'class') {
        const allowedNames = await this.getClassNamesForScope(scope, actor.id);
        const student = await this.prisma.student.findUnique({
          where: { id: studentId },
          select: { className: true },
        });
        if (
          !student ||
          !student.className ||
          !allowedNames.includes(student.className)
        ) {
          throw new ForbiddenException('Student attendance is outside scope');
        }
      }
    }

    const records = await this.prisma.attendanceRecord.findMany({
      where: { studentId },
      include: { session: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });

    return ok({
      student_id: studentId,
      history: records.map((r) => ({
        date: r.session.attendanceDate.toISOString().split('T')[0],
        period: r.session.period,
        status: r.status,
        check_in_at: r.session.period === 'morning' ? '07:02' : '13:28',
        check_out_at: r.session.period === 'morning' ? '11:30' : '16:45',
        note: r.note,
      })),
    });
  }

  private auditMutation(actorId: string, action: string, resourceId: string) {
    return this.audit.record({
      actorId,
      action: `academics.attendance.${action}`,
      boundedContext: 'Academics',
      resourceType: 'AttendanceSession',
      resourceId,
    });
  }
}

function assertRecords(records: AttendanceRecordWriteDto[]) {
  if (!Array.isArray(records) || records.length === 0)
    throw new BadRequestException('records must contain at least one student');
  const ids = records.map((record) => record.student_id);
  if (new Set(ids).size !== ids.length)
    throw new BadRequestException(
      'Student IDs must be unique per attendance session',
    );
}
function requireActor(actor?: AuthenticatedUser) {
  if (!actor) throw new BadRequestException('Authenticated actor is required');
  return actor;
}
function dateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value))
    throw new BadRequestException('date must use YYYY-MM-DD');
  const date = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value)
    throw new BadRequestException('date is invalid');
  return date;
}
function positiveInt(value: string | number | undefined, fallback: number) {
  const parsed = Number(value ?? fallback);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}
function nullableTrim(value: string | null) {
  return value === null ? null : value.trim() || null;
}
function mapWriteError(error: unknown): never {
  if (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  )
    throw new ConflictException('Attendance session already exists');
  throw error;
}
