import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  evaluateRegistrationPredicates,
  type RegistrationPredicate,
} from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { EvaluateTertiaryRegistrationDto } from './dto/tertiary-registration-evaluate.dto';
import {
  checkOfferingScope,
  registrationScopeError,
  type CommitOfferingRow,
} from './university-registration-commit.helper';
import {
  isRegistrationWindowOpen,
  membershipVersion,
} from './university-registration-transition.helper';
import { snapshotForOffering } from './university-registration-evaluate.helper';

export interface RegistrationEvaluateResult {
  status: 'evaluated';
  student_id: string;
  academic_year_id: string;
  semester: number;
  membership_version: number;
  eligible: boolean;
  offerings: { offering_id: string; failing: RegistrationPredicate[] }[];
}

/**
 * UniversityRegistrationEvaluateService — FR-003 / FR-004 / BP-BLUEPRINT-0507-001.
 * Reads the learner, semester window, offerings and held seats in one
 * Serializable transaction so every predicate sees one consistent snapshot,
 * then reports each failing predicate per offering. Read-only: no write occurs.
 * Every query is predicated on the tenant; offerings are also predicated on the
 * academic year and semester and checked against the caller's school scope.
 */
@Injectable()
export class UniversityRegistrationEvaluateService {
  constructor(private readonly prisma: PrismaService) {}

  evaluate(
    context: UniversityAuthorizationContext,
    dto: EvaluateTertiaryRegistrationDto,
  ): Promise<RegistrationEvaluateResult> {
    return this.prisma.$transaction(
      (tx) => this.evaluateInTransaction(tx, context, dto),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }

  private async evaluateInTransaction(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: EvaluateTertiaryRegistrationDto,
  ): Promise<RegistrationEvaluateResult> {
    const tenantId = context.tenantId;
    const requested = [...dto.offering_ids].sort();

    const student = await tx.students.findFirst({
      where: { id: dto.student_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true, current_status: true },
    });
    if (!student) {
      throw new NotFoundException({
        code: 'STUDENT_NOT_FOUND',
        message: 'Learner not found',
      });
    }

    const semester = await tx.semesters.findFirst({
      where: {
        tenant_id: tenantId,
        academic_year_id: dto.academic_year_id,
        semester_number: dto.semester,
      },
      select: { registration_start: true, add_drop_deadline: true },
    });
    const offerings: CommitOfferingRow[] = await tx.course_offerings.findMany({
      where: {
        tenant_id: tenantId,
        id: { in: requested },
        academic_year_id: dto.academic_year_id,
        semester: dto.semester,
        is_active: true,
      },
      select: { id: true, organization_id: true, max_enrollment: true },
    });
    const scope = checkOfferingScope(
      offerings,
      requested.length,
      context.organizationScope,
    );
    if (!scope.ok) throw registrationScopeError(scope.refusal);

    const held = await tx.tertiary_course_reservations.findMany({
      where: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        offering_id: { in: requested },
        outcome: 'reserved',
      },
      select: { offering_id: true },
    });
    const heldIds = new Set(held.map((h) => h.offering_id));
    const authorityOk =
      student.organization_id === scope.organizationId &&
      scopeCoversOrganization(
        context.organizationScope,
        student.organization_id,
      );
    const windowOpen = semester
      ? isRegistrationWindowOpen(semester, new Date())
      : false;
    const version = await membershipVersion(
      tx,
      tenantId,
      dto.student_id,
      dto.academic_year_id,
      dto.semester,
    );

    const rows = requested.map((offeringId) => ({
      offering_id: offeringId,
      failing: evaluateRegistrationPredicates(
        snapshotForOffering({
          studentActive: student.current_status === 'active',
          authorityOk,
          windowOpen,
          alreadyHeld: heldIds.has(offeringId),
        }),
      ),
    }));

    return {
      status: 'evaluated',
      student_id: dto.student_id,
      academic_year_id: dto.academic_year_id,
      semester: dto.semester,
      membership_version: version,
      eligible: rows.every((r) => r.failing.length === 0),
      offerings: rows,
    };
  }
}
