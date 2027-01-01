import { Inject, Injectable, Optional } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { assertAlumniSubjectSurfaceEnabled } from '../common/capabilities/alumni-profile-consent.capabilities';
import { EncryptionService } from '../common/encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALUMNI_CONSENT_PORTS,
  buildConsentDeps,
  resolveSubjectCtx,
  type AlumniConsentDeps,
  type AlumniConsentPorts,
} from './alumni-consent-context.helper';
import { loadLatestFieldGrants } from './alumni-field-visibility.helper';
import { grantView, type GrantRow } from './alumni-grant-versioning.helper';

/**
 * FR-007 (J181): the alumnus reads the latest version of each of their own
 * field visibility grants, which a later change or withdrawal must name.
 */
@Injectable()
export class AlumniSelfVisibilityService {
  private readonly deps: AlumniConsentDeps;

  constructor(
    prisma: PrismaService,
    audit: AuditService,
    encryption: EncryptionService,
    @Optional() @Inject(ALUMNI_CONSENT_PORTS) ports?: AlumniConsentPorts,
  ) {
    this.deps = buildConsentDeps(prisma, audit, encryption, ports);
  }

  async ownVisibility(tenantId: string, userId: string | null) {
    assertAlumniSubjectSurfaceEnabled();
    const ctx = await resolveSubjectCtx(this.deps, tenantId, userId);
    const grants = await loadLatestFieldGrants(
      this.deps,
      ctx.tenantId,
      [ctx.organizationId],
      [ctx.alumniId],
    );
    const at = this.deps.now();
    return {
      data: (grants.get(ctx.alumniId) ?? []).map((grant) => ({
        field: grant.field,
        purpose: grant.purpose,
        ...grantView(grant as unknown as GrantRow, at),
        // The audience is part of the grant's key, also once it is withdrawn.
        audience: grant.audience,
      })),
    };
  }
}
