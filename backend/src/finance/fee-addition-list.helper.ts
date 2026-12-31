import type { PrismaService } from '../prisma/prisma.service';
import type { FeeAdditionPageDto } from './dto/fee-addition.dto';
import type { AdditionActor } from './fee-addition.helper';

const PAGE = 100;

/** FR-019.j: the live records of the actor's schools, one page. */
export async function listFeeAdditions(
  db: PrismaService,
  actor: AdditionActor,
  cursor: string | undefined,
): Promise<FeeAdditionPageDto> {
  const found = await db.finance_fee_additions.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: { in: actor.schools },
      withdrawn_at: null,
    },
    orderBy: { id: 'asc' },
    take: PAGE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const rows = found.slice(0, PAGE);
  const keys = rows.flatMap((row) => [row.new_fee_key, row.old_fee_key]);
  const schools = [...new Set(rows.map((row) => row.organization_id))];
  const [structures, items, organizations] = await Promise.all([
    db.fee_structures.findMany({
      where: {
        tenant_id: actor.tenantId,
        id: { in: keys },
        OR: [{ organization_id: null }, { organization_id: { in: schools } }],
      },
      select: { id: true, name: true },
      take: PAGE * 2,
    }),
    db.finance_fee_items.findMany({
      where: {
        tenant_id: actor.tenantId,
        item_key: { in: keys },
        organization_id: { in: schools },
        status: 'current',
      },
      select: { item_key: true, name: true },
      take: PAGE * 2,
    }),
    db.organizations.findMany({
      where: { tenant_id: actor.tenantId, id: { in: schools } },
      select: { id: true, name: true },
      take: PAGE,
    }),
  ]);
  const schoolNames = new Map(organizations.map((org) => [org.id, org.name]));
  const names = new Map([
    ...structures.map((fee) => [fee.id, fee.name] as const),
    ...items.map((fee) => [fee.item_key, fee.name] as const),
  ]);
  const complete = found.length <= PAGE;
  return {
    rows: rows.map((row) => ({
      id: row.id,
      school_name: schoolNames.get(row.organization_id) ?? 'School unavailable',
      status: row.approved_at ? 'approved' : 'waiting',
      new_fee_name: names.get(row.new_fee_key) ?? 'Removed fee',
      old_fee_name: names.get(row.old_fee_key) ?? 'Removed fee',
      reason: row.reason,
      mine: row.drafted_by === actor.actorId,
    })),
    pagination: 'LIVE_KEYSET',
    next_cursor: complete ? null : rows[rows.length - 1].id,
    complete,
  };
}
