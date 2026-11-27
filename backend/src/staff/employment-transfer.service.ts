import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadScopedStaff, type Tx } from './employment-appeal.helper';
import { deciderAuthorityCurrent } from './employment-decision-gates.helper';
import {
  employmentRecordNotFound,
  intentConflict,
} from './employment-decision.rules';
import { toIsoDate } from './employment-transition.rules';
import {
  assertDistinctSchools,
  assertTransferGatesSatisfied,
  consentVerified,
  EMPLOYMENT_TRANSFER_EFFECT,
  missingTransferGates,
  TRANSFER_POLICY_KIND,
} from './employment-transfer.rules';
import { EmploymentTransferRecordDto } from './dto/employment-transfer.dto';

const SERIALIZABLE = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
};
const CAPABILITY = 'employment.transfer.record';

/**
 * feature-16 FR-018 and US-16.5: record an employment transfer as its own attributable
 * record. Authority in BOTH the source and the destination school is re-read at effect
 * time; verified consent or a legal-requirement reference and a published transfer
 * policy in both schools are required (FR-022). Nothing here writes the staff row,
 * salary, contract or payroll (EMPLOYMENT_TRANSFER_EFFECT).
 */
@Injectable()
export class EmploymentTransferService {
  constructor(private prisma: PrismaService) {}

  async record(
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentTransferRecordDto,
    actorUserId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.recordInTransaction(
            tx,
            staffId,
            tenantId,
            scope,
            dto,
            actorUserId,
          ),
        SERIALIZABLE,
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.EMPLOYMENT_INTENT_CONFLICT,
          'This transfer intent was already recorded',
        );
      }
      throw error;
    }
  }

  private async recordInTransaction(
    tx: Tx,
    staffId: string,
    tenantId: string,
    scope: ActorOrganizationScope,
    dto: EmploymentTransferRecordDto,
    actorUserId: string,
  ) {
    const staff = await loadScopedStaff(tx, tenantId, scope, staffId);
    if (!staff) employmentRecordNotFound('Staff member');
    const source = staff.organization_id;
    const destination = dto.destination_organization_id;
    assertDistinctSchools(source, destination);

    const replay = await tx.employment_transfers.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: source,
        intent_id: dto.intent_id,
      },
    });
    if (replay) {
      const same =
        replay.staff_id === staff.id &&
        replay.destination_organization_id === destination &&
        toIsoDate(replay.effective_date) === dto.effective_date;
      if (!same) intentConflict('employment transfer');
      return { transfer: replay, effect: EMPLOYMENT_TRANSFER_EFFECT };
    }

    const destinationSchool = await tx.organizations.findFirst({
      where: { id: destination, tenant_id: tenantId },
      select: { id: true },
    });
    if (!destinationSchool) employmentRecordNotFound('Destination school');

    const effectiveDate = new Date(`${dto.effective_date}T00:00:00.000Z`);
    const policyIn = async (organizationId: string) =>
      (
        await tx.employment_policy_versions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: organizationId,
            jurisdiction: dto.jurisdiction,
            policy_kind: TRANSFER_POLICY_KIND,
            effective_from: { lte: effectiveDate },
          },
          orderBy: [{ version_no: 'desc' }],
          select: { id: true },
        })
      )?.id ?? null;
    const sourcePolicyId = await policyIn(source);
    const destinationPolicyId = await policyIn(destination);

    assertTransferGatesSatisfied(
      missingTransferGates({
        sourceAuthorityCurrent: await deciderAuthorityCurrent(
          tx,
          tenantId,
          source,
          actorUserId,
          CAPABILITY,
        ),
        destinationAuthorityCurrent: await deciderAuthorityCurrent(
          tx,
          tenantId,
          destination,
          actorUserId,
          CAPABILITY,
        ),
        consentVerified: consentVerified(dto),
        legalRequirementRecorded: Boolean(dto.legal_requirement_ref),
        sourcePolicyId,
        destinationPolicyId,
      }),
    );

    // Prior history stays attributable: the latest earlier transfer is linked, never edited.
    const prior = await tx.employment_transfers.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: source,
        staff_id: staff.id,
      },
      orderBy: [{ created_at: 'desc' }],
      select: { id: true },
    });

    const transfer = await tx.employment_transfers.create({
      data: {
        tenant_id: tenantId,
        organization_id: source,
        destination_organization_id: destination,
        staff_id: staff.id,
        intent_id: dto.intent_id,
        effective_date: effectiveDate,
        effective_terms_ref: dto.effective_terms_ref,
        consent_ref: dto.consent_ref ?? null,
        consent_verified: consentVerified(dto),
        legal_requirement_ref: dto.legal_requirement_ref ?? null,
        source_policy_version_id: sourcePolicyId!,
        destination_policy_version_id: destinationPolicyId!,
        prior_transfer_id: prior?.id ?? null,
        recorded_by: actorUserId,
      },
    });
    // Value-free audit: schools, date and policies only; no terms or compensation.
    await tx.audit_logs.create({
      data: {
        tenant_id: tenantId,
        user_id: actorUserId,
        action: 'employment_transfer.recorded',
        resource_type: 'staff',
        resource_id: staff.id,
        school_id: source,
        changes: {
          destination_organization_id: destination,
          effective_date: dto.effective_date,
          source_policy_version_id: sourcePolicyId!,
          destination_policy_version_id: destinationPolicyId!,
        },
        status: 'success',
      },
    });
    return { transfer, effect: EMPLOYMENT_TRANSFER_EFFECT };
  }
}
