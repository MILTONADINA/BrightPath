import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { examClockFor } from './university-exam-clock.helper';
import { IssueExamSlipDto } from './dto/university-exam-slip.dto';

/**
 * FR-013 admission slips. A slip is an append-only record issued only for an
 * approved registration and its own learner. Issuing a slip reads no payment
 * state: finance is a separate authority and rendering a slip proves nothing
 * about settlement. A replayed intent returns the original slip.
 */
@Injectable()
export class UniversityExamSlipsService {
  constructor(private readonly prisma: PrismaService) {}

  async issueSlip(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: IssueExamSlipDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const now = new Date();

    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) return this.sameSlipOrConflict(replay, registrationId);

    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true, status: true, student_id: true },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }
    if (registration.status !== 'approved') {
      throw new ConflictException(
        'A slip needs an approved registration; it is not issued while under review',
      );
    }
    const recipientStudentId = registration.student_id;
    if (!recipientStudentId) {
      throw new ConflictException('Registration has no learner recipient');
    }

    const clock = await examClockFor(this.prisma, tenantId, now);
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Re-check approval in the transaction so a denial that lands after
        // the read above cannot leave a slip for a non-approved registration.
        const current = await tx.university_exam_registrations.findFirst({
          where: {
            id: registrationId,
            tenant_id: tenantId,
            status: 'approved',
          },
          select: { id: true },
        });
        if (!current) {
          throw new ConflictException(
            'Registration is no longer approved; no slip was issued',
          );
        }
        return tx.university_exam_slips.create({
          data: {
            tenant_id: tenantId,
            registration_id: registrationId,
            recipient_student_id: recipientStudentId,
            issued_by: userId,
            intent_id: dto.intent_id,
            local_time: clock.registered_local_time,
            clock_timezone: clock.clock_timezone,
            issued_instant: clock.registered_instant,
          },
        });
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const winner = await this.findReplay(tenantId, dto.intent_id);
        if (winner) return this.sameSlipOrConflict(winner, registrationId);
      }
      throw error;
    }
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_slips.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameSlipOrConflict(
    existing: { registration_id: string },
    registrationId: string,
  ) {
    if (existing.registration_id !== registrationId) {
      throw new ConflictException(
        'intent_id was already used for another slip',
      );
    }
    return existing;
  }
}
