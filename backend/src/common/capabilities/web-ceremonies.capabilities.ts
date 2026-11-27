/**
 * Feature 42 web ceremonies. Every operation is either PRE_PRINCIPAL
 * (recovery/setup/provider ceremonies) or self-service on the caller's own
 * identity and exact current session (MFA, elevation). None is grantable to a
 * role: the grant table is empty (deny-by-default; OWNER-GRANT-001 undecided).
 * Role labels, rank or wildcards never create authority here.
 */
export const WEB_CEREMONY_OPERATIONS = Object.freeze({
  RECOVERY_START: 'auth.web_ceremony.recovery.start',
  RECOVERY_COMPLETE: 'auth.web_ceremony.recovery.complete',
  SETUP_COMPLETE: 'auth.web_ceremony.setup.complete',
  MFA_ENROLL: 'auth.web_ceremony.mfa.enroll',
  MFA_VERIFY: 'auth.web_ceremony.mfa.verify',
  MFA_REPLACE: 'auth.web_ceremony.mfa.replace',
  ELEVATE: 'auth.web_ceremony.elevate',
  PROVIDER_START: 'auth.web_ceremony.provider.start',
  PROVIDER_CALLBACK: 'auth.web_ceremony.provider.callback',
} as const);

export type WebCeremonyOperation =
  (typeof WEB_CEREMONY_OPERATIONS)[keyof typeof WEB_CEREMONY_OPERATIONS];

/** Scope class of each operation (closed). */
export const WEB_CEREMONY_SCOPE: Readonly<Record<WebCeremonyOperation, 'PRE_PRINCIPAL' | 'SELF_SESSION'>> =
  Object.freeze({
    'auth.web_ceremony.recovery.start': 'PRE_PRINCIPAL',
    'auth.web_ceremony.recovery.complete': 'PRE_PRINCIPAL',
    'auth.web_ceremony.setup.complete': 'PRE_PRINCIPAL',
    'auth.web_ceremony.mfa.enroll': 'SELF_SESSION',
    'auth.web_ceremony.mfa.verify': 'SELF_SESSION',
    'auth.web_ceremony.mfa.replace': 'SELF_SESSION',
    'auth.web_ceremony.elevate': 'SELF_SESSION',
    'auth.web_ceremony.provider.start': 'PRE_PRINCIPAL',
    'auth.web_ceremony.provider.callback': 'PRE_PRINCIPAL',
  });

/** Role grants: none (deny-by-default). */
export const WEB_CEREMONY_ROLE_GRANTS: Readonly<Record<string, readonly WebCeremonyOperation[]>> =
  Object.freeze({});
