import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { TERMINAL_CREDIT_STATUSES } from './invoice-status';
import { CHARGE_NUMBER_PREFIXES } from '../finance-collection/obligations/finance-obligation-billed.helper';
import type {
  FeeReplacementRefusalPageDto,
  NamedFeeDto,
} from './dto/fee-replacement.dto';

const PAGE = 100;
/** Billed fee lines of one page of learners; more is refused, never cut. */
const LINE_CEILING = 5_000;

interface Line {
  fee_structure_id?: string | null;
  fee_item_id?: string | null;
  name: string;
  category: string;
}

/**
 * features/feature-19 FR-019.d: for the learners of one batch refused as
 * `unrecorded_fee_replacement`, the fees refused and the billed fees of the
 * same category that the version no longer holds. It shows; the billing
 * decision is made elsewhere.
 */
export async function replacementRefusals(
  db: PrismaService,
  tenantId: string,
  schools: string[],
  batchId: string,
  cursor: string | undefined,
): Promise<FeeReplacementRefusalPageDto> {
  const batch = await db.finance_obligation_batches.findFirst({
    where: {
      id: batchId,
      tenant_id: tenantId,
      organization_id: { in: schools },
    },
    select: {
      organization_id: true,
      academic_year_id: true,
      fee_policy_version_id: true,
    },
  });
  if (!batch) throw new NotFoundException('Batch not found');
  const found = await db.finance_obligation_batch_items.findMany({
    where: {
      tenant_id: tenantId,
      organization_id: batch.organization_id,
      batch_id: batchId,
      refusal_reason: 'unrecorded_fee_replacement',
    },
    select: { id: true, student_id: true, already_billed_lines: true },
    orderBy: { id: 'asc' },
    take: PAGE + 1,
    ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
  });
  const items = found.slice(0, PAGE);
  const complete = found.length <= PAGE;
  const page = {
    pagination: 'LIVE_KEYSET' as const,
    next_cursor: complete ? null : items[items.length - 1].id,
    complete,
  };
  if (items.length === 0) return { rows: [], ...page };
  const version = await db.fee_policy_versions.findFirst({
    where: { id: batch.fee_policy_version_id, tenant_id: tenantId },
    select: { lines: true },
  });
  if (!version) throw new NotFoundException('Fee version not found');
  const lines = (version.lines ?? []) as unknown as Line[];
  const billed = await db.invoice_items.findMany({
    where: {
      tenant_id: tenantId,
      invoices: {
        is: {
          tenant_id: tenantId,
          organization_id: batch.organization_id,
          student_id: { in: items.map((item) => item.student_id) },
          academic_year_id: batch.academic_year_id,
          deleted_at: null,
          status: { notIn: TERMINAL_CREDIT_STATUSES },
          OR: [
            { fee_policy_version_id: { not: null } },
            ...CHARGE_NUMBER_PREFIXES.map((prefix) => ({
              invoice_number: { startsWith: prefix },
            })),
          ],
        },
      },
    },
    select: {
      fee_structure_id: true,
      source_fee_item_id: true,
      invoices: { select: { student_id: true } },
    },
    take: LINE_CEILING + 1,
  });
  if (billed.length > LINE_CEILING) {
    throw new Error('Too many billed fee lines for one page');
  }
  const [structures, feeItems] = await Promise.all([
    db.fee_structures.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: billed.flatMap((row) => row.fee_structure_id ?? []) },
      },
      select: { id: true, name: true, category: true },
      take: LINE_CEILING,
    }),
    db.finance_fee_items.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: billed.flatMap((row) => row.source_fee_item_id ?? []) },
      },
      select: { id: true, name: true, category: true },
      take: LINE_CEILING,
    }),
  ]);
  const known = new Map<string, NamedFeeDto & { category: string }>(
    [
      ...structures.map((fee) => ({ ...fee, kind: 'structure' as const })),
      ...feeItems.map((fee) => ({ ...fee, kind: 'item' as const })),
    ].map((fee) => [fee.id, fee]),
  );
  const held = new Set(
    lines.map((line) => line.fee_item_id ?? line.fee_structure_id),
  );
  const same = (value: string) => value.trim().toLowerCase();
  const rows = items.map((item) => {
    // A doubt across policies carries the policies after the fee's name.
    const refused = lines.filter((line) =>
      item.already_billed_lines.some(
        (name) =>
          name === line.name || name.startsWith(`${line.name} (under policy `),
      ),
    );
    const categories = new Set(refused.map((line) => same(line.category)));
    const old = new Map<string, NamedFeeDto>();
    for (const row of billed) {
      if (row.invoices?.student_id !== item.student_id) continue;
      const id = row.source_fee_item_id ?? row.fee_structure_id;
      const fee = id ? known.get(id) : undefined;
      if (!fee || held.has(fee.id) || !categories.has(same(fee.category))) {
        continue;
      }
      old.set(fee.id, { kind: fee.kind, id: fee.id, name: fee.name });
    }
    return {
      item_id: item.id,
      new_fees: refused.map((line): NamedFeeDto => ({
        kind: line.fee_item_id ? 'item' : 'structure',
        id: (line.fee_item_id ?? line.fee_structure_id)!,
        name: line.name,
      })),
      old_fees: [...old.values()],
    };
  });
  return { rows, ...page };
}
