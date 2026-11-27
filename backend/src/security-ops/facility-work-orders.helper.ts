import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  parseWorkOrderEvidenceKinds,
  workOrderSiteSafety,
} from '../common/graph-security-operations-policy-helper';
import {
  assertSameIntent,
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';

/**
 * Facility work-order helpers (FR-001..FR-003; O-33-1: a new aggregate with its
 * own safety decision and mandatory closure evidence; maintenance_requests is
 * not widened, only optionally linked by id).
 */

export type WorkOrderRow = {
  id: string;
  type_code: string;
  type_version: number;
  title: string;
  location_label: string;
  linked_security_incident_id: string | null;
  linked_maintenance_request_id: string | null;
  status: string;
  created_by: string;
  assignee_id: string | null;
  approver_id: string | null;
  completed_by: string | null;
  completed_at: Date | null;
  create_digest: string;
  created_at: Date;
};

type Db = Pick<
  PrismaService,
  | 'facility_work_orders'
  | 'facility_work_order_types'
  | 'facility_work_order_events'
  | 'facility_work_order_safety_decisions'
>;

const scopeOf = (actor: SecurityActor) => ({
  tenant_id: actor.tenantId,
  organization_id: actor.schoolId,
});

export async function findWorkOrder(
  prisma: Pick<Db, 'facility_work_orders'>,
  actor: SecurityActor,
  id: string,
): Promise<WorkOrderRow | null> {
  return (await prisma.facility_work_orders.findFirst({
    where: { id, ...scopeOf(actor) },
  })) as WorkOrderRow | null;
}

export async function requireWorkOrder(
  prisma: Pick<Db, 'facility_work_orders'>,
  actor: SecurityActor,
  id: string,
): Promise<WorkOrderRow> {
  const row = await findWorkOrder(prisma, actor, id);
  if (!row) throw securityRecordNotFound();
  return row;
}

/** The type's configured evidence kinds at a version (null = unconfigured). */
export async function workOrderTypeEvidence(
  prisma: Pick<Db, 'facility_work_order_types'>,
  actor: SecurityActor,
  typeCode: string,
  version?: number,
): Promise<{ version: number; kinds: string[] } | null> {
  const row = await prisma.facility_work_order_types.findFirst({
    where: {
      ...scopeOf(actor),
      type_code: typeCode,
      ...(version !== undefined ? { version } : {}),
    },
    orderBy: { version: 'desc' },
  });
  if (!row) return null;
  const kinds = parseWorkOrderEvidenceKinds(row.required_evidence_kinds);
  return kinds ? { version: row.version, kinds } : null;
}

export function workOrderTypeUnconfigured(): DomainException {
  return new DomainException(
    ErrorCode.FACILITY_WORK_ORDER_TYPE_UNCONFIGURED,
    'This work-order type has no configured completion evidence',
  );
}

export function workOrderStateInvalid(status: string): DomainException {
  return new DomainException(
    ErrorCode.FACILITY_WORK_ORDER_STATE_INVALID,
    'The work order is not in a state that allows this operation',
    { status },
  );
}

/** A prior event for this intent: same request -> replay, else the 409. */
export async function priorWorkOrderEvent(
  prisma: Pick<Db, 'facility_work_order_events'>,
  actor: SecurityActor,
  workOrderId: string,
  intentId: string,
  digest: string,
): Promise<boolean> {
  const prior = await prisma.facility_work_order_events.findFirst({
    where: { ...scopeOf(actor), intent_id: intentId },
    select: { work_order_id: true, request_digest: true },
  });
  if (!prior) return false;
  if (prior.work_order_id !== workOrderId)
    assertSameIntent('other-order', digest);
  assertSameIntent(prior.request_digest, digest);
  return true;
}

export async function appendWorkOrderEvent(
  tx: Pick<Prisma.TransactionClient, 'facility_work_order_events'>,
  actor: SecurityActor,
  event: {
    workOrderId: string;
    type: 'created' | 'assigned' | 'completed';
    intentId: string;
    digest: string;
    changes: Record<string, string | number | boolean>;
    at: Date;
  },
): Promise<void> {
  await tx.facility_work_order_events.create({
    data: {
      ...scopeOf(actor),
      work_order_id: event.workOrderId,
      event_type: event.type,
      intent_id: event.intentId,
      request_digest: event.digest,
      actor_id: actor.userId,
      changes: event.changes,
      occurred_at: event.at,
    },
  });
}

/**
 * The read view. `site_safety` comes ONLY from a separately recorded safety
 * decision; closure, evidence or a linked security report never set it.
 */
export async function workOrderView(
  prisma: Pick<Db, 'facility_work_order_safety_decisions'>,
  actor: SecurityActor,
  row: WorkOrderRow,
) {
  const decision = await prisma.facility_work_order_safety_decisions.findFirst({
    where: { ...scopeOf(actor), work_order_id: row.id },
    orderBy: { recorded_at: 'desc' },
    select: { decision: true },
  });
  return {
    id: row.id,
    type_code: row.type_code,
    title: row.title,
    location_label: row.location_label,
    linked_security_incident_id: row.linked_security_incident_id,
    linked_maintenance_request_id: row.linked_maintenance_request_id,
    status: row.status,
    created_by: row.created_by,
    assignee_id: row.assignee_id,
    approver_id: row.approver_id,
    completed_by: row.completed_by,
    completed_at: row.completed_at,
    site_safety: workOrderSiteSafety(decision),
    created_at: row.created_at,
  };
}
