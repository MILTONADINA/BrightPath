import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CompleteSessionDto } from './dto/session-action.dto';
import {
  toDateOnly,
  composeSession,
  assertSessionExists,
} from './counseling.helpers';

/**
 * Counseling session lifecycle transitions (complete / cancel / follow-up).
 * Split from the query service to keep each file within the surface budget.
 * Every method asserts tenant ownership before mutating.
 */
@Injectable()
export class CounselingSessionActionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async apply(
    tenantId: string,
    id: string,
    data: Prisma.counseling_sessionsUpdateInput,
  ) {
    await assertSessionExists(this.prisma, tenantId, id);
    const row = await this.prisma.counseling_sessions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
    return composeSession(this.prisma, row);
  }

  async complete(tenantId: string, id: string, dto: CompleteSessionDto) {
    const data: Prisma.counseling_sessionsUpdateInput = { status: 'completed' };
    if (dto.summary !== undefined) data.reason = dto.summary;
    if (dto.recommendations !== undefined)
      data.recommendations = dto.recommendations;
    return this.apply(tenantId, id, data);
  }

  async cancel(tenantId: string, id: string) {
    return this.apply(tenantId, id, { status: 'cancelled' });
  }

  async scheduleFollowUp(tenantId: string, id: string, followUpDate: string) {
    return this.apply(tenantId, id, {
      follow_up_required: true,
      follow_up_date: toDateOnly(followUpDate),
    });
  }
}
