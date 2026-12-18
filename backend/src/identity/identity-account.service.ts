import {
  ForbiddenException,
  Injectable,
  Inject,
  Optional,
} from '@nestjs/common';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  listContextPage,
  resolveIdentityContextRows,
} from './identity-context-rows.helper';
import { assertIdentityCapability } from '../common/capabilities/identity.capabilities';
import { operationDisabled } from './identity-requirement-gate';
import { assertRequestRequirementAdmitted } from './identity-route-admission.helper';
import {
  isAllowedStatusEdge,
  isSelfReactivationForbidden,
  parseAccountStatus,
} from './identity-account-status.rules';
import { selectBoundContext } from './identity-context-selection.helper';
import type {
  IdentityAccountStatusTransitionDto,
  IdentityAuthorityTransitionDto,
  IdentityContactChangeDto,
  IdentityContextListDto,
  IdentityContextListQueryDto,
  IdentityContextSelectDto,
  IdentityPrincipalBindingDto,
} from './dto/identity-account.dto';

/**
 * Feature 21 account-level operations. Each method calls the release gate
 * first. Where the spec leaves the behaviour to an OPEN decision, the method
 * refuses after the gate instead of inventing the behaviour:
 * - bind: DECISION::BP-PRINCIPAL-BIND-001 (ceremony approval);
 * - contact change: FR-027 requires the path absent or server-denied in
 *   FIRST_SCHOOL_PORTAL_V1 (revoke-and-reinvite instead). The routed
 *   ceremony is IdentityContactChangeService (same gate, called first);
 *   changeContact here has no route and stays a denying entry point;
 * - authority transition: DECISION::BP-ACCOUNT-AGE-TRANSITION-001 (LB-08);
 * - status: DECISION::BP-ACCOUNT-STATUS-001 (the edge table is empty).
 * The records these will write (identity_principals, identity_provider_
 * bindings, identity_account_status_events, identity_authority_transitions)
 * exist empty; no success path writes them until the decision is made.
 */
@Injectable()
export class IdentityAccountService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  bind(req: RoleScopedRequest, _body: IdentityPrincipalBindingDto): never {
    assertRequestRequirementAdmitted(
      'BP-PRINCIPAL-BIND-001',
      this.release,
      req,
    );
    throw operationDisabled();
  }

  changeContact(
    req: RoleScopedRequest,
    _body: IdentityContactChangeDto,
  ): never {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-CONTACT-001',
      this.release,
      req,
    );
    throw operationDisabled();
  }

  authorityTransition(
    req: RoleScopedRequest,
    _learnerId: string,
    _body: IdentityAuthorityTransitionDto,
  ): never {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-AGE-TRANSITION-001',
      this.release,
      req,
    );
    assertIdentityCapability(
      req.authorizedRoles ?? [],
      'identity.authority.transition',
    );
    throw operationDisabled();
  }

  async transitionStatus(
    req: RoleScopedRequest,
    principalId: string,
    body: IdentityAccountStatusTransitionDto,
  ): Promise<never> {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-STATUS-001',
      this.release,
      req,
    );
    assertIdentityCapability(
      req.authorizedRoles ?? [],
      'account.status.transition',
    );
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actor = this.actor(req);
    const profile = await this.prisma.profiles.findFirst({
      where: { id: principalId, tenant_id: tenantId },
      select: { id: true, status: true },
    });
    if (!profile) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Account not found.',
      );
    }
    const from = parseAccountStatus(profile.status);
    if (
      !from ||
      isSelfReactivationForbidden(
        actor === principalId,
        from,
        body.to_status,
      ) ||
      !isAllowedStatusEdge(from, body.to_status)
    ) {
      throw new DomainException(
        ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN,
        'This status change is not allowed.',
      );
    }
    // Unreachable while ALLOWED_STATUS_EDGES is empty; the write, session fence,
    // notice and audit land with DECISION::BP-ACCOUNT-STATUS-001.
    throw operationDisabled();
  }

  async listContexts(
    req: RoleScopedRequest,
    query: IdentityContextListQueryDto = {},
  ): Promise<IdentityContextListDto> {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-MULTITENANT-001',
      this.release,
      req,
    );
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Label rows AND current role grants (FR-015); refused when incomplete.
    return listContextPage(this.prisma, tenantId, this.actor(req), req, query);
  }

  async selectContext(req: RoleScopedRequest, body: IdentityContextSelectDto) {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-MULTITENANT-001',
      this.release,
      req,
    );
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Fresh rows for THIS request: a membership removed after listing is denied.
    const rows = await resolveIdentityContextRows(
      this.prisma,
      tenantId,
      this.actor(req),
      req,
    );
    // Session id from the verified token only (never body or header).
    return selectBoundContext(
      { prisma: this.prisma },
      {
        tenantId,
        principalId: this.actor(req),
        sessionId: req.user?.sessionId ?? null,
        now: new Date(),
      },
      rows,
      body,
    );
  }

  private actor(req: RoleScopedRequest): string {
    const actor = req.user?.sub ?? req.user?.userId ?? null;
    if (!actor) throw new ForbiddenException('This action is not permitted.');
    return actor;
  }
}
