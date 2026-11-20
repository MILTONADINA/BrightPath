import { listRoleGrants } from './role-grant-list-helper';
import { listRoleGrantCandidates } from './role-grant-candidates-helper';
import { RoleGrantCandidatesQueryDto, RoleGrantCandidatesResponseDto } from './dto/role-grant-candidates.dto';
import { RoleGrantListQueryDto, RoleGrantListResponseDto } from './dto/role-grant-list.dto';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import type { AuthenticatedRequest } from '../authenticated-request.interface';
import { issueRoleGrant, type RoleGrantRoot } from './role-grant-issue.helper';
import { revokeRoleGrant } from './role-grant-revoke.helper';
import { revokePlatformGrant, type PlatformGrantRoot } from './platform-grant-revoke.helper';
import { issuePlatformGrant, type PlatformGrantActor } from './platform-grant-issue.helper';
import { requireRequestSnapshot } from '../request-authorization-snapshot.helper';
import type { RoleGrantActor } from './role-grant-rules.helper';
import type {
  PlatformGrantIssueDto,
  RoleGrantIssueDto,
  RoleGrantRevokeDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

/**
 * BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001 (OWNER-GRANT-001). Tenant and actor
 * come only from the verified session; authority comes only from the grant
 * store via the closed role catalogue.
 */
@Injectable()
export class RoleGrantsService {
  constructor(private readonly prisma: PrismaService) {}

  list(actor: RoleGrantActor, query: RoleGrantListQueryDto): Promise<RoleGrantListResponseDto> {
    return listRoleGrants(this.prisma, actor, query);
  }

  candidates(actor: RoleGrantActor, query: RoleGrantCandidatesQueryDto): Promise<RoleGrantCandidatesResponseDto> {
    return listRoleGrantCandidates(this.prisma, actor, query);
  }

  private root(): RoleGrantRoot {
    return this.prisma as unknown as RoleGrantRoot;
  }

  issue(actor: RoleGrantActor, dto: RoleGrantIssueDto): Promise<RoleGrantViewDto> {
    return issueRoleGrant(this.root(), actor, dto);
  }

  revoke(
    actor: RoleGrantActor,
    grantId: string,
    dto: RoleGrantRevokeDto,
  ): Promise<RoleGrantViewDto> {
    return revokeRoleGrant(this.root(), actor, grantId, dto);
  }

  issuePlatform(actor: PlatformGrantActor, dto: PlatformGrantIssueDto): Promise<RoleGrantViewDto> {
    return issuePlatformGrant(this.prisma as unknown as PlatformGrantRoot, actor, dto);
  }

  revokePlatform(
    actor: PlatformGrantActor,
    grantId: string,
    dto: RoleGrantRevokeDto,
  ): Promise<RoleGrantViewDto> {
    return revokePlatformGrant(this.prisma as unknown as PlatformGrantRoot, actor, grantId, dto);
  }
}

/** The verified session as the grant rules see it; no role is read. */
export function roleGrantActorOf(req: AuthenticatedRequest): RoleGrantActor {
  const tenantId = req.user?.tenant_id;
  const principalId = req.user?.sub;
  if (!tenantId || !principalId) {
    throw new ForbiddenException({ code: ErrorCode.ACCESS_AUTHORITY_DENIED });
  }
  return {
    tenantId,
    principalId,
    impersonated: Boolean(req.user?.actorSub || req.user?.impersonationSessionId),
  };
}

/**
 * The verified session on a PLATFORM route: a platform operator need not
 * belong to a tenant, so no tenant is required here (grant-rewire review F5).
 * `aal2` comes from the request's one authorization snapshot (provider-owned
 * elevation of the CURRENT session); a missing snapshot is not aal2.
 */
export function platformGrantActorOf(req: AuthenticatedRequest): PlatformGrantActor {
  const principalId = req.user?.sub;
  if (!principalId) {
    throw new ForbiddenException({ code: ErrorCode.ACCESS_AUTHORITY_DENIED });
  }
  let aal2 = false;
  try {
    const snapshot = requireRequestSnapshot(req);
    aal2 = snapshot.subjectId === principalId && snapshot.mfa.sessionProven === true;
  } catch {
    aal2 = false;
  }
  return {
    principalId,
    impersonated: Boolean(req.user?.actorSub || req.user?.impersonationSessionId),
    aal2,
  };
}
