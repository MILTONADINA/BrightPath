import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { PublishScheduleVersionDto } from './dto/university-exam-schedule-version.dto';
import { publishScheduleVersionTx } from './university-exam-schedule-version.helper';

/**
 * FR-012 atomic, immutable schedule publication. One intent_id publishes at
 * most one version: a replay with the same slot set returns the stored version
 * and never republishes; the same intent with another slot set is a conflict.
 */
@Injectable()
export class UniversityExamScheduleVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async publishVersion(
    context: UniversityAuthorizationContext,
    dto: PublishScheduleVersionDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const slotIds = [...new Set(dto.slot_ids)].sort();

    const replay =
      await this.prisma.university_exam_schedule_versions.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
        select: {
          id: true,
          version_number: true,
          slot_count: true,
          slots: { select: { timetable_id: true } },
        },
      });
    if (replay) {
      const stored = replay.slots.map((s) => s.timetable_id).sort();
      if (stored.join(',') !== slotIds.join(',')) {
        throw new ConflictException(
          'intent_id was already used for another schedule version',
        );
      }
      return {
        id: replay.id,
        schedule_version: replay.version_number,
        slot_count: replay.slot_count,
        replayed: true,
      };
    }

    try {
      return await this.prisma.$transaction(
        (tx) =>
          publishScheduleVersionTx(
            tx,
            tenantId,
            userId,
            slotIds,
            dto.intent_id,
          ),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'Schedule version changed concurrently; re-read and retry',
        );
      }
      throw error;
    }
  }
}
