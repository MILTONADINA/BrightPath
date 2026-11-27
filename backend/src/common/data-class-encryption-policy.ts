/**
 * Feature 80 FR-002: DataClassEncryptionPolicy registry.
 *
 * Every data class that the backend encrypts at the application layer names
 * its threat, key owner, store, algorithm, version scheme, searchability,
 * backup and recovery behaviour, failure behaviour and migration state.
 * "AES-256" alone is not a design. The registry is data; the spec test checks
 * that every entry is complete and that every EncryptionService call site
 * maps to a class here.
 *
 * Custody (OPS-KEYS-001-CUSTODY): ENCRYPTION_KEY is non-regenerable (password
 * manager plus sealed offline copy) and is not rotated until a re-encryption
 * procedure exists (O-10-4); the versioned envelope (migration step 2) is the
 * path to rotation.
 */
import type {
  KeyPurpose,
  SearchMode,
} from './graph-security-keys-supply-chain-policy-helper';

export type MigrationState =
  'LEGACY_UNVERSIONED' | 'ENVELOPE_V2_DUAL_READ' | 'ENVELOPE_V2_BACKFILLED';

export interface DataClassEncryptionPolicy {
  data_class: string;
  threat: string;
  key_owner: string;
  store: string;
  key_purpose: KeyPurpose;
  algorithm: 'AES-256-GCM';
  version_scheme: string;
  /** Null: no blind index, every search over the class is refused (FR-006). */
  searchable: null | { modes: SearchMode[]; leakage: string };
  backup: string;
  failure: string;
  recovery: string;
  migration: MigrationState;
  /** Code paths that encrypt or decrypt this class. */
  call_sites: string[];
}

const OWNER = 'Platform owner as key custodian (OPS-KEYS-001-CUSTODY)';
const STORE =
  'Vercel production environment (owner-bound), sealed offline copy';
const VERSIONING =
  'Legacy base64(iv|tag|ct) without key id; target bp1.A256GCM.<key_id> envelope, active encrypts, retained versions decrypt';
const BACKUP =
  'Ciphertext in Supabase backups; restorable while every key version in use at backup time is retained';
const FAILURE =
  'Fail closed with DECRYPTION_FAILED; never return stored bytes as plaintext outside a flagged migration window';
const RECOVERY =
  'Restore with the retained key version; loss of ENCRYPTION_KEY is unrecoverable by design';

const base = {
  key_owner: OWNER,
  store: STORE,
  key_purpose: 'FIELD_ENCRYPTION' as const,
  algorithm: 'AES-256-GCM' as const,
  version_scheme: VERSIONING,
  searchable: null,
  backup: BACKUP,
  failure: FAILURE,
  recovery: RECOVERY,
  migration: 'LEGACY_UNVERSIONED' as const,
};

export const DATA_CLASS_ENCRYPTION_POLICIES: readonly DataClassEncryptionPolicy[] =
  Object.freeze([
    {
      ...base,
      data_class: 'MEDICAL_RECORD',
      threat:
        'Disclosure of learner health data through database or backup exposure',
      call_sites: [
        'backend/src/medical-records/medical-records-crypto.helper.ts',
        'backend/src/medical-records/medical-records-encryption.service.ts',
        'backend/src/medical-records/medical-records-read.helper.ts',
        'backend/src/medical-records/medical-records.service.ts',
        'backend/src/health/health-profile.service.ts',
        'backend/src/students/students-create-helpers.service.ts',
        'backend/src/gdpr/gdpr-data.service.ts',
      ],
    },
    {
      ...base,
      data_class: 'MFA_TOTP_SECRET',
      threat: 'Second-factor bypass from a leaked database or backup',
      call_sites: [
        'backend/src/security/security-mfa-factor-version.helper.ts',
        'backend/src/security/security-mfa.service.ts',
      ],
    },
    {
      ...base,
      data_class: 'PASSKEY_MATERIAL',
      key_purpose: 'PASSKEY_MATERIAL',
      threat:
        'Credential replay or user-handle correlation from stored passkey data',
      call_sites: [
        'backend/src/auth/passkey-authentication.helper.ts',
        'backend/src/auth/passkey.service.ts',
      ],
    },
    {
      ...base,
      data_class: 'PAYMENT_GATEWAY_CREDENTIAL',
      threat:
        'Fraudulent collection or refund through a tenant gateway credential',
      call_sites: [
        'backend/src/finance/canonical-gateway-settings.helper.ts',
        'backend/src/finance/finance-gateway-settings.service.ts',
        'backend/src/finance/mpesa-canonical-settings.helper.ts',
      ],
    },
    {
      ...base,
      data_class: 'INTEGRATION_CREDENTIAL',
      threat:
        'Third-party account takeover through a stored integration secret',
      call_sites: [
        'backend/src/integrations/integrations-credentials.service.ts',
        'backend/src/settings/settings-integration-store.helper.ts',
        'backend/src/settings/settings-integrations-ext.service.ts',
      ],
    },
    {
      ...base,
      data_class: 'MESSAGING_PROVIDER_CREDENTIAL',
      threat: 'Impersonated school messaging through a stored provider token',
      call_sites: [
        'backend/src/settings/settings-comms-whatsapp-claim.helper.ts',
        'backend/src/settings/settings-comms-whatsapp-write.helper.ts',
        'backend/src/settings/settings-comms.service.ts',
      ],
    },
  ]);

export function policyFor(
  dataClass: string,
): DataClassEncryptionPolicy | undefined {
  return DATA_CLASS_ENCRYPTION_POLICIES.find((p) => p.data_class === dataClass);
}

/** Fields that must be non-empty for a policy to count as a design. */
const REQUIRED_TEXT: Array<keyof DataClassEncryptionPolicy> = [
  'data_class',
  'threat',
  'key_owner',
  'store',
  'version_scheme',
  'backup',
  'failure',
  'recovery',
];

export function policyProblems(p: DataClassEncryptionPolicy): string[] {
  const problems = REQUIRED_TEXT.filter(
    (k) => typeof p[k] !== 'string' || !(p[k] as string).trim(),
  ).map(String);
  if (!p.call_sites.length) problems.push('call_sites');
  if (p.searchable && !p.searchable.leakage.trim()) problems.push('leakage');
  return problems;
}
