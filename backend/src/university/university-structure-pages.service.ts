import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';
import { UniversityPageQueryDto } from './dto/university-page.dto';

function resultPage<T extends { id: string }>(
  rows: T[],
  limit: number,
  total: number,
) {
  const hasMore = rows.length > limit;
  const pageRows = rows.slice(0, limit);
  return {
    rows: pageRows,
    pageInfo: {
      hasMore,
      nextCursor: hasMore ? (pageRows.at(-1)?.id ?? null) : null,
      total,
    },
  };
}

@Injectable()
export class UniversityStructurePagesService {
  constructor(private readonly prisma: PrismaService) {}

  async schools(
    tenantId: string,
    query: UniversityPageQueryDto,
    schools: readonly string[],
  ) {
    const limit = query.limit ?? 100;
    const base = {
      ...operationalSchoolWhere(tenantId),
      id: { in: [...schools] },
    };
    const rows = await this.prisma.organizations.findMany({
      where: {
        ...base,
        id: { ...base.id, ...(query.cursor && { gt: query.cursor }) },
      },
      select: { id: true, name: true },
      orderBy: { id: 'asc' },
      take: limit + 1,
    });
    const page = resultPage(
      rows,
      limit,
      await this.prisma.organizations.count({ where: base }),
    );
    return {
      pagination: 'LIVE_KEYSET',
      items: page.rows,
      pageInfo: page.pageInfo,
    };
  }

  async faculties(
    tenantId: string,
    query: UniversityPageQueryDto,
    schools: readonly string[] = [],
  ) {
    const limit = query.limit ?? 100;
    const baseWhere = {
      tenant_id: tenantId,
      is_active: true,
      organization_id: { in: [...schools] },
    };
    const [rows, total] = await Promise.all([
      this.prisma.faculties.findMany({
        where: {
          ...baseWhere,
          ...(query.cursor && { id: { gt: query.cursor } }),
        },
        orderBy: { id: 'asc' },
        take: limit + 1,
        select: {
          id: true,
          faculty_name: true,
          faculty_code: true,
          is_active: true,
          organization_id: true,
        },
      }),
      this.prisma.faculties.count({ where: baseWhere }),
    ]);
    const page = resultPage(rows, limit, total);
    return {
      pagination: 'LIVE_KEYSET',
      items: page.rows.map((faculty) => ({
        id: faculty.id,
        name: faculty.faculty_name,
        code: faculty.faculty_code,
        is_active: faculty.is_active,
        organization_id: faculty.organization_id,
      })),
      pageInfo: page.pageInfo,
    };
  }

  async departments(
    tenantId: string,
    query: UniversityPageQueryDto,
    schools: readonly string[] = [],
  ) {
    const limit = query.limit ?? 100;
    const baseWhere = {
      tenant_id: tenantId,
      is_active: true,
      faculties: { tenant_id: tenantId, organization_id: { in: [...schools] } },
    };
    const [rows, total] = await Promise.all([
      this.prisma.academic_departments.findMany({
        where: {
          ...baseWhere,
          ...(query.cursor && { id: { gt: query.cursor } }),
        },
        orderBy: { id: 'asc' },
        take: limit + 1,
        select: {
          id: true,
          name: true,
          code: true,
          faculty_id: true,
          is_active: true,
          faculties: { select: { faculty_name: true } },
        },
      }),
      this.prisma.academic_departments.count({ where: baseWhere }),
    ]);
    const page = resultPage(rows, limit, total);
    return {
      pagination: 'LIVE_KEYSET',
      items: page.rows.map((department) => ({
        id: department.id,
        name: department.name,
        code: department.code,
        faculty_id: department.faculty_id,
        is_active: department.is_active,
        faculty: department.faculties
          ? { name: department.faculties.faculty_name }
          : null,
      })),
      pageInfo: page.pageInfo,
    };
  }
}
