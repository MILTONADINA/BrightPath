import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetAccommodationAssignedQueryDto,
  TvetAccommodationLearnerQueryDto,
  TvetAccommodationPageQueryDto,
} from '../dto/tvet-accommodation-request.dto';
import {
  accommodationPage,
  accommodationPageArgs,
} from './tvet-accommodation-page.helper';
import type { TvetAccommodationCaller } from './tvet-accommodation-requests.service';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import { requireTvetCompetencyStaff } from './tvet-competency-scope';

/** Feature 91 FR-023: the pick lists, and what an assigned assessor sees. */
@Injectable()
export class TvetAccommodationChoicesService {
  constructor(private readonly prisma: PrismaService) {}

  async learners(
    caller: TvetAccommodationCaller,
    query: TvetAccommodationLearnerQueryDto,
  ) {
    const { limit, after, orderBy, take } = accommodationPageArgs(query);
    const contains = query.search?.trim();
    const match = { contains, mode: 'insensitive' as const };
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: caller.tenantId,
        organization_id: caller.organizationId,
        deleted_at: null,
        ...(contains
          ? {
              OR: [
                { first_name: match },
                { last_name: match },
                { admission_number: match },
              ],
            }
          : {}),
        ...after,
      },
      select: {
        id: true,
        admission_number: true,
        first_name: true,
        last_name: true,
      },
      orderBy,
      take,
    });
    return accommodationPage(rows, limit, (row) => ({
      id: row.id,
      admission_number: row.admission_number,
      name: `${row.first_name} ${row.last_name}`,
    }));
  }

  /** Published unit versions with the adjustments their approved rule defines. */
  async unitVersions(
    caller: TvetAccommodationCaller,
    query: TvetAccommodationPageQueryDto,
  ) {
    const scope = {
      tenant_id: caller.tenantId,
      organization_id: caller.organizationId,
    };
    const { limit, after, orderBy, take } = accommodationPageArgs(query);
    const units = await this.prisma.competency_unit_versions.findMany({
      where: { ...scope, state: 'published', ...after },
      select: {
        id: true,
        unit_key: true,
        version_no: true,
        rule_version_id: true,
      },
      orderBy,
      take,
    });
    const rules = await this.prisma.competency_rule_versions.findMany({
      where: {
        ...scope,
        id: { in: units.map((u) => u.rule_version_id) },
        approved_at: { not: null },
      },
      select: { id: true, version_no: true, definition: true },
      take,
    });
    const parsed = new Map(
      rules.map((r) => [
        r.id,
        parseTvetCompetencyRule(r.id, r.version_no, r.definition),
      ]),
    );
    return accommodationPage(units, limit, (unit) => {
      const rule = parsed.get(unit.rule_version_id);
      return {
        id: unit.id,
        unit_key: unit.unit_key,
        version_no: unit.version_no,
        adjustments: (rule?.accommodations ?? []).map((a) => ({
          key: a.key,
          component: a.componentKey,
          evidence_form: a.evidenceForm,
        })),
      };
    });
  }

  /**
   * The assessor of an attempt is the staff member recorded as opening it.
   * Anyone else is answered as not found. No reason, requester or reference.
   */
  async assigned(
    tenantId: string,
    userId: string,
    query: TvetAccommodationAssignedQueryDto,
  ) {
    const school = { tenantId, organizationId: query.organization_id };
    const scope = {
      tenant_id: tenantId,
      organization_id: query.organization_id,
    };
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      userId,
    );
    const attempt = await this.prisma.competency_attempts.findFirst({
      where: { ...scope, id: query.attempt_id, opened_by: staffId },
      select: {
        student_id: true,
        unit_version_id: true,
        rule_version_id: true,
      },
    });
    if (!attempt) throw new NotFoundException('Not found');
    const rows = await this.prisma.competency_accommodations.findMany({
      where: { ...scope, ...attempt },
      select: {
        id: true,
        student_id: true,
        unit_version_id: true,
        rule_version_id: true,
        accommodation_key: true,
        withdrawn: true,
        supersedes: true,
        created_at: true,
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    const replaced = new Set(rows.map((r) => r.supersedes));
    return {
      data: rows
        .filter((r) => !r.withdrawn && !replaced.has(r.id))
        .map((r) => ({
          id: r.id,
          student_id: r.student_id,
          unit_version_id: r.unit_version_id,
          rule_version_id: r.rule_version_id,
          accommodation_key: r.accommodation_key,
          approved_at: r.created_at,
        })),
    };
  }
}
