import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { TertiaryRegistrationLateTransitionDto } from './dto/tertiary-registration-transition.dto';
import {
  transitionResultOf,
  membershipVersion,
  transitionRefusalError,
  type RegistrationTransitionResult,
} from './university-registration-transition.helper';
import {
  decidePureTransition,
  loadTransitionState,
  replayPriorTransition,
} from './university-registration-transition-state.helper';
import {
  writeTransitionEffects,
  type WiredTransitionKind,
} from './university-registration-transition-write.helper';
import {
  lateOverrideColumns,
  resolveTransitionWindow,
} from './university-registration-late-override.helper';
import { revalidateTransitionConsequences } from './university-registration-transition-checks.helper';

export type { WiredTransitionKind } from './university-registration-transition-write.helper';
export type { RegistrationTransitionResult } from './university-registration-transition.helper';

/**
 * UniversityRegistrationTransitionService — FR-009 / BP-BLUEPRINT-0508-001.
 * Add, drop, swap, withdraw and correct are distinct idempotent versioned
 * transitions. One Serializable transaction replays by intent, loads and locks
 * the offerings, judges the effective-dated window, applies the pure transition
 * rules, revalidates prerequisite, co-requisite, repeat, load and timetable
 * consequences of the offering held afterwards (FR-010..FR-014), then writes
 * the transition row, seat changes, the checked enrolled projection and the
 * audit row. A refusal throws before any write. After the add/drop deadline a
 * drop or swap proceeds only under an approved late permission and its
 * published override policy; capacity, load, prerequisite and timetable are
 * still revalidated against the caller's base in the same transaction.
 */
@Injectable()
export class UniversityRegistrationTransitionService {
  constructor(private readonly prisma: PrismaService) {}

  async transition(
    kind: WiredTransitionKind,
    context: UniversityAuthorizationContext,
    dto: TertiaryRegistrationLateTransitionDto,
  ): Promise<RegistrationTransitionResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.transitionInTransaction(tx, kind, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'REGISTRATION_CHANGED_CONCURRENTLY',
          message: 'Registration changed concurrently; retry the request',
        });
      }
      throw error;
    }
  }

  private async transitionInTransaction(
    tx: Prisma.TransactionClient,
    kind: WiredTransitionKind,
    context: UniversityAuthorizationContext,
    dto: TertiaryRegistrationLateTransitionDto,
  ): Promise<RegistrationTransitionResult> {
    const tenantId = context.tenantId;
    const targetId =
      kind === 'correct' || kind === 'swap'
        ? dto.target_offering_id
        : undefined;
    if (
      (kind === 'correct' || kind === 'swap') &&
      (!targetId || targetId === dto.offering_id)
    ) {
      throw transitionRefusalError('invalid_target');
    }
    const offeringIds = [
      ...new Set([dto.offering_id, targetId ?? dto.offering_id]),
    ];

    const replay = await replayPriorTransition(
      tx,
      context,
      kind,
      dto,
      targetId ?? null,
    );
    if (replay) return replay;

    const state = await loadTransitionState(tx, context, {
      studentId: dto.student_id,
      academicYearId: dto.academic_year_id,
      semester: dto.semester,
      offeringIds,
    });
    const version = await membershipVersion(
      tx,
      tenantId,
      dto.student_id,
      dto.academic_year_id,
      dto.semester,
      state.organizationId,
    );
    const now = new Date();
    const window = await resolveTransitionWindow(tx, {
      tenantId,
      organizationId: state.organizationId,
      kind,
      studentId: dto.student_id,
      offeringId: dto.offering_id,
      targetOfferingId: targetId ?? null,
      latePermissionId: dto.late_permission_id,
      offeringIds,
      windowSemester: state.windowSemester,
      now,
    });
    const outcome = decidePureTransition(kind, context, dto, {
      state,
      version,
      windowOpen: window.windowOpen,
      targetId,
    });

    const checks = await revalidateTransitionConsequences(tx, {
      tenantId,
      organizationId: state.organizationId,
      kind,
      studentId: dto.student_id,
      academicYearId: dto.academic_year_id,
      semester: dto.semester,
      offeringId: dto.offering_id,
      targetOfferingId: targetId ?? null,
      windowOpen: window.windowOpen,
      membershipVersion: version,
      now,
    });

    await writeTransitionEffects(tx, {
      tenantId,
      organizationId: state.organizationId,
      actorId: context.userId,
      kind,
      transitionId: outcome.transitionId,
      intentId: dto.intent_id,
      studentId: dto.student_id,
      academicYearId: dto.academic_year_id,
      semester: dto.semester,
      offeringId: dto.offering_id,
      targetOfferingId: targetId ?? null,
      fromVersion: version,
      lateOverride: window.lateOverride,
      loadConsequence: checks.load,
    });
    return transitionResultOf(
      {
        transition_id: outcome.transitionId,
        kind,
        offering_id: dto.offering_id,
        target_offering_id: targetId ?? null,
        to_version: version + 1,
        student_id: dto.student_id,
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        ...lateOverrideColumns(window.lateOverride),
      },
      'applied',
      checks.load,
    );
  }
}
