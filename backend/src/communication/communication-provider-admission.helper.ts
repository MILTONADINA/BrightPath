import {
  OPERATION_DENIALS,
  operationKeyId,
  type OperationDenialReason,
  type ProviderEnvironment,
  type ProviderOperationDecisionFacts,
  type ProviderOperationFamily,
} from '../common/graph-provider-money-messages-identity-policy-helper';
import {
  auditOperation,
  loadExactDecisions,
  type ProviderOperationDb,
} from '../finance/provider-operation-store.helper';

/**
 * FR-015 / US-75.5 shared I/O for provider-operation admission in the
 * communication and auth modules. The verdict itself stays in the pure policy
 * helper (admitMessagingChannel / admitAuthFactor); this file only gathers the
 * facts from tenant- AND school-scoped reads and writes the sanitized denial
 * fact. Prisma runs as service_role and bypasses RLS, so every read carries
 * explicit tenant_id and organization_id predicates.
 */

/** Admission facts for one exact operation key in one tenant school. */
export interface ProviderAdmissionFacts {
  /** ISO country of the tenant (server-derived, never client-supplied). */
  country: string;
  decisions: ProviderOperationDecisionFacts[];
}

/** Outcome a dispatcher can act on without ever catching an exception. */
export type ProviderAdmissionOutcome =
  | { readonly admitted: true; readonly decisionId: string }
  | {
      readonly admitted: false;
      readonly reason: OperationDenialReason;
      /** Registered working label, e.g. OPERATION_NOT_ADMITTED. */
      readonly status: string;
    };

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** audit_logs.user_id / school_id are uuid columns: drop anything else. */
export function uuidOrNull(value: string | null | undefined): string | null {
  return typeof value === 'string' && UUID.test(value) ? value : null;
}

export function deniedOutcome(
  reason: OperationDenialReason,
): ProviderAdmissionOutcome {
  return { admitted: false, reason, status: OPERATION_DENIALS[reason].label };
}

/**
 * Load the tenant country and the exact-key decisions for one school. The
 * school must belong to the tenant; otherwise there is no scope at all and
 * the caller denies (null). The decision read is bounded by the store helper.
 */
export async function loadProviderAdmissionFacts(
  db: ProviderOperationDb,
  tenantId: string,
  organizationId: string,
  family: ProviderOperationFamily,
  operation: string,
): Promise<ProviderAdmissionFacts | null> {
  const school = await db.organizations.findFirst({
    where: { id: organizationId, tenant_id: tenantId },
    select: { tenants: { select: { country_code: true } } },
  });
  if (!school?.tenants?.country_code) return null;
  const decisions = await loadExactDecisions(
    db,
    tenantId,
    organizationId,
    family,
    operation,
  );
  return { country: school.tenants.country_code, decisions };
}

/**
 * Sanitized denial fact: actor, tenant, school, operation key and reason only.
 * No recipient, address, phone number, message body, code or provider payload
 * is ever passed here (spec Observability: "no payloads").
 */
export async function recordProviderAdmissionDenial(
  db: ProviderOperationDb,
  fact: {
    tenantId: string;
    organizationId: string | null;
    actorId: string | null;
    family: ProviderOperationFamily;
    operation: string;
    reason: OperationDenialReason;
  },
): Promise<void> {
  await auditOperation(db, {
    tenantId: fact.tenantId,
    organizationId: uuidOrNull(fact.organizationId),
    actorId: uuidOrNull(fact.actorId),
    action: 'operation.admission.denied',
    intentRef: null,
    operation: operationKeyId({
      family: fact.family,
      operation: fact.operation,
    }),
    decisionId: null,
    outcome: fact.reason,
  });
}

/** Provider identity a dispatcher presents for admission (adapter facts). */
export interface ProviderAdapterIdentity {
  provider: string;
  accountRef: string;
  environment: ProviderEnvironment;
}

/**
 * Africa's Talking adapter identity. The account is the (non-secret)
 * application username; Africa's Talking reserves the username "sandbox" for
 * its sandbox application, so only that username is SANDBOX. A missing
 * username yields an empty account, which no decision can match (deny).
 */
export function africasTalkingIdentity(
  username: string | undefined,
): ProviderAdapterIdentity {
  const account = (username ?? '').trim();
  return {
    provider: 'africastalking',
    accountRef: account,
    environment: account === 'sandbox' ? 'SANDBOX' : 'LIVE',
  };
}
