import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  type CreatedAtCursor,
} from '../common/keyset-pagination.helper';
import { assertMaterializationWithinLimit } from '../common/materialization-limit.helper';

/** Steps that must be completed before a tenant may enter the main app. */
export const REQUIRED_ONBOARDING_STEPS = [
  'org_basics',
  'academic_setup',
] as const;

/** Steps that are encouraged but do not block entry. */
export const RECOMMENDED_ONBOARDING_STEPS = [
  'branding',
  'plan_billing',
  'payment_integrations',
  'communication_integrations',
  'data_import',
  'roles_invites',
  'policies_defaults',
  'templates',
] as const;

export interface OnboardingValidationResult {
  isValid: boolean;
  missingRequiredSteps: string[];
  missingRecommendedSteps: string[];
  canProceed: boolean;
  warnings: string[];
}

/**
 * Computes onboarding-completion validation for the current user by diffing the
 * required/recommended step catalogue against the steps recorded across the
 * user's onboarding_state rows (one per persona). User-scoped by construction:
 * the id always comes from req.user.sub, never the client, and onboarding_state
 * legitimately has a null tenant_id during the earliest steps.
 */
@Injectable()
export class OnboardingValidationService {
  constructor(private readonly prisma: PrismaService) {}

  async validate(userId: string): Promise<OnboardingValidationResult> {
    const states: Array<{
      id: string;
      completed_steps: string[];
      completed_at: Date | null;
    }> = [];
    let cursor: CreatedAtCursor | null = null;
    for (;;) {
      const page: Array<{
        id: string;
        completed_steps: string[];
        completed_at: Date | null;
      }> = await this.prisma.onboarding_state.findMany({
        // INV-TRUTH-004: validation unions every persona's state, so a full
        // page is not proof that later personas add no required completion.
        where: { user_id: userId },
        orderBy: { id: 'asc' },
        select: { id: true, completed_steps: true, completed_at: true },
        take: 100,
        ...createdAtCursorArgs(cursor),
      });
      assertMaterializationWithinLimit(
        states.length,
        page.length,
        'onboarding state history',
      );
      states.push(...page);
      if (page.length < 100) break;
      cursor = { id: page[page.length - 1].id };
    }

    const completed = new Set<string>();
    let anyCompleted = false;
    for (const state of states) {
      if (state.completed_at) anyCompleted = true;
      for (const step of state.completed_steps) completed.add(step);
    }

    const missingRequiredSteps = REQUIRED_ONBOARDING_STEPS.filter(
      (step) => !completed.has(step),
    );
    const missingRecommendedSteps = RECOMMENDED_ONBOARDING_STEPS.filter(
      (step) => !completed.has(step),
    );

    const isValid = missingRequiredSteps.length === 0;
    const canProceed = isValid || anyCompleted;

    const warnings: string[] = [];
    if (states.length === 0) {
      warnings.push('Onboarding not started. Please complete setup.');
    } else {
      if (missingRequiredSteps.length > 0) {
        warnings.push(
          `Complete required steps to finish setup: ${missingRequiredSteps.join(', ')}.`,
        );
      }
      if (missingRecommendedSteps.length > 0) {
        warnings.push(
          `Recommended steps still pending: ${missingRecommendedSteps.join(', ')}.`,
        );
      }
    }

    return {
      isValid,
      missingRequiredSteps: [...missingRequiredSteps],
      missingRecommendedSteps: [...missingRecommendedSteps],
      canProceed,
      warnings,
    };
  }
}
