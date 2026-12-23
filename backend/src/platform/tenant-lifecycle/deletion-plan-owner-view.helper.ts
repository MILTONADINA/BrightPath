/**
 * Feature 30 FR-060: the deletion plan the tenant owner is answered with. The
 * owner sees that an item is held, never the legal-hold reference; the stored
 * plan and the operator record keep it.
 */
import type { TenancyLifecycleDeletionPlanResponseDto } from './dto/deletion-plan.dto';

export function ownerDeletionPlan(
  plan: TenancyLifecycleDeletionPlanResponseDto,
): TenancyLifecycleDeletionPlanResponseDto {
  return {
    ...plan,
    items: plan.items.map((item) => ({ ...item, hold_ref: null })),
  };
}
