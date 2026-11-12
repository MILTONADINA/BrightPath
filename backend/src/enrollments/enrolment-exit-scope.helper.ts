import type { Prisma } from '@prisma/client';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import { RETAINED_HISTORY_CLASSES } from '../common/graph-domain-persistence-policy-helper';
import {
  persistenceNotFound,
  type DomainPersistenceActor,
} from '../domain-persistence/domain-persistence-identity.helper';
import type { EnrolmentExitView } from './dto/enrolment-exit-response.dto';

type ScopeReader = Pick<Prisma.TransactionClient, 'student_enrollments'>;

/** Tenant, leaf school and enrolment every exit query is predicated on. */
export interface EnrolmentExitCtx {
  tenantId: string;
  organizationId: string;
  enrolmentId: string;
  studentId: string;
  actorId: string;
}

/**
 * Resolve the enrolment into its leaf-school scope (ADR-006). The enrolment
 * must belong to the caller's tenant and to a learner of a school the route's
 * own role rows cover; a foreign UUID, a soft-deleted row and a sibling-school
 * row all answer the same opaque not-found (FR-003).
 */
export async function resolveEnrolmentExitCtx(
  prisma: ScopeReader,
  actor: DomainPersistenceActor,
  enrolmentId: string,
): Promise<EnrolmentExitCtx> {
  const row = await prisma.student_enrollments.findFirst({
    where: {
      id: enrolmentId,
      tenant_id: actor.tenantId,
      students: { tenant_id: actor.tenantId },
    },
    select: {
      id: true,
      student_id: true,
      students: { select: { organization_id: true } },
    },
  });
  const organizationId = row?.students?.organization_id ?? null;
  if (!row || !organizationId) throw persistenceNotFound('Enrollment');
  if (!scopeCoversOrganization(actor.scope, organizationId)) {
    throw persistenceNotFound('Enrollment');
  }
  return {
    tenantId: actor.tenantId,
    organizationId,
    enrolmentId: row.id,
    studentId: row.student_id,
    actorId: actor.actorId,
  };
}

export interface StoredExit {
  id: string;
  enrolment_id: string;
  effective_at: Date;
  reason_code: string;
  reason_text: string | null;
  created_at: Date;
}

export interface StoredEndEvent {
  membership_kind: string;
  membership_id: string;
  ended_at: Date;
}

export function toEnrolmentExitView(
  exit: StoredExit,
  events: readonly StoredEndEvent[],
): EnrolmentExitView {
  return {
    exit_id: exit.id,
    enrolment_id: exit.enrolment_id,
    effective_at: exit.effective_at.toISOString(),
    reason_code: exit.reason_code,
    reason_text: exit.reason_text,
    closed_memberships: events.map((event) => ({
      membership_kind: event.membership_kind,
      membership_id: event.membership_id,
      ended_at: event.ended_at.toISOString(),
    })),
    retained_history: [...RETAINED_HISTORY_CLASSES],
    recorded_at: exit.created_at.toISOString(),
  };
}

export const EXIT_SELECT = {
  id: true,
  enrolment_id: true,
  effective_at: true,
  reason_code: true,
  reason_text: true,
  created_at: true,
  request_digest: true,
} as const;

/** Read the exit and its end events, both under tenant + leaf predicates. */
export async function readEnrolmentExit(
  prisma: Pick<Prisma.TransactionClient, 'enrolment_exits' | 'membership_end_events'>,
  ctx: { tenantId: string; organizationId: string },
  where: { enrolment_id: string } | { intent_id: string },
): Promise<(StoredExit & { request_digest: string; events: StoredEndEvent[] }) | null> {
  const exit = await prisma.enrolment_exits.findFirst({
    where: {
      ...where,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    },
    select: EXIT_SELECT,
  });
  if (!exit) return null;
  const events = await prisma.membership_end_events.findMany({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      exit_id: exit.id,
    },
    select: { membership_kind: true, membership_id: true, ended_at: true },
    orderBy: [{ membership_kind: 'asc' }, { membership_id: 'asc' }],
    // Bounded: one enrolment, at most one row per active bed/transport membership.
    take: 100,
  });
  return { ...exit, events };
}
