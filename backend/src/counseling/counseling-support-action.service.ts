import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import {
  intentConflict,
  isUniqueViolation,
} from './counseling-case-notes.helper';
import {
  referralNotFound,
  referrerRelatesToLearner,
} from './counseling-referral.helper';
import {
  recipientNotRelated,
  shareDigest,
  supportActionNotFound,
  toShareDto,
} from './counseling-support-plan.helper';
import {
  ShareSupportActionDto,
  SupportActionDto,
} from './dto/support-plan.dto';

const RESOURCE = 'CounselingSupportAction';

/**
 * Sharing one support action with one recipient, and withdrawing it (FR-006).
 * A share needs the plan capability, a current assignment and a recipient who is a
 * class teacher of the case's learner. The text is encrypted; the response carries
 * no text. Withdrawal sets revoked_at once and is idempotent.
 */
@Injectable()
export class CounselingSupportActionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly encryption: EncryptionService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  async share(
    actor: CounselingActor,
    caseId: string,
    dto: ShareSupportActionDto,
  ): Promise<SupportActionDto> {
    const digest = shareDigest(caseId, dto);
    try {
      return await this.writeShare(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // A concurrent share committed first: replay it, or refuse a different one.
      return this.writeShare(actor, caseId, dto, digest).catch((retry) => {
        if (isUniqueViolation(retry)) throw intentConflict();
        throw retry;
      });
    }
  }

  private writeShare(
    actor: CounselingActor,
    caseId: string,
    dto: ShareSupportActionDto,
    digest: string,
  ): Promise<SupportActionDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.PLAN_WRITE,
          operation: 'counseling.plan.share',
        },
      );
      const referral = await tx.counseling_cases.findFirst({
        where: { tenant_id: actor.tenantId, id: found.id },
        select: { referral_id: true },
      });
      const learner = referral
        ? await tx.counseling_referrals.findFirst({
            where: { tenant_id: actor.tenantId, id: referral.referral_id },
            select: { learner_id: true },
          })
        : null;
      if (!learner) throw referralNotFound();
      const related = await referrerRelatesToLearner(
        tx,
        actor.tenantId,
        found.organization_id,
        dto.recipient_principal_id,
        learner.learner_id,
      );
      if (!related) {
        this.audit.log({
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'READ',
          resourceType: RESOURCE,
          changes: {
            scope: 'share_denied',
            operation: 'counseling.plan.share',
          },
        });
        throw recipientNotRelated();
      }
      const prior = await tx.counseling_support_actions.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toShareDto(prior);
      }
      const row = await tx.counseling_support_actions.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          recipient_principal_id: dto.recipient_principal_id,
          action_text_encrypted: this.encryption.encrypt(dto.action),
          consent_ref: dto.consent_ref,
          shared_by: actor.actorId,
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
          changes: { scope: 'support_action.shared' },
        },
        { tx },
      );
      return toShareDto(row);
    });
  }

  /** Withdraws one share. A repeated withdrawal changes nothing and succeeds. */
  async withdraw(
    actor: CounselingActor,
    caseId: string,
    actionId: string,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.PLAN_WRITE,
          operation: 'counseling.plan.withdraw',
        },
      );
      const row = await tx.counseling_support_actions.findFirst({
        where: { tenant_id: actor.tenantId, case_id: found.id, id: actionId },
        select: { id: true, revoked_at: true },
      });
      if (!row) throw supportActionNotFound();
      if (row.revoked_at) return;
      await tx.counseling_support_actions.updateMany({
        where: {
          tenant_id: actor.tenantId,
          case_id: found.id,
          id: row.id,
          revoked_at: null,
        },
        data: { revoked_at: new Date() },
      });
      await this.audit.logAwait(
        {
          tenantId: actor.tenantId,
          userId: actor.actorId,
          action: 'UPDATE',
          resourceType: RESOURCE,
          changes: { scope: 'support_action.share_withdrawn' },
        },
        { tx },
      );
    });
  }
}
