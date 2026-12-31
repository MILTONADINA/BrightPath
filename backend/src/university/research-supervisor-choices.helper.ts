import type { Prisma } from '@prisma/client';
import { publicationInForce } from './examination-policies/published-policy.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { SupervisorChoicesQuery } from './dto/university-research-supervisor-records.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';

// Advance all three keysets only as far as the first full page ends.
const PAGE = 33;
export async function supervisorChoices(
  db: Prisma.TransactionClient,
  context: UniversityAuthorizationContext,
  { organization_id, cursor }: SupervisorChoicesQuery,
) {
  assertScopeCoversOrganization(context.organizationScope, organization_id);
  const scope = {
    tenant_id: context.tenantId,
    organization_id,
    ...(cursor ? { id: { gt: cursor } } : {}),
  };
  const now = new Date();
  const [staff, learners, rules] = await Promise.all([
    db.staff.findMany({
      where: { ...scope, deleted_at: null },
      select: { id: true, user_id: true, staff_number: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    }),
    db.students.findMany({
      where: { ...scope, deleted_at: null },
      select: {
        id: true,
        first_name: true,
        last_name: true,
        admission_number: true,
      },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    }),
    db.supervision_rules.findMany({
      where: {
        ...scope,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      select: { id: true, programme_id: true, qualifications: true },
      orderBy: { id: 'asc' },
      take: PAGE + 1,
    }),
  ]);
  const next =
    [staff, learners, rules]
      .flatMap((rows) => (rows.length > PAGE ? [rows[PAGE - 1].id] : []))
      .sort()[0] ?? null;
  const included = ({ id }: { id: string }) => !next || id <= next;
  const members = staff.filter(included);
  const codes = new Set<string>();
  for (const rule of rules.filter(included)) {
    const published = await publicationInForce(
      db,
      {
        tenantId: context.tenantId,
        organizationId: organization_id,
        programId: rule.programme_id,
      },
      'supervision_rules',
      now,
    );
    if (published?.id === rule.id)
      rule.qualifications.forEach((code) => codes.add(code));
  }
  const profiles = await db.profiles.findMany({
    where: {
      tenant_id: context.tenantId,
      organization_id,
      id: { in: members.map((row) => row.user_id) },
    },
    select: { id: true, full_name: true },
    take: PAGE,
  });
  const names = new Map(profiles.map((row) => [row.id, row.full_name]));
  return {
    pagination: 'LIVE_KEYSET' as const,
    staff: members.map((row) => ({
      id: row.id,
      label: `${names.get(row.user_id) ?? 'Staff'} (${row.staff_number})`,
    })),
    learners: learners.filter(included).map((row) => ({
      id: row.id,
      label: `${row.first_name} ${row.last_name} (${row.admission_number})`,
    })),
    codes: [...codes],
    next_cursor: next,
  };
}
