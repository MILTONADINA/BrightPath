/**
 * Feature 80 FR-023: custody metadata for the secret-shaped names the backend
 * consumes beyond the core rows of secret-inventory.ts. Names only.
 *
 * A cadence or custody class is settled only where `custody_record` or the
 * rotation text cites an owner record; elsewhere the row names it as open,
 * and its `custody_class` is the provisional value the type requires.
 * `store` is the approved store for the name, not an observed installation.
 * provider-key-census.spec.ts fails when a consumed name has no row.
 */
import {
  OWNER_DECISION_REQUIRED,
  type ProviderKeyEntry,
} from './provider-key-census.helper';

const CUSTODIAN = 'Platform owner (key custodian); delegated operator';
const CADENCE = 'Rotation cadence';
const TOKENS = 'Whether short-lived tokens can replace it';
const CLASS = 'Custody class';
const COMPROMISE =
  'Revoke at the provider/store, rotate, rebuild, redeploy, invalidate sessions (runbook: leaked secret)';

type Row = Pick<
  ProviderKeyEntry,
  'name' | 'issuer' | 'purpose' | 'read_by' | 'owner_decisions'
> &
  Partial<ProviderKeyEntry>;

/** Defaults are the undecided state; a row overrides only what is recorded. */
const row = (over: Row): ProviderKeyEntry => ({
  environment: 'production',
  owner: CUSTODIAN,
  consumers: ['backend'],
  store: 'VERCEL_ENV',
  custody_class: 'REGENERABLE',
  rotation_procedure: `${OWNER_DECISION_REQUIRED}: no owner record sets a cadence; rotate at once on suspicion`,
  revocation_procedure:
    'Revoke at the issuer, replace the value in the store and redeploy',
  break_glass: 'Owner issues a replacement at the issuer and redeploys',
  compromise_recovery: COMPROMISE,
  rotation_limit_days: null,
  short_lived_tokens: 'NOT_ASSESSED',
  ...over,
});

/** A key issued by an outside provider. */
const provider = (
  name: string,
  issuer: string,
  purpose: string,
  readBy: string[],
): ProviderKeyEntry =>
  row({
    name,
    issuer,
    purpose,
    read_by: readBy,
    owner_decisions: [CADENCE, CLASS, TOKENS],
  });

/** A key BrightPath generates and only BrightPath's own processes hold. */
const ownKey = (
  name: string,
  purpose: string,
  readBy: string[],
  over: Partial<ProviderKeyEntry> = {},
): ProviderKeyEntry =>
  row({
    name,
    issuer: 'BrightPath',
    purpose,
    read_by: readBy,
    revocation_procedure: 'Replace the value in the store and redeploy',
    break_glass: 'Owner generates a new value and redeploys',
    short_lived_tokens: 'NOT_APPLICABLE',
    owner_decisions: [CADENCE, CLASS],
    ...over,
  });

/** Overlap rotation every 90 days, decided for the web session keys. */
const sessionKey = (name: string, purpose: string): ProviderKeyEntry =>
  ownKey(name, purpose, ['auth/bff-config.helper.ts'], {
    read_marker: 'BFF_${kind}_KEY_',
    rotation_procedure:
      'OPS-KEYS-001-CUSTODY: add a key id, switch active, keep the old key through the rollback horizon, remove; every 90 days and on suspicion',
    revocation_procedure:
      'Remove the key id after the rollback horizon; sessions under it re-authenticate',
    rotation_limit_days: 90,
    custody_record: 'OPS-KEYS-001-CUSTODY',
    owner_decisions: [],
  });

/** Declared by a template and read by nothing: retire it or name its reader. */
const unread = (name: string, purpose: string): ProviderKeyEntry =>
  row({
    name,
    issuer: 'Not established',
    purpose,
    consumers: ['backend env template only'],
    read_by: [],
    owner_decisions: ['Retire the template line or record its consumer', CLASS],
  });

const MPESA_READERS = [
  'finance/payment-provider-query.service.ts',
  'finance/subscription-mpesa-provider.helper.ts',
  'financial/financial-mpesa-status.service.ts',
];
const PAYMENT_QUERY = ['finance/payment-provider-query.service.ts'];

export const PROVIDER_KEY_CENSUS: readonly ProviderKeyEntry[] = Object.freeze([
  provider('AFRICASTALKING_API_KEY', "Africa's Talking", 'Sends SMS', [
    'communication/sms/sms-provider-adapter.ts',
    'platform/platform-integration-health.service.ts',
  ]),
  provider(
    'AIRTEL_CLIENT_SECRET',
    'Airtel Money',
    'Payment status queries',
    PAYMENT_QUERY,
  ),
  provider('ANTHROPIC_API_KEY', 'Anthropic', 'AI features', [
    'ai/ai-client.ts',
  ]),
  provider('FIREBASE_PRIVATE_KEY', 'Google Firebase', 'Push notifications', [
    'notifications/notification-push.service.ts',
  ]),
  provider('GEMINI_API_KEY', 'Google Gemini', 'Analytics insights', [
    'analytics/insights-gemini.service.ts',
  ]),
  provider('MEILISEARCH_API_KEY', 'Meilisearch', 'Search index access', [
    'search/search.service.ts',
  ]),
  provider(
    'MPESA_CONSUMER_KEY',
    'Safaricom Daraja',
    'M-Pesa client identity, paired with the consumer secret',
    MPESA_READERS,
  ),
  provider(
    'MPESA_CONSUMER_SECRET',
    'Safaricom Daraja',
    'M-Pesa client secret',
    MPESA_READERS,
  ),
  provider(
    'MPESA_PASSKEY',
    'Safaricom Daraja',
    'M-Pesa STK push password material',
    MPESA_READERS,
  ),
  provider(
    'MTN_API_KEY',
    'MTN Mobile Money',
    'Payment status queries',
    PAYMENT_QUERY,
  ),
  provider(
    'MTN_SUBSCRIPTION_KEY',
    'MTN Mobile Money',
    'API product subscription',
    PAYMENT_QUERY,
  ),
  provider(
    'MTN_COLLECTION_SUBSCRIPTION_KEY',
    'MTN Mobile Money',
    'Collection product subscription, read when MTN_SUBSCRIPTION_KEY is unset',
    PAYMENT_QUERY,
  ),
  provider('RESEND_API_KEY', 'Resend', 'Sends email', [
    'communication/email/email-resend-transport.helper.ts',
    'platform/platform-integration-health.service.ts',
  ]),
  provider(
    'SENTRY_DSN',
    'Sentry',
    'Crash diagnostics destination; unsetting it turns them off',
    ['common/monitoring/sentry.service.ts'],
  ),
  provider(
    'STRIPE_SECRET_KEY',
    'Stripe',
    'Platform subscription collection and settlement queries',
    [
      'finance/platform-stripe-configuration.helper.ts',
      'finance/payment-provider-query.service.ts',
      'finance/stripe-settlement.queries.ts',
    ],
  ),
  row({
    name: 'SMTP_PASS',
    issuer: 'SMTP server operator',
    purpose:
      'Password for the local-only SMTP sink (MAIL_SINK_ENABLED), which a release-restricted runtime refuses to boot with',
    environment: 'local staging',
    read_by: ['communication/email/email-smtp-sink.helper.ts'],
    owner_decisions: [CADENCE, CLASS, TOKENS],
  }),

  sessionKey(
    'BFF_HANDLE_KEY',
    'Keyed hash of the web session handle, one value per key id (ADR-005)',
  ),
  sessionKey(
    'BFF_ENCRYPTION_KEY',
    'Encrypts stored web session material, one value per key id (ADR-005)',
  ),
  row({
    name: 'CRON_SECRET',
    issuer: 'BrightPath',
    purpose: 'Bearer the platform scheduler presents to internal cron routes',
    read_by: [
      'common/guards/cron-secret.guard.ts',
      'common/cron-authentication-health.helper.ts',
    ],
    rotation_procedure:
      'OPS-KEYS-001-CUSTODY: rotate on a provider incident, role change or suspicion, by redeploy and never by rollback',
    revocation_procedure: 'Replace the value in the store and redeploy',
    break_glass: 'Owner generates a new value and redeploys',
    custody_record: 'OPS-KEYS-001-CUSTODY',
    owner_decisions: [TOKENS],
  }),
  ownKey(
    'SELF_SIGNUP_HASH_KEY',
    'Keyed hash for self sign-up custody, codes and budgets (practice only)',
    ['signup-integration/signup-person-bff.runtime.ts'],
  ),
  ownKey(
    'AUTH_CEREMONY_HASH_KEY',
    'Keyed hash for sign-in ceremony budgets and the internal provider transport',
    [
      'auth-ceremonies/ceremony-lifetimes.config.ts',
      'auth/bff-web-session.runtime.ts',
      'auth/provider-internal-transport.helper.ts',
    ],
  ),
  ownKey(
    'BFF_SUBJECT_REFERENCE_KEY',
    'HMAC key of the opaque subject reference in sign-in and refresh answers (ADR-007 section 7)',
    ['auth/bff-subject-reference.helper.ts'],
    {
      owner_decisions: [
        CADENCE,
        `${CLASS}: a new key changes every subject reference`,
      ],
    },
  ),
  ownKey(
    'MFA_BACKUP_CODE_HMAC_KEY',
    'Digests stored MFA backup codes; rotating it retires every issued code (INV-SEC-100)',
    ['security/mfa-backup-code-digest.helper.ts'],
  ),
  ownKey(
    'SYSTEM_EMAIL_FINGERPRINT_KEY',
    'Fingerprints system identity email effects',
    ['communication/email/system-email/system-email-config.helper.ts'],
  ),
  row({
    name: 'PAYROLL_SANDBOX_EVIDENCE_KEY',
    issuer: 'Not established',
    purpose: 'Authenticates payroll sandbox evidence statements',
    environment: 'sandbox',
    read_by: ['staff/payroll/payroll-evidence.ts'],
    owner_decisions: ['Who issues and holds it', CADENCE, CLASS, TOKENS],
  }),
  row({
    name: 'AUTH_HOOK_SECRET',
    issuer: 'Not established',
    purpose:
      'Shared secret the identity provider presents to the login-attempt hook',
    read_by: ['auth/auth-hook-secret.guard.ts'],
    owner_decisions: ['Who issues it', CADENCE, CLASS, TOKENS],
  }),
  ownKey(
    'MPESA_WEBHOOK_SECRET',
    'Authenticates the M-Pesa callback URL (32 characters or more)',
    ['finance/subscription-mpesa-provider.helper.ts'],
    // The payment provider receives it inside the callback URL.
    {
      short_lived_tokens: 'NOT_ASSESSED',
      owner_decisions: [CADENCE, CLASS, TOKENS],
    },
  ),

  unread('JWT_SECRET', 'Template line from before Supabase token verification'),
  unread(
    'SUPABASE_SERVICE_KEY',
    'Template line beside SUPABASE_SERVICE_ROLE_KEY, the name the backend reads',
  ),
]);

const BUDGET = 'A sign-in budget number, not a credential';

/** Secret-shaped names that hold nothing secret, each with why. */
export const NOT_A_SECRET: Readonly<Record<string, string>> = Object.freeze({
  AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT: BUDGET,
  AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS: BUDGET,
  AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT: BUDGET,
  AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS: BUDGET,
  AUTH_PASSWORD_LOGIN_SOURCE_LIMIT: BUDGET,
  AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS: BUDGET,
  BFF_SESSION_ACTIVE_KEY_ID: 'The id of a key version, not key material',
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID: 'The id of a public root key',
  BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY: 'A public verification key',
  CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH: 'A file path to a public key',
  ENCRYPTION_LEGACY_PLAINTEXT_UNTIL: 'A migration window end date',
  PURPOSE_KEY_LEGACY_DIGEST_UNTIL: 'A migration window end date',
  STRIPE_PUBLISHABLE_KEY: 'Publishable by the provider contract',
  SUPABASE_ANON_KEY: 'The public anonymous key of the provider contract',
  VITE_SUPABASE_ANON_KEY: 'The public anonymous key under its web build name',
  SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK: 'An issuance limit number',
});
