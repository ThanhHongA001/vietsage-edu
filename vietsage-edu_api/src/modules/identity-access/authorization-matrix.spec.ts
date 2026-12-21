import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from '../../common/auth/authenticated-user';
import type { PrismaService } from '../../prisma/prisma.service';
import type { AuditService } from './audit/audit.service';
import { AccessScopeResolver } from './access-scope.resolver';
import { RoleService } from './roles/role.service';
import { AttendanceService } from '../academics/attendance/attendance.service';
import { ScoresService } from '../academics/scores/scores.service';
import { TimetableHomeworkService } from '../academics/timetable-homework/timetable-homework.service';
import { TuitionService } from '../billing/tuition/tuition.service';

describe('Authorization Matrix (Phase 6 Integration Checks)', () => {
  function mockResolver(
    type: 'school' | 'class' | 'class_subject' | 'student' | 'self',
    opts: {
      classIds?: string[];
      classSubjects?: Array<{ classId: string; subjectId: string }>;
      studentIds?: string;
    } = {},
  ) {
    return {
      resolve: jest.fn().mockResolvedValue({
        type,
        classIds: opts.classIds ?? [],
        classSubjects: opts.classSubjects ?? [],
        studentIds: opts.studentIds ? [opts.studentIds] : [],
      }),
    } as unknown as AccessScopeResolver;
  }

  describe('Homeroom Teacher Scope Isolation', () => {
    it('Homeroom 6A1 -> 6A2: denies attendance session of class 6A2', async () => {
      const teacher: AuthenticatedUser = {
        id: 'teacher-6a1',
        username: 'teacher6a1',
        role: 'teacher',
      };
      const resolver = mockResolver('class', { classIds: ['class-6a1'] });
      const prisma = {
        schoolClass: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'class-6a1', displayName: '6A1', code: '6A1' },
            ]),
          count: jest
            .fn()
            .mockImplementation(({ where }: { where: { id?: string } }) =>
              Promise.resolve(where.id === 'class-6a1' ? 1 : 0),
            ),
        },
        student: { count: jest.fn().mockResolvedValue(0) },
        attendanceSession: {
          findUnique: jest.fn().mockResolvedValue({
            id: 'session-6a2',
            className: '6A2',
            records: [],
          }),
        },
      };
      const service = new AttendanceService(
        prisma as never,
        {} as never,
        resolver,
      );

      await expect(service.getSession('session-6a2', teacher)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('Subject Teacher Scope Isolation', () => {
    it('Math 6A1 -> Math 6A2: denies timetable/homework of class 6A2', async () => {
      const mathTeacher: AuthenticatedUser = {
        id: 'math-teacher-1',
        username: 'mathteacher1',
        role: 'teacher',
      };
      const resolver = mockResolver('class_subject', {
        classIds: ['class-6a1'],
        classSubjects: [{ classId: 'class-6a1', subjectId: 'math-id' }],
      });
      const prisma = {
        schoolClass: {
          findUnique: jest.fn(),
          count: jest
            .fn()
            .mockImplementation(({ where }: { where: { id?: string } }) =>
              Promise.resolve(where.id === 'class-6a1' ? 1 : 0),
            ),
          findMany: jest.fn().mockResolvedValue([{ id: 'class-6a1' }]),
        },
        student: { count: jest.fn().mockResolvedValue(0) },
      };
      const service = new TimetableHomeworkService(
        prisma as never,
        {} as never,
        resolver,
      );

      await expect(
        service.getAdminTimetable(
          {
            class_id: 'class-6a2',
            semester_id: 'sem-1',
            week_start: '2026-09-07',
          },
          mathTeacher,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Accountant & Academic Manager Role Boundaries', () => {
    it('Guardian/Student -> tuition charge mutation: denies creating tuition charge', async () => {
      const guardianActor: AuthenticatedUser = {
        id: 'parent-1',
        username: 'parent1',
        role: 'parent',
        permissions: ['billing.tuition.read'],
      };
      const resolver = mockResolver('student', {
        studentIds: 'student-child-1',
      });
      const service = new TuitionService({} as never, {} as never, resolver);

      await expect(
        service.createCharge(
          {
            student_id: 'student-child-1',
            semester_id: 'semester-1',
            title: 'Học phí',
            amount_due: 5000000,
            amount_paid: 0,
            due_date: null,
            note: null,
            is_waived: false,
          },
          guardianActor,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Guardian & Student Link Boundaries', () => {
    it('Guardian -> unrelated student: denies scores read for unlinked student', async () => {
      const guardian: AuthenticatedUser = {
        id: 'parent-1',
        username: 'parent1',
        role: 'parent',
      };
      const resolver = mockResolver('student', {
        studentIds: 'student-child-1',
      });
      const prisma = {
        studentScoreRecord: { findMany: jest.fn().mockResolvedValue([]) },
        schoolClass: { findMany: jest.fn().mockResolvedValue([]) },
        student: { count: jest.fn().mockResolvedValue(0) },
      };
      const service = new ScoresService(prisma as never, {} as never, resolver);

      await expect(
        service.getStudentScores(
          'student-other-2',
          undefined,
          undefined,
          guardian,
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('Student -> another student: denies tuition summary for another student', async () => {
      const studentActor: AuthenticatedUser = {
        id: 'student-acc-1',
        username: 'student1',
        role: 'student',
      };
      const resolver = mockResolver('self', { studentIds: 'student-self-1' });
      const prisma = {
        tuitionCharge: { findMany: jest.fn().mockResolvedValue([]) },
        schoolClass: { findMany: jest.fn().mockResolvedValue([]) },
        student: { count: jest.fn().mockResolvedValue(0) },
      };
      const service = new TuitionService(
        prisma as never,
        {} as never,
        resolver,
      );

      await expect(
        service.getTuitionSummary('student-other-2', studentActor),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Privilege Escalation Defense', () => {
    it('Non-admin (teacher) -> assign admin role: denies assignment', async () => {
      const teacherId = 'teacher-1';
      const tx = {
        account: {
          findUnique: jest
            .fn()
            .mockImplementation(({ where }: { where: { id?: string } }) => {
              if (where.id === 'teacher-1') {
                return Promise.resolve({
                  id: 'teacher-1',
                  role: 'teacher',
                  roleAssignments: [],
                });
              }
              return Promise.resolve({
                id: 'target-acc-1',
                role: 'teacher',
                roleAssignments: [],
              });
            }),
          count: jest.fn().mockResolvedValue(1),
        },
        role: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'role-admin',
              code: 'admin',
              name: 'Quản trị viên',
              isActive: true,
              rolePermissions: [],
            },
          ]),
        },
        accountRoleAssignment: {
          deleteMany: jest.fn(),
          createMany: jest.fn(),
        },
      };
      const prisma = {
        $transaction: jest.fn((cb: (client: typeof tx) => unknown) => cb(tx)),
      };
      const audit = { record: jest.fn() };
      const service = new RoleService(
        prisma as unknown as PrismaService,
        audit as unknown as AuditService,
      );

      await expect(
        service.assignAccountRoles(teacherId, 'target-acc-1', {
          role_ids: ['role-admin'],
        }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('Query & Body ID Tampering Defense', () => {
    it('Guardian scope -> tampered query student_id: denies getStudentScores for unauthorized student_id', async () => {
      const guardian: AuthenticatedUser = {
        id: 'parent-1',
        username: 'parent1',
        role: 'parent',
      };
      const resolver = mockResolver('student', {
        studentIds: 'student-child-1',
      });
      const prisma = {
        studentScoreRecord: { findMany: jest.fn().mockResolvedValue([]) },
        schoolClass: { findMany: jest.fn().mockResolvedValue([]) },
        student: { count: jest.fn().mockResolvedValue(0) },
      };
      const service = new ScoresService(prisma as never, {} as never, resolver);

      await expect(
        service.getStudentScores(
          'tampered-student-id',
          undefined,
          undefined,
          guardian,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
