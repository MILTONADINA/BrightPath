import { Prisma } from '@prisma/client';

/**
 * R55-sib: builds the Prisma `data` payload for a tenant-scoped fee-structure
 * PATCH from the raw request body.
 *
 * The financial/ update path previously spread the whole request body
 * (`{ ...data }`) straight into prisma.fee_structures.updateMany, so any field
 * that is NOT a real column — e.g. the (now-dropped) phantom `description` —
 * reached Prisma as an unknown argument and threw PrismaClientValidationError
 * (500), so the edit never persisted.
 *
 * This helper allowlists ONLY the real fee_structures columns and copies just
 * the fields actually supplied. A future phantom column added to the DTO now
 * fails tsc here rather than 500ing at runtime.
 */
export function buildFeeStructureUpdateData(
  data: Record<string, unknown>,
): Prisma.fee_structuresUncheckedUpdateInput {
  const updateData: Prisma.fee_structuresUncheckedUpdateInput = {
    updated_at: new Date(),
  };
  if (data.name !== undefined) updateData.name = data.name as string;
  if (data.category !== undefined)
    updateData.category = data.category as string;
  if (data.amount !== undefined) updateData.amount = data.amount as number;
  if (data.billing_frequency !== undefined)
    updateData.billing_frequency = data.billing_frequency as string;
  if (data.fee_type !== undefined) updateData.fee_type = data.fee_type;
  if (data.is_mandatory !== undefined)
    updateData.is_mandatory = data.is_mandatory as boolean;
  if (data.is_active !== undefined)
    updateData.is_active = data.is_active as boolean;
  if (data.academic_year_id !== undefined)
    updateData.academic_year_id = data.academic_year_id as string;
  if (data.grade_level_id !== undefined)
    updateData.grade_level_id = data.grade_level_id;
  return updateData;
}
