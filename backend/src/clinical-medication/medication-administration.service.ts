import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  MEDICATION_ADMINISTRATION_POLICY_PORT,
  type MedicationAdministrationPolicyPort,
} from './clinical-medication.ports';
import {
  administrationDigest,
  hasFailedCheck,
  missingChecks,
} from './medication.helper';
import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';

/**
 * US-07.4 / FR-004 (BP-HEALTH-MEDICATION-ADMINISTER-001): one administration is
 * recorded against the exact current order version for the exact learner, after
 * every required safety check is confirmed. An order is not an administration;
 * a replayed intent collapses to one event; a second dose inside the school's safe
 * interval is refused. With no administration policy configured nothing is recorded.
 */
@Injectable()
export class ClinicalMedicationAdministrationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(MEDICATION_ADMINISTRATION_POLICY_PORT)
    private readonly policies: MedicationAdministrationPolicyPort,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    orderId: string,
    dto: RecordMedicationAdministrationDto,
  ) {
    const order = await this.prisma.clinical_medication_orders.findFirst({
      where: { id: orderId, tenant_id: tenantId },
    });
    // Unknown order and order outside the actor school answer one body.
    if (!order || !scopeCoversOrganization(scope, order.organization_id)) {
      throw new NotFoundException('Medication order not found');
    }
    const binding = {
      tenantId,
      organizationId: order.organization_id,
      actorId,
      intentId: dto.intent_id,
    };
    const digest = administrationDigest(
      binding,
      dto.learner_id,
      order.id,
      dto.order_version,
      dto.checks,
    );
    const prior =
      await this.prisma.clinical_medication_administrations.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
    if (prior) {
      if (prior.effect_digest !== digest) {
        throw new ConflictException(
          'This intent id was used for a different administration',
        );
      }
      return { id: prior.id, outcome: 'administered', replayed: true };
    }
    if (dto.learner_id !== order.learner_id) {
      throw new DomainException(
        ErrorCode.CLINICAL_WRONG_LEARNER,
        'The order is for another learner',
      );
    }
    await this.assertCurrentVersion(tenantId, order, dto.order_version);
    const policy = await this.policies.administrationPolicy({
      tenantId,
      organizationId: order.organization_id,
      actorId,
      learnerId: order.learner_id,
    });
    if (!policy) {
      throw new DomainException(
        ErrorCode.CLINICAL_ADMINISTRATION_POLICY_MISSING,
        'No administration policy is configured',
      );
    }
    if (!policy.canAdminister) {
      throw new ForbiddenException(
        'Administering authority is required for this learner',
      );
    }
    if (
      hasFailedCheck(dto.checks) ||
      missingChecks(policy.requiredChecks, dto.checks).length > 0
    ) {
      throw new DomainException(
        ErrorCode.CLINICAL_CHECK_MISSING,
        'Every required safety check must be confirmed',
      );
    }
    await this.assertOutsideSafeInterval(
      tenantId,
      order.order_group_id,
      policy.safeIntervalMinutes,
    );
    try {
      const row = await this.prisma.clinical_medication_administrations.create({
        data: {
          tenant_id: tenantId,
          organization_id: order.organization_id,
          learner_id: order.learner_id,
          order_id: order.id,
          order_group_id: order.order_group_id,
          order_version_no: order.version_no,
          administered_by: actorId,
          intent_id: dto.intent_id,
          checks: dto.checks.map((c) => ({
            check_code: c.check_code,
            passed: c.passed,
          })) as Prisma.InputJsonValue,
          effect_digest: digest,
        },
      });
      return { id: row.id, outcome: 'administered', replayed: false };
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'This intent id was used for a different administration',
        );
      }
      throw err;
    }
  }

  /** WRONG order version: the nurse must re-read the current order (ORDER_VERSION_STALE). */
  private async assertCurrentVersion(
    tenantId: string,
    order: { id: string; order_group_id: string; version_no: number },
    orderVersion: number,
  ): Promise<void> {
    const latest = await this.prisma.clinical_medication_orders.findFirst({
      where: { tenant_id: tenantId, order_group_id: order.order_group_id },
      orderBy: { version_no: 'desc' },
      select: { id: true },
    });
    if (
      orderVersion !== order.version_no ||
      !latest ||
      latest.id !== order.id
    ) {
      throw new DomainException(
        ErrorCode.CLINICAL_ORDER_VERSION_STALE,
        'Re-read the current order',
      );
    }
  }

  /** A second dose inside the safe interval is a duplicate dose (DUPLICATE_DOSE). */
  private async assertOutsideSafeInterval(
    tenantId: string,
    orderGroupId: string,
    safeIntervalMinutes: number,
  ): Promise<void> {
    const since = new Date(Date.now() - safeIntervalMinutes * 60_000);
    const recent =
      await this.prisma.clinical_medication_administrations.findFirst({
        where: {
          tenant_id: tenantId,
          order_group_id: orderGroupId,
          created_at: { gte: since },
        },
        select: { id: true },
      });
    if (recent) {
      throw new DomainException(
        ErrorCode.CLINICAL_DUPLICATE_DOSE,
        'An administration was recorded inside the safe interval',
      );
    }
  }
}
