import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ErrorCode } from '../../common/errors/error-codes';
import type { AuthenticatedRequest } from '../authenticated-request.interface';
import { issueRoleGrant, type RoleGrantRoot } from './role-grant-issue.helper';
import { revokeRoleGrant } from './role-grant-revoke.helper';
import { revokePlatformGrant, type PlatformGrantRoot } from './platform-grant-revoke.helper';
import type { RoleGrantActor } from './role-grant-rules.helper';
import type {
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

  revokePlatform(
    actor: RoleGrantActor,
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
