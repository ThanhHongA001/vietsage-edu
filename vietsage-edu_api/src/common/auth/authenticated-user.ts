import type { AccountRole } from '../../modules/identity-access/dto/auth.dto';
import type { PermissionKey } from '../../modules/identity-access/permissions/permission.registry';

export type AuthenticatedUser = {
  id: string;
  username: string;
  role: AccountRole;
  schoolId?: string | null;
  activeStudentId?: string | null;
  permissions?: PermissionKey[];
};
