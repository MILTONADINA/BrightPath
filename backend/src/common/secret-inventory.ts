/**
 * Feature 80 FR-008: the reviewed secret inventory for the backend release.
 *
 * Purpose, environment, owner, consumers, store, custody class, rotation and
 * revocation procedure, break-glass and compromise recovery for each server
 * secret, consistent with OPS-KEYS-001-CUSTODY (regenerable session keys on a
 * 90-day overlap rotation; the non-regenerable field key in a password manager
 * plus a sealed offline copy, not rotated until a re-encryption procedure
 * exists). Values never appear here; the secret_inventory table mirrors these
 * rows with a 12-hex fingerprint prefix captured by the operator.
 */
import type { SecretInventoryEntry } from './security-secret-hygiene.helper';

const OWNER = 'Platform owner (key custodian); delegated operator';
const LEAK =
  'Revoke at the provider/store, rotate, rebuild, redeploy, invalidate sessions (runbook: leaked secret)';

export const SECRET_INVENTORY: readonly SecretInventoryEntry[] = Object.freeze([
  {
    name: 'ENCRYPTION_KEY',
    purpose:
      'HKDF root only (FR-005): each purpose derives its own key from it (field encryption, blind index, passkey digest, invitation token, invitation contact, onboarding OTP, grade-revival capability); no purpose uses the raw value outside the bounded legacy-digest window',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'VERCEL_ENV',
    custody_class: 'NON_REGENERABLE',
    rotation_procedure:
      'No rotation until the versioned-envelope backfill exists (O-10-4); then add version, backfill, retire',
    revocation_procedure:
      'Add a new envelope version, backfill in bounded batches, retire the old version after the retention horizon',
    break_glass:
      'Password manager entry plus sealed offline copy held by the owner',
    compromise_recovery: `${LEAK}; re-encrypt every data class under a new version`,
    rotation_limit_days: null,
  },
  {
    name: 'BFF_SESSION_KEYS',
    purpose:
      'BFF session custody only (ADR-005): versioned handle and encryption keys, each distinct',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'VERCEL_ENV',
    custody_class: 'REGENERABLE',
    rotation_procedure:
      'Overlap rotation every 90 days: add key, switch BFF_SESSION_ACTIVE_KEY_ID, keep old through the rollback horizon, retire',
    revocation_procedure:
      'Remove the key id after the rollback horizon; sessions under it must re-authenticate',
    break_glass: 'Regenerate and redeploy; all web sessions re-authenticate',
    compromise_recovery: LEAK,
    rotation_limit_days: 90,
  },
  {
    name: 'EVENT_FEED_CURSOR_SECRET',
    purpose:
      'Event-feed cursor key only (O-26-1); required, no fallback to provider JWT material',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'VERCEL_ENV',
    custody_class: 'REGENERABLE',
    rotation_procedure:
      'Two-key overlap on the OPS-KEYS-001 cadence; rotation yields resync_required and an authoritative resync',
    revocation_procedure: 'Replace the key; outstanding cursors resync',
    break_glass: 'Regenerate and redeploy; clients resync',
    compromise_recovery: LEAK,
    rotation_limit_days: 90,
  },
  {
    name: 'SUPABASE_SERVICE_ROLE_KEY',
    purpose: 'Backend service-role access to Supabase (bypasses RLS)',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'SUPABASE_SECRETS',
    custody_class: 'REGENERABLE',
    rotation_procedure:
      'Rotate in the Supabase project settings, update the Vercel environment, redeploy',
    revocation_procedure:
      'Roll the key in Supabase; the previous key stops working immediately',
    break_glass: 'Owner signs in to the Supabase dashboard and rolls the key',
    compromise_recovery: `${LEAK}; review service-role activity`,
    rotation_limit_days: null,
  },
  {
    name: 'DATABASE_URL',
    purpose: 'Backend Prisma connection string (credential embedded)',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'VERCEL_ENV',
    custody_class: 'REGENERABLE',
    rotation_procedure:
      'Reset the database password in Supabase, update the Vercel environment, redeploy',
    revocation_procedure: 'Reset the password; old connections drop',
    break_glass: 'Owner resets the password in the Supabase dashboard',
    compromise_recovery: LEAK,
    rotation_limit_days: null,
  },
  {
    name: 'SUPABASE_JWT_SECRET',
    purpose:
      'Legacy HS256 token verification only during the dual-validation window (FR-009); never an application encryption or signing key root',
    environment: 'production',
    owner: OWNER,
    consumers: ['backend'],
    store: 'SUPABASE_SECRETS',
    custody_class: 'REGENERABLE',
    rotation_procedure:
      'Retire by recorded decision before staging (O-80-2): set AUTH_JWKS_VALIDATION=enforce, then remove',
    revocation_procedure:
      'Remove from the environment once JWKS-only validation is enforced',
    break_glass:
      'Set AUTH_JWKS_VALIDATION=dual to restore legacy validation during the window',
    compromise_recovery: `${LEAK}; move to provider signing keys immediately`,
    rotation_limit_days: null,
  },
]);

/**
 * FR-005: purposes whose key is HKDF-derived from ENCRYPTION_KEY, each under a
 * distinct label (see purpose-keys.helper.ts and field-envelope.helper.ts).
 */
export const ENCRYPTION_KEY_DERIVED_PURPOSES = Object.freeze([
  'FIELD_ENCRYPTION',
  'BLIND_INDEX',
  'PASSKEY_DIGEST',
  'INVITATION_TOKEN',
  'INVITATION_CONTACT',
  'ONBOARDING_OTP',
  'GRADE_REVIVAL_CAPABILITY',
  'LIST_CURSOR',
]);

/** Secrets that may never root an application encryption or signing key. */
export const NEVER_APPLICATION_KEY_ROOT = Object.freeze([
  'SUPABASE_JWT_SECRET',
]);

/** Secrets the validated configuration requires; each must be inventoried. */
export const REQUIRED_SERVER_SECRETS = Object.freeze([
  'ENCRYPTION_KEY',
  'SUPABASE_SERVICE_ROLE_KEY',
  'DATABASE_URL',
  'EVENT_FEED_CURSOR_SECRET',
  'BFF_SESSION_KEYS',
]);
