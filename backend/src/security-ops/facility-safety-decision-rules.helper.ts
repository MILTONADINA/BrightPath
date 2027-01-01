/** Feature 33 FR-018, FR-024: who may not record a safety decision. */
import { ForbiddenException, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { SecurityActor } from './security-operations.helper';
import { lifecycleScope } from './security-governed-lifecycle.helper';

function refuse(code: string): never {
  new Logger('SecurityLifecycle').warn(`Safety decision denied: ${code}`);
  throw new ForbiddenException({ code });
}

/** Nobody certifies work they raised, reported or carry out. */
export async function refuseOwnWork(
  tx: Pick<Prisma.TransactionClient, 'security_incidents'>,
  actor: SecurityActor,
  order: {
    created_by: string;
    assignee_id: string | null;
    completed_by: string | null;
    linked_security_incident_id: string | null;
  },
): Promise<void> {
  const people = [order.created_by, order.assignee_id, order.completed_by];
  if (order.linked_security_incident_id) {
    const incident = await tx.security_incidents.findFirst({
      where: {
        ...lifecycleScope(actor),
        id: order.linked_security_incident_id,
      },
      select: { reported_by: true },
    });
    people.push(incident?.reported_by ?? null);
  }
  if (people.includes(actor.userId)) refuse('SECURITY_LIFECYCLE_SELF_DECISION');
}

/**
 * A stop needs one appointee; releasing it needs one who recorded none of the
 * stops since the last release.
 */
export async function requireSecondReleaser(
  tx: Pick<Prisma.TransactionClient, 'facility_work_order_safety_decisions'>,
  actor: SecurityActor,
  workOrderId: string,
  decision: 'site_safe' | 'not_safe',
): Promise<void> {
  if (decision !== 'site_safe') return;
  const scope = { ...lifecycleScope(actor), work_order_id: workOrderId };
  const released = await tx.facility_work_order_safety_decisions.findFirst({
    where: { ...scope, decision: 'site_safe' },
    orderBy: [{ recorded_at: 'desc' }, { id: 'desc' }],
    select: { recorded_at: true },
  });
  const own = await tx.facility_work_order_safety_decisions.findFirst({
    where: {
      ...scope,
      decision: 'not_safe',
      decided_by: actor.userId,
      ...(released && { recorded_at: { gt: released.recorded_at } }),
    },
    select: { id: true },
  });
  if (own) refuse('SECURITY_LIFECYCLE_SECOND_PERSON_REQUIRED');
}
