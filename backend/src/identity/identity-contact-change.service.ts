import {
  ForbiddenException,
  Inject,
  Injectable,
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
import { assertRequestRequirementAdmitted } from './identity-route-admission.helper';
import {
  CONTACT_CHANGE_PORTS,
  type ContactChangePorts,
} from './identity-contact-change.ports';
import {
  startContactChange,
  type ContactChangeContext,
  type ContactChangeDeps,
} from './identity-contact-change-start.helper';
import {
  proveNewChannel,
  proveOldChannel,
} from './identity-contact-change-proof.helper';
import {
  confirmOperatorEvidence,
  recordOperatorEvidence,
  type OperatorContext,
} from './identity-contact-change-operator.helper';
import {
  cancelOwnContactChange,
  currentOwnContactChange,
} from './identity-contact-change-state.helper';
import type {
  IdentityContactChangeCurrentDto,
  IdentityContactChangeOperatorEvidenceDto,
  IdentityContactChangeProveNewDto,
  IdentityContactChangeProveOldDto,
  IdentityContactChangeStartDto,
  IdentityContactChangeViewDto,
} from './dto/identity-account.dto';

/**
 * US-21.4 / FR-014 / FR-027: change one login or notice contact only after
 * proof of old and new authority, a fresh re-authentication (route guard),
 * an old-channel notice without the new value, and revocation of every other
 * session.
 *
 * Every method calls the release gate FIRST. BP-ACCOUNT-CONTACT-001 is not
 * admitted by any signed profile and its pilot cells 005/006 are PENDING, so
 * in FIRST_SCHOOL_PORTAL_V1 every method throws RELEASE.OPERATION.DISABLED
 * before any read (FR-027: contact change there is revoke-and-reinvite,
 * OWNER-IDENTITY-001). The gate call stays even though the route guard also
 * calls it, so a new caller of this service can never bypass it.
 *
 * Scope: the record is the caller's own account record, so every own-change
 * query carries tenant_id AND principal_id = verified session subject; the
 * actor, tenant and principal are never read from a body.
 */
@Injectable()
export class IdentityContactChangeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONTACT_CHANGE_PORTS) private readonly ports: ContactChangePorts,
    @Optional()
    @Inject(RELEASE_ADMISSION_SET)
    private readonly release: ReleaseAdmissionSet = EMPTY_RELEASE_ADMISSION,
  ) {}

  start(
    req: RoleScopedRequest,
    body: IdentityContactChangeStartDto,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    return startContactChange(this.deps(), this.own(req), body);
  }

  async current(
    req: RoleScopedRequest,
  ): Promise<IdentityContactChangeCurrentDto> {
    this.assertAdmitted(req);
    const ctx = this.own(req);
    return { item: await currentOwnContactChange(this.prisma, ctx, ctx.now) };
  }

  proveOld(
    req: RoleScopedRequest,
    id: string,
    body: IdentityContactChangeProveOldDto,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    return proveOldChannel(this.deps(), this.own(req), id, body);
  }

  proveNew(
    req: RoleScopedRequest,
    id: string,
    body: IdentityContactChangeProveNewDto,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    return proveNewChannel(this.deps(), this.own(req), id, body);
  }

  cancel(
    req: RoleScopedRequest,
    id: string,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    const ctx = this.own(req);
    return cancelOwnContactChange(this.prisma, ctx, id, ctx.now);
  }

  recordOperatorEvidence(
    req: RoleScopedRequest,
    id: string,
    body: IdentityContactChangeOperatorEvidenceDto,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    return recordOperatorEvidence(this.deps(), this.operator(req), id, body);
  }

  confirmOperatorEvidence(
    req: RoleScopedRequest,
    id: string,
  ): Promise<IdentityContactChangeViewDto> {
    this.assertAdmitted(req);
    return confirmOperatorEvidence(this.deps(), this.operator(req), id);
  }

  private deps(): ContactChangeDeps {
    return { prisma: this.prisma, ports: this.ports };
  }
  /** INV-AUTHZ-190: the single runtime admission term, then the cells. */
  private assertAdmitted(req: RoleScopedRequest): void {
    assertRequestRequirementAdmitted(
      'BP-ACCOUNT-CONTACT-001',
      this.release,
      req,
    );
  }

  private own(req: RoleScopedRequest): ContactChangeContext {
    return {
      tenantId: requireTenantId(req.user?.tenant_id),
      principalId: this.actor(req),
      sessionId: req.user?.sessionId ?? null,
      now: new Date(),
    };
  }

  private operator(req: RoleScopedRequest): OperatorContext {
    return {
      tenantId: requireTenantId(req.user?.tenant_id),
      operatorId: this.actor(req),
      now: new Date(),
    };
  }

  private actor(req: RoleScopedRequest): string {
    // Never actorSub: an impersonating support session cannot change contact.
    if (req.user?.actorSub || req.user?.impersonationSessionId) {
      throw new ForbiddenException('This action is not permitted.');
    }
    const actor = req.user?.sub ?? null;
    if (!actor) throw new ForbiddenException('This action is not permitted.');
    return actor;
  }
}
