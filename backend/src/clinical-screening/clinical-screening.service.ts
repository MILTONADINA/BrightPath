import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  SCREENING_CONSENT_PORT,
  SCREENING_PROTOCOL_PORT,
  type ScreeningConsentPort,
  type ScreeningProtocolPort,
} from './clinical-screening.ports';
import {
  assertSameScreeningDigest,
  screeningDigest,
  screeningReview,
  toScreeningResult,
  type ObservationRow,
  type ScreeningPayload,
} from './clinical-screening.review.helper';
import {
  CorrectScreeningObservationDto,
  RecordScreeningObservationDto,
} from './dto/screening-observation.dto';

/**
 * US-07.6 / FR-006: a consented screening observation under a named approved
 * protocol. A result is never a diagnosis or an automatic exclusion; missing
 * consent, an unapproved protocol version or an invalid unit hold the observation
 * for review. Corrections append a new version and keep the earlier ones.
 */
@Injectable()
export class ClinicalScreeningService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(SCREENING_CONSENT_PORT)
    private readonly consent: ScreeningConsentPort,
    @Inject(SCREENING_PROTOCOL_PORT)
    private readonly protocols: ScreeningProtocolPort,
  ) {}

  async record(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: RecordScreeningObservationDto,
  ) {
    const learner = await this.prisma.students.findFirst({
      where: { id: dto.learner_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    // Unknown learner and learner outside the actor school answer one body.
    if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
      throw new NotFoundException('Learner not found');
    }
    // The group id is minted here, so a record digest binds no group or base version.
    const digest = screeningDigest(
      'clinical-screening.record',
      {
        tenantId,
        organizationId: learner.organization_id,
        actorId,
        intentId: dto.intent_id,
      },
      learner.id,
      '',
      0,
      dto,
    );
    const prior = await this.findPrior(tenantId, scope, dto.intent_id);
    if (prior) {
      assertSameScreeningDigest(prior, digest);
      return toScreeningResult(prior, true);
    }
    const review = await this.review(
      tenantId,
      learner.organization_id,
      learner.id,
      dto,
    );
    const row = await this.persist({
      effect_digest: digest,
      tenant_id: tenantId,
      organization_id: learner.organization_id,
      learner_id: learner.id,
      actor_id: actorId,
      intent_id: dto.intent_id,
      observation_group_id: randomUUID(),
      version_no: 1,
      protocol_id: dto.protocol_id,
      protocol_version: dto.protocol_version,
      measured_value: dto.measured_value,
      measured_unit: dto.measured_unit,
      consent_reference: review.consentReference,
      review_state: review.reasons.length > 0 ? 'review_required' : 'recorded',
      review_reason_codes: review.reasons,
    });
    return toScreeningResult(row, false);
  }

  async correct(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    groupId: string,
    dto: CorrectScreeningObservationDto,
  ) {
    const prior = await this.findPrior(tenantId, scope, dto.intent_id);
    const correctionDigest = (organizationId: string, learnerId: string) =>
      screeningDigest(
        'clinical-screening.correct',
        { tenantId, organizationId, actorId, intentId: dto.intent_id },
        learnerId,
        groupId,
        dto.base_version_no,
        dto,
      );
    if (prior) {
      assertSameScreeningDigest(
        prior,
        correctionDigest(prior.organization_id, prior.learner_id),
      );
      return toScreeningResult(prior, true);
    }
    const latest = await this.prisma.clinical_screening_observations.findFirst({
      where: { tenant_id: tenantId, observation_group_id: groupId },
      orderBy: { version_no: 'desc' },
    });
    if (!latest || !scopeCoversOrganization(scope, latest.organization_id)) {
      throw new NotFoundException('Observation not found');
    }
    if (latest.version_no !== dto.base_version_no) {
      throw new ConflictException(
        'Observation changed since it was read; reload the current version',
      );
    }
    const review = await this.review(
      tenantId,
      latest.organization_id,
      latest.learner_id,
      dto,
    );
    const row = await this.persist({
      effect_digest: correctionDigest(
        latest.organization_id,
        latest.learner_id,
      ),
      tenant_id: tenantId,
      organization_id: latest.organization_id,
      learner_id: latest.learner_id,
      actor_id: actorId,
      intent_id: dto.intent_id,
      observation_group_id: groupId,
      version_no: latest.version_no + 1,
      protocol_id: dto.protocol_id,
      protocol_version: dto.protocol_version,
      measured_value: dto.measured_value,
      measured_unit: dto.measured_unit,
      consent_reference: review.consentReference,
      review_state: review.reasons.length > 0 ? 'review_required' : 'recorded',
      review_reason_codes: review.reasons,
    });
    return toScreeningResult(row, false);
  }

  private async findPrior(
    tenantId: string,
    scope: ActorOrganizationScope,
    intentId: string,
  ): Promise<ObservationRow | null> {
    const prior = await this.prisma.clinical_screening_observations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior && !scopeCoversOrganization(scope, prior.organization_id)) {
      throw new NotFoundException('Observation not found');
    }
    return prior;
  }

  private review(
    tenantId: string,
    organizationId: string,
    learnerId: string,
    dto: ScreeningPayload,
  ) {
    return screeningReview(
      this.consent,
      this.protocols,
      tenantId,
      organizationId,
      learnerId,
      dto,
    );
  }

  private async persist(
    data: Parameters<
      PrismaService['clinical_screening_observations']['create']
    >[0]['data'],
  ): Promise<ObservationRow> {
    try {
      return await this.prisma.clinical_screening_observations.create({
        data,
      });
    } catch (error) {
      // Concurrent correction of the same version: the unique key refuses the second.
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException(
          'Observation changed concurrently; reload the current version',
        );
      }
      throw error;
    }
  }
}
