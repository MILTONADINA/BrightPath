import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import {
  OnboardingCaller,
  OnboardingEvent,
  persistOnboardingEvent,
} from '../analytics/onboarding-event-write.helper';

@Injectable()
export class OrganizationOnboardingService {
  constructor(private prisma: PrismaService) {}

  async getOrCreateOnboardingState(
    userId: string,
    tenantId?: string,
    persona = 'school_admin',
  ) {
    let state = await this.prisma.onboarding_state.findFirst({
      where: {
        user_id: userId,
        persona,
        ...(tenantId ? { tenant_id: tenantId } : {}),
      },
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
      where: {
        user_id: userId,
        persona,
        ...(tenantId ? { tenant_id: tenantId } : {}),
      },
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
      updateData.skipped_steps = data.skipped_steps;
    if (data.metadata !== undefined) {
      const existingMetadata =
        (state.metadata as Record<string, unknown>) || {};
      updateData.metadata = {
        ...existingMetadata,
        ...data.metadata,
      } as Prisma.InputJsonValue;
    }

    return this.prisma.onboarding_state.update({
      where: { id: state.id, ...(tenantId ? { tenant_id: tenantId } : {}) },
      data: updateData,
    });
  }

  async completeOnboarding(
    userId: string,
    persona = 'school_admin',
    tenantId?: string,
  ) {
    const state = await this.prisma.onboarding_state.findFirst({
      where: {
        user_id: userId,
        persona,
        ...(tenantId ? { tenant_id: tenantId } : {}),
      },
    });

    if (!state) throw new NotFoundException('Onboarding state not found');

    await this.prisma.$transaction([
      this.prisma.onboarding_state.update({
        where: {
          id: state.id,
          ...(tenantId ? { tenant_id: tenantId } : {}),
        },
        data: { completed_at: new Date(), last_updated_at: new Date() },
      }),
      this.prisma.profiles.update({
        where: { id: userId, ...(tenantId ? { tenant_id: tenantId } : {}) },
        data: { onboarding_complete: true },
      }),
    ]);

    return { success: true };
  }

  async trackOnboardingEvent(caller: OnboardingCaller, event: OnboardingEvent) {
    return persistOnboardingEvent(this.prisma, caller, event);
  }
}
