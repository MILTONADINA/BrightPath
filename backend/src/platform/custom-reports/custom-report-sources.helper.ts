import type { PrismaService } from '../../prisma/prisma.service';

/**
 * FR-022: the closed control-plane sources and their columns. School content
 * (learners, staff, school fees) is never a source (feature 37 FR-002).
 */
export const CUSTOM_REPORT_COLUMNS = {
  tenants: ['name', 'type', 'status', 'country_code', 'created_at'],
  subscription_invoices: [
    'invoice_number',
    'total_amount',
    'currency',
    'status',
    'due_date',
    'paid_at',
  ],
  plan_instances: [
    'status',
    'billing_cycle',
    'started_at',
    'expires_at',
    'next_billing_date',
  ],
} as const;

export type CustomReportSource = keyof typeof CUSTOM_REPORT_COLUMNS;
export const CUSTOM_REPORT_SOURCES = Object.keys(
  CUSTOM_REPORT_COLUMNS,
) as CustomReportSource[];

export function isCustomReportSource(
  value: string,
): value is CustomReportSource {
  return Object.prototype.hasOwnProperty.call(CUSTOM_REPORT_COLUMNS, value);
}

const DATE_ONLY = new Set(['due_date', 'next_billing_date']);

function cell(column: string, value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) {
    const iso = value.toISOString();
    return DATE_ONLY.has(column) ? iso.slice(0, 10) : iso;
  }
  if (typeof value === 'string') return value;
  // The only other column type selected is the Decimal amount.
  return (value as { toFixed(places: number): string }).toFixed(2);
}

export interface SourcePage {
  rows: Record<string, string | null>[];
  next_cursor: string | null;
}

/** FR-024: one keyset page of one school's rows, only the defined columns. */
export async function readSourcePage(
  prisma: PrismaService,
  input: {
    source: CustomReportSource;
    tenantId: string;
    columns: readonly string[];
    limit: number;
    cursor?: string;
  },
): Promise<SourcePage> {
  const { source, tenantId, columns, limit, cursor } = input;
  const select: Record<string, boolean> = { id: true };
  for (const column of columns) select[column] = true;
  const after = cursor ? { gt: cursor } : undefined;
  const page = { select, orderBy: { id: 'asc' as const } };
  const take = limit + 1;
  let found: Array<Record<string, unknown>>;
  if (source === 'tenants') {
    found = await prisma.tenants.findMany({
      ...page,
      take,
      where: { AND: [{ id: tenantId }, { id: after }] },
    });
  } else if (source === 'subscription_invoices') {
    found = await prisma.subscription_invoices.findMany({
      ...page,
      take,
      where: { tenant_id: tenantId, id: after },
    });
  } else {
    found = await prisma.plan_instances.findMany({
      ...page,
      take,
      where: { tenant_id: tenantId, id: after },
    });
  }
  const kept = found.slice(0, limit);
  return {
    rows: kept.map((row) =>
      Object.fromEntries(columns.map((c) => [c, cell(c, row[c])])),
    ),
    next_cursor:
      found.length > limit ? String(kept[kept.length - 1]?.['id']) : null,
  };
}
