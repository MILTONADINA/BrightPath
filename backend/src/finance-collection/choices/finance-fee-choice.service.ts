import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import {
  financeFeeChoicePage,
  heldSchool,
} from './finance-fee-choice-page.helper';
import type {
  FinanceFeeChoicePageDto,
  FinanceFeeChoicePageQueryDto,
  FinanceFeeChoiceSchoolQueryDto,
  FinanceFeeChoiceYearQueryDto,
} from './finance-fee-choice.dto';

const SELECT = { id: true, name: true } as const;
const ORDER = { id: 'asc' } as const;

/**
 * INV-AUTHZ-614: the pick lists of the fee-drafting forms. Id and name only,
 * at most 100 a page, each narrowed to one school the caller's stored
 * fee-drafting grant names.
 */
@Injectable()
export class FinanceFeeChoiceService {
  constructor(private readonly prisma: PrismaService) {}

  /** The schools the grant names: what every other list is asked for. */
  schools(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeChoicePageQueryDto,
  ): Promise<FinanceFeeChoicePageDto> {
    return financeFeeChoicePage(
      'schools',
      tenantId,
      scope.organizationIds,
      query,
      {},
      ({ where, take }) =>
        this.prisma.organizations.findMany({
          where: {
            tenant_id: tenantId,
            id: { in: scope.organizationIds, ...where.id },
          },
          select: SELECT,
          orderBy: ORDER,
          take,
        }),
    );
  }

  academicYears(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeChoiceSchoolQueryDto,
  ): Promise<FinanceFeeChoicePageDto> {
    const school = heldSchool(scope, query.organization_id);
    return financeFeeChoicePage(
      'academic-years',
      tenantId,
      [school],
      query,
      {},
      ({ where, take }) =>
        this.prisma.academic_years.findMany({
          where: { tenant_id: tenantId, ...where },
          select: SELECT,
          orderBy: ORDER,
          take,
        }),
    );
  }

  terms(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeChoiceYearQueryDto,
  ): Promise<FinanceFeeChoicePageDto> {
    const school = heldSchool(scope, query.organization_id);
    const year = query.academic_year_id;
    return financeFeeChoicePage(
      'terms',
      tenantId,
      [school],
      query,
      { year },
      ({ where, take }) =>
        this.prisma.terms.findMany({
          where: {
            tenant_id: tenantId,
            academic_year_id: year,
            retired_at: null,
            // A term written from a calendar belongs to that school only.
            OR: [
              { source_calendar_organization_id: null },
              { source_calendar_organization_id: school },
            ],
            ...where,
          },
          select: SELECT,
          orderBy: ORDER,
          take,
        }),
    );
  }

  gradeLevels(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeChoiceSchoolQueryDto,
  ): Promise<FinanceFeeChoicePageDto> {
    const school = heldSchool(scope, query.organization_id);
    return financeFeeChoicePage(
      'grade-levels',
      tenantId,
      [school],
      query,
      {},
      ({ where, take }) =>
        this.prisma.grade_levels.findMany({
          where: {
            tenant_id: tenantId,
            is_active: true,
            OR: [{ organization_id: school }, { organization_id: null }],
            ...where,
          },
          select: SELECT,
          orderBy: ORDER,
          take,
        }),
    );
  }

  /** The fees a draft of that school and year may reference. */
  feeStructures(
    tenantId: string,
    scope: ActorOrganizationScope,
    query: FinanceFeeChoiceYearQueryDto,
  ): Promise<FinanceFeeChoicePageDto> {
    const school = heldSchool(scope, query.organization_id);
    const year = query.academic_year_id;
    return financeFeeChoicePage(
      'fee-structures',
      tenantId,
      [school],
      query,
      { year },
      ({ where, take }) =>
        this.prisma.fee_structures.findMany({
          where: {
            tenant_id: tenantId,
            academic_year_id: year,
            is_active: true,
            deleted_at: null,
            OR: [{ organization_id: school }, { organization_id: null }],
            ...where,
          },
          select: SELECT,
          orderBy: ORDER,
          take,
        }),
    );
  }
}
