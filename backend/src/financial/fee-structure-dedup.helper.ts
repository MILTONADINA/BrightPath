import { Prisma } from '@prisma/client';
import { exactInsensitive } from '../common/exact-identifier.helper';

const text = (value: unknown): string =>
  typeof value === 'string' ? value.trim() : '';

/**
 * R86-01: idempotency lookup for POST /financial/fee-structures. createFeeStructure
 * mints no natural-unique key (there is no @@unique on fee_structures), so a
 * retry / double-click / offline-replay silently inserts a SECOND identical fee
 * line — which then double-bills every student the structure is applied to.
 *
 * Tenant-scoped natural-key dedup mirroring finance/findExistingInvoice (R71-03)
 * and jss-assessments duplicateAssessmentWhere: the create writes
 * (tenant_id, academic_year_id, name, category) plus an optional grade_level_id,
 * so that tuple is the dedup key. grade_level_id is matched on its exact value
 * (the column is nullable: a structure with no grade and one with a grade are
 * distinct), and only ACTIVE rows count so a re-create after a soft-delete is
 * allowed. Tenant-scoped because the Prisma DB role bypasses RLS.
 */
export async function findExistingFeeStructure(
  prisma: Pick<Prisma.TransactionClient, 'fee_structures'>,
  tenantId: string,
  data: Record<string, unknown>,
  organizationId?: string | null,
): Promise<{
  id: string;
  amount: Prisma.Decimal;
  billing_frequency: string;
  fee_type: string | null;
  is_mandatory: boolean;
  is_active: boolean;
} | null> {
  const where: Prisma.fee_structuresWhereInput = {
    tenant_id: tenantId,
    ...(organizationId !== undefined
      ? { organization_id: organizationId }
      : {}),
    academic_year_id: data.academic_year_id as string,
    name: exactInsensitive(String(data.name).trim()),
    category: exactInsensitive(String(data.category).trim()),
    grade_level_id: (data.grade_level_id as string) ?? null,
    is_active: true,
    deleted_at: null,
  };
  return prisma.fee_structures.findFirst({ where });
}

export function legacyFeeStructureEffectMatches(
  existing: {
    amount: unknown;
    billing_frequency: string;
    fee_type: string | null;
    is_mandatory: boolean;
    is_active: boolean;
  },
  data: Record<string, unknown>,
): boolean {
  return (
    new Prisma.Decimal(existing.amount as Prisma.Decimal.Value).equals(
      data.amount as Prisma.Decimal.Value,
    ) &&
    existing.billing_frequency.trim() === text(data.billing_frequency) &&
    (existing.fee_type ?? '').trim() === text(data.fee_type) &&
    existing.is_mandatory === ((data.is_mandatory as boolean) ?? true) &&
    existing.is_active === ((data.is_active as boolean) ?? true)
  );
}

/**
 * Explicit allowlist build of the fee_structures create payload — extracted so
 * FinancialFeesService stays under the 200-line service limit. Mirrors the
 * service's prior inline mapping exactly (no raw `...data` spread).
 */
export function buildFeeStructureCreateData(
  tenantId: string,
  data: Record<string, unknown>,
  organizationId?: string | null,
): Prisma.fee_structuresUncheckedCreateInput {
  return {
    tenant_id: tenantId,
    ...(organizationId !== undefined
      ? { organization_id: organizationId }
      : {}),
    academic_year_id: data.academic_year_id as string,
    name: String(data.name).trim(),
    category: String(data.category).trim(),
    amount: data.amount as number,
    billing_frequency: (data.billing_frequency as string) || '',
    grade_level_id: (data.grade_level_id as string) || undefined,
    fee_type: data.fee_type as string | undefined,
    is_mandatory: (data.is_mandatory as boolean) ?? true,
    is_active: (data.is_active as boolean) ?? true,
  };
}
