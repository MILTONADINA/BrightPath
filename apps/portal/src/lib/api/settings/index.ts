/**
 * Settings API — Barrel re-export
 */
export * from './core';
export * from './activities-and-admin';
export * from './integrations';
export * from './extended';
export * from './country-and-signup';

// Settings-page views served by sibling API modules.
export {
  fetchTenantsForAdmin as fetchTenantsForContracts,
  fetchContractOverrides,
  type ContractOverride,
} from '../contractOverrides';
export { fetchUserSessions, type UserSession } from '../sessions/core';
export type { SecurityAuditLog as SecurityEvent } from './core';
