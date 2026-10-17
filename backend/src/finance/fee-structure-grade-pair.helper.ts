import { ConflictException } from '@nestjs/common';

type FeeGradePair = {
  tenant_id: string;
  organization_id: string | null;
  grade_level_id: string | null;
  grade_levels?: {
    tenant_id: string;
    organization_id: string | null;
  } | null;
};

export function assertFeeStructureGradePair(row: FeeGradePair): void {
  if (!row.grade_level_id) return;
  if (
    !row.grade_levels ||
    row.grade_levels.tenant_id !== row.tenant_id ||
    row.grade_levels.organization_id !== row.organization_id
  ) {
    throw new ConflictException(
      'Fee catalog contains an invalid tenant/school grade association',
    );
  }
}

export function assertFeeStructureGradePairs(rows: FeeGradePair[]): void {
  rows.forEach(assertFeeStructureGradePair);
}
