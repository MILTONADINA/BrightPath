import { assertSameInvigilatorIntent } from './university-exam-invigilator-replay.helper';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  CorrectInvigilatorDto,
  TransitionInvigilatorDto,
} from './dto/university-exam-invigilator-lifecycle.dto';
import { assertInvigilatorTransition } from './university-exam-invigilator-lifecycle.helper';
import {
  InvigilatorChange,
  InvigilatorRowRef,
  recordInvigilatorTransition,
} from './university-exam-invigilator-transition.helper';

/**
 * FR-011 invigilator transitions, corrections and the acknowledgment policy.
 * Every write is keyed by the caller's base version and intent id. Replacement
 * is in university-exam-invigilator-replace.service.ts.
 */
@Injectable()
export class UniversityExamInvigilatorLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async transition(
    context: UniversityAuthorizationContext,
    invigilatorId: string,
    dto: TransitionInvigilatorDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) {
      return assertSameInvigilatorIntent(replay, {
        invigilatorId,
        operation: 'transition',
        toStatus: dto.to_status,
        actorUserId: userId,
        reason: dto.reason,
        expectedVersion: dto.expected_version,
      });
    }
    const row = await this.loadAtVersion(
      tenantId,
      invigilatorId,
      dto.expected_version,
    );
    assertInvigilatorTransition(row.lifecycle_status, dto.to_status);
    return this.recordOrReplay(tenantId, row, {
      operation: 'transition',
      toStatus: dto.to_status,
      reason: dto.reason,
      actorUserId: userId,
      intentId: dto.intent_id,
    });
  }

  /**
   * Correct the latest transition by restoring the status it moved from. The
   * correction is its own transition record; the corrected one is never edited.
   */
  async correct(
    context: UniversityAuthorizationContext,
    invigilatorId: string,
    dto: CorrectInvigilatorDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;
    const replay = await this.findReplay(tenantId, dto.intent_id);
    if (replay) {
      return assertSameInvigilatorIntent(replay, {
        invigilatorId,
        operation: 'correct',
        toStatus: null,
        actorUserId: userId,
        reason: dto.reason,
        expectedVersion: dto.expected_version,
      });
    }
    const row = await this.loadAtVersion(
      tenantId,
      invigilatorId,
      dto.expected_version,
    );
    const last =
      await this.prisma.university_exam_invigilator_transitions.findFirst({
        where: { tenant_id: tenantId, invigilator_id: invigilatorId },
        orderBy: { resulting_version: 'desc' },
      });
    if (!last || last.id !== dto.corrects_transition_id) {
      throw new ConflictException(
        'Only the latest transition can be corrected',
      );
    }
    if (last.operation === 'replace') {
      throw new ConflictException('A replacement cannot be corrected');
    }
    return this.recordOrReplay(tenantId, row, {
      operation: 'correct',
      toStatus: last.from_status,
      reason: dto.reason,
      actorUserId: userId,
      intentId: dto.intent_id,
    });
  }

  /** Read the assignment; a base version that is not current is refused. */
  async loadAtVersion(
    tenantId: string,
    invigilatorId: string,
    expectedVersion: number,
  ): Promise<
    InvigilatorRowRef & {
      tertiary_exam_timetable_id: string | null;
      staff_id: string | null;
      exam_venue_id: string | null;
    }
  > {
    const row = await this.prisma.university_exam_invigilators.findFirst({
      where: { id: invigilatorId, tenant_id: tenantId },
    });
    if (!row) {
      throw new NotFoundException(
        'Invigilator assignment not found for tenant',
      );
    }
    if (row.lifecycle_version !== expectedVersion) {
      throw new ConflictException(
        'Invigilator assignment changed; re-read it before transitioning',
      );
    }
    return row;
  }

  private recordOrReplay(
    tenantId: string,
    row: InvigilatorRowRef,
    change: InvigilatorChange,
  ) {
    return recordInvigilatorTransition(
      this.prisma,
      tenantId,
      row,
      change,
    ).catch(async (error: unknown) => {
      if ((error as { code?: unknown })?.code !== 'P2002') throw error;
      const winner = await this.findReplay(tenantId, change.intentId);
      if (winner)
        return assertSameInvigilatorIntent(winner, {
          invigilatorId: row.id,
          operation: change.operation,
          toStatus: change.toStatus,
          actorUserId: change.actorUserId,
          reason: change.reason,
          expectedVersion: row.lifecycle_version,
        });
      throw error;
    });
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_invigilator_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }
}
