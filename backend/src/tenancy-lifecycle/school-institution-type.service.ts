import { Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import { appendTaxonomyVersion } from '../organization/organization-institutions-taxonomy-append.helper';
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
 * caller's tenant. It classifies an unclassified school and nothing else.
 */
@Injectable()
export class SchoolInstitutionTypeService {
  constructor(private readonly prisma: PrismaService) {}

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
      })),
      meta: {
        nextCursor: complete ? null : (page[page.length - 1]?.id ?? null),
        complete,
      },
      pagination: 'LIVE_KEYSET',
    };
  }

  async pick(
    actor: { tenantId: string; userId: string },
    organizationId: string,
    dto: SchoolInstitutionTypePickDto,
    idempotencyKey: string,
  ): Promise<SchoolInstitutionTypeViewDto> {
    const school = await this.prisma.organizations.findFirst({
      where: { ...activeSchools(actor.tenantId), id: organizationId },
      select: { id: true },
    });
    if (!school) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'School not found',
      );
    }
    // Base version null: a school that already has a type answers a conflict.
    const row = await appendTaxonomyVersion(
      this.prisma,
      { ...actor, organizationId },
      organizationId,
      {
        intent_id: dto.intent_id,
        base_version_no: null,
        institution_type: dto.institution_type,
      },
      idempotencyKey,
      {
        reason: dto.reason,
        assertOwner: async (tx) => {
          const owner = await tx.tenant_owner_records.findFirst({
            where: {
              tenant_id: actor.tenantId,
              owner_person_id: actor.userId,
              recorded_at: { lte: new Date() },
              ended_at: null,
            },
            select: { owner_person_id: true },
          });
          if (!owner) {
            throw new StepUpRefusal(
              ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
              'This lifecycle operation is not granted',
            );
          }
        },
      },
    );
    return {
      organization_id: row.organization_id,
      institution_type: row.institution_type,
      version_no: row.version_no,
    };
  }
}
