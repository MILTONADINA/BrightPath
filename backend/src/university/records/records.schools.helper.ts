import type { PrismaService } from '../../prisma/prisma.service';
import { isNamedFor, type RecordRequest } from './records.authority';
import { RECORD_APPROVERS, type RecordFamily } from './records.families';

const SCHOOL_BOUND = 100;

/** The schools where the person is named for one of the families, with names. */
export async function namedSchools(
  prisma: PrismaService,
  user: RecordRequest['user'],
  families: readonly RecordFamily[],
): Promise<{ id: string; name: string; families: RecordFamily[] }[]> {
  if (!user?.sub || !user.tenant_id) return [];
  const rows = await prisma.access_grants.findMany({
    where: {
      tenant_id: user.tenant_id,
      principal_id: user.sub,
      scope_kind: 'SCHOOL',
      status: 'ACTIVE',
      operations: {
        hasSome: families.map(
          (family) => `school.named_approver.${RECORD_APPROVERS[family]}`,
        ),
      },
    },
    select: { organization_id: true },
    distinct: ['organization_id'],
    orderBy: { organization_id: 'asc' },
    take: SCHOOL_BOUND,
  });
  const ids = rows.flatMap((r) =>
    r.organization_id ? [r.organization_id] : [],
  );
  const found: { id: string; families: RecordFamily[] }[] = [];
  for (const id of ids) {
    const held: RecordFamily[] = [];
    for (const family of families)
      if (await isNamedFor(prisma, user, id, family)) held.push(family);
    if (held.length > 0) found.push({ id, families: held });
  }
  const schools = await prisma.organizations.findMany({
    where: { tenant_id: user.tenant_id, id: { in: found.map((f) => f.id) } },
    select: { id: true, name: true },
    orderBy: { id: 'asc' },
    take: SCHOOL_BOUND,
  });
  return schools.flatMap((school) => {
    const held = found.find((f) => f.id === school.id)?.families;
    return held ? [{ id: school.id, name: school.name, families: held }] : [];
  });
}
