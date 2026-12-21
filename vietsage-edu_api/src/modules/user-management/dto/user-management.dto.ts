import type { AccountRole } from '@prisma/client';
import type { PermissionKey } from '../../identity-access/permissions/permission.registry';

export type UserListQueryDto = {
  q?: string;
  role?: string;
  class_name?: string;
  class_id?: string;
  academic_year_id?: string;
  student_status?: 'active' | 'inactive' | 'all';
  is_active?: string | boolean;
  page?: string | number;
  page_size?: string | number;
};

export type LinkedStudentSummaryDto = {
  student_id: string;
  student_code: string;
  full_name: string;
  grade: string | null;
  class_name: string;
  is_active: boolean;
  academic_status: string;
  relationship: 'guardian' | 'student' | 'teacher';
  active_class: {
    id: string;
    code: string;
    display_name: string;
    academic_year_id: string;
    academic_year_code: string;
  } | null;
};

export type ClassScopeItemDto = {
  id: string;
  code: string;
  display_name: string;
  academic_year_id: string;
};

export type UserSummaryDto = {
  id: string;
  username: string;
  display_name: string;
  role: string;
  base_role?: AccountRole;
  is_active: boolean;
  linked_students?: LinkedStudentSummaryDto[];
  homeroom_classes?: ClassScopeItemDto[];
  teaching_classes?: ClassScopeItemDto[];
  created_at: string;
  updated_at: string;
};

export type UserDetailDto = UserSummaryDto & {
  permission_keys: PermissionKey[];
};

export type UserListResponseDto = {
  items: UserSummaryDto[];
  page: number;
  page_size: number;
  total: number;
};

export type CreateUserRequestDto = {
  username: string;
  display_name: string;
  role: string;
  password: string;
  permission_keys: string[];
  student_ids?: string[];
};

export type UpdateUserRequestDto = {
  display_name?: string;
  role?: string;
  is_active?: boolean;
  permission_keys?: string[];
  student_ids?: string[];
};

export type DisableUserResponseDto = {
  disabled: true;
};

export type ResetPasswordRequestDto = {
  password: string;
};

export type ResetPasswordResponseDto = {
  reset: true;
};
