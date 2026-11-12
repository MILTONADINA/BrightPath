import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  applyRegistrationTransition,
  type RegistrationTransitionRequest,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { TertiaryRegistrationLateTransitionDto } from './dto/tertiary-registration-transition.dto';
import {
  transitionResultOf,
  intentReused,
  isRegistrationWindowOpen,
  membershipVersion,
  sameTransitionIntent,
  seatsFromReservations,
  transitionRefusalError,
  type RegistrationTransitionResult,
} from './university-registration-transition.helper';
import {
  loadTransitionState,
  type TransitionState,
} from './university-registration-transition-state.helper';
import {
  writeTransitionEffects,
  type WiredTransitionKind,
} from './university-registration-transition-write.helper';
import { resolveTransitionWindow } from './university-registration-late-override.helper';

export type { WiredTransitionKind } from './university-registration-transition-write.helper';
export type { RegistrationTransitionResult } from './university-registration-transition.helper';

/**
 * UniversityRegistrationTransitionService — FR-009 / BP-BLUEPRINT-0508-001.
 * Correct, drop and withdraw are distinct idempotent versioned transitions. One
 * Serializable transaction replays by intent, loads and locks the offerings,
 * applies the pure transition rules, then writes the transition row, seat
 * changes, the checked enrolled projection and the audit row. A refusal throws
 * before any write. After the add/drop deadline a drop or swap proceeds only
 * under an approved late permission and its published override policy; capacity
 * is still revalidated against the caller's base in the same transaction.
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

    const prior = await tx.tertiary_registration_transitions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (!sameTransitionIntent(prior, kind, dto, targetId ?? null)) {
        throw intentReused();
      }
      return transitionResultOf(prior, 'replayed');
    }
    const aggregateReuse = await tx.tertiary_registration_aggregates.count({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (aggregateReuse > 0) throw intentReused();

    const state: TransitionState = await loadTransitionState(tx, context, {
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
    );
    const actedOn = targetId ?? dto.offering_id;
    const now = new Date();
    const window = await resolveTransitionWindow(tx, {
      tenantId,
      organizationId: state.organizationId,
      kind,
      studentId: dto.student_id,
      offeringId: dto.offering_id,
      targetOfferingId: targetId ?? null,
      latePermissionId: dto.late_permission_id,
      windowOpen: isRegistrationWindowOpen(state.windowSemester, now),
      windowSemester: state.windowSemester,
      now,
    });
    const request: RegistrationTransitionRequest = {
      kind,
      intentId: dto.intent_id,
      actorId: context.userId,
      // loadTransitionState refuses every caller outside the offerings' school.
      authorised: true,
      baseVersion: dto.base_version,
      windowOpen: window.windowOpen,
      offeringId: dto.offering_id,
      targetOfferingId: targetId,
      capacityVersion: dto.capacity_version,
      liveCapacityVersion:
        state.offerings.find((o) => o.id === actedOn)?.current_enrollment ?? 0,
      seatsRemaining: state.seatsRemaining,
    };
    const outcome = applyRegistrationTransition(
      {
        learnerId: dto.student_id,
        version,
        seats: seatsFromReservations(state.seats),
        history: [],
      },
      request,
    );
    if (outcome.status === 'refused')
      throw transitionRefusalError(outcome.reason);
    if (outcome.status === 'replayed') throw intentReused();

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
    });
    const late = window.lateOverride;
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
        late_policy_version: late?.policyVersion ?? null,
        late_permission_id: late?.permissionId ?? null,
        academic_notation: late?.academicNotation ?? null,
        notice_decision: late?.noticeDecision ?? null,
        refund_decision: late?.refundDecision ?? null,
      },
      'applied',
    );
  }
}
