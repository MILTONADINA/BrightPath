import { UserRole } from '../auth/roles.decorator';

export const ASSET_READ_ROLES = [UserRole.ADMIN, UserRole.TEACHER] as const;
export const ASSET_ADMIN_ROLES = [UserRole.ADMIN] as const;
