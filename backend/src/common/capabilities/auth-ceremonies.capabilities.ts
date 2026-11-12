/**
 * Capability ids for the identity-ceremony feature (feature 05, working labels
 * until the ADR-007 catalogue binds `catalogue_operation_id` values, LB-09).
 *
 * A role title, rank or token label never creates any of these (FR-001,
 * BP-BLUEPRINT-0100-001). Grants are deny-by-default under OWNER-GRANT-001: no
 * grant source exists yet, so every capability-gated operation refuses until
 * one is bound. Pre-principal ceremonies (password, recovery, setup) carry no
 * capability: they are PRE_PRINCIPAL class with durable abuse budgets. MFA
 * enrolment, challenge, replacement and removal act only on the caller's own
 * provider subject and are gated by profile, session and step-up instead.
 */
export const AUTH_CEREMONIES_CAPABILITIES = [
  'identity.link',
  'identity.unlink',
  'identity.repair.split',
  'application.submit',
] as const;

export type AuthCeremoniesCapability =
  (typeof AUTH_CEREMONIES_CAPABILITIES)[number];

export function isAuthCeremoniesCapability(
  value: unknown,
): value is AuthCeremoniesCapability {
  return (
    typeof value === 'string' &&
    (AUTH_CEREMONIES_CAPABILITIES as readonly string[]).includes(value)
  );
}
