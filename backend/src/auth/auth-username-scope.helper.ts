import { ForbiddenException } from '@nestjs/common';

/**
 * Feature 53 FR-004: `ValidateUsernameDto.tenantId` is a DECLARED legacy
 * authority input (see AUTHORITY_FIELD_DECLARATION_EXCEPTIONS). The lookup is
 * always scoped by the signed tenant; a supplied value is only checked against
 * it, and a different tenant is refused instead of being silently ignored, so
 * the field can never select another tenant's username namespace.
 */
export function assertDeclaredTenantMatchesPrincipal(
  declaredTenantId: string | undefined,
  principalTenantId: string,
): void {
  if (declaredTenantId === undefined) return;
  if (declaredTenantId.toLowerCase() !== principalTenantId.toLowerCase()) {
    throw new ForbiddenException('Tenant context mismatch');
  }
}
