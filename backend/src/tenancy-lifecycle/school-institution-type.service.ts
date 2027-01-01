import { Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { saveTaxonomyDraft } from '../organization/organization-institution-draft-write.helper';
import {
  idempotencyConflict,
  isUniqueViolation,
  semanticDigest,
} from '../organization/organization-institutions-scope.helper';
import {
  INSTITUTION_TYPES,
  type InstitutionType,
} from '../organization/organization-institutions-taxonomy.constants';
import { PrismaService } from '../prisma/prisma.service';
import type {
  SchoolInstitutionTypePageDto,
  SchoolInstitutionTypePickDto,
  SchoolInstitutionTypeQueryDto,
  SchoolInstitutionTypeViewDto,
} from './dto/school-institution-type.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';

const DEFAULT_PAGE = 25;
const TYPE_NAMES: Record<InstitutionType, string> = {
  PRE_PRIMARY: 'Pre-primary',
  PRIMARY: 'Primary',
  SECONDARY: 'Secondary',
  COLLEGE: 'College',
  POLYTECHNIC: 'Polytechnic',
  TVET: 'TVET institute',
  UNIVERSITY: 'University',
};

/** The active leaf schools of one tenant: the only schools the owner may see. */
const activeSchools = (tenantId: string) => ({
  tenant_id: tenantId,
  type: 'school',
  is_active: true,
  archived_at: null,
});

/**
 * Feature 24 SV-8. Prisma runs as service_role, so every query names the
 * caller's tenant. The owner's pick is a draft for an unclassified school:
 * another person publishes it (feature 62 taxonomy publications).
 */
@Injectable()
export class SchoolInstitutionTypeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly authority: TenancyLifecycleAuthority,
  ) {}

  async list(
    tenantId: string,
    query: SchoolInstitutionTypeQueryDto,
  ): Promise<SchoolInstitutionTypePageDto> {
    const limit = query.limit ?? DEFAULT_PAGE;
    const found = await this.prisma.organizations.findMany({
      where: {
        ...activeSchools(tenantId),
        ...(query.after ? { id: { gt: query.after } } : {}),
      },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = found.slice(0, limit);
    // One latest version per school of this page.
    const versions = await this.prisma.institution_taxonomy_versions.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: page.map((school) => school.id) },
      },
      select: { organization_id: true, institution_type: true },
      orderBy: [{ organization_id: 'asc' }, { version_no: 'desc' }],
      distinct: ['organization_id'],
      take: limit,
    });
    const types = new Map(
      versions.map((v) => [v.organization_id, v.institution_type]),
    );
    // The newest first draft of each school, shown while it has no version.
    const drafts = await this.prisma.institution_taxonomy_drafts.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: { in: page.map((school) => school.id) },
        base_version_no: 0,
      },
      select: { organization_id: true, institution_type: true },
      orderBy: [{ organization_id: 'asc' }, { draft_no: 'desc' }],
      distinct: ['organization_id'],
      take: limit,
    });
    const waiting = new Map(
      drafts.map((d) => [d.organization_id, d.institution_type]),
    );
    const complete = found.length <= limit;
    return {
      institution_types: INSTITUTION_TYPES.map((code) => ({
        code,
        name: TYPE_NAMES[code],
      })),
      data: page.map((school) => ({
        organization_id: school.id,
        name: school.name,
        institution_type: types.get(school.id) ?? null,
        draft_institution_type: types.has(school.id)
          ? null
          : (waiting.get(school.id) ?? null),
      })),
      meta: {
        nextCursor: complete ? null : (page[page.length - 1]?.id ?? null),
        complete,
      },
      pagination: 'LIVE_KEYSET',
    };
  }

  /**
   * Saves the first draft of an unclassified school. The school's lock, then
   * the owner record and its second factor read again, then the draft.
   */
  async pick(
    actor: { tenantId: string; userId: string },
    organizationId: string,
    dto: SchoolInstitutionTypePickDto,
    request: Request,
  ): Promise<SchoolInstitutionTypeViewDto> {
    const school = await this.prisma.organizations.findFirst({
      where: { ...activeSchools(actor.tenantId), id: organizationId },
      select: { id: true },
    });
    if (!school) {
      throw Object.assign(
        new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'School not found'),
        { provenNoEffect: true },
      );
    }
    const content = {
      institution_type: dto.institution_type,
      local_label: null,
    };
    const digest = semanticDigest('school.institution_type.pick.draft', {
      actor: actor.userId,
      organization_id: organizationId,
      reason: dto.reason,
      ...content,
    });
    try {
      const draft = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT id FROM public.organizations
           WHERE id = ${organizationId}::uuid AND tenant_id = ${actor.tenantId}::uuid
             FOR NO KEY UPDATE`;
        await this.authority.assertGranted(
          actor.userId,
          'school.rename',
          request,
          actor.tenantId,
          tx,
        );
        return saveTaxonomyDraft(tx, {
          ctx: { ...actor, organizationId },
          intentId: dto.intent_id,
          base: 0,
          digest,
          content,
          audit: {
            institution_type: dto.institution_type,
            reason: dto.reason,
          },
        });
      });
      return {
        organization_id: organizationId,
        institution_type: draft.institution_type,
        draft_no: draft.draft_no,
      };
    } catch (error) {
      // The intent is unique in the tenant: it was used for another school.
      if (!isUniqueViolation(error)) throw error;
      throw Object.assign(idempotencyConflict(), { provenNoEffect: true });
    }
  }
}
