import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import { requireId } from './approver-grants-ids.helper';
import { ApproverGrantsService } from './approver-grants.service';
import {
  assertNominationReader,
  nominationPage,
  presentNominations,
  readingTime,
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

  /** Identity and step-up freshness from the session; never a role claim. A
   * browser session steps up by purpose elevation, which RecentReauthGuard
   * requires on both write routes (as on the role-grant routes, which rest on
   * that guard alone). The session reauth proof is the other channel's.
   */
  private async actorOf(req: AuthenticatedRequest): Promise<PrincipalActor> {
    const user = req.user;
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
      mfaVerified:
        deriveCredentialChannel(req) === 'BFF_SESSION' || proof !== null,
    };
  }

  async list(
    req: AuthenticatedRequest,
    school: string,
    query: ApproverNominationsQueryDto,
  ) {
    const actor = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
    const at = await assertNominationReader(this.prisma, actor, organizationId);
    const scope = { tenantId: actor.tenantId, organizationId };
    return nominationPage(this.prisma, scope, query, at);
  }

  async name(req: AuthenticatedRequest, school: string, dto: NameApproverDto) {
    const actor = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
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
    req: AuthenticatedRequest,
    school: string,
    grantId: string,
    dto: WithdrawApproverDto,
  ) {
    const actor = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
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
    const at = await readingTime(this.prisma);
    const scope = { tenantId: actor.tenantId, organizationId };
    return (await presentNominations(this.prisma, scope, [grant], at))[0];
  }
}
