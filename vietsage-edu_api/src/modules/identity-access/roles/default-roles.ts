import {
  PERMISSIONS,
  type PermissionKey,
} from '../permissions/permission.registry';

export const SYSTEM_ROLE_CODES = ['admin', 'teacher', 'parent'] as const;
export type SystemRoleCode = (typeof SYSTEM_ROLE_CODES)[number];

const SUPER_ADMIN_ONLY_PERMISSIONS = new Set<string>([
  'schools.read',
  'schools.manage',
]);

export const ADMIN_DEFAULT_PERMISSIONS: PermissionKey[] = PERMISSIONS.map(
  (permission) => permission.key,
).filter((key) => !SUPER_ADMIN_ONLY_PERMISSIONS.has(key));

export const TEACHER_DEFAULT_PERMISSIONS: PermissionKey[] = [
  'identity.me.read',
  'identity.password.change',
  'identity.sessions.revoke',
  'dashboard.read',
  'school.profile.read',
  'students.read',
  'teachers.read',
  'devices.read',
  'academics.context.read',
  'academics.structure.read',
  'academics.attendance.read',
  'academics.attendance.manage',
  'academics.scores.read',
  'academics.scores.manage',
  'academics.timetable.read',
  'academics.homework.read',
  'academics.homework.manage',
  'communication.news.read',
  'communication.notifications.read',
];

export const PARENT_DEFAULT_PERMISSIONS: PermissionKey[] = [
  'identity.me.read',
  'identity.accounts.switch',
  'identity.password.change',
  'identity.sessions.revoke',
  'school.profile.read',
  'students.read',
  'academics.context.read',
  'academics.structure.read',
  'academics.attendance.read',
  'academics.scores.read',
  'academics.timetable.read',
  'academics.homework.read',
  'billing.tuition.read',
  'communication.news.read',
  'communication.notifications.read',
  'communication.feedback.read',
  'student_services.bus.read',
  'student_services.meals.read',
  'student_services.uniforms.read',
];

export type DefaultRoleDefinition = {
  id: string;
  code: SystemRoleCode;
  name: string;
  description: string;
  isSystem: boolean;
  isActive: boolean;
  permissionKeys: PermissionKey[];
};

export const DEFAULT_ROLE_DEFINITIONS: readonly DefaultRoleDefinition[] = [
  {
    id: 'role-admin',
    code: 'admin',
    name: 'Quản trị viên',
    description:
      'Quản trị toàn bộ hệ thống, tài khoản, học vụ, học phí và cấu hình nhà trường',
    isSystem: true,
    isActive: true,
    permissionKeys: ADMIN_DEFAULT_PERMISSIONS,
  },
  {
    id: 'role-teacher',
    code: 'teacher',
    name: 'Giáo viên',
    description:
      'Giảng dạy, điểm danh, chấm điểm, giao bài tập và quản lý học sinh các lớp phụ trách',
    isSystem: true,
    isActive: true,
    permissionKeys: TEACHER_DEFAULT_PERMISSIONS,
  },
  {
    id: 'role-parent',
    code: 'parent',
    name: 'Phụ huynh',
    description:
      'Theo dõi thông tin học tập, điểm danh, điểm số, học phí và thông báo của con',
    isSystem: true,
    isActive: true,
    permissionKeys: PARENT_DEFAULT_PERMISSIONS,
  },
] as const;

export function isSystemRoleCode(value: string): value is SystemRoleCode {
  return (SYSTEM_ROLE_CODES as readonly string[]).includes(value);
}
