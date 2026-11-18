import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { AssignLecturerDto } from './dto/tertiary-lecturer-workload.dto';
import {
  assertWithinWorkload,
  auditLecturerAssignment,
  lecturerResult,
  requireLecturerScope,
  runSerializable,
  type LecturerAssignmentResult,
} from './university-lecturer-assignment-common.helper';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import {
  currentWorkloadRule,
  lecturerAssignments,
  offeringLoad,
} from './university-lecturer-assignment.helper';

/**
 * UniversityLecturerAssignmentService — FR-017 / BP-BLUEPRINT-0511-001.
 * Assigning and ending run in Serializable transactions so racing assignments
 * at a limit cannot both succeed; the effective rule is read inside the
 * transaction across all current assignments. An override needs the separate
 * TERTIARY_WORKLOAD_OVERRIDE capability and the effective rule version.
 */
@Injectable()
export class UniversityLecturerAssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  assign(context: UniversityAuthorizationContext, dto: AssignLecturerDto) {
    return runSerializable(this.prisma, (tx) =>
      this.assignIn(tx, context, dto),
    );
  }

  private async assignIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: AssignLecturerDto,
  ): Promise<LecturerAssignmentResult> {
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    const prior = await tx.tertiary_lecturer_assignments.findFirst({
      where: { tenant_id: context.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.staff_id !== dto.staff_id ||
        prior.offering_id !== dto.offering_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different assignment',
        });
      }
      return lecturerResult(prior, 'replayed');
    }
    requireLecturerScope(context, dto.organization_id);
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_WORKLOAD_ASSIGN',
      dto.organization_id,
      'LECTURER_ASSIGN_AUTHORITY_REFUSED',
    );
    const overrideGranted =
      dto.override_rule_version !== undefined &&
      (await this.grants.has(
        context,
        'TERTIARY_WORKLOAD_OVERRIDE',
        dto.organization_id,
      ));
    const [staff, loaded] = await Promise.all([
      tx.staff.findFirst({
        where: { ...leaf, id: dto.staff_id },
        select: { employment_status: true },
      }),
      offeringLoad(tx, leaf, dto.offering_id),
    ]);
    if (!staff || !loaded) {
      throw new UnprocessableEntityException({
        code: 'LECTURER_OR_OFFERING_NOT_FOUND',
        message: 'The lecturer or offering is not defined in this school',
      });
    }
    if (staff.employment_status !== 'active') {
      throw new ConflictException({
        code: 'LECTURER_NOT_CURRENT',
        message: 'The lecturer is not a current staff member of this school',
      });
    }
    const current = await lecturerAssignments(tx, leaf, dto.staff_id);
    if (current.some((a) => a.courseId === dto.offering_id && !a.endedAt)) {
      throw new ConflictException({
        code: 'LECTURER_ALREADY_ASSIGNED',
        message: 'The lecturer already holds this offering',
      });
    }
    const rule = await currentWorkloadRule(tx, leaf, new Date());
    assertWithinWorkload(
      current,
      {
        schoolId: dto.organization_id,
        courseId: dto.offering_id,
        creditHundredths: loaded.load.creditHundredths,
        contactHundredths: loaded.load.contactHundredths,
      },
      rule,
      dto.override_rule_version === undefined
        ? undefined
        : {
            ruleVersion: dto.override_rule_version,
            authorised: overrideGranted,
          },
    );
    const row = await tx.tertiary_lecturer_assignments.create({
      data: {
        ...leaf,
        staff_id: dto.staff_id,
        offering_id: dto.offering_id,
        credit_hundredths: loaded.load.creditHundredths,
        contact_hundredths: loaded.load.contactHundredths,
        rule_version: rule.version,
        override_rule_version: overrideGranted
          ? dto.override_rule_version
          : null,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await auditLecturerAssignment(
      tx,
      context,
      dto.organization_id,
      'assigned',
      row.id,
      {
        staff_id: dto.staff_id,
        offering_id: dto.offering_id,
        rule_version: rule.version,
        override: overrideGranted,
      },
    );
    return lecturerResult(row, 'assigned');
  }
}
