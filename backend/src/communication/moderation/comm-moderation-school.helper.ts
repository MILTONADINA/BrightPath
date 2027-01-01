import type { Prisma } from '@prisma/client';
import { SCHOOL_ROLES } from '../../auth/role-grants/first-school-role.catalogue';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * features/feature-09 FR-024.b: the school of a moderation case, derived from
 * the case and never from the caller. The conversation's recorded school
 * decides; a conversation with none takes the one school its reported author
 * belonged to when the message was sent, from dated records only. No school, or
 * more than one, is `null`: refused to everybody.
 */
export type CaseSchoolClient = Pick<
  PrismaService | Prisma.TransactionClient,
  'audit_logs' | 'access_grants' | 'access_grant_revocations' | 'students'
>;

export interface CaseOrigin {
  reportId: string;
  conversationId: string;
  authorId: string;
  sentAt: Date | null;
}

/** A read this long may be cut short, so it decides nothing. */
const READ_BOUND = 5000;

export async function deriveCaseSchools(
  client: CaseSchoolClient,
  tenantId: string,
  cases: readonly CaseOrigin[],
): Promise<Map<string, string | null>> {
  const schools = new Map<string, string | null>();
  if (cases.length === 0) return schools;
  const recorded = await conversationSchools(
    client,
    tenantId,
    unique(cases.map((c) => c.conversationId)),
  );
  const open = cases.filter((c) => !recorded.get(c.conversationId));
  const authors = await authorSchools(client, tenantId, open);
  for (const c of cases) {
    schools.set(
      c.reportId,
      recorded.get(c.conversationId) ?? authors.get(c.reportId) ?? null,
    );
  }
  return schools;
}

const unique = (ids: string[]) => [...new Set(ids)];

/** The school on each conversation's earliest member-added record. */
async function conversationSchools(
  client: CaseSchoolClient,
  tenantId: string,
  conversationIds: string[],
): Promise<Map<string, string | null>> {
  const rows = await client.audit_logs.findMany({
    where: {
      tenant_id: tenantId,
      action: 'conversation.member.add',
      resource_type: 'conversation',
      resource_id: { in: conversationIds },
    },
    select: { resource_id: true, school_id: true, created_at: true },
    orderBy: [{ resource_id: 'asc' }, { created_at: 'asc' }],
    distinct: ['resource_id'],
    take: READ_BOUND,
  });
  const first = new Map<string, { at: number; school: string | null }>();
  for (const row of rows) {
    if (!row.resource_id) continue;
    const at = row.created_at.getTime();
    const seen = first.get(row.resource_id);
    if (!seen || at < seen.at)
      first.set(row.resource_id, { at, school: row.school_id });
  }
  return new Map([...first].map(([id, value]) => [id, value.school]));
}

/** Staff role grants in force, and learner records standing, at the send. */
async function authorSchools(
  client: CaseSchoolClient,
  tenantId: string,
  cases: readonly CaseOrigin[],
): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (cases.length === 0) return out;
  const authorIds = unique(cases.map((c) => c.authorId));
  const grants = await client.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      principal_id: { in: authorIds },
      role: { in: [...SCHOOL_ROLES] },
      status: { in: ['ACTIVE', 'REVOKED'] },
    },
    select: {
      id: true,
      principal_id: true,
      organization_id: true,
      status: true,
      effective_from: true,
      effective_to: true,
    },
    take: READ_BOUND,
  });
  const revocations = grants.length
    ? await client.access_grant_revocations.findMany({
        where: {
          tenant_id: tenantId,
          grant_id: { in: grants.map((g) => g.id) },
        },
        select: { grant_id: true, revoked_at: true },
        take: READ_BOUND,
      })
    : [];
  const learners = await client.students.findMany({
    where: { tenant_id: tenantId, profile_id: { in: authorIds } },
    select: {
      profile_id: true,
      organization_id: true,
      created_at: true,
      deleted_at: true,
      withdrawal_date: true,
    },
    take: READ_BOUND,
  });
  if ([grants, revocations, learners].some((rows) => rows.length >= READ_BOUND))
    return out;
  const revokedAt = new Map(
    revocations.map((r) => [r.grant_id, r.revoked_at.getTime()]),
  );
  for (const c of cases) {
    if (!c.sentAt) continue;
    const sent = c.sentAt.getTime();
    const held = new Set<string>();
    for (const grant of grants) {
      if (grant.principal_id !== c.authorId || !grant.organization_id) continue;
      const revoked = revokedAt.get(grant.id);
      // An ended grant with no recorded end says nothing about the send.
      if (grant.status !== 'ACTIVE' && !grant.effective_to && !revoked)
        continue;
      if (grant.effective_from.getTime() > sent) continue;
      if (grant.effective_to && grant.effective_to.getTime() <= sent) continue;
      if (revoked !== undefined && revoked <= sent) continue;
      held.add(grant.organization_id);
    }
    for (const learner of learners) {
      if (learner.profile_id !== c.authorId) continue;
      if (learner.created_at.getTime() > sent) continue;
      if (learner.deleted_at && learner.deleted_at.getTime() <= sent) continue;
      if (learner.withdrawal_date && learner.withdrawal_date.getTime() <= sent)
        continue;
      held.add(learner.organization_id);
    }
    if (held.size === 1) out.set(c.reportId, [...held][0]);
  }
  return out;
}
