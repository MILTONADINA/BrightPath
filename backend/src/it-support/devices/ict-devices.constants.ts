/**
 * Feature 20, BP-ICT-DEVICE-INVENTORY-001 (FR-011, US-20.2): device inventory
 * vocabulary. Defined once in the backend and projected into clients through
 * OpenAPI (FR-008). Capability and operation ids come from the shared ICT
 * vocabulary (common/capabilities/ict-support.capabilities.ts); they are not
 * redefined here.
 */

/**
 * Closed device status vocabulary. OPEN QUESTION (recorded in the g2 notes):
 * the spec names a `status` column but no vocabulary. The legacy JSON rows only
 * ever wrote `active`; the other values are the smallest set the inventory
 * needs and stay subject to review before the row is admitted.
 */
export const ICT_DEVICE_STATUSES = [
  'active',
  'in_repair',
  'retired',
  'lost',
] as const;
export type IctDeviceStatus = (typeof ICT_DEVICE_STATUSES)[number];

/** DTO bounds (API Requirements: asset_tag 1..64 [A-Za-z0-9._-], location 0..120). */
export const ICT_ASSET_TAG_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
/** Device type is a bounded label, never free text that could carry a secret. */
export const ICT_DEVICE_TYPE_PATTERN = /^[A-Za-z0-9 ._-]{1,64}$/;
export const ICT_LOCATION_MAX = 120;
export const ICT_CUSTODY_REASON_MAX = 200;

/** Audit resource types (Security, Privacy & Offline: audit events). */
export const ICT_DEVICE_AUDIT = {
  REGISTERED: 'ict.device.registered',
  CUSTODY_CHANGED: 'ict.device.custody_changed',
} as const;

/** Reason recorded on the custody event written by registration. */
export const ICT_REGISTRATION_REASON = 'registered';

/** Roles that can never hold a device in V1 (learner-held devices are not in V1). */
export const ICT_NON_STAFF_ROLES: readonly string[] = Object.freeze([
  'student',
  'parent',
]);

/** Bound on the tenant's leaf list when a tenant-wide grant is expanded. */
export const ICT_TENANT_LEAF_LIMIT = 500;

/** Migration that introduces ict_devices and ict_device_custody_events. */
export const ICT_DEVICES_MIGRATION = 'ict_devices_custody.sql';
