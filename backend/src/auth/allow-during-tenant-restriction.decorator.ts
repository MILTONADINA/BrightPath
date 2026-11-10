import { SetMetadata } from '@nestjs/common';

/**
 * feature-36 FR-023 (BP-TENANT-RESTRICT-001): exempt a route from
 * TenantRestrictionGuard while its tenant is operator-restricted.
 *
 * Only for the retained paths the restriction must not strand: sign-out, the
 * forced password acknowledgement, 2FA status/verify and MFA verify. Dependent
 * business operations stay gated. An over-broad exemption here turns the
 * restriction back into decoration.
 *
 * This is NOT @Public(): authentication is still required.
 */
export const ALLOW_DURING_TENANT_RESTRICTION_KEY =
  'allowDuringTenantRestriction';
export const AllowDuringTenantRestriction = () =>
  SetMetadata(ALLOW_DURING_TENANT_RESTRICTION_KEY, true);
