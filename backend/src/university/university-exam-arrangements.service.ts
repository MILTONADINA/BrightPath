import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { examClockFor } from './university-exam-clock.helper';
import { RequestExamArrangementDto } from './dto/university-exam-slip.dto';

/**
 * FR-013 special-arrangements request. A request is recorded as its own
 * append-only fact. It never changes the registration status and never
 * approves an accommodation; the accommodation decision is a separate
 * authority (FR-019, not yet built).
 */
@Injectable()
export class UniversityExamArrangementsService {
  constructor(private readonly prisma: PrismaService) {}

  async requestArrangement(
    context: UniversityAuthorizationContext,
    registrationId: string,
    dto: RequestExamArrangementDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const now = new Date();

    const replay =
      await this.prisma.university_exam_arrangement_requests.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (replay) {
      if (
        replay.registration_id !== registrationId ||
        replay.reason.startsWith('exam-v1:')
      ) {
        throw new ConflictException(
          'intent_id was already used for another arrangement request',
        );
      }
      return replay;
    }

    if (dto.reason.trim().startsWith('exam-v1:')) throw new ConflictException();
    const registration =
      await this.prisma.university_exam_registrations.findFirst({
        where: { id: registrationId, tenant_id: tenantId },
        select: { id: true },
      });
    if (!registration) {
      throw new NotFoundException(
        'Exam registration not found for this tenant',
      );
    }

    const clock = await examClockFor(this.prisma, tenantId, now);
    try {
      return await this.prisma.university_exam_arrangement_requests.create({
        data: {
          tenant_id: tenantId,
          registration_id: registrationId,
          requested_by: userId,
          reason: dto.reason.trim(),
          intent_id: dto.intent_id,
          local_time: clock.registered_local_time,
          clock_timezone: clock.clock_timezone,
          requested_instant: clock.registered_instant,
        },
      });
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('intent_id was already used');
      }
      throw error;
    }
  }
}
