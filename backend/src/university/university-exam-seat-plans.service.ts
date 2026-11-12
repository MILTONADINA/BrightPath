import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  ProposeExamSeatPlanDto,
  PublishExamSeatPlanDto,
} from './dto/university-exam-seat-plan.dto';
import { proposeSeatPlanTx } from './university-exam-seat-plan-propose.helper';
import { publishSeatPlanTx } from './university-exam-seat-plan-publish.helper';

const isUniqueConflict = (error: unknown): boolean =>
  (error as { code?: unknown })?.code === 'P2002';

/**
 * FR-015 seat and invigilator plans. A proposal is a versioned record of its
 * inputs; nothing is seated until an authorised publication re-checks those
 * inputs and writes exact reservations atomically. Replays of an intent_id
 * return the original plan.
 */
@Injectable()
export class UniversityExamSeatPlansService {
  constructor(private readonly prisma: PrismaService) {}

  async proposePlan(
    context: UniversityAuthorizationContext,
    slotId: string,
    dto: ProposeExamSeatPlanDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findByIntent(tenantId, dto.intent_id);
    if (replay) return this.sameProposalOrConflict(replay, slotId, dto);
    try {
      return await this.prisma.$transaction((tx) =>
        proposeSeatPlanTx(tx, { tenantId, userId, slotId, dto }),
      );
    } catch (error) {
      if (!isUniqueConflict(error)) throw error;
      const winner = await this.findByIntent(tenantId, dto.intent_id);
      if (winner) return this.sameProposalOrConflict(winner, slotId, dto);
      throw new ConflictException(
        'A concurrent proposal took this plan version; retry',
      );
    }
  }

  async listPlans(context: UniversityAuthorizationContext, slotId: string) {
    assertTenantWideOrganizationScope(context.organizationScope);
    await this.assertSlot(context.tenantId, slotId);
    return this.prisma.university_exam_seat_plans.findMany({
      where: { tenant_id: context.tenantId, timetable_id: slotId },
      orderBy: { plan_version: 'desc' },
      take: 100,
    });
  }

  async getPlan(
    context: UniversityAuthorizationContext,
    slotId: string,
    planId: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const plan = await this.findPlan(context.tenantId, slotId, planId);
    const items = await this.prisma.university_exam_seat_plan_items.findMany({
      where: { tenant_id: context.tenantId, plan_id: plan.id },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
    return { ...plan, items };
  }

  async publishPlan(
    context: UniversityAuthorizationContext,
    slotId: string,
    planId: string,
    dto: PublishExamSeatPlanDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const plan = await this.findPlan(tenantId, slotId, planId);
    if (
      plan.status === 'published' &&
      plan.publish_intent_id === dto.intent_id
    ) {
      return {
        id: plan.id,
        plan_version: plan.plan_version,
        status: 'published',
        replayed: true,
      };
    }
    if (plan.status !== 'proposed') {
      throw new ConflictException(
        `Plan is ${plan.status}; only a proposed plan can be published`,
      );
    }
    const slot = await this.assertSlot(tenantId, slotId);
    if (!slot.published_at || !slot.exam_venue_id) {
      throw new ConflictException('Slot is not published with a venue');
    }
    try {
      return await this.prisma.$transaction((tx) =>
        publishSeatPlanTx(tx, {
          tenantId,
          userId,
          intentId: dto.intent_id,
          plan,
          slot: {
            timetable_id: slotId,
            exam_period_id: slot.exam_period_id,
            exam_venue_id: slot.exam_venue_id as string,
          },
        }),
      );
    } catch (error) {
      if (isUniqueConflict(error)) {
        throw new ConflictException(
          'Seats or the published plan changed concurrently; re-read the plan',
        );
      }
      throw error;
    }
  }

  private async assertSlot(tenantId: string, slotId: string) {
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: slotId, tenant_id: tenantId },
      select: {
        id: true,
        exam_period_id: true,
        exam_venue_id: true,
        published_at: true,
      },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }
    return slot;
  }

  private async findPlan(tenantId: string, slotId: string, planId: string) {
    const plan = await this.prisma.university_exam_seat_plans.findFirst({
      where: { id: planId, tenant_id: tenantId, timetable_id: slotId },
    });
    if (!plan) {
      throw new NotFoundException('Seat plan not found for this slot');
    }
    return plan;
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.university_exam_seat_plans.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameProposalOrConflict(
    existing: {
      timetable_id: string;
      invigilators_required: number;
      id: string;
    },
    slotId: string,
    dto: ProposeExamSeatPlanDto,
  ) {
    if (
      existing.timetable_id !== slotId ||
      existing.invigilators_required !== dto.invigilators_required
    ) {
      throw new ConflictException(
        'intent_id was already used for another plan',
      );
    }
    return existing;
  }
}
