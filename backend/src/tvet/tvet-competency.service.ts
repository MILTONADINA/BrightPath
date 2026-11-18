import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { assertProgramInTenant } from './tvet-program-fk-guard';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import {
  readTvetCursor,
  tvetCursorPage,
  tvetPageLimit,
  TvetPageQuery,
} from './tvet-catalog-pagination.helper';
import {
  TvetUnitCaller,
  assertTvetProgramForActor,
  competencyUnitScopeWhere,
} from './tvet-competency-scope.helper';
import {
  TVET_UNIT_READ_ROLES,
  TVET_UNIT_WRITE_ROLES,
} from './tvet-organization-scope.helper';

/** FR-014 replacement for every legacy competency-unit edit or delete. */
export const TVET_UNIT_VERSION_ROUTE =
  'POST /tvet/competency-units/:unitKey/versions';

/** Swagger operation doc shared by the two deprecated legacy unit routes. */
export const LEGACY_UNIT_OPERATION_DOC = {
  summary: 'Retired: competency units are versioned',
  description: `Deprecated (FR-014). Always 409 COMPETENCY.UNIT_VERSION_CONFLICT before any read; use ${TVET_UNIT_VERSION_ROUTE}.`,
  deprecated: true,
};

/**
 * FR-014/FR-009: a competency-unit version is immutable. The legacy
 * PATCH/DELETE /tvet/competency-units/:id refuse before any domain read or
 * write; a change is a superseding unit version.
 */
export function legacyUnitInPlaceRefusal(
  operation: 'update' | 'delete',
): DomainException {
  return new DomainException(
    ErrorCode.COMPETENCY_UNIT_VERSION_CONFLICT,
    'Competency units are never edited or deleted in place; create a superseding unit version instead',
    { operation, replacement: TVET_UNIT_VERSION_ROUTE },
  );
}

@Injectable()
export class TvetCompetencyService {
  constructor(private prisma: PrismaService) {}

  async createCompetencyUnit(
    data: Prisma.competency_unitsUncheckedCreateInput,
    caller?: TvetUnitCaller,
  ) {
    await assertProgramInTenant(this.prisma, data.tenant_id, data.program_id);
    await assertTvetProgramForActor(
      this.prisma,
      data.tenant_id,
      data.program_id,
      caller,
      TVET_UNIT_WRITE_ROLES,
    );
    return this.prisma.competency_units.create({ data });
  }

  async findAllCompetencyUnits(
    tenantId: string,
    filters?: {
      programId?: string;
      level?: string;
      search?: string;
    } & TvetPageQuery,
    caller?: TvetUnitCaller,
  ) {
    const limit = tvetPageLimit(filters);
    const where: Prisma.competency_unitsWhereInput = {
      tenant_id: tenantId,
      ...(await competencyUnitScopeWhere(this.prisma, tenantId, caller)),
    };
    if (filters?.programId) where.program_id = filters.programId;
    if (filters?.level) {
      const lvl = Number.parseInt(filters.level, 10);
      if (Number.isFinite(lvl)) where.level = lvl;
    }
    if (filters?.search) {
      where.OR = [
        { unit_title: { contains: filters.search, mode: 'insensitive' } },
        { unit_code: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    const cursor = readTvetCursor(filters?.after, 'units');
    if (cursor) {
      where.AND = [{ OR: [
        { level: { gt: cursor.level } },
        { level: cursor.level, unit_code: { gt: cursor.unitCode } },
        { level: cursor.level, unit_code: cursor.unitCode, id: { gt: cursor.id } },
      ] }]; // prettier-ignore
    }
    const rows = await this.prisma.competency_units.findMany({
      where,
      include: { programs: true },
      orderBy: [{ level: 'asc' }, { unit_code: 'asc' }, { id: 'asc' }],
      take: limit + 1,
    });
    return tvetCursorPage(rows, limit, 'units', (row) => ({
      level: row.level,
      unitCode: row.unit_code,
      id: row.id,
    }));
  }

  async findCompetencyUnitById(
    id: string,
    tenantId: string,
    caller?: TvetUnitCaller,
    capabilityRoles: readonly string[] = TVET_UNIT_READ_ROLES,
  ) {
    const organizationWhere = await competencyUnitScopeWhere(
      this.prisma,
      tenantId,
      caller,
      capabilityRoles,
    );
    const unit = await this.prisma.competency_units.findFirst({
      where: { id, tenant_id: tenantId, ...organizationWhere },
      include: {
        programs: true,
        competency_assessments: {
          include: { students: { select: STUDENT_IDENTITY_SELECT } },
          orderBy: { assessment_date: 'desc' },
        },
      },
    });
    if (!unit) throw new NotFoundException('Competency unit not found');
    return unit;
  }

  /** FR-014: refused before any read; signature kept for the expand step. */
  updateCompetencyUnit(
    _id: string,
    _tenantId: string,
    _data: Prisma.competency_unitsUncheckedUpdateInput,
    _caller?: TvetUnitCaller,
  ): Promise<never> {
    return Promise.reject(legacyUnitInPlaceRefusal('update'));
  }

  /** FR-014: refused before any read; signature kept for the expand step. */
  deleteCompetencyUnit(
    _id: string,
    _tenantId: string,
    _caller?: TvetUnitCaller,
  ): Promise<never> {
    return Promise.reject(legacyUnitInPlaceRefusal('delete'));
  }
}
