import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
} from './cohort-profiles-schema';
import { writeControlAudit } from './control-plane-audit.helper';
import {
  findUnsupportedClaims,
  projectClaims,
  type ProfileCellRow,
  type ProfileClaimCell,
} from './profile-claims.helper';
import {
  cellVersionInForce,
  isVersionPending,
} from './profile-cell-versions.helper';
import { releaseEnvironment } from './release-environment';
import type { CohortProfilesCheckClaimsDto } from './dto/cohort-profiles-claims.dto';

/** Upper bound on cells read for one profile version (bounded read). */
export const PROFILE_CELL_READ_LIMIT = 500;

const CELL_SELECT = {
  dimension: true,
  subject: true,
  label: true,
  status: true,
  evidence_ref: true,
} as const;

export interface ProfileClaimsView {
  profile: { profile_key: string; version: number } | null;
  cells: ProfileClaimCell[];
}

/**
 * Reach-claims projection and public-text check (FR-001, FR-007, FR-009). The
 * tenant read resolves the caller tenant's cohort from the verified token
 * (never a caller-selected cohort) and the ACTIVE manifest of this runtime
 * environment; with no active manifest every cell is UNAVAILABLE.
 */
@Injectable()
export class ProfileClaimsService {
  constructor(private readonly prisma: PrismaService) {}

  claimsForTenant(tenantId: string): Promise<ProfileClaimsView> {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const member = await this.prisma.cohort_members.findFirst({
          where: { tenant_id: tenantId, status: 'ACTIVE' },
          select: { cohort_key: true },
          orderBy: { created_at: 'desc' },
        });
        if (!member) return { profile: null, cells: projectClaims([]) };
        const manifest = await this.prisma.release_manifests.findFirst({
          where: {
            cohort_key: member.cohort_key,
            environment: releaseEnvironment(),
            state: 'ACTIVE',
          },
          select: { profile_key: true, profile_version: true },
          orderBy: { sequence: 'desc' },
        });
        if (!manifest) return { profile: null, cells: projectClaims([]) };
        const pending = await isVersionPending(
          this.prisma,
          manifest.profile_key,
          manifest.profile_version,
          new Date(),
        );
        const rows = pending
          ? []
          : await this.cells(manifest.profile_key, manifest.profile_version);
        return {
          profile: {
            profile_key: manifest.profile_key,
            version: manifest.profile_version,
          },
          cells: projectClaims(rows),
        };
      },
    );
  }

  checkClaims(actorId: string, dto: CohortProfilesCheckClaimsDto) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const version = await cellVersionInForce(
          this.prisma,
          dto.profile_key,
          new Date(),
        );
        const rows =
          version === null ? [] : await this.cells(dto.profile_key, version);
        const unsupported = findUnsupportedClaims(
          dto.blocks.map((b) => b.text),
          rows,
        );
        if (unsupported.length === 0) {
          return { checked_blocks: dto.blocks.length, unsupported };
        }
        await writeControlAudit(this.prisma, {
          action: 'profile.claims.check_failed',
          resource_type: 'profile_claims',
          resource_id: null,
          outcome_code: ErrorCode.PROFILE_CLAIM_UNSUPPORTED,
          actor_id: actorId,
          details: { unsupported_count: unsupported.length },
        });
        throw new DomainException(
          ErrorCode.PROFILE_CLAIM_UNSUPPORTED,
          'The text names claims that no evidenced profile cell supports.',
          { unsupported },
        );
      },
    );
  }

  private cells(
    profileKey: string,
    version: number,
  ): Promise<ProfileCellRow[]> {
    return this.prisma.profile_cells.findMany({
      where: { profile_key: profileKey, profile_version: version },
      select: CELL_SELECT,
      orderBy: [{ dimension: 'asc' }, { subject: 'asc' }],
      take: PROFILE_CELL_READ_LIMIT,
    });
  }
}
