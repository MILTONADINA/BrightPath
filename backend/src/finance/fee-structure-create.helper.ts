import { Prisma } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceCreateFeeStructureDto } from './dto/create-fee-structure.dto';

/** INV-CONC-001: serialize both the duplicate lookup and its resulting write. */
export function createFinanceFeeStructureSerialized(
  prisma: PrismaService,
  tenantId: string,
  dto: FinanceCreateFeeStructureDto,
) {
  return withNaturalKeyLock(
    prisma,
    'fee-structure',
    [
      tenantId,
      dto.academic_year_id,
      dto.grade_level_id ?? null,
      dto.name,
      dto.category,
    ],
    async (tx: Prisma.TransactionClient) => {
      const existing = await tx.fee_structures.findFirst({
        where: {
          tenant_id: tenantId,
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id ?? null,
          name: dto.name,
          category: dto.category,
        },
      });
      if (existing?.is_active && existing.deleted_at == null) return existing;
      if (existing) {
        return tx.fee_structures.update({
          where: { id: existing.id, tenant_id: tenantId },
          data: {
            name: dto.name,
            category: dto.category,
            amount: dto.amount,
            billing_frequency: dto.billing_frequency,
            academic_year_id: dto.academic_year_id,
            grade_level_id: dto.grade_level_id ?? null,
            is_mandatory: dto.is_mandatory ?? true,
            is_active: dto.is_active ?? true,
            deleted_at: null,
          },
        });
      }
      return tx.fee_structures.create({
        data: {
          tenant_id: tenantId,
          name: dto.name,
          category: dto.category,
          amount: dto.amount,
          billing_frequency: dto.billing_frequency,
          academic_year_id: dto.academic_year_id,
          grade_level_id: dto.grade_level_id ?? null,
          is_mandatory: dto.is_mandatory ?? true,
          is_active: dto.is_active ?? true,
        },
      });
    },
  );
}
