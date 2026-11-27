import type { ApiDtoErrorsRoleContextResponseDto } from './dto/role-context-response.dto';

/**
 * Feature 53 FR-006: the explicit column set a role-context read or write
 * returns. Used both as the Prisma `select` and as the mapper's input type, so
 * a column added to `user_roles` never rides along into a response.
 */
export const ROLE_CONTEXT_RESPONSE_SELECT = {
  id: true,
  user_id: true,
  tenant_id: true,
  organization_id: true,
  role: true,
  department: true,
  title: true,
  created_at: true,
  updated_at: true,
} as const;

export interface RoleContextResponseRow {
  id: string;
  user_id: string;
  tenant_id: string | null;
  organization_id: string | null;
  role: string;
  department: string | null;
  title: string | null;
  created_at: Date | null;
  updated_at: Date | null;
}

/** Named-field projection; never a spread of the persistence row. */
export function toRoleContextResponse(
  row: RoleContextResponseRow,
): ApiDtoErrorsRoleContextResponseDto {
  return {
    id: row.id,
    user_id: row.user_id,
    tenant_id: row.tenant_id,
    organization_id: row.organization_id,
    role: row.role,
    department: row.department ?? null,
    title: row.title ?? null,
    created_at: row.created_at ?? null,
    updated_at: row.updated_at ?? null,
  };
}

export function toRoleContextResponseOrNull(
  row: RoleContextResponseRow | null,
): ApiDtoErrorsRoleContextResponseDto | null {
  return row ? toRoleContextResponse(row) : null;
}
