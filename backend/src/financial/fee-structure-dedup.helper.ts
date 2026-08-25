import { Prisma } from '@prisma/client';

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
): Promise<{ id: string } | null> {
  const where: Prisma.fee_structuresWhereInput = {
    tenant_id: tenantId,
    ...(organizationId !== undefined
      ? { organization_id: organizationId }
      : {}),
    academic_year_id: data.academic_year_id as string,
    name: data.name as string,
    category: data.category as string,
    grade_level_id: (data.grade_level_id as string) ?? null,
    is_active: true,
    deleted_at: null,
  };
  return prisma.fee_structures.findFirst({ where });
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
    name: data.name as string,
    category: data.category as string,
    amount: data.amount as number,
    billing_frequency: (data.billing_frequency as string) || '',
    grade_level_id: (data.grade_level_id as string) || undefined,
    fee_type: data.fee_type as string | undefined,
    is_mandatory: (data.is_mandatory as boolean) ?? true,
    is_active: (data.is_active as boolean) ?? true,
  };
}
