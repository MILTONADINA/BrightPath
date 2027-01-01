import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import type { DepartmentMeanPageDto, HeadedDepartmentPageDto } from './dto';
import { headedDepartmentWhere, headStaffId } from './headship.helper';

export interface HeadActor {
  tenantId: string;
  organizationId: string;
  actorId: string;
}

/** A group with fewer learners than this is not shown (FR-026). */
export const MINIMUM_GROUP = 5;

interface MeanRow {
  subject_id: string;
  subject_name: string;
  class_id: string;
  class_name: string;
  learner_count: number;
  mean_score: string;
  lowest_max: string;
  highest_max: string;
}

const NOT_FOUND = () => new NotFoundException('Department not found');

@Injectable()
export class DepartmentMeansService {
  constructor(private readonly prisma: PrismaService) {}

  async departments(
    actor: HeadActor,
    limit = 100,
    cursor?: string,
  ): Promise<HeadedDepartmentPageDto> {
    const staffId = await this.staffId(actor);
    if (!staffId)
      return { items: [], next_cursor: null, pagination: 'LIVE_KEYSET' };
    const rows = await this.prisma.departments.findMany({
      where: {
        ...headedDepartmentWhere(actor.tenantId, actor.organizationId, staffId),
        ...(cursor ? { id: { gt: cursor } } : {}),
      },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const items = rows.slice(0, limit);
    return {
      items,
      pagination: 'LIVE_KEYSET',
      next_cursor: rows.length > limit ? items[items.length - 1].id : null,
    };
  }

  async means(
    actor: HeadActor,
    departmentId: string,
    limit = 100,
    cursor?: string,
  ): Promise<DepartmentMeanPageDto> {
    const staffId = await this.staffId(actor);
    const headed =
      staffId &&
      (await this.prisma.departments.findFirst({
        where: {
          ...headedDepartmentWhere(
            actor.tenantId,
            actor.organizationId,
            staffId,
          ),
          id: departmentId,
        },
        select: { id: true },
      }));
    if (!headed) throw NOT_FOUND();
    const [subject, klass] = cursor?.split(':') ?? [];
    const after = cursor
      ? Prisma.sql`AND (s.id, c.id) > (${subject}::uuid, ${klass}::uuid)`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<MeanRow[]>(Prisma.sql`
      SELECT s.id AS subject_id, s.name AS subject_name,
        c.id AS class_id, c.name AS class_name,
        count(DISTINCT v.learner_id)::int AS learner_count,
        round(avg(v.value), 2)::text AS mean_score,
        trim_scale(min(v.max_value))::text AS lowest_max,
        trim_scale(max(v.max_value))::text AS highest_max
      FROM public.grade_current_projections p
      JOIN public.grade_versions v
        ON v.id = p.current_version_id AND v.tenant_id = p.tenant_id
        AND v.organization_id = p.organization_id AND v.state = 'PUBLISHED'
      LEFT JOIN public.assessment_definitions d
        ON d.id = p.assessment_id AND d.tenant_id = p.tenant_id
        AND d.organization_id = p.organization_id
      LEFT JOIN public.assessments a
        ON a.id = p.assessment_id AND a.tenant_id = p.tenant_id
        AND (a.organization_id IS NULL OR a.organization_id = p.organization_id)
      JOIN public.subjects s
        ON s.id = COALESCE(d.subject_id, a.subject_id) AND s.tenant_id = p.tenant_id
        AND s.department_id = ${departmentId}::uuid
      JOIN public.classes c
        ON c.id = COALESCE(d.cohort_id, a.class_section_id)
        AND c.tenant_id = p.tenant_id AND c.organization_id = p.organization_id
      WHERE p.tenant_id = ${actor.tenantId}::uuid
        AND p.organization_id = ${actor.organizationId}::uuid
        AND p.state = 'PUBLISHED'
        AND a.deleted_at IS NULL
        AND v.value IS NOT NULL
        ${after}
      GROUP BY s.id, s.name, c.id, c.name
      HAVING count(DISTINCT v.learner_id) >= ${MINIMUM_GROUP}
      ORDER BY s.id, c.id
      LIMIT ${limit + 1}`);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      pagination: 'LIVE_KEYSET',
      items: page.map(({ lowest_max, highest_max, mean_score, ...row }) => {
        const mixed = lowest_max !== highest_max;
        return {
          ...row,
          mean_score: mixed ? null : mean_score,
          max_value: mixed ? null : highest_max,
          mean_status: mixed ? 'MIXED_MAXIMUM' : 'CALCULATED',
        };
      }),
      next_cursor:
        rows.length > limit ? `${last.subject_id}:${last.class_id}` : null,
    };
  }

  private staffId(actor: HeadActor) {
    return headStaffId(
      this.prisma,
      actor.tenantId,
      actor.organizationId,
      actor.actorId,
    );
  }
}
