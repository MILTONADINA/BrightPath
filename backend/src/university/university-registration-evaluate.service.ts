import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  evaluateRegistrationPredicates,
  type RegistrationPredicate,
} from '../academic/tertiary-registration.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import { prepareRegistration } from './university-registration-snapshot.helper';
import {
  type RegistrationPath,
  REGISTRATION_SUBMIT_CAPABILITY,
  UniversityRegistrationGrantGate,
} from './university-registration-grant.helper';

export interface RegistrationEvaluateResult {
  status: 'evaluated';
  student_id: string;
  academic_year_id: string;
  semester: number;
  membership_version: number;
  validated_versions: {
    catalogue: number;
    achievement: number;
    timetable: number;
  };
  window: {
    open: boolean;
    source: 'period_version' | 'semester';
    period_key: string | null;
    period_version: number | null;
  };
  eligible: boolean;
  offerings: { offering_id: string; failing: RegistrationPredicate[] }[];
}

/**
 * UniversityRegistrationEvaluateService — FR-003 / FR-004 / US-88.3 / BP-BLUEPRINT-0505-001.
 * Reads exactly the sources the submit decides from (prepareRegistration: learner,
 * offerings in the caller's school scope, policy and declared load kinds, rule
 * versions, achievements, slots, held seats, membership version, the effective
 * period window and accommodation claims) in one Serializable transaction, under
 * the tenant and leaf school, and reports each failing predicate per offering.
 * Read-only: it creates, reserves and consumes nothing. Because every predicate
 * comes from a live source, restoring the exact mutated source restores the valid
 * result; the live versions are returned so a later submit can detect any change.
 */
@Injectable()
export class UniversityRegistrationEvaluateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: UniversityRegistrationGrantGate,
  ) {}

  evaluate(
    context: UniversityAuthorizationContext,
    dto: EvaluateTertiaryRegistrationDto,
    path: RegistrationPath = 'staff',
  ): Promise<RegistrationEvaluateResult> {
    return this.prisma.$transaction(
      (tx) => this.evaluateInTransaction(tx, context, dto, path),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async evaluateInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: EvaluateTertiaryRegistrationDto,
    path: RegistrationPath,
  ): Promise<RegistrationEvaluateResult> {
    const prepared = await prepareRegistration(tx, context, dto, {
      now: new Date(),
    });
    await this.grants.admit(tx, context, {
      path,
      studentId: dto.student_id,
      organizationId: prepared.leaf.organization_id,
      capability: REGISTRATION_SUBMIT_CAPABILITY,
      offeringIds: dto.offering_ids,
    });
    const rows = prepared.snapshots.map(({ offeringId, snapshot }) => ({
      offering_id: offeringId,
      failing: evaluateRegistrationPredicates(snapshot),
    }));
    const { catalogue, achievement, timetable } = prepared.live;
    return {
      status: 'evaluated',
      student_id: dto.student_id,
      academic_year_id: dto.academic_year_id,
      semester: dto.semester,
      membership_version: prepared.membership,
      validated_versions: { catalogue, achievement, timetable },
      window: {
        open: prepared.window.open,
        source: prepared.window.source,
        period_key: prepared.window.periodKey,
        period_version: prepared.window.periodVersion,
      },
      eligible: rows.every((r) => r.failing.length === 0),
      offerings: rows,
    };
  }
}
