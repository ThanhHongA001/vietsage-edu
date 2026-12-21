import {
  AccessScopeResolver,
  type ResolvedAccessScope,
} from './access-scope.resolver';
import type { PrismaService } from '../../prisma/prisma.service';

function prismaStub(
  overrides: {
    accountRoleAssignment?: { findMany: jest.Mock };
    schoolClass?: { findMany: jest.Mock };
    subjectTeacherAssignment?: { findMany: jest.Mock };
    studentAccountLink?: { findMany: jest.Mock };
  } = {},
): PrismaService {
  return {
    accountRoleAssignment: {
      findMany: jest.fn().mockResolvedValue([]),
      ...overrides.accountRoleAssignment,
    },
    schoolClass: {
      findMany: jest.fn().mockResolvedValue([]),
      ...overrides.schoolClass,
    },
    subjectTeacherAssignment: {
      findMany: jest.fn().mockResolvedValue([]),
      ...overrides.subjectTeacherAssignment,
    },
    studentAccountLink: {
      findMany: jest.fn().mockResolvedValue([]),
      ...overrides.studentAccountLink,
    },
  } as unknown as PrismaService;
}

describe('AccessScopeResolver', () => {
  it('resolves school scope for admin', async () => {
    const schoolClassFindMany = jest.fn().mockResolvedValue([]);
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'admin', isActive: true } }]),
      },
      schoolClass: { findMany: schoolClassFindMany },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('account-1');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'school',
      classIds: [],
      classSubjects: [],
      studentIds: [],
    });
    expect(schoolClassFindMany).not.toHaveBeenCalled();
  });

  it('resolves class scope for teacher with assigned homeroom classes', async () => {
    const schoolClassFindMany = jest
      .fn()
      .mockResolvedValue([{ id: 'class-6a1' }, { id: 'class-6a2' }]);
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'teacher', isActive: true } }]),
      },
      schoolClass: {
        findMany: schoolClassFindMany,
      },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('teacher-1');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'class',
      classIds: ['class-6a1', 'class-6a2'],
      classSubjects: [],
      studentIds: [],
    });
    expect(schoolClassFindMany).toHaveBeenCalledWith({
      where: { homeroomTeacherId: 'teacher-1', isActive: true },
      select: { id: true },
    });
  });

  it('resolves class_subject scope for teacher with active subject assignments', async () => {
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'teacher', isActive: true } }]),
      },
      subjectTeacherAssignment: {
        findMany: jest.fn().mockResolvedValue([
          { classId: 'class-6a1', subjectId: 'math' },
          { classId: 'class-6a2', subjectId: 'math' },
        ]),
      },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('teacher-math-1');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'class_subject',
      classIds: ['class-6a1', 'class-6a2'],
      classSubjects: [
        { classId: 'class-6a1', subjectId: 'math' },
        { classId: 'class-6a2', subjectId: 'math' },
      ],
      studentIds: [],
    });
  });

  it('resolves student scope for parent with linked students', async () => {
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'parent', isActive: true } }]),
      },
      studentAccountLink: {
        findMany: jest.fn().mockResolvedValue([
          { studentId: 'student-1', relationship: 'guardian' },
          { studentId: 'student-2', relationship: 'guardian' },
        ]),
      },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('parent-1');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'student',
      classIds: [],
      classSubjects: [],
      studentIds: ['student-1', 'student-2'],
    });
  });

  it('resolves empty student scope for parent with no linked students', async () => {
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'parent', isActive: true } }]),
      },
      studentAccountLink: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('parent-no-child');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'student',
      classIds: [],
      classSubjects: [],
      studentIds: [],
    });
  });

  it('ignores inactive role assignments', async () => {
    const schoolClassFindMany = jest.fn().mockResolvedValue([]);
    const prisma = prismaStub({
      accountRoleAssignment: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: { code: 'admin', isActive: false } }]),
      },
      schoolClass: { findMany: schoolClassFindMany },
    });
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('account-1');

    expect(scope.type).toBe('school');
    expect(schoolClassFindMany).not.toHaveBeenCalled();
  });

  it('falls back to school scope when no roles or links match', async () => {
    const prisma = prismaStub();
    const resolver = new AccessScopeResolver(prisma);

    const scope = await resolver.resolve('unknown-1');

    expect(scope).toEqual<ResolvedAccessScope>({
      type: 'school',
      classIds: [],
      classSubjects: [],
      studentIds: [],
    });
  });
});
