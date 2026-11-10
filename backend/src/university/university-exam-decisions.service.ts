import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { assertRegistrationTransition } from './university-exam-decision.helper';
import { RecordRegistrationDecisionDto } from './dto/university-exam-decision.dto';

/**
 * FR-004 registration decisions. A transition is a compare-and-set on the
 * registration status and an append-only decision row, committed together.
 * A replayed intent_id returns the original decision without a second move.
 */
@Injectable()
export class UniversityExamDecisionsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordDecision(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: RecordRegistrationDecisionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameDecisionOrConflict(replay, registrationId, dto);

    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }
    const from = assertRegistrationTransition(
      registration.status,
      dto.to_status,
    );

    try {
      return await this.prisma.$transaction(async (tx) => {
        const moved = await tx.university_exam_registrations.updateMany({
          where: {
            id: registrationId,
            tenant_id: tenantId,
            status: registration.status,
          },
          data: { status: dto.to_status },
        });
        if (moved.count !== 1) {
          throw new ConflictException(
            'Registration changed concurrently; re-read it and retry',
          );
        }
        return tx.university_exam_registration_decisions.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            from_status: from,
            to_status: dto.to_status,
            reason: dto.reason.trim(),
            actor_user_id: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      // Racing replay of the same intent: the transaction rolled back, so the
      // winner's decision is the only effect; return it.
      if ((error as { code?: unknown })?.code === 'P2002') {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) {
          return this.sameDecisionOrConflict(winner, registrationId, dto);
        }
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_registration_decisions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameDecisionOrConflict(
    existing: { registration_id: string; to_status: string },
    registrationId: string,
    dto: RecordRegistrationDecisionDto,
  ) {
    if (
      existing.registration_id !== registrationId ||
      existing.to_status !== dto.to_status
    ) {
      throw new ConflictException(
        'intent_id was already used for another decision',
      );
    }
    return existing;
  }
}
