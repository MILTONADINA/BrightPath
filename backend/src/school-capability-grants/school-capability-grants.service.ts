import {
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import type { Request } from 'express';
import { readingTime } from '../approver-grants/approver-nominations-read.helper';
import { requireId } from '../approver-grants/approver-grants-ids.helper';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { canonicalSchoolId } from '../auth/canonical-ids.helper';
import type { PrincipalActor } from '../auth/principal-capabilities.guard';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import { WEB_CEREMONIES_RUNTIME } from '../auth/web-ceremonies/web-ceremonies.token';
import { deriveCredentialChannel } from '../auth/web-credentials/credential-channel';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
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

/** The express request the guards have placed a principal on. */
type SignedInRequest = Request & AuthenticatedRequest;

/**
 * HTTP adapter of the capability grant: who is calling, and what the school
 * sees back. Authority is decided inside the grant transaction (FR-082).
 */
@Injectable()
export class SchoolCapabilityGrantsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(WEB_CEREMONIES_RUNTIME)
    private readonly ceremonies: PurposeElevationRuntime | null = null,
  ) {}

  /**
   * The id this request's step-up is held under, from the one function the
   * step-up route writes it with and RecentReauthGuard reads it with
   * (resolveCeremonyContext): the web session's id, which is not the
   * provider's. Empty for a caller with no browser session, who has no step-up.
   */
  private async stepUpSessionId(req: SignedInRequest): Promise<string> {
    if (!this.ceremonies || deriveCredentialChannel(req) !== 'BFF_SESSION')
      return '';
    const context = await resolveCeremonyContext(this.ceremonies.context, req);
    return context.sessionId;
  }

  /**
   * Identity and second factor from the session, never a role claim. Only the
   * browser session carries a second factor here: RecentReauthGuard admits it
   * with a role-grant step-up of password and code. A Bearer re-auth proof is a
   * password alone, so that channel is refused (FR-086).
   */
  private async actorOf(
    req: SignedInRequest,
  ): Promise<PrincipalActor & { sessionId: string }> {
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
    return {
      tenantId,
      principalId,
      sessionId: await this.stepUpSessionId(req),
      impersonated: Boolean(user.actorSub || user.impersonationSessionId),
      mfaVerified: deriveCredentialChannel(req) === 'BFF_SESSION',
    };
  }

  async grant(
    req: SignedInRequest,
    school: string,
    dto: GrantSchoolCapabilityDto,
  ): Promise<SchoolCapabilityGrantDto> {
    const { sessionId, ...actor } = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
    const grant = await grantCapability(this.prisma, actor, {
      organizationId,
      sessionId,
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
    req: SignedInRequest,
    school: string,
    grantId: string,
    dto: WithdrawSchoolCapabilityDto,
  ): Promise<SchoolCapabilityGrantDto> {
    const { sessionId, ...actor } = await this.actorOf(req);
    const organizationId = requireId(school, canonicalSchoolId);
    const grant = await withdrawCapability(this.prisma, actor, {
      organizationId,
      sessionId,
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
