import type { Prisma } from '@prisma/client';

/**
 * FR-004: the closed audit vocabulary of feature 24 (Security, Privacy & Offline).
 * Every fact is written on the same transaction client as its effect, so the
 * audit and the effect commit or roll back together (BP-AUDIT-ATOMICITY-001).
 */
export const LOCALE_POLICY_AUDIT_EVENTS = [
  'academic.level.created',
  'academic.level.superseded',
  'academic.subject.created',
  'academic.subject.superseded',
  'academic.subject.archived',
  'privacy.case.opened',
  'privacy.case.reconciled',
  'privacy.erasure.planned',
  'privacy.erasure.item.completed',
  'privacy.erasure.item.failed',
  'privacy.erasure.item.excepted',
  'privacy.erasure.case.completed',
  'privacy.hold.applied',
  'privacy.hold.released',
  'safeguarding.cross_domain.denied',
] as const;

export type LocalePolicyAuditEvent =
  (typeof LOCALE_POLICY_AUDIT_EVENTS)[number];

/** Change values are opaque ids, versions, states and codes only: never personal data. */
export type AuditChanges = Record<string, string | number | boolean | null>;

const FORBIDDEN_KEYS =
  /name|email|phone|subject_identifier|evidence|note|body|token|password/i;

/** Defence in depth: refuse a change key that could carry personal data or a credential. */
export function assertIdentifierOnly(changes: AuditChanges): void {
  for (const key of Object.keys(changes)) {
    if (FORBIDDEN_KEYS.test(key)) {
      throw new Error('Audit change key is not identifier-only');
    }
  }
}

export async function writeLocalePolicyAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  fact: {
    tenantId: string;
    organizationId: string | null;
    actorId: string | null;
    event: LocalePolicyAuditEvent;
    resourceType: string;
    resourceId: string | null;
    changes: AuditChanges;
  },
): Promise<void> {
  assertIdentifierOnly(fact.changes);
  await tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      school_id: fact.organizationId,
      user_id: fact.actorId,
      action: fact.event,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      changes: fact.changes,
      status: 'success',
    },
  });
}
