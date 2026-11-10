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
      return this.sameOrConflict(
        replay,
        invigilatorId,
        dto.to_status,
        'transition',
      );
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
      return this.sameOrConflict(
        replay,
        invigilatorId,
        replay.to_status,
        'correct',
      );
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
        return this.sameOrConflict(
          winner,
          row.id,
          change.toStatus,
          change.operation,
        );
      throw error;
    });
  }

  private findReplay(tenantId: string, intentId: string) {
    return this.prisma.university_exam_invigilator_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
  }

  private sameOrConflict(
    existing: { invigilator_id: string; to_status: string; operation: string },
    invigilatorId: string,
    toStatus: string,
    operation: string,
  ) {
    if (
      existing.invigilator_id !== invigilatorId ||
      existing.to_status !== toStatus ||
      existing.operation !== operation
    ) {
      throw new ConflictException(
        'intent_id was already used for another transition',
      );
    }
    return existing;
  }
}
