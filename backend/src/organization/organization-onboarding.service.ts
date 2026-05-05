import { Injectable, NotFoundException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';

@Injectable()
export class OrganizationOnboardingService {
  private readonly logger = new Logger(OrganizationOnboardingService.name);

  constructor(private prisma: PrismaService) {}

  async getUserOnboardingState(userId: string, persona = 'school_admin') {
    this.logger.log(
      `getUserOnboardingState called for: ${JSON.stringify({ userId, persona })}`,
    );

    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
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
      where: { id: userId },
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

  async getOrCreateOnboardingState(
    userId: string,
    tenantId?: string,
    persona = 'school_admin',
  ) {
    let state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) {
      state = await this.prisma.onboarding_state.create({
        data: {
          user_id: userId,
          tenant_id: tenantId,
          persona,
          current_step: 1,
          total_steps: 11,
          completed_steps: [],
          skipped_steps: [],
          metadata: {},
        },
      });
    }

    return state;
  }

  async updateOnboardingState(
    userId: string,
    data: UpdateOnboardingStateDto,
    tenantId?: string,
  ) {
    const persona = data.persona || 'school_admin';

    let state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) {
      state = await this.prisma.onboarding_state.create({
        data: {
          user_id: userId,
          tenant_id: tenantId,
          persona,
          current_step: data.current_step || 1,
          total_steps: 11,
          completed_steps: data.completed_steps || [],
          skipped_steps: data.skipped_steps || [],
          metadata: (data.metadata as Prisma.InputJsonValue) || {},
        },
      });
      return state;
    }

    const updateData: Prisma.onboarding_stateUpdateInput = {
      last_updated_at: new Date(),
    };

    if (data.current_step !== undefined)
      updateData.current_step = data.current_step;
    if (data.completed_steps !== undefined)
      updateData.completed_steps = data.completed_steps;
    if (data.skipped_steps !== undefined)
      updateData.skipped_steps = data.skipped_steps as Prisma.InputJsonValue;
    if (data.metadata !== undefined) {
      const existingMetadata =
        (state.metadata as Record<string, unknown>) || {};
      updateData.metadata = {
        ...existingMetadata,
        ...data.metadata,
      } as Prisma.InputJsonValue;
    }

    return this.prisma.onboarding_state.update({
      where: { id: state.id },
      data: updateData,
    });
  }

  async completeOnboarding(userId: string, persona = 'school_admin') {
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona },
    });

    if (!state) throw new NotFoundException('Onboarding state not found');

    await this.prisma.$transaction([
      this.prisma.onboarding_state.update({
        where: { id: state.id },
        data: { completed_at: new Date(), last_updated_at: new Date() },
      }),
      this.prisma.profiles.update({
        where: { id: userId },
        data: { onboarding_complete: true },
      }),
    ]);

    return { success: true };
  }

  async trackOnboardingEvent(
    userId: string,
    eventType: string,
    stepName: string,
    metadata: Record<string, unknown>,
  ) {
    try {
      await this.prisma.$executeRaw`
        SELECT track_onboarding_event(${eventType}::text, ${stepName}::text, ${metadata}::jsonb)
      `;
      return { success: true };
    } catch (error) {
      this.logger.error('Failed to track onboarding event:', error);
      return { success: false, error: 'Tracking failed' };
    }
  }
}
