import { Inject, Injectable, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { EncryptionService } from '../common/encryption.service';
import { assertAlumniSubjectSurfaceEnabled } from '../common/capabilities/alumni-profile-consent.capabilities';
import type {
  AlumniContactKind,
  AlumniDisclosableField,
  AlumniPurpose,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  ALUMNI_CONSENT_PORTS,
  buildConsentDeps,
  grantWindow,
  resolveSubjectCtx,
  type AlumniConsentDeps,
  type AlumniConsentPorts,
} from './alumni-consent-context.helper';
import {
  putPurposeGrant,
  readPurposeGrantStates,
  revokePurposeGrant,
} from './alumni-purpose-grants.helper';
import {
  putFieldVisibility,
  revokeFieldVisibility,
} from './alumni-field-visibility.helper';
import {
  readDirectoryStatus,
  transitionDirectory,
} from './alumni-directory-state.helper';
import {
  listOwnContactPoints,
  putContactPoint,
} from './alumni-contact-points.helper';
import { putExternalLink, putFreeText } from './alumni-profile-fields.helper';
import { listAwardProjections } from './alumni-award-links.helper';
import type {
  AlumniProfileConsentAchievementsDto,
  AlumniProfileConsentBiographyDto,
  AlumniProfileConsentContactDto,
  AlumniProfileConsentExternalLinkDto,
  AlumniProfileConsentGrantDto,
  AlumniProfileConsentPublishDto,
  AlumniProfileConsentRevokeDto,
  AlumniProfileConsentTransitionDto,
  AlumniProfileConsentVisibilityDto,
  AlumniProfileConsentVisibilityRevokeDto,
} from './dto/alumni-profile-consent.dto';

/**
 * BPB-ALUMNI-PROFILE-CONSENT subject operations (/alumni/me/*). Each call
 * first proves the caller is the adult alumnus (subject authority). No
 * alumni-login adapter is configured in this build, so every call answers the
 * same not-found as a non-existent alumnus until one is (LB-08, later profile).
 * The subject surface switch in the capability file is closed as well, so the
 * gate answers before any domain read.
 */
@Injectable()
export class AlumniSelfConsentService {
  private readonly deps: AlumniConsentDeps & { encryption: EncryptionService };

  constructor(
    prisma: PrismaService,
    audit: AuditService,
    encryption: EncryptionService,
    @Optional() @Inject(ALUMNI_CONSENT_PORTS) ports?: AlumniConsentPorts,
  ) {
    this.deps = buildConsentDeps(prisma, audit, encryption, ports);
  }

  private subject(tenantId: string, userId: string | null) {
    assertAlumniSubjectSurfaceEnabled();
    return resolveSubjectCtx(this.deps, tenantId, userId);
  }

  async ownProfile(tenantId: string, userId: string | null) {
    const ctx = await this.subject(tenantId, userId);
    const [grants, directory, contacts, awards] = await Promise.all([
      readPurposeGrantStates(this.deps, ctx),
      readDirectoryStatus(this.deps, ctx),
      listOwnContactPoints(this.deps, ctx),
      listAwardProjections(this.deps, ctx),
    ]);
    return { alumni_id: ctx.alumniId, grants, directory, contacts, awards };
  }

  async putGrant(
    tenantId: string,
    userId: string | null,
    purpose: AlumniPurpose,
    dto: AlumniProfileConsentGrantDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putPurposeGrant(this.deps, ctx, purpose, {
      ...dto,
      ...grantWindow(dto),
    });
  }

  async revokeGrant(
    tenantId: string,
    userId: string | null,
    purpose: AlumniPurpose,
    dto: AlumniProfileConsentRevokeDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return revokePurposeGrant(this.deps, ctx, purpose, dto);
  }

  async putVisibility(
    tenantId: string,
    userId: string | null,
    field: AlumniDisclosableField,
    dto: AlumniProfileConsentVisibilityDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putFieldVisibility(this.deps, ctx, field, {
      ...dto,
      ...grantWindow(dto),
    });
  }

  async revokeVisibility(
    tenantId: string,
    userId: string | null,
    field: AlumniDisclosableField,
    dto: AlumniProfileConsentVisibilityRevokeDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return revokeFieldVisibility(this.deps, ctx, field, dto);
  }

  async publish(
    tenantId: string,
    userId: string | null,
    dto: AlumniProfileConsentPublishDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return transitionDirectory(this.deps, ctx, 'PUBLISHED', {
      intent_id: dto.intent_id,
      expected_version: dto.expected_version,
      expected_grant_version: dto.expected_grant_version,
      grant: { audience: dto.audience, ...grantWindow(dto) },
    });
  }

  async withdraw(
    tenantId: string,
    userId: string | null,
    dto: AlumniProfileConsentTransitionDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return transitionDirectory(this.deps, ctx, 'WITHDRAWN', dto);
  }

  async putContact(
    tenantId: string,
    userId: string | null,
    kind: AlumniContactKind,
    dto: AlumniProfileConsentContactDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putContactPoint(this.deps, ctx, kind, dto);
  }

  async putBiography(
    tenantId: string,
    userId: string | null,
    dto: AlumniProfileConsentBiographyDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putFreeText(this.deps, ctx, 'BIO', { ...dto, body: dto.text });
  }

  async putAchievements(
    tenantId: string,
    userId: string | null,
    dto: AlumniProfileConsentAchievementsDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putFreeText(this.deps, ctx, 'ACHIEVEMENTS', {
      ...dto,
      body: dto.entries,
    });
  }

  async putExternalLink(
    tenantId: string,
    userId: string | null,
    dto: AlumniProfileConsentExternalLinkDto,
  ) {
    const ctx = await this.subject(tenantId, userId);
    return putExternalLink(this.deps, ctx, dto);
  }
}
