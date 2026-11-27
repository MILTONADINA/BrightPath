import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import {
  auditCorrelationId,
  type AuditRequestLike,
} from './audit-disclosure.helper';

/**
 * Feature 78 shared audit-read scope (FR-010, FR-011, FR-013).
 *
 * - FR-013 / FR-011: every existing audit-read path reads only authoritative
 *   facts. `audit_logs` rows written through the client `POST /audit-logs`
 *   path carry `fact_class = 'CLIENT_TELEMETRY'` and are excluded by an
 *   explicit predicate on every statement (never by omission).
 *   `security_audit_events` rows are client-asserted unless a server-side
 *   producer wrote them; they are not filtered (the security read is their
 *   only surface) but every returned row carries a visible evidence label.
 * - FR-010: a platform-scope audit read is itself a disclosure. Its receipt is
 *   written under the separate receipt authority before the handler reads,
 *   carries the route label and purpose only (no payload, no counts, no
 *   filter values), and a denial is recorded without identifiers in logs.
 */
const logger = new Logger('AuditReadScope');

/** The only `audit_logs.fact_class` an audit read may return. */
export const AUTHORITATIVE_AUDIT_FACT_CLASS = 'AUTHORITATIVE' as const;

/** Disclosure scope recorded on a platform (cross-tenant) receipt. */
export const PLATFORM_DISCLOSURE_SCOPE = 'PLATFORM' as const;

/**
 * Purpose recorded on a routine platform audit read. The platform read routes
 * accept no caller purpose today; the receipt names the capability-bound read
 * class instead of inventing a caller-supplied value (open question O-78-R1).
 */
export const PLATFORM_AUDIT_READ_PURPOSE =
  'PLATFORM_AUDIT_CAPABILITY_READ' as const;

/**
 * Adds the authoritative-only predicate to an `audit_logs` where clause. The
 * predicate is applied last so no caller filter can widen it.
 */
export function authoritativeAuditLogWhere(
  where: Prisma.audit_logsWhereInput = {},
): Prisma.audit_logsWhereInput {
  return { ...where, fact_class: AUTHORITATIVE_AUDIT_FACT_CLASS };
}

/** Closed set of `audit_logs` aliases a raw statement may qualify with. */
export const AUDIT_LOG_SQL_ALIASES: readonly string[] = Object.freeze([
  'a',
  'al',
  'audit_logs',
]);

/** Raw-SQL form of the same predicate for `audit_logs` aliased or bare. */
export function authoritativeAuditLogSql(alias?: string): Prisma.Sql {
  return alias
    ? Prisma.sql`${Prisma.raw(
        `${assertSafeIdentifier(alias, 'audit_logs alias', { allowed: AUDIT_LOG_SQL_ALIASES })}.`,
      )}fact_class = ${AUTHORITATIVE_AUDIT_FACT_CLASS}`
    : Prisma.sql`fact_class = ${AUTHORITATIVE_AUDIT_FACT_CLASS}`;
}

export type SecurityEvidenceLabel = 'SERVER_AUTHORITATIVE' | 'CLIENT_ASSERTED';

/**
 * Visible evidence label for a `security_audit_events` row. Anything that is
 * not explicitly server-authoritative (including a missing or unknown value)
 * is labelled CLIENT_ASSERTED, so the label fails safe.
 */
export function securityEvidenceLabel(
  assertionClass: string | null | undefined,
): SecurityEvidenceLabel {
  return assertionClass === 'SERVER_AUTHORITATIVE'
    ? 'SERVER_AUTHORITATIVE'
    : 'CLIENT_ASSERTED';
}

/** Attaches the normalized assertion class and the visible label to a row. */
export function labelSecurityAuditRow<
  T extends { assertion_class?: string | null },
>(
  row: T,
): T & {
  assertion_class: SecurityEvidenceLabel;
  evidence_label: SecurityEvidenceLabel;
  client_asserted: boolean;
} {
  const label = securityEvidenceLabel(row.assertion_class);
  return {
    ...row,
    assertion_class: label,
    evidence_label: label,
    client_asserted: label === 'CLIENT_ASSERTED',
  };
}

/**
 * Writes the platform-scope READ receipt (FR-010). Platform reads span tenants,
 * so the receipt has no tenant and records the PLATFORM scope instead. A write
 * failure propagates: the read must not proceed without its receipt.
 */
export async function writePlatformReadReceipt(
  prisma: PrismaService,
  input: { req: AuditRequestLike; actorId: string; route: string },
) {
  return prisma.audit_disclosure_receipts.create({
    data: {
      tenant_id: null,
      disclosure_scope: PLATFORM_DISCLOSURE_SCOPE,
      organization_id: null,
      actor_id: input.actorId,
      actor_kind: 'SUPPORT',
      kind: 'READ',
      route: input.route,
      purpose: PLATFORM_AUDIT_READ_PURPOSE,
      correlation_id: auditCorrelationId(input.req),
    },
    select: { id: true },
  });
}

/**
 * Records a platform-scope denial. The log line carries the route only; the
 * receipt (separate authority) is best effort and never changes the answer.
 */
export async function recordPlatformReadDenial(
  prisma: PrismaService,
  input: { req: AuditRequestLike; actorId: string; route: string },
): Promise<void> {
  logger.warn(
    JSON.stringify({
      event: 'audit.disclosure.denied',
      scope: 'platform',
      route: input.route,
    }),
  );
  if (!input.actorId) return;
  try {
    await prisma.audit_disclosure_receipts.create({
      data: {
        tenant_id: null,
        disclosure_scope: PLATFORM_DISCLOSURE_SCOPE,
        organization_id: null,
        actor_id: input.actorId,
        actor_kind: 'SUPPORT',
        kind: 'DENIED',
        route: input.route,
        purpose: PLATFORM_AUDIT_READ_PURPOSE,
        correlation_id: auditCorrelationId(input.req),
      },
      select: { id: true },
    });
  } catch {
    logger.error('audit.disclosure.denied receipt not persisted');
  }
}
