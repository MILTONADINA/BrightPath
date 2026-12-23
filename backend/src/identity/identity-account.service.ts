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
import {
  listContextPage,
  resolveIdentityContextRows,
} from './identity-context-rows.helper';
import { assertIdentityCapability } from '../common/capabilities/identity.capabilities';
import {
  assertRequirementAdmitted,
  operationDisabled,
} from './identity-requirement-gate';
import {
  ACCOUNT_STATUS_EDGES,
  type AccountStatusEdges,
} from './identity-account-status-edges.token';
import {
  assertStatusChangeAdmissible,
  resolveStatusCaller,
} from './identity-account-status-check.helper';
import {
  applyAccountStatusTransition,
  type AccountStatusAnswer,
} from './identity-account-status-transition.helper';
import { ALLOWED_STATUS_EDGES } from './identity-account-status.rules';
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
    @Optional()
    @Inject(ACCOUNT_STATUS_EDGES)
    private readonly statusEdges: AccountStatusEdges = ALLOWED_STATUS_EDGES,
  ) {}

  bind(_req: RoleScopedRequest, _body: IdentityPrincipalBindingDto): never {
    assertRequirementAdmitted(
      'BP-PRINCIPAL-BIND-001',
      this.release.admitted,
      this.release.cellOverrides,
    );
    throw operationDisabled();
  }

  changeContact(
    _req: RoleScopedRequest,
    _body: IdentityContactChangeDto,
  ): never {
    assertRequirementAdmitted(
      'BP-ACCOUNT-CONTACT-001',
      this.release.admitted,
      this.release.cellOverrides,
    );
    throw operationDisabled();
  }

  authorityTransition(
    req: RoleScopedRequest,
    _learnerId: string,
    _body: IdentityAuthorityTransitionDto,
  ): never {
    assertRequirementAdmitted(
      'BP-ACCOUNT-AGE-TRANSITION-001',
      this.release.admitted,
      this.release.cellOverrides,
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
    const caller = resolveStatusCaller(req, this.release, () =>
      this.actor(req),
    );
    await assertStatusChangeAdmissible(
      this.prisma,
      caller,
      principalId,
      body.to_status,
      this.statusEdges,
    );
    // The route publishes no success contract yet, so an allowed edge stays
    // disabled and unwritten here; applyStatusTransition performs it (AC11).
    throw operationDisabled();
  }

  /** The whole effect of one allowed edge. Not routed yet (see above). */
  async applyStatusTransition(
    req: RoleScopedRequest,
    principalId: string,
    body: IdentityAccountStatusTransitionDto,
  ): Promise<AccountStatusAnswer> {
    return applyAccountStatusTransition(
      { prisma: this.prisma, edges: this.statusEdges },
      resolveStatusCaller(req, this.release, () => this.actor(req)),
      principalId,
      body,
    );
  }

  async listContexts(
    req: RoleScopedRequest,
    query: IdentityContextListQueryDto = {},
  ): Promise<IdentityContextListDto> {
    assertRequirementAdmitted(
      'BP-ACCOUNT-MULTITENANT-001',
      this.release.admitted,
      this.release.cellOverrides,
    );
    const tenantId = requireTenantId(req.user?.tenant_id);
    // Label rows AND current role grants (FR-015); refused when incomplete.
    return listContextPage(this.prisma, tenantId, this.actor(req), req, query);
  }

  async selectContext(req: RoleScopedRequest, body: IdentityContextSelectDto) {
    assertRequirementAdmitted(
      'BP-ACCOUNT-MULTITENANT-001',
      this.release.admitted,
      this.release.cellOverrides,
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
