import { applyDecorators, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import {
  privacyGrants,
  type PrivacyRightsCapability,
} from '../common/capabilities/privacy-rights.capabilities';

/**
 * POST /privacy/rights-cases and GET /privacy/rights-cases/:id were bound by
 * both the feature 24 locale-policy controller (served) and the feature 83
 * rights-case controller. Feature 24's API table defines both routes, so its
 * handlers survive and also carry the removed handler's refusal: the
 * feature 83 role grant for the same capability (deny by default while the
 * grant list is empty, OWNER-GRANT-001).
 */
export const PrivacyRightsGrantGate = (capability: PrivacyRightsCapability) =>
  applyDecorators(UseGuards(RolesGuard), Roles(...privacyGrants(capability)));
