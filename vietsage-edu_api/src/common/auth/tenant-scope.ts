import { ForbiddenException } from '@nestjs/common';
import type { AuthenticatedUser } from './authenticated-user';

export function isSuperAdmin(actor?: AuthenticatedUser | null): boolean {
  return actor?.role === 'super_admin';
}

export function getActorSchoolId(
  actor?: AuthenticatedUser | null,
): string | null {
  if (!actor || actor.role === 'super_admin') {
    return null;
  }
  return actor.schoolId ?? null;
}

/**
 * Returns `{ schoolId }` filter for tenant-scoped queries.
 * Super admins (or unit-test actors without a schoolId) get `{}` so all
 * existing single-school specs keep working seamlessly.
 */
export function schoolScopeWhere(
  actor?: AuthenticatedUser | null,
): { schoolId: string } | Record<string, never> {
  const schoolId = getActorSchoolId(actor);
  return schoolId ? { schoolId } : {};
}

/**
 * Ensures a school-scoped actor cannot read or mutate a record belonging
 * to a different school.
 */
export function assertSameSchool(
  actor: AuthenticatedUser | undefined | null,
  recordSchoolId: string | null | undefined,
  resourceLabel = 'tài nguyên',
): void {
  const actorSchoolId = getActorSchoolId(actor);
  if (!actorSchoolId) {
    return;
  }
  if (recordSchoolId && recordSchoolId !== actorSchoolId) {
    throw new ForbiddenException(
      `Bạn không có quyền truy cập ${resourceLabel} của trường học khác.`,
    );
  }
}
