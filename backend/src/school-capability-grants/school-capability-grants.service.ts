import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { readingTime } from '../approver-grants/approver-nominations-read.helper';
import { requireId } from '../approver-grants/approver-grants-ids.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { findRecentSessionReauthProof } from '../auth/session-reauth-proof.helper';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import { PrismaService } from '../prisma/prisma.service';
import type {
  GrantSchoolCapabilityDto,
  SchoolCapabilityGrantDto,
  WithdrawSchoolCapabilityDto,
} from './dto/school-capability-grants.dto';
import {
  grantCapability,
  withdrawCapability,
} from './school-capability-grants.lifecycle.helper';

/**
 * HTTP adapter of the capability grant: who is calling, and what the school
 * sees back. Authority is decided inside the grant transaction (FR-082).
 */
@Injectable()
export class SchoolCapabilityGrantsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Identity and second factor from the session, never a role claim. A browser
   * session reaches these writes only through the role-grant elevation that
   * RecentReauthGuard requires; the session reauth proof is the other channel's.
   */
  private async actorOf(req: AuthenticatedRequest): Promise<PrincipalActor> {
    const user = req.user;
    const tenantId = user?.tenant_id;
    const principalId = user?.sub;
    if (!tenantId || !principalId) {
      new Logger('SchoolCapabilityGrants').warn(
        'capability grant denied: no principal',
      );
      throw new ForbiddenException({
        code: 'CAPABILITY_GRANT_ISSUER_REQUIRED',
      });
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

  async grant(
    req: AuthenticatedRequest,
    school: string,
    dto: GrantSchoolCapabilityDto,
  ): Promise<SchoolCapabilityGrantDto> {
    const actor = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
    const grant = await grantCapability(this.prisma, actor, {
      organizationId,
      capability: dto.capability,
      personId: dto.person_id,
      intentId: dto.intent_id,
      effectiveFrom: dto.effective_from
        ? new Date(dto.effective_from)
        : undefined,
      effectiveTo: new Date(dto.effective_to),
      reason: dto.reason,
    });
    return this.present(actor.tenantId, organizationId, grant.id);
  }

  async withdraw(
    req: AuthenticatedRequest,
    school: string,
    grantId: string,
    dto: WithdrawSchoolCapabilityDto,
  ): Promise<SchoolCapabilityGrantDto> {
    const actor = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
    const grant = await withdrawCapability(this.prisma, actor, {
      organizationId,
      grantId,
      intentId: dto.intent_id,
      reason: dto.reason,
    });
    return this.present(actor.tenantId, organizationId, grant.id);
  }

  /** The stored grant with its withdrawal, at the database time. */
  private async present(
    tenantId: string,
    organizationId: string,
    grantId: string,
  ): Promise<SchoolCapabilityGrantDto> {
    const at = await readingTime(this.prisma);
    const row = await this.prisma.access_grants.findFirstOrThrow({
      where: {
        id: grantId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
    });
    const ended = await this.prisma.access_grant_revocations.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        grant_id: grantId,
      },
      select: { revoked_at: true, reason: true },
    });
    return {
      id: row.id,
      capability: row.operations[0],
      person_id: row.principal_id,
      granted_by: row.granted_by,
      effective_from: row.effective_from,
      effective_to: row.effective_to,
      mfa_condition: row.mfa_condition,
      state:
        ended || row.status !== 'ACTIVE'
          ? 'WITHDRAWN'
          : row.effective_to && row.effective_to <= at
            ? 'ENDED'
            : row.effective_from > at
              ? 'SCHEDULED'
              : 'ACTIVE',
      withdrawn_at: ended?.revoked_at ?? null,
      withdrawal_reason: ended?.reason ?? null,
    };
  }
}
