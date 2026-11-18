import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { requireTenantId } from '../common/require-tenant-id';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { AlumniDirectoryState } from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertAlumniProfileConsentCapability,
  type AlumniProfileConsentCapability,
} from '../common/capabilities/alumni-profile-consent.capabilities';
import {
  ALUMNI_CONSENT_PORTS,
  buildConsentDeps,
  resolveStaffCtx,
  type AlumniConsentDeps,
  type AlumniConsentPorts,
} from './alumni-consent-context.helper';
import { readPurposeGrantStates } from './alumni-purpose-grants.helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from './alumni-directory-state.helper';
import { putFreeText } from './alumni-profile-fields.helper';
import { linkAward, listAwardProjections } from './alumni-award-links.helper';
import { readProfileHistory } from './alumni-profile-history.helper';
import type {
  AlumniProfileConsentAchievementsDto,
  AlumniProfileConsentAwardLinkDto,
  AlumniProfileConsentBiographyDto,
  AlumniProfileConsentTransitionDto,
} from './dto/alumni-profile-consent.dto';

export interface AlumniStaffActor {
  tenantId: string;
  userId: string | null;
  roles: readonly string[] | undefined;
  scope: ActorOrganizationScope | undefined;
}

/** Maps the authenticated request to the staff actor (role-scoped guards). */
export const staffActorFromRequest = (
  req: RoleScopedRequest,
): AlumniStaffActor => ({
  tenantId: requireTenantId(req.user?.tenant_id),
  userId: req.user?.sub ?? req.user?.userId ?? null,
  roles: req.authorizedRoles,
  scope: req.organizationScope,
});

/**
 * BPB-ALUMNI-PROFILE-CONSENT staff operations. Each requires its named
 * capability (deny-by-default until OWNER-GRANT-001) and resolves the alumnus
 * under tenant plus leaf-school scope. Staff can view grant status, history
 * and awards and administer the directory lifecycle, but never create, change
 * or withdraw an alumnus's grants.
 */
@Injectable()
export class AlumniStaffConsentService {
  private readonly deps: AlumniConsentDeps & { encryption: null };

  constructor(
    prisma: PrismaService,
    audit: AuditService,
    @Optional() @Inject(ALUMNI_CONSENT_PORTS) ports?: AlumniConsentPorts,
  ) {
    this.deps = buildConsentDeps(prisma, audit, null, ports);
  }

  private async ctx(
    actor: AlumniStaffActor,
    alumniId: string,
    capability: AlumniProfileConsentCapability,
  ) {
    assertAlumniProfileConsentCapability(actor.roles, capability);
    return resolveStaffCtx(
      this.deps,
      actor.tenantId,
      alumniId,
      actor.userId,
      actor.scope,
    );
  }

  async grantStates(actor: AlumniStaffActor, alumniId: string) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.grant_status.read',
    );
    const [grants, directory] = await Promise.all([
      readPurposeGrantStates(this.deps, ctx),
      readDirectoryStatus(this.deps, ctx),
    ]);
    return { alumni_id: ctx.alumniId, grants, directory };
  }

  async history(actor: AlumniStaffActor, alumniId: string) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.history.read',
    );
    return readProfileHistory(this.deps, ctx);
  }

  async awards(actor: AlumniStaffActor, alumniId: string) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.grant_status.read',
    );
    return listAwardProjections(this.deps, ctx);
  }

  async linkAward(
    actor: AlumniStaffActor,
    alumniId: string,
    dto: AlumniProfileConsentAwardLinkDto,
  ) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.award.link',
    );
    return linkAward(this.deps, ctx, dto);
  }

  async transition(
    actor: AlumniStaffActor,
    alumniId: string,
    to: Extract<AlumniDirectoryState, 'ELIGIBLE' | 'SUSPENDED' | 'CORRECTED'>,
    dto: AlumniProfileConsentTransitionDto,
  ) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.directory.administer',
    );
    return transitionDirectory(this.deps, ctx, to, dto);
  }

  async correctBiography(
    actor: AlumniStaffActor,
    alumniId: string,
    dto: AlumniProfileConsentBiographyDto,
  ) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.free_text.correct',
    );
    return putFreeText(this.deps, ctx, 'BIO', { ...dto, body: dto.text });
  }

  async correctAchievements(
    actor: AlumniStaffActor,
    alumniId: string,
    dto: AlumniProfileConsentAchievementsDto,
  ) {
    const ctx = await this.ctx(
      actor,
      alumniId,
      'alumni.profile_consent.free_text.correct',
    );
    return putFreeText(this.deps, ctx, 'ACHIEVEMENTS', {
      ...dto,
      body: dto.entries,
    });
  }
}
