import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { mergeJsonbColumn } from '../common/jsonb-merge.util';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  OrganizationMetricsService,
  SchoolBasic,
} from './organization-metrics.service';
import { renameSchoolVersioned } from './organization-school-name.helper';
import {
  moveSchoolLeaf,
  type SchoolMoveResult,
} from './organization-school-move.helper';
import { DomainException, ErrorCode } from '../common/errors';

// `name` is not an in-place column: a rename appends a versioned row (FR-016).
const ALLOWED_COLUMNS = [
  'type',
  'code',
  'address',
  'city',
  'postal_code',
  'phone',
  'email',
  'website',
  'principal_name',
  'established_year',
  'is_active',
] as const;

/**
 * Writes for a single "school" (an `organizations` row). Split out of
 * OrganizationMetricsService to keep that file under the 200-line god-file
 * limit. Tenant scope is always enforced before the write — a school owned by
 * another tenant is treated as not found (null) — then the literal target id
 * is checked against the SAME route-authorizing role rows. Branding (logo_url,
 * motto) lives in the org `settings` JSON, not as columns.
 */
@Injectable()
export class OrganizationSchoolWriteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: OrganizationMetricsService,
  ) {}

  async updateSchoolBasic(
    tenantId: string,
    schoolId: string,
    patch: Record<string, unknown>,
    actorScope: ActorOrganizationScope | undefined,
  ): Promise<SchoolBasic | null> {
    if (!actorScope) {
      throw new ForbiddenException('School authorization scope is required');
    }
    const org = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) {
      return null;
    }
    assertScopeCoversOrganization(actorScope, schoolId, 'that school');

    const {
      logo_url,
      motto,
      preferences,
      base_version,
      intent_id,
      ...columns
    } = patch;
    const data: Record<string, unknown> = {};
    for (const key of ALLOWED_COLUMNS) {
      if (columns[key] !== undefined) data[key] = columns[key];
    }

    if (columns.name !== undefined) {
      if (
        typeof base_version !== 'number' ||
        !Number.isInteger(base_version) ||
        typeof intent_id !== 'string'
      ) {
        throw new DomainException(
          ErrorCode.SCHOOL_NAME_BASE_VERSION_REQUIRED,
          'Renaming a school requires base_version and intent_id',
        );
      }
      const renamed = await renameSchoolVersioned(this.prisma, {
        tenantId,
        organizationId: schoolId,
        baseVersion: base_version,
        displayName: String(columns.name),
        intentId: intent_id,
        actorId: null,
      });
      if (!renamed) return null;
    }

    // Branding lives in the `settings` jsonb. Merge ONLY the changed sub-keys
    // atomically (jsonb `||` / jsonb_set) so a concurrent writer touching a
    // different sub-key (e.g. suspension) is not clobbered. `preferences` is a
    // nested shallow-merge so a partial patch keeps untouched nested keys.
    const settingsPatch: Record<string, unknown> = {};
    if (logo_url !== undefined) settingsPatch.logo_url = logo_url;
    if (motto !== undefined) settingsPatch.motto = motto;
    if (preferences !== undefined) settingsPatch.preferences = preferences;
    if (Object.keys(settingsPatch).length > 0) {
      await mergeJsonbColumn(this.prisma, {
        table: 'organizations',
        column: 'settings',
        id: schoolId,
        tenantId,
        patch: settingsPatch,
        deepMergeKeys: ['preferences'],
      });
    }

    if (Object.keys(data).length > 0) {
      data.updated_at = new Date();
      await this.prisma.organizations.update({
        where: { id: schoolId, tenant_id: tenantId },
        data,
      });
    }

    return this.metrics.getSchoolBasic(tenantId, schoolId, actorScope);
  }

  /**
   * Suspend or reactivate a school in the caller's tenant. `active` maps to the
   * `is_active` column; suspension audit metadata is merged into `settings`.
   * A school owned by another tenant is treated as not found (null).
   */
  async setSchoolActive(
    tenantId: string,
    schoolId: string,
    active: boolean | undefined,
    metadata: Record<string, unknown> | undefined,
    actorScope: ActorOrganizationScope | undefined,
  ): Promise<SchoolBasic | null> {
    if (!actorScope) {
      throw new ForbiddenException('School authorization scope is required');
    }
    const org = await this.prisma.organizations.findFirst({
      where: { id: schoolId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!org) {
      return null;
    }
    assertScopeCoversOrganization(actorScope, schoolId, 'that school');

    const data: Record<string, unknown> = { updated_at: new Date() };
    if (active !== undefined) data.is_active = active;
    await this.prisma.organizations.update({
      where: { id: schoolId, tenant_id: tenantId },
      data,
    });

    if (metadata !== undefined) {
      // Merge ONLY the `suspension` sub-key atomically so a concurrent branding
      // edit (logo_url/motto) is preserved rather than overwritten.
      await mergeJsonbColumn(this.prisma, {
        table: 'organizations',
        column: 'settings',
        id: schoolId,
        tenantId,
        patch: { suspension: metadata },
      });
    }

    return this.metrics.getSchoolBasic(tenantId, schoolId, actorScope);
  }

  /** FR-015: reparent a leaf school within the tenant; null when not found. */
  async moveSchool(
    tenantId: string,
    schoolId: string,
    input: {
      destinationOrganizationId: string;
      expectedParentOrganizationId: string | null;
      intentId: string;
      actorId: string | null;
    },
    actorScope: ActorOrganizationScope | undefined,
  ): Promise<SchoolMoveResult | null> {
    if (!actorScope) {
      throw new ForbiddenException('School authorization scope is required');
    }
    return moveSchoolLeaf(this.prisma, {
      tenantId,
      organizationId: schoolId,
      destinationOrganizationId: input.destinationOrganizationId,
      expectedParentOrganizationId: input.expectedParentOrganizationId,
      intentId: input.intentId,
      actorId: input.actorId,
      actorScope,
    });
  }
}
