import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import {
  OnboardingCaller,
  OnboardingEvent,
  persistOnboardingEvent,
} from '../analytics/onboarding-event-write.helper';
import {
  assertNoUnreachableRow,
  ownTenantFilter,
} from '../onboarding/onboarding-state-adoption.helper';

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
    impersonationSessionId?: string,
  ) {
    const persona = data.persona || 'school_admin';
    // FR-004.a: with a tenant, the caller's row from before it is theirs too.
    const own = tenantId
      ? ownTenantFilter(tenantId, impersonationSessionId)
      : {};

    let state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona, ...own },
    });

    if (!state) {
      if (tenantId) {
        await assertNoUnreachableRow(this.prisma, userId, persona, tenantId);
      }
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

    const updateData: Prisma.onboarding_stateUncheckedUpdateInput = {
      last_updated_at: new Date(),
      // Adoption: the tenant is set in the same statement as the change.
      ...(tenantId ? { tenant_id: tenantId } : {}),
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
      where: { id: state.id, ...own },
      data: updateData,
    });
  }

  async completeOnboarding(
    userId: string,
    persona = 'school_admin',
    tenantId?: string,
    impersonationSessionId?: string,
  ) {
    const own = tenantId
      ? ownTenantFilter(tenantId, impersonationSessionId)
      : {};
    const state = await this.prisma.onboarding_state.findFirst({
      where: { user_id: userId, persona, ...own },
    });

    if (!state) {
      if (tenantId) {
        await assertNoUnreachableRow(this.prisma, userId, persona, tenantId);
      }
      throw new NotFoundException('Onboarding state not found');
    }

    await this.prisma.$transaction([
      this.prisma.onboarding_state.update({
        where: { id: state.id, ...own },
        data: {
          completed_at: new Date(),
          last_updated_at: new Date(),
          ...(tenantId ? { tenant_id: tenantId } : {}),
        },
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
