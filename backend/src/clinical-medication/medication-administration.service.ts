import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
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
  administrationRefusalException,
} from './medication.helper';
import {
  decideAdministrationPolicy,
  decideAdministrationTarget,
  decideDuplicateDose,
  decideIntentReplay,
  refusalException,
  safeIntervalStart,
} from '../common/graph-clinical-policy-helper';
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
        where: {
          tenant_id: tenantId,
          organization_id: order.organization_id,
          intent_id: dto.intent_id,
        },
      });
    const replay = decideIntentReplay(prior?.effect_digest, digest);
    if (replay === 'conflict') {
      throw new ConflictException(
        'This intent id was used for a different administration',
      );
    }
    if (prior && replay === 'replay') {
      return { id: prior.id, outcome: 'administered', replayed: true };
    }
    const refusedTarget = decideAdministrationTarget({
      orderLearnerId: order.learner_id,
      requestedLearnerId: dto.learner_id,
      orderVersionNo: order.version_no,
      requestedVersion: dto.order_version,
      orderIsLatestVersion: await this.isLatestVersion(tenantId, order),
    });
    if (refusedTarget) throw refusalException(refusedTarget);
    const policy = await this.policies.administrationPolicy({
      tenantId,
      organizationId: order.organization_id,
      actorId,
      learnerId: order.learner_id,
    });
    const decided = decideAdministrationPolicy(policy, dto.checks);
    if (!decided.ok) {
      throw administrationRefusalException(
        decided.refusal,
        policy?.requiredChecks,
        dto.checks,
      );
    }
    await this.assertOutsideSafeInterval(
      tenantId,
      order.organization_id,
      order.order_group_id,
      decided.policy.safeIntervalMinutes,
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
          })),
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

  /** True when the order row is the newest version of its group. */
  private async isLatestVersion(
    tenantId: string,
    order: { id: string; organization_id: string; order_group_id: string },
  ): Promise<boolean> {
    const latest = await this.prisma.clinical_medication_orders.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: order.organization_id,
        order_group_id: order.order_group_id,
      },
      orderBy: { version_no: 'desc' },
      select: { id: true },
    });
    return latest?.id === order.id;
  }

  /** A second dose inside the safe interval is a duplicate dose (DUPLICATE_DOSE). */
  private async assertOutsideSafeInterval(
    tenantId: string,
    organizationId: string,
    orderGroupId: string,
    safeIntervalMinutes: number,
  ): Promise<void> {
    const since = safeIntervalStart(new Date(), safeIntervalMinutes);
    const recent =
      await this.prisma.clinical_medication_administrations.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          order_group_id: orderGroupId,
          created_at: { gte: since },
        },
        select: { id: true },
      });
    const refused = decideDuplicateDose({
      administrationInsideInterval: Boolean(recent),
    });
    if (refused) throw refusalException(refused);
  }
}
