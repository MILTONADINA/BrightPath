/**
 * Feature 96 FR-014: the end-of-membership fact. Memberships are never updated or
 * deleted; a withdrawal appends one row here per membership it ends.
 */
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  hasMembershipStore,
  type MembershipReader,
  type MembershipStore,
  type SchoolScope,
} from './membership-store';

export interface MembershipTarget {
  organizationId: string;
  membershipId: string;
  learnerId: string;
}

/** The membership an id names, only inside the caller's tenant and schools. */
export async function findMembershipTarget(
  db: MembershipReader,
  tenantId: string,
  scope: ActorOrganizationScope,
  membershipId: string,
): Promise<MembershipTarget | null> {
  if (!hasMembershipStore(db)) return null;
  const row = await db.enrolment_memberships.findFirst({
    where: {
      id: membershipId,
      tenant_id: tenantId,
      ...(scope.tenantWide
        ? {}
        : { organization_id: { in: scope.organizationIds } }),
    },
    select: { id: true, organization_id: true, learner_id: true },
  });
  return row
    ? {
        organizationId: row.organization_id,
        membershipId: row.id,
        learnerId: row.learner_id,
      }
    : null;
}

/** Serialise every end decision about one learner of one school. */
export async function lockLearnerEnds(
  tx: Prisma.TransactionClient,
  q: SchoolScope,
  learnerId: string,
): Promise<void> {
  const key = `enrolment-membership-end:${q.tenantId}:${learnerId}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${key}, 0))`,
  );
}

const END_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  membership_id: true,
  effective_at: true,
  reason_code: true,
  reason_text: true,
  request_digest: true,
  closed_records: true,
  created_at: true,
} as const;

export type MembershipEnd = Prisma.enrolment_membership_endsGetPayload<{
  select: typeof END_SELECT;
}>;

export function findMembershipEnd(
  db: MembershipStore,
  q: SchoolScope,
  where: { membership_id: string } | { intent_id: string },
): Promise<MembershipEnd | null> {
  return db.enrolment_membership_ends.findFirst({
    where: {
      ...where,
      tenant_id: q.tenantId,
      organization_id: q.organizationId,
    },
    select: END_SELECT,
  });
}

/** The learner's memberships with no end fact, optionally of one academic year. */
export async function openMembershipIds(
  db: MembershipStore,
  q: SchoolScope,
  learnerId: string,
  academicYearId?: string,
): Promise<string[]> {
  const school = {
    tenant_id: q.tenantId,
    organization_id: q.organizationId,
  };
  const rows = await db.enrolment_memberships.findMany({
    // prisma-scan-allow-unbounded -- one learner of one school: a cut list
    // would leave a membership open after the withdrawal.
    where: { ...school, learner_id: learnerId, status: 'active' },
    select: { id: true, calendar_version_id: true },
  });
  if (rows.length === 0) return [];
  const ended = await db.enrolment_membership_ends.findMany({
    where: { ...school, membership_id: { in: rows.map((r) => r.id) } },
    select: { membership_id: true },
    take: rows.length,
  });
  const closed = new Set(ended.map((e) => e.membership_id));
  let open = rows.filter((r) => !closed.has(r.id));
  if (academicYearId && open.length > 0) {
    const calendars = await db.academic_calendar_versions.findMany({
      where: {
        ...school,
        academic_year_id: academicYearId,
        id: { in: open.map((r) => r.calendar_version_id) },
      },
      select: { id: true },
      take: open.length,
    });
    const inYear = new Set(calendars.map((c) => c.id));
    open = open.filter((r) => inYear.has(r.calendar_version_id));
  }
  return open.map((r) => r.id);
}

export interface EndFact extends SchoolScope {
  membershipId: string;
  endedOn: Date;
  effectiveAt: Date;
  reasonCode: string;
  reasonText: string | null;
  intentId: string;
  digest: string;
  actorId: string;
  closedRecords: { membership_kind: string; membership_id: string }[];
}

export function appendMembershipEnd(
  db: MembershipStore,
  fact: EndFact,
): Promise<MembershipEnd> {
  return db.enrolment_membership_ends.create({
    data: {
      tenant_id: fact.tenantId,
      organization_id: fact.organizationId,
      membership_id: fact.membershipId,
      ended_on: fact.endedOn,
      effective_at: fact.effectiveAt,
      reason_code: fact.reasonCode,
      reason_text: fact.reasonText,
      intent_id: fact.intentId,
      request_digest: fact.digest,
      actor_id: fact.actorId,
      closed_records: fact.closedRecords,
    },
    select: END_SELECT,
  });
}

/** The stored end fact in the shape the withdrawal operation already answers with. */
export function membershipExitOf(end: MembershipEnd) {
  const closed = Array.isArray(end.closed_records) ? end.closed_records : [];
  const holdings = closed.flatMap((record) =>
    record !== null &&
    typeof record === 'object' &&
    !Array.isArray(record) &&
    typeof record.membership_kind === 'string' &&
    typeof record.membership_id === 'string'
      ? [
          {
            membership_kind: record.membership_kind,
            membership_id: record.membership_id,
          },
        ]
      : [],
  );
  return {
    id: end.id,
    tenant_id: end.tenant_id,
    organization_id: end.organization_id,
    enrolment_id: end.membership_id,
    effective_at: end.effective_at,
    reason_code: end.reason_code,
    reason_text: end.reason_text,
    created_at: end.created_at,
    request_digest: end.request_digest,
    events: [
      { membership_kind: 'enrolment', membership_id: end.membership_id },
      ...holdings,
    ].map((event) => ({ ...event, ended_at: end.effective_at })),
  };
}
