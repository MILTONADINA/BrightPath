import { HttpException, Inject, Injectable, Optional } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ceremonyUnavailable } from '../auth/web-ceremonies/ceremony-errors.helper';
import {
  WEB_CEREMONIES_RUNTIME,
  type WebCeremoniesRuntime,
} from '../auth/web-ceremonies/web-ceremonies.runtime';
import type { InvitationIssueContext } from './identity-invitation-issue.helper';
import {
  recheckRecoveryAssistTarget,
  resolveRecoveryAssistTarget,
} from './identity-recovery-assist-target.helper';
import type {
  IdentityRecoveryLinkIssuedDto,
  IdentityRecoveryLinkIssueDto,
} from './dto/identity-recovery-link.dto';

/** INV-SEC-220: at most 3 staff-issued links per account per hour, counted durably. */
export const RECOVERY_ASSIST_CAP = 3;
export const RECOVERY_ASSIST_WINDOW_MS = 60 * 60 * 1000;
const ISSUED_ACTION = 'identity.recovery_link.issued';

const capRefusal = () =>
  new DomainException(
    ErrorCode.IDENTITY_INVITATION_QUOTA,
    'Too many links right now. Try again later.',
  );

/**
 * BP-IDENTITY-RECOVERY-ASSIST-001 (owner ruling O10, email off): a school
 * administrator creates a one-time password-reset link for an account of their
 * own school and hands it over in person. The link is returned once to the
 * authenticated actor and is never stored, logged or audited: the audit fact
 * carries ids only.
 */
@Injectable()
export class IdentityRecoveryAssistService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly runtime: Pick<
      WebCeremoniesRuntime,
      'recovery'
    > | null = null,
  ) {}

  async issue(
    ctx: InvitationIssueContext,
    userId: string,
    body: IdentityRecoveryLinkIssueDto,
  ): Promise<IdentityRecoveryLinkIssuedDto> {
    try {
      return await this.issueLink(ctx, userId, body.intent_id);
    } catch (error) {
      await this.auditDenial(ctx, error);
      throw error;
    }
  }

  private async issueLink(
    ctx: InvitationIssueContext,
    userId: string,
    intentId: string,
  ): Promise<IdentityRecoveryLinkIssuedDto> {
    if (!this.runtime) throw ceremonyUnavailable();
    let target = await resolveRecoveryAssistTarget(this.prisma, ctx, userId);
    const state: { replayed: boolean; refused?: HttpException } = {
      replayed: false,
    };
    const recovery_link = await this.runtime.recovery.issueStaffLink(userId, {
      admit: async (tx) => {
        if (await this.alreadyIssued(tx, ctx, userId, intentId)) {
          state.replayed = true;
          return false;
        }
        const checked = await recheckRecoveryAssistTarget(tx, ctx, userId);
        if (checked instanceof HttpException) {
          state.refused = checked;
          return false;
        }
        target = checked;
        return this.withinCap(tx, ctx, userId);
      },
      record: (tx, linkId) =>
        this.recordIssued(
          tx,
          ctx,
          target.organizationId,
          userId,
          linkId,
          intentId,
        ),
    });
    if (recovery_link) {
      return { user_id: userId, recovery_link, link_shown: true };
    }
    // A replay of an intent that already issued answers without a link.
    if (state.replayed) return { user_id: userId, link_shown: false };
    if (state.refused) throw state.refused;
    throw capRefusal();
  }

  /** INV-SEC-220: this actor's intent already issued for this account. */
  private async alreadyIssued(
    tx: Prisma.TransactionClient,
    ctx: InvitationIssueContext,
    userId: string,
    intentId: string,
  ): Promise<boolean> {
    const prior = await tx.audit_logs.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        user_id: ctx.actorUserId,
        action: ISSUED_ACTION,
        resource_id: userId,
        intent_id: intentId,
      },
      select: { id: true },
    });
    return prior !== null;
  }

  /** Durable cap: the issued facts of this account in the last hour (tenant-bound). */
  private async withinCap(
    tx: Prisma.TransactionClient,
    ctx: InvitationIssueContext,
    userId: string,
  ): Promise<boolean> {
    const recent = await tx.audit_logs.count({
      where: {
        tenant_id: ctx.tenantId,
        action: ISSUED_ACTION,
        resource_id: userId,
        created_at: {
          gte: new Date(ctx.now.getTime() - RECOVERY_ASSIST_WINDOW_MS),
        },
      },
    });
    return recent < RECOVERY_ASSIST_CAP;
  }

  private async recordIssued(
    tx: Prisma.TransactionClient,
    ctx: InvitationIssueContext,
    organizationId: string,
    userId: string,
    linkId: string,
    intentId: string,
  ): Promise<void> {
    await tx.audit_logs.create({
      data: {
        tenant_id: ctx.tenantId,
        user_id: ctx.actorUserId,
        action: ISSUED_ACTION,
        resource_type: 'user',
        resource_id: userId,
        school_id: organizationId,
        status: 'success',
        intent_id: intentId,
        changes: { link_id: linkId },
      },
    });
  }

  /** A refused request leaves one fixed, id-free fact; it never replaces the refusal. */
  private async auditDenial(
    ctx: InvitationIssueContext,
    error: unknown,
  ): Promise<void> {
    if (!(error instanceof HttpException)) return;
    const status = error.getStatus();
    if (status < 400 || status >= 500) return;
    try {
      await this.prisma.audit_logs.create({
        data: {
          tenant_id: ctx.tenantId,
          user_id: ctx.actorUserId,
          school_id: null,
          resource_id: null,
          action: 'identity.recovery_link.denied',
          resource_type: 'user',
          status: 'denied',
          changes: {
            catalogue_operation_id: 'identity.recovery_link.issue',
            reason_class: 'request_refused',
            http_status: status,
          },
        },
      });
    } catch {
      // A failed audit write never replaces the original refusal.
    }
  }
}
