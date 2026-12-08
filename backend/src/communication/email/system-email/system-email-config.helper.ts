/**
 * Slice C3: the system-email configuration, built from the environment ONLY.
 *
 * ESE "Abuse, storage and operations": numeric ceilings, the window, origins,
 * sender, template versions and every key are owner decisions, and "absent
 * configuration denies initiation". Nothing here has a fallback: when
 * `SYSTEM_EMAIL_ENABLED` is not exactly `true`, when the runtime is
 * release-restricted without signed transport admission, or any required variable is missing, blank or
 * outside its bounds, the result carries NO policy. The boundary then refuses
 * before a resolver, reservation or provider call, and the startup line names
 * only the variable NAMES that failed — never a mailbox, URL, key or value.
 *
 * The configuration is read again on every initiation (see email.module.ts),
 * so `SYSTEM_EMAIL_ENABLED=false` denies the next send without a restart.
 */
import { isReleaseRestrictedRuntime } from '../../../common/guards/release-admission.guard';
import type {
  SystemEmailDenial,
  SystemEmailPurpose,
} from './system-email-issuance.types';
import type {
  SystemEmailPolicy,
  SystemEmailProvider,
} from './system-email-boundary.types';

/** The switch; unset, empty, `false` or anything else denies. */
export const SYSTEM_EMAIL_ENABLED_ENV = 'SYSTEM_EMAIL_ENABLED';

export const SYSTEM_EMAIL_ENV = Object.freeze({
  enabled: SYSTEM_EMAIL_ENABLED_ENV,
  namespace: 'SYSTEM_EMAIL_NAMESPACE',
  providerAccount: 'SYSTEM_EMAIL_PROVIDER_ACCOUNT',
  sender: 'SYSTEM_EMAIL_SENDER',
  approvedOrigins: 'SYSTEM_EMAIL_APPROVED_ORIGINS',
  templateVersions: 'SYSTEM_EMAIL_TEMPLATE_VERSIONS',
  maxPayloadBytes: 'SYSTEM_EMAIL_MAX_PAYLOAD_BYTES',
  fingerprintKey: 'SYSTEM_EMAIL_FINGERPRINT_KEY',
  issuanceWindowSeconds: 'SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS',
} as const);

/** One variable per catalogue purpose: `SYSTEM_EMAIL_MAX_<PURPOSE>`. */
export function systemEmailCeilingEnv(purpose: SystemEmailPurpose): string {
  return `SYSTEM_EMAIL_MAX_${purpose}`;
}

/** Upper bounds exist only to refuse nonsense; the admitted value is an owner decision. */
const MAX_PAYLOAD_BYTES = 65_536;
const MAX_WINDOW_SECONDS = 604_800;
const MAX_CEILING = 1_000_000;
const MAX_LIST_ENTRIES = 8;
const TOKEN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;
const VERSION = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const MAILBOX = /^[^\s@<>,;\r\n]+@[^\s@<>,;\r\n]+\.[^\s@<>,;\r\n]+$/;
const BASE64URL = /^[A-Za-z0-9_-]{43,86}$/;

export interface SystemEmailPolicyDependencies {
  readonly provider: SystemEmailProvider;
  readonly auditDenied: (denial: SystemEmailDenial) => Promise<void>;
  /** Result of signed release-authority verification, never an environment value. */
  readonly productionAdmitted?: boolean;
}

export interface SystemEmailConfigOutcome {
  /** Absent means deny; there is no partially configured policy. */
  readonly policy?: SystemEmailPolicy;
  /** Variable NAMES only, for the one redacted startup line. */
  readonly deniedVariables: readonly string[];
}

function text(value: string | undefined, pattern: RegExp): string | undefined {
  const trimmed = (value ?? '').trim();
  return pattern.test(trimmed) ? trimmed : undefined;
}

/** Plain decimal, positive, no leading zero and inside the review bound. */
function positiveInteger(
  value: string | undefined,
  max: number,
): number | undefined {
  const trimmed = (value ?? '').trim();
  if (!/^[1-9][0-9]*$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) && parsed <= max ? parsed : undefined;
}

function list(value: string | undefined): string[] | undefined {
  const entries = (value ?? '').split(',').map((entry) => entry.trim());
  if (
    entries.length < 1 ||
    entries.length > MAX_LIST_ENTRIES ||
    entries.some((entry) => entry.length === 0)
  )
    return undefined;
  const unique = [...new Set(entries)];
  return unique.length === entries.length ? unique : undefined;
}

/** Exact HTTPS origins only: a path, credentials or a non-https scheme denies. */
function httpsOrigins(value: string | undefined): string[] | undefined {
  const entries = list(value);
  if (!entries) return undefined;
  const origins: string[] = [];
  for (const entry of entries) {
    let parsed: URL;
    try {
      parsed = new URL(entry);
    } catch {
      return undefined;
    }
    if (
      parsed.protocol !== 'https:' ||
      parsed.origin !== entry ||
      !!parsed.username ||
      !!parsed.password
    )
      return undefined;
    origins.push(parsed.origin);
  }
  return origins;
}

function versions(value: string | undefined): string[] | undefined {
  const entries = list(value);
  return entries?.every((entry) => VERSION.test(entry)) ? entries : undefined;
}

function fingerprintKey(value: string | undefined): Buffer | undefined {
  const trimmed = (value ?? '').trim();
  if (!BASE64URL.test(trimmed)) return undefined;
  const decoded = Buffer.from(trimmed, 'base64url');
  return decoded.length >= 32 && decoded.length <= 64 ? decoded : undefined;
}

/**
 * The policy for this environment, or a denial naming the failed variables.
 * Provider and denial audit are supplied by the caller: they are effects, not
 * configuration, and one instance must stay bound for recheck to hold.
 */
export function loadSystemEmailPolicy(
  env: Readonly<Record<string, string | undefined>>,
  dependencies: SystemEmailPolicyDependencies,
): SystemEmailConfigOutcome {
  // Configuration never creates authority. The caller obtains admission from
  // the signed operation gate; production has no SMTP or environment bypass.
  if (env[SYSTEM_EMAIL_ENV.enabled] !== 'true') {
    return { deniedVariables: [SYSTEM_EMAIL_ENV.enabled] };
  }
  if (
    isReleaseRestrictedRuntime(env) &&
    (dependencies.productionAdmitted !== true ||
      env.EMAIL_TRANSPORT !== 'resend')
  ) {
    return { deniedVariables: [SYSTEM_EMAIL_ENV.enabled] };
  }

  const denied: string[] = [];
  const required = <T>(name: string, value: T | undefined): T | undefined => {
    if (value === undefined) denied.push(name);
    return value;
  };

  const namespace = required(
    SYSTEM_EMAIL_ENV.namespace,
    text(env[SYSTEM_EMAIL_ENV.namespace], TOKEN),
  );
  const providerAccount = required(
    SYSTEM_EMAIL_ENV.providerAccount,
    text(env[SYSTEM_EMAIL_ENV.providerAccount], TOKEN),
  );
  const sender = required(
    SYSTEM_EMAIL_ENV.sender,
    text(env[SYSTEM_EMAIL_ENV.sender], MAILBOX),
  );
  const approvedOrigins = required(
    SYSTEM_EMAIL_ENV.approvedOrigins,
    httpsOrigins(env[SYSTEM_EMAIL_ENV.approvedOrigins]),
  );
  const templateVersions = required(
    SYSTEM_EMAIL_ENV.templateVersions,
    versions(env[SYSTEM_EMAIL_ENV.templateVersions]),
  );
  const maxPayloadBytes = required(
    SYSTEM_EMAIL_ENV.maxPayloadBytes,
    positiveInteger(env[SYSTEM_EMAIL_ENV.maxPayloadBytes], MAX_PAYLOAD_BYTES),
  );
  const key = required(
    SYSTEM_EMAIL_ENV.fingerprintKey,
    fingerprintKey(env[SYSTEM_EMAIL_ENV.fingerprintKey]),
  );
  const windowSeconds = required(
    SYSTEM_EMAIL_ENV.issuanceWindowSeconds,
    positiveInteger(
      env[SYSTEM_EMAIL_ENV.issuanceWindowSeconds],
      MAX_WINDOW_SECONDS,
    ),
  );
  // No default and no fallback: a purpose without an admitted ceiling denies
  // the whole policy rather than sending unbudgeted.
  const ceiling = (purpose: SystemEmailPurpose): number | undefined => {
    const name = systemEmailCeilingEnv(purpose);
    const value = positiveInteger(env[name], MAX_CEILING);
    if (value === undefined) denied.push(name);
    return value;
  };
  const recovery = ceiling('PASSWORD_RECOVERY_LINK');
  const setup = ceiling('ACCOUNT_SETUP_LINK');
  const resume = ceiling('SIGNUP_RESUME_LINK');
  const signupCode = ceiling('SIGNUP_VERIFICATION_CODE');
  const onboardingCode = ceiling('ONBOARDING_VERIFICATION_CODE');

  if (
    denied.length > 0 ||
    !namespace ||
    !providerAccount ||
    !sender ||
    !approvedOrigins ||
    !templateVersions ||
    !maxPayloadBytes ||
    !key ||
    !windowSeconds ||
    recovery === undefined ||
    setup === undefined ||
    resume === undefined ||
    signupCode === undefined ||
    onboardingCode === undefined
  )
    return { deniedVariables: denied };

  return {
    policy: Object.freeze({
      enabled: true,
      namespace,
      providerAccount,
      sender,
      maxPayloadBytes,
      approvedOrigins: Object.freeze(approvedOrigins),
      templateVersions: Object.freeze(templateVersions),
      issuanceLimits: Object.freeze({
        windowSeconds,
        perPurpose: Object.freeze({
          PASSWORD_RECOVERY_LINK: recovery,
          ACCOUNT_SETUP_LINK: setup,
          SIGNUP_RESUME_LINK: resume,
          SIGNUP_VERIFICATION_CODE: signupCode,
          ONBOARDING_VERIFICATION_CODE: onboardingCode,
        }),
      }),
      fingerprintKey: key,
      provider: dependencies.provider,
      auditDenied: dependencies.auditDenied,
    }),
    deniedVariables: [],
  };
}

/** One redacted startup line: variable names only, never a value. */
export function systemEmailDeniedLogLine(
  deniedVariables: readonly string[],
): string {
  return (
    'System email configuration denied; nothing will be initiated. ' +
    `Missing or invalid: ${deniedVariables.join(', ')}`
  );
}
