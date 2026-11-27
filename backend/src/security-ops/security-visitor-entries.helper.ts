import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  parseVisitorEntryProcedure,
  visitorEntryState,
  VISITOR_ENTRY_SEMANTICS,
  VISITOR_OPTIONAL_IDENTITY_FIELDS,
  type VisitorEntryProcedure,
} from '../common/graph-security-operations-policy-helper';
import {
  auditSecurityOperation,
  type SecurityActor,
} from './security-operations.helper';

/**
 * Visitor-entry persistence helpers (FR-013..FR-015). Every query predicates
 * tenant AND the leaf school; the expiry sweep is server-enforced and appends a
 * history event per expired entry in the same transaction as the close.
 */

/** Bound on how many due entries one sweep closes (500 entries/day/school). */
const EXPIRY_SWEEP_BATCH = 100;

export type VisitorEntryRow = {
  id: string;
  visitor_name: string;
  purpose: string;
  host_name: string | null;
  id_document_number: string | null;
  phone: string | null;
  email: string | null;
  procedure_version: number;
  retention_class: string;
  staff_performed_procedure: boolean;
  entered_at: Date;
  expires_at: Date;
  exited_at: Date | null;
  expired_at: Date | null;
  created_at: Date;
};

export async function latestVisitorProcedure(
  prisma: Pick<PrismaService, 'security_entry_procedures'>,
  actor: SecurityActor,
): Promise<VisitorEntryProcedure | null> {
  const row = await prisma.security_entry_procedures.findFirst({
    where: { tenant_id: actor.tenantId, organization_id: actor.schoolId },
    orderBy: { version: 'desc' },
  });
  return parseVisitorEntryProcedure(row);
}

/**
 * FR-015 expiry: close every due entry of the actor's school that has neither
 * exited nor expired, appending an `expired` event for each. Compare-and-set on
 * `exited_at IS NULL AND expired_at IS NULL` so a concurrent exit wins cleanly.
 */
export async function expireDueVisitorEntries(
  prisma: PrismaService,
  actor: SecurityActor,
  now: Date,
): Promise<number> {
  const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  const due = await prisma.security_visitor_entries.findMany({
    where: {
      ...scope,
      exited_at: null,
      expired_at: null,
      expires_at: { lte: now },
    },
    select: { id: true },
    orderBy: { expires_at: 'asc' },
    take: EXPIRY_SWEEP_BATCH,
  });
  let closed = 0;
  for (const { id } of due) {
    closed += await prisma.$transaction(async (tx) => {
      const res = await tx.security_visitor_entries.updateMany({
        where: { ...scope, id, exited_at: null, expired_at: null },
        data: { expired_at: now },
      });
      if (res.count !== 1) return 0;
      await tx.security_visitor_entry_events.create({
        data: {
          ...scope,
          entry_id: id,
          event_type: 'expired',
          changes: {},
          occurred_at: now,
        },
      });
      await auditSecurityOperation(
        tx,
        { tenantId: actor.tenantId, schoolId: actor.schoolId, userId: null },
        {
          action: 'security.visitor.expired',
          resourceType: 'SecurityVisitorEntry',
          resourceId: id,
        },
      );
      return 1;
    });
  }
  return closed;
}

type CorrectionEvent = {
  entry_id: string;
  changes: Prisma.JsonValue;
  occurred_at: Date;
};

const CORRECTABLE = [
  'visitor_name',
  'purpose',
  'host_name',
  ...VISITOR_OPTIONAL_IDENTITY_FIELDS,
] as const;

/**
 * The read view: the original entry with its appended corrections applied in
 * order. The original row is never rewritten (FR-015). The response carries no
 * user, role, session or permission because none exists (FR-014).
 */
export function projectVisitorEntry(
  row: VisitorEntryRow,
  corrections: readonly CorrectionEvent[],
  now: Date,
) {
  const view: Record<string, unknown> = {
    visitor_name: row.visitor_name,
    purpose: row.purpose,
    host_name: row.host_name,
  };
  for (const f of VISITOR_OPTIONAL_IDENTITY_FIELDS) {
    if (row[f] !== null) view[f] = row[f];
  }
  const ordered = corrections
    .filter((c) => c.entry_id === row.id)
    .sort((a, b) => a.occurred_at.getTime() - b.occurred_at.getTime());
  for (const c of ordered) {
    const changes = (c.changes ?? {}) as Record<string, unknown>;
    for (const f of CORRECTABLE) {
      if (typeof changes[f] === 'string') view[f] = changes[f];
    }
  }
  return {
    id: row.id,
    ...view,
    retention_class: row.retention_class,
    procedure_version: row.procedure_version,
    staff_performed_procedure:
      VISITOR_ENTRY_SEMANTICS.staff_performed_procedure,
    cleared: VISITOR_ENTRY_SEMANTICS.cleared,
    entered_at: row.entered_at,
    exited_at: row.exited_at,
    expired_at: row.expired_at,
    state: visitorEntryState(row, now),
    corrections: ordered.length,
  };
}

/** Correction changes: only supplied, non-identity or procedure-named fields. */
export function visitorCorrectionChanges(
  dto: Partial<Record<(typeof CORRECTABLE)[number], string | undefined>>,
  procedure: VisitorEntryProcedure | null,
):
  | { ok: true; changes: Record<string, string> }
  | { ok: false; fields: string[] } {
  const changes: Record<string, string> = {};
  const refused: string[] = [];
  for (const f of CORRECTABLE) {
    const v = dto[f];
    if (typeof v !== 'string' || v.trim() === '') continue;
    const optional = (
      VISITOR_OPTIONAL_IDENTITY_FIELDS as readonly string[]
    ).includes(f);
    if (optional && !procedure?.requiredFields.includes(f as never)) {
      refused.push(f);
      continue;
    }
    changes[f] = v.trim();
  }
  return refused.length
    ? { ok: false, fields: refused }
    : { ok: true, changes };
}

/** The corrected-history events for some entries of the actor's school. */
export function visitorCorrections(
  prisma: Pick<PrismaService, 'security_visitor_entry_events'>,
  actor: SecurityActor,
  ids: string[],
): Promise<CorrectionEvent[]> {
  if (ids.length === 0) return Promise.resolve([]);
  return prisma.security_visitor_entry_events.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: actor.schoolId,
      event_type: 'corrected',
      entry_id: { in: ids },
    },
    select: { entry_id: true, changes: true, occurred_at: true },
    orderBy: { occurred_at: 'asc' },
    take: 100 * ids.length,
  });
}

/** One entry of the actor's school, or null (never another school's row). */
export function findVisitorEntry(
  prisma: Pick<PrismaService, 'security_visitor_entries'>,
  actor: SecurityActor,
  id: string,
) {
  return prisma.security_visitor_entries.findFirst({
    where: { id, tenant_id: actor.tenantId, organization_id: actor.schoolId },
  }) as Promise<(VisitorEntryRow & { request_digest: string }) | null>;
}
