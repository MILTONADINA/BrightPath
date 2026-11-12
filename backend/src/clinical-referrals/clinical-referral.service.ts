import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  REFERRAL_AUTHORITY_PORT,
  REFERRAL_DISPATCH_PORT,
  type ReferralAuthorityPort,
  type ReferralDispatchPort,
} from './clinical-referral.ports';
import {
  assertDispatchReconciled,
  assertReferralAuthority,
  assertReferralReplay,
  dispatchReferralRow,
  issueReferralDigest,
  referralDigest,
  toReferralResult,
  type ReferralRow,
} from './clinical-referral.helper';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from './dto/clinical-referral.dto';

/**
 * US-07.7 / FR-007 (BP-HEALTH-REFERRAL-001): a minimum-data referral is issued or
 * updated under current professional and recipient authority. Only the minimum
 * projection is dispatched, dispatch outcome stays separate from clinician
 * follow-up, and nothing is claimed as received.
 */
@Injectable()
export class ClinicalReferralService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(REFERRAL_AUTHORITY_PORT)
    private readonly authority: ReferralAuthorityPort,
    @Inject(REFERRAL_DISPATCH_PORT)
    private readonly dispatch: ReferralDispatchPort,
  ) {}

  async issue(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    dto: IssueClinicalReferralDto,
  ) {
    const learner = await this.prisma.students.findFirst({
      where: { id: dto.learner_id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, organization_id: true },
    });
    // Unknown learner and learner outside the actor school answer one body.
    if (!learner || !scopeCoversOrganization(scope, learner.organization_id)) {
      throw new NotFoundException('Learner not found');
    }
    const prior = await this.findByIntent(tenantId, scope, dto.intent_id);
    const digest = issueReferralDigest(
      tenantId,
      learner.organization_id,
      actorId,
      learner.id,
      dto,
    );
    if (prior) {
      assertReferralReplay(prior, digest);
      return toReferralResult(prior, true);
    }
    await assertReferralAuthority(
      this.authority,
      tenantId,
      learner.organization_id,
      actorId,
      dto.recipient_ref,
    );
    const row = await this.prisma.clinical_referrals.create({
      data: {
        tenant_id: tenantId,
        organization_id: learner.organization_id,
        learner_id: learner.id,
        issuer_actor_id: actorId,
        intent_id: dto.intent_id,
        recipient_ref: dto.recipient_ref,
        purpose_code: dto.purpose_code,
        minimum_summary: dto.minimum_summary,
        effect_digest: digest,
      },
    });
    return toReferralResult(
      await dispatchReferralRow(this.prisma, this.dispatch, row),
      false,
    );
  }

  async update(
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    referralId: string,
    dto: UpdateClinicalReferralDto,
  ) {
    const current = await this.prisma.clinical_referrals.findFirst({
      where: { id: referralId, tenant_id: tenantId },
    });
    if (!current || !scopeCoversOrganization(scope, current.organization_id)) {
      throw new NotFoundException('Referral not found');
    }
    const prior = await this.findByIntent(tenantId, scope, dto.intent_id);
    const digest = referralDigest(
      'clinical-referral.update',
      {
        tenantId,
        organizationId: current.organization_id,
        actorId,
        intentId: dto.intent_id,
      },
      current.learner_id,
      dto,
      { referral_id: referralId, base_version_no: dto.base_version_no },
    );
    if (prior) {
      if (prior.id !== referralId) {
        throw new ConflictException(
          'This intent id was used for a different referral',
        );
      }
      assertReferralReplay(prior, digest);
      return toReferralResult(prior, true);
    }
    if (current.version_no !== dto.base_version_no) {
      throw new ConflictException(
        'Referral changed since it was read; reload the current version',
      );
    }
    // FR-011: an unknown dispatch outcome is not repeatable until reconciled.
    assertDispatchReconciled(current);
    await assertReferralAuthority(
      this.authority,
      tenantId,
      current.organization_id,
      actorId,
      dto.recipient_ref,
    );
    // Compare-and-swap on the base version: a lost race writes nothing.
    const swapped = await this.prisma.clinical_referrals.updateMany({
      where: {
        id: referralId,
        tenant_id: tenantId,
        organization_id: current.organization_id,
        version_no: dto.base_version_no,
      },
      data: {
        version_no: dto.base_version_no + 1,
        issuer_actor_id: actorId,
        intent_id: dto.intent_id,
        recipient_ref: dto.recipient_ref,
        purpose_code: dto.purpose_code,
        minimum_summary: dto.minimum_summary,
        dispatch_state: 'pending',
        effect_digest: digest,
        updated_at: new Date(),
      },
    });
    if (swapped.count !== 1) {
      throw new ConflictException(
        'Referral changed concurrently; reload the current version',
      );
    }
    const updated = await this.prisma.clinical_referrals.findFirst({
      where: { id: referralId, tenant_id: tenantId },
    });
    if (!updated) throw new NotFoundException('Referral not found');
    return toReferralResult(
      await dispatchReferralRow(this.prisma, this.dispatch, updated),
      false,
    );
  }

  private async findByIntent(
    tenantId: string,
    scope: ActorOrganizationScope,
    intentId: string,
  ): Promise<ReferralRow | null> {
    const prior = await this.prisma.clinical_referrals.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (prior && !scopeCoversOrganization(scope, prior.organization_id)) {
      throw new NotFoundException('Referral not found');
    }
    return prior;
  }
}
