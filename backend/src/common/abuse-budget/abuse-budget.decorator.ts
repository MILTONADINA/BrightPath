import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { ApiTooManyRequestsResponse } from '@nestjs/swagger';
import { AbuseBudgetGuard } from './abuse-budget.guard';
import {
  ABUSE_BUDGET_METADATA,
  type AbuseBudgetOptions,
} from './abuse-budget-key.helper';

/**
 * Feature 55 FR-006 - bind a route to its layered, durable abuse budget.
 *
 * Method-level, so it runs after the controller's auth guards and reads the
 * verified principal/tenant. The operation must exist in the versioned
 * (provisional, FR-008) budget configuration.
 */
export function AbuseBudget(
  options: AbuseBudgetOptions,
): MethodDecorator & ClassDecorator {
  return applyDecorators(
    SetMetadata(ABUSE_BUDGET_METADATA, Object.freeze({ ...options })),
    UseGuards(AbuseBudgetGuard),
    ApiTooManyRequestsResponse({
      description: 'ABUSE.BUDGET.EXCEEDED (non-revealing; Retry-After header)',
    }),
  );
}
