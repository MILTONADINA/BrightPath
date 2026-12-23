import type { Prisma } from '@prisma/client';
import {
  scopeCoversOrganization,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import {
  exitKindAfterAllegation,
  impliedDecisions,
  RETAINED_HISTORY_CLASSES,
  type ScopedPrincipal,
} from '../common/graph-domain-persistence-policy-helper';
import { discloseInScope } from '../common/domain-persistence-review/scoped-disclosure-helper';
import {
  persistenceNotFound,
  type DomainPersistenceActor,
} from '../domain-persistence/domain-persistence-identity.helper';
import type { EnrolmentExitView } from './dto/enrolment-exit-response.dto';
import {
  findMembershipEnd,
  findMembershipTarget,
  membershipExitOf,
} from '../enrolment-read/membership-exit.helper';
import {
  hasMembershipStore,
  type MembershipReader,
} from '../enrolment-read/membership-store';

type ScopeReader = Pick<Prisma.TransactionClient, 'student_enrollments'> &
  MembershipReader;

/** Tenant, leaf school and enrolment every exit query is predicated on. */
export interface EnrolmentExitCtx {
  tenantId: string;
  organizationId: string;
  enrolmentId: string;
  studentId: string;
  actorId: string;
  /** Set when the id names a membership (feature 96 FR-014), not a legacy row. */
  store?: 'membership';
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
      students: {
        tenant_id: actor.tenantId,
        ...requiredOrganizationRecordScopeWhere(actor.scope),
      },
    },
    select: {
      id: true,
      student_id: true,
      students: { select: { organization_id: true } },
    },
  });
  const found = row
    ? {
        organizationId: row.students?.organization_id ?? null,
        enrolmentId: row.id,
        studentId: row.student_id,
      }
    : await membershipCtx(prisma, actor, enrolmentId);
  const organizationId = found?.organizationId ?? null;
  if (!found || !organizationId) throw persistenceNotFound('Enrollment');
  if (!scopeCoversOrganization(actor.scope, organizationId)) {
    throw persistenceNotFound('Enrollment');
  }
  return {
    ...found,
    tenantId: actor.tenantId,
    organizationId,
    actorId: actor.actorId,
  };
}

async function membershipCtx(
  prisma: ScopeReader,
  actor: DomainPersistenceActor,
  id: string,
) {
  const target = await findMembershipTarget(
    prisma,
    actor.tenantId,
    actor.scope,
    id,
  );
  return target
    ? {
        organizationId: target.organizationId,
        enrolmentId: target.membershipId,
        studentId: target.learnerId,
        store: 'membership' as const,
      }
    : null;
}

export interface StoredExit {
  id: string;
  /** Scope columns: present on every read, used for disclosure (FR-003). */
  tenant_id?: string | null;
  organization_id?: string | null;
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
    // 0213-R01: the stored voluntary withdrawal stays voluntary; no allegation
    // input exists, and none converts it into an involuntary exclusion.
    exit_kind: exitKindAfterAllegation('VOLUNTARY_WITHDRAWAL', false),
    // 0548-R04 / 0210-R04: withdrawal implies no other progression decision.
    implied_decisions: impliedDecisions('withdrawal'),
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
  tenant_id: true,
  organization_id: true,
  enrolment_id: true,
  effective_at: true,
  reason_code: true,
  reason_text: true,
  created_at: true,
  request_digest: true,
} as const;

/** Read the exit and its end events, both under tenant + leaf predicates. */
export async function readEnrolmentExit(
  prisma: Pick<
    Prisma.TransactionClient,
    'enrolment_exits' | 'membership_end_events'
  > &
    MembershipReader,
  ctx: { tenantId: string; organizationId: string; store?: 'membership' },
  where: { enrolment_id: string } | { intent_id: string },
): Promise<
  (StoredExit & { request_digest: string; events: StoredEndEvent[] }) | null
> {
  if (ctx.store === 'membership') {
    if (!hasMembershipStore(prisma)) return null;
    const end = await findMembershipEnd(
      prisma,
      ctx,
      'intent_id' in where ? where : { membership_id: where.enrolment_id },
    );
    return end ? membershipExitOf(end) : null;
  }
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

/**
 * FR-003 second, independent check before disclosure: the exit row is
 * projected only when its own tenant and leaf school are inside the caller's
 * scope. A foreign, sibling-school or null-scope row answers the same opaque
 * not-found as a missing row, and the projection never runs for it.
 */
export function discloseEnrolmentExit(
  actor: DomainPersistenceActor,
  ctx: EnrolmentExitCtx,
  exit: (StoredExit & { events: StoredEndEvent[] }) | null,
): EnrolmentExitView {
  const principal: ScopedPrincipal = {
    tenantId: actor.tenantId,
    // A tenant-wide grant was already checked against this leaf school by
    // resolveEnrolmentExitCtx; it never widens beyond that one school here.
    organizationIds: actor.scope.tenantWide
      ? [ctx.organizationId]
      : actor.scope.organizationIds,
  };
  const row = exit
    ? {
        tenantId: exit.tenant_id ?? null,
        organizationId: exit.organization_id ?? null,
        exit,
      }
    : null;
  const shown = discloseInScope(principal, row, true, (r) =>
    toEnrolmentExitView(r.exit, r.exit.events),
  );
  if (!shown.disclosed) throw persistenceNotFound('Enrollment exit');
  return shown.value;
}
