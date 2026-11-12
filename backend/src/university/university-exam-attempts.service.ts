import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { assertAttemptAllowed } from './university-exam-attempt.helper';
import { RecordExamAttemptDto } from './dto/university-exam-attempt.dto';

/**
 * FR-006 attempt history. The attempt number is allocated inside the
 * transaction and protected by the unique (tenant, registration, number) key;
 * a replayed intent returns the original attempt.
 */
@Injectable()
export class UniversityExamAttemptsService {
  constructor(private readonly prisma: PrismaService) {}

  async recordAttempt(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: RecordExamAttemptDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameOrConflict(replay, registrationId, dto);

    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }
    assertAttemptAllowed(registration.status, dto.attempt_kind);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const last = await tx.university_exam_attempts.findFirst({
          where: { tenant_id: tenantId, registration_id: registrationId },
          orderBy: { attempt_no: 'desc' },
          select: { attempt_no: true },
        });
        return tx.university_exam_attempts.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            attempt_no: (last?.attempt_no ?? 1) + 1,
            attempt_kind: dto.attempt_kind,
            reason: dto.reason.trim(),
            actor_user_id: userId,
            intent_id: dto.intent_id,
          },
        });
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code !== 'P2002') throw error;
      const winner = await this.findReplay(tenantId, dto.intent_id);
      if (winner) return this.sameOrConflict(winner, registrationId, dto);
      throw new ConflictException(
        'Attempt number was taken; re-read and retry',
      );
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_attempts.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: { registration_id: string; attempt_kind: string },
    registrationId: string,
    dto: RecordExamAttemptDto,
  ) {
    if (
      existing.registration_id !== registrationId ||
      existing.attempt_kind !== dto.attempt_kind
    ) {
      throw new ConflictException(
        'intent_id was already used for another attempt',
      );
    }
    return existing;
  }
}
