import {
  PROTECTED_REFERENCE,
  shownConnectorText,
} from '../../common/connector-text.helper';
import type {
  provider_operation_decisions,
  provider_operation_decision_drafts,
} from '@prisma/client';
import type { SchoolGrantActor } from '../../common/school-grant-actor.helper';
import type { PrismaService } from '../../prisma/prisma.service';

/** Names of the granted schools, for choosing a school from a list. */
export async function schoolNames(
  prisma: PrismaService,
  actor: SchoolGrantActor,
) {
  const items = await prisma.organizations.findMany({
    where: {
      tenant_id: actor.tenantId,
      id: { in: actor.scope.organizationIds },
    },
    select: { id: true, name: true },
    orderBy: { name: 'asc' },
    take: 100,
  });
  return { items };
}

export function scoped(actor: SchoolGrantActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: { in: actor.scope.organizationIds },
  };
}

export function page<T extends { id: string }>(rows: T[], limit: number) {
  const items = rows.slice(0, limit);
  return {
    pagination: 'LIVE_KEYSET' as const,
    items,
    next_cursor: rows.length > limit ? items[items.length - 1].id : null,
  };
}

export function decisionView(
  row: provider_operation_decisions | provider_operation_decision_drafts,
) {
  const state =
    'drafted_by' in row
      ? { published_at: row.published_at }
      : {
          revoked_at: row.revoked_at,
          revocation_reason: shownConnectorText(row.revocation_reason),
        };
  return {
    id: row.id,
    organization_id: row.organization_id,
    created_at: row.created_at,
    ...decisionTerms(row),
    product_version: shownConnectorText(row.product_version),
    account_ref: PROTECTED_REFERENCE,
    ...state,
  };
}

/** The terms a draft carries and the published decision copies. */
export function decisionTerms(row: {
  operation: string;
  provider: string;
  product_version: string;
  account_ref: string;
  environment: string;
  country: string;
  currency?: string | null;
  evidence_digest: string;
  valid_from: Date | string;
  valid_to: Date | string;
}) {
  return {
    operation: row.operation,
    provider: row.provider,
    product_version: row.product_version,
    account_ref: row.account_ref,
    environment: row.environment,
    country: row.country,
    currency: row.currency ?? null,
    evidence_digest: row.evidence_digest,
    valid_from: new Date(row.valid_from),
    valid_to: new Date(row.valid_to),
  };
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What a fresh answer holds (decisionView); older answers also held person ids. */
const ANSWERED = new Set([
  'id',
  'organization_id',
  'created_at',
  'operation',
  'provider',
  'product_version',
  'environment',
  'country',
  'currency',
  'evidence_digest',
  'valid_from',
  'valid_to',
  'published_at',
  'revoked_at',
  'revocation_reason',
]);

function shownAnswer(body: unknown): unknown {
  if (!isRecord(body) || !('id' in body)) return body;
  const shown = Object.fromEntries(
    Object.entries(body)
      .filter(([key]) => ANSWERED.has(key))
      .map(([key, value]) => [
        key,
        key === 'product_version' || key === 'revocation_reason'
          ? shownConnectorText(value)
          : value,
      ]),
  );
  return { ...shown, account_ref: PROTECTED_REFERENCE };
}

/** An answer stored before the reference was protected is masked on replay;
 * the stored body is the response envelope, the decision is its `data`. */
export function decisionReplayView(
  _prisma: PrismaService,
  _tenantId: string | undefined,
  cached: unknown,
): Promise<unknown> {
  return Promise.resolve(
    isRecord(cached) && 'success' in cached && 'data' in cached
      ? { ...cached, data: shownAnswer(cached.data) }
      : shownAnswer(cached),
  );
}
