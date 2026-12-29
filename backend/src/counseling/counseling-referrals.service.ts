import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import {
  referralNotFound,
  referrerRelatesToLearner,
  referralRequestDigest,
  toReferralStatusDto,
} from './counseling-referral.helper';
import {
  intentConflict,
  isUniqueViolation,
} from './counseling-case-notes.helper';
import {
  CreateReferralDto,
  ReferralPageDto,
  ReferralPageQueryDto,
  ReferralStatusDto,
} from './dto/referral.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

const RESOURCE = 'CounselingReferral';
const CREATE_OPERATION = 'counseling.referral.create';

/**
 * Minimum-data referrals (FR-002, FR-004). Creation needs the referral
 * capability and a class relationship to the learner in the learner's school;
 * a replay of one intent returns the stored referral. The referrer reads only
 * their own referrals, as the status projection.
 */
@Injectable()
export class CounselingReferralsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async createReferral(
    actor: CounselingActor,
    dto: CreateReferralDto,
  ): Promise<ReferralStatusDto> {
    const digest = referralRequestDigest(dto);
    try {
      return await this.writeReferral(actor, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent replay committed first: return that referral, or 409 if
      // it was a different request under the same intent.
      return this.writeReferral(actor, dto, digest);
    }
  }

  private writeReferral(
    actor: CounselingActor,
    dto: CreateReferralDto,
    digest: string,
  ): Promise<ReferralStatusDto> {
    return this.prisma.$transaction(async (tx) => {
      const organizationId = await this.authorizeLearner(actor, dto.learner_id);
      const prior = await tx.counseling_referrals.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          referrer_principal_id: actor.actorId,
          intent_id: dto.intent_id,
        },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toReferralStatusDto(prior);
      }
      const row = await tx.counseling_referrals.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          referrer_principal_id: actor.actorId,
          learner_id: dto.learner_id,
          category_code: dto.category_code,
          reason_short: dto.reason_short ?? null,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'CREATE',
          resourceType: RESOURCE,
          changes: counselingAuditFact({
            category: 'referral',
            scope: 'referral.created',
            purpose: COUNSELING_CAPABILITY.REFERRAL_CREATE,
          }),
        },
        { tx },
      );
      return toReferralStatusDto(row);
    });
  }

  /** Learner in the caller's tenant, capability held, class relationship present. */
  private async authorizeLearner(
    actor: CounselingActor,
    learnerId: string,
  ): Promise<string> {
    const learner = await this.prisma.students.findFirst({
      where: { tenant_id: actor.tenantId, id: learnerId, deleted_at: null },
      select: { organization_id: true },
    });
    const granted = learner
      ? await this.capability.has(
          actor.tenantId,
          learner.organization_id,
          actor.actorId,
          COUNSELING_CAPABILITY.REFERRAL_CREATE,
        )
      : false;
    const related =
      learner && granted
        ? await referrerRelatesToLearner(
            this.prisma,
            actor.tenantId,
            learner.organization_id,
            actor.actorId,
            learnerId,
          )
        : false;
    if (!learner || !granted || !related) {
      this.audit.log({
        tenantId: actor.tenantId,
        userId: actor.actorId,
        action: 'READ',
        resourceType: 'CounselingCase',
        changes: counselingAuditFact({
          category: 'referral',
          scope: 'referral_denied',
          purpose: COUNSELING_CAPABILITY.REFERRAL_CREATE,
          operation: CREATE_OPERATION,
        }),
      });
      throw referralNotFound();
    }
    return learner.organization_id;
  }

  /** The caller's own referrals, status projection only, keyset-paginated. */
  async listMine(
    actor: CounselingActor,
    query: ReferralPageQueryDto,
  ): Promise<ReferralPageDto> {
    const rows = await this.prisma.counseling_referrals.findMany({
      where: {
        tenant_id: actor.tenantId,
        referrer_principal_id: actor.actorId,
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: query.limit + 1,
      ...callerCursorArgs(query.cursor),
    });
    await this.audit.logAwait({
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'READ',
      resourceType: RESOURCE,
      changes: counselingAuditFact({
        category: 'referral',
        scope: 'referral.list',
        purpose: 'referral.referrer_own',
      }),
    });
    const page = rows.slice(0, query.limit);
    return {
      items: page.map((row) => toReferralStatusDto(row)),
      next_cursor: rows.length > query.limit ? page[page.length - 1].id : null,
    };
  }
}
