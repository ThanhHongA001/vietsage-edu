import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

export type ResolvedAccessScope = {
  type: 'school' | 'class' | 'class_subject' | 'student' | 'self';
  classIds: string[];
  classSubjects: Array<{ classId: string; subjectId: string }>;
  studentIds: string[];
};

@Injectable()
export class AccessScopeResolver {
  constructor(private readonly prisma: PrismaService) {}

  async resolve(accountId: string): Promise<ResolvedAccessScope> {
    const assignments = await this.prisma.accountRoleAssignment.findMany({
      where: { accountId },
      include: { role: { select: { code: true, isActive: true } } },
    });

    const activeCodes = assignments
      .filter((a) => a.role.isActive)
      .map((a) => a.role.code);

    if (activeCodes.includes('admin') || activeCodes.includes('super_admin')) {
      return {
        type: 'school',
        classIds: [],
        classSubjects: [],
        studentIds: [],
      };
    }

    if (activeCodes.includes('teacher')) {
      const [homeroomClasses, subjectAssignments] = await Promise.all([
        this.prisma.schoolClass.findMany({
          where: { homeroomTeacherId: accountId, isActive: true },
          select: { id: true },
        }),
        this.prisma.subjectTeacherAssignment.findMany({
          where: { accountId, isActive: true },
          select: { classId: true, subjectId: true },
        }),
      ]);

      if (homeroomClasses.length > 0) {
        const classIds = [
          ...new Set([
            ...homeroomClasses.map((c) => c.id),
            ...subjectAssignments.map((s) => s.classId),
          ]),
        ];
        return {
          type: 'class',
          classIds,
          classSubjects: subjectAssignments,
          studentIds: [],
        };
      }

      if (subjectAssignments.length > 0) {
        return {
          type: 'class_subject',
          classIds: [...new Set(subjectAssignments.map((s) => s.classId))],
          classSubjects: subjectAssignments,
          studentIds: [],
        };
      }

      return {
        type: 'school',
        classIds: [],
        classSubjects: [],
        studentIds: [],
      };
    }

    const links = await this.prisma.studentAccountLink.findMany({
      where: { accountId, isActive: true },
      select: { studentId: true, relationship: true },
    });

    if (
      activeCodes.includes('parent') ||
      links.some((l) => l.relationship === 'guardian')
    ) {
      return {
        type: 'student',
        classIds: [],
        classSubjects: [],
        studentIds: links
          .filter((l) => l.relationship === 'guardian')
          .map((l) => l.studentId),
      };
    }

    return {
      type: 'school',
      classIds: [],
      classSubjects: [],
      studentIds: [],
    };
  }
}
