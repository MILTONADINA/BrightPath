import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { PrismaService } from '../prisma/prisma.service';
import { databaseNow } from './approver-grants-clock.helper';
import { ApproverGrantsService } from './approver-grants.service';
import {
  assertNominationReader,
  nominationPage,
  presentNominations,
} from './approver-nominations-read.helper';
import type {
  ApproverNominationsQueryDto,
  NameApproverDto,
  WithdrawApproverDto,
} from './dto/approver-nominations.dto';

type Grant = Awaited<ReturnType<ApproverGrantsService['issue']>>;

/** HTTP adapter over the nomination lifecycle: who is calling, and what the
 * school sees back. Authority itself is decided in the lifecycle (FR-020).
 */
@Injectable()
export class ApproverNominationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: ApproverGrantsService,
  ) {}

  /** Identity and step-up freshness from the session; never a role claim. */
  private async actorOf(
    user: AuthenticatedRequest['user'],
  ): Promise<PrincipalActor> {
    const tenantId = user?.tenant_id;
    const principalId = user?.sub;
    if (!tenantId || !principalId) {
      new Logger('ApproverGrants').warn('nomination denied: no principal');
      throw new ForbiddenException({ code: 'APPROVER_ISSUER_REQUIRED' });
    }
    const proof = user.sessionId
      ? await findRecentSessionReauthProof(this.prisma, {
          tenantId,
          userId: principalId,
          sessionId: user.sessionId,
        })
      : null;
    return {
      tenantId,
      principalId,
      impersonated: Boolean(user.actorSub || user.impersonationSessionId),
      mfaVerified: proof !== null,
    };
  }

  async list(
    user: AuthenticatedRequest['user'],
    organizationId: string,
    query: ApproverNominationsQueryDto,
  ) {
    const actor = await this.actorOf(user);
    const at = await assertNominationReader(this.prisma, actor, organizationId);
    const scope = { tenantId: actor.tenantId, organizationId };
    return nominationPage(this.prisma, scope, query, at);
  }

  async name(
    user: AuthenticatedRequest['user'],
    organizationId: string,
    dto: NameApproverDto,
  ) {
    const actor = await this.actorOf(user);
    const grant = await this.grants.issue(actor, {
      organizationId,
      family: dto.family,
      personId: dto.person_id,
      intentId: dto.intent_id,
      effectiveFrom: dto.effective_from
        ? new Date(dto.effective_from)
        : undefined,
      effectiveTo: new Date(dto.effective_to),
      reason: dto.reason,
      supersedesGrantId: dto.supersedes_id,
    });
    return this.present(actor, organizationId, grant);
  }

  async withdraw(
    user: AuthenticatedRequest['user'],
    organizationId: string,
    grantId: string,
    dto: WithdrawApproverDto,
  ) {
    const actor = await this.actorOf(user);
    const grant = await this.grants.revoke(actor, {
      organizationId,
      family: dto.family,
      grantId,
      intentId: dto.intent_id,
      reason: dto.reason,
    });
    return this.present(actor, organizationId, grant);
  }

  private async present(
    actor: PrincipalActor,
    organizationId: string,
    grant: Grant,
  ) {
    const at = (await databaseNow(this.prisma)) ?? grant.effective_from;
    const scope = { tenantId: actor.tenantId, organizationId };
    return (await presentNominations(this.prisma, scope, [grant], at))[0];
  }
}
