import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ownTenantFilter } from '../onboarding/onboarding-state-adoption.helper';

@Injectable()
export class OrganizationOnboardingReadService {
  private readonly logger = new Logger(OrganizationOnboardingReadService.name);

  constructor(private prisma: PrismaService) {}

  async getUserOnboardingState(
    userId: string,
    persona = 'school_admin',
    tenantId?: string,
    impersonationSessionId?: string,
  ) {
    this.logger.log(
      `getUserOnboardingState called for: ${JSON.stringify({ userId, persona })}`,
    );

    const state = await this.prisma.onboarding_state.findFirst({
      where: {
        user_id: userId,
        persona,
        ...(tenantId ? ownTenantFilter(tenantId, impersonationSessionId) : {}),
      },
      select: {
        id: true,
        user_id: true,
        tenant_id: true,
        persona: true,
        current_step: true,
        total_steps: true,
        completed_steps: true,
        skipped_steps: true,
        metadata: true,
        started_at: true,
        completed_at: true,
        last_updated_at: true,
      },
    });

    this.logger.log(
      `onboarding_state query result: ${state?.id ?? 'NO RECORD FOUND'}`,
    );

    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId, ...(tenantId ? { tenant_id: tenantId } : {}) },
      select: { onboarding_complete: true, tenant_id: true },
    });

    this.logger.log(
      `Profile check: ${JSON.stringify({
        profileFound: !!profile,
        onboarding_complete: profile?.onboarding_complete,
        tenant_id: profile?.tenant_id,
        stateExists: !!state,
        stateCompletedAt: state?.completed_at,
      })}`,
    );

    if (!state && (profile?.onboarding_complete || profile?.tenant_id)) {
      this.logger.log(
        'Fallback 1: No state record, but profile has tenant_id - returning synthetic completed state',
      );
      return this.createSyntheticCompletedState(
        userId,
        profile.tenant_id,
        persona,
      );
    }

    if (state && !state.completed_at && profile?.tenant_id) {
      this.logger.log(
        'Fallback 2: State exists but incomplete, profile has tenant_id - returning synthetic completed state',
      );
      return this.createSyntheticCompletedState(
        userId,
        profile.tenant_id,
        persona,
      );
    }

    return state;
  }

  private createSyntheticCompletedState(
    userId: string,
    tenantId: string | null,
    persona: string,
  ) {
    return {
      id: `synthetic-${userId}`,
      user_id: userId,
      tenant_id: tenantId,
      persona,
      current_step: 11,
      total_steps: 11,
      completed_steps: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
      skipped_steps: [],
      metadata: {},
      started_at: new Date().toISOString(),
      completed_at: new Date().toISOString(),
      last_updated_at: new Date().toISOString(),
    };
  }
}
