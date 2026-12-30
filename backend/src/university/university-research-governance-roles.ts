import { UserRole } from '../auth/roles.decorator';

/**
 * Feature 77 FR-026..FR-028: the role door of the governance routes. It admits
 * nothing by itself: each service requires the stored grant.
 */
export const RESEARCH_GOVERNING_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
] as const;
