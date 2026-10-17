import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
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

  async faculties(tenantId: string, query: UniversityPageQueryDto) {
    const limit = query.limit ?? 100;
    const baseWhere = { tenant_id: tenantId, is_active: true };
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
          dean_id: true,
          description: true,
          established_year: true,
          created_at: true,
          updated_at: true,
          staff: {
            select: {
              users: { select: { first_name: true, last_name: true } },
            },
          },
        },
      }),
      this.prisma.faculties.count({ where: baseWhere }),
    ]);
    const page = resultPage(rows, limit, total);
    return {
      items: page.rows.map((faculty) => ({
        id: faculty.id,
        name: faculty.faculty_name,
        code: faculty.faculty_code,
        is_active: faculty.is_active,
        dean_id: faculty.dean_id,
        description: faculty.description,
        established_year: faculty.established_year,
        dean: faculty.staff?.users
          ? {
              first_name: faculty.staff.users.first_name ?? '',
              last_name: faculty.staff.users.last_name ?? '',
            }
          : null,
        created_at: faculty.created_at,
        updated_at: faculty.updated_at,
      })),
      pageInfo: page.pageInfo,
    };
  }

  async departments(tenantId: string, query: UniversityPageQueryDto) {
    const limit = query.limit ?? 100;
    const baseWhere = { tenant_id: tenantId, is_active: true };
    const [rows, total] = await Promise.all([
      this.prisma.academic_departments.findMany({
        where: {
          ...baseWhere,
          ...(query.cursor && { id: { gt: query.cursor } }),
        },
        orderBy: { id: 'asc' },
        take: limit + 1,
        include: {
          faculties: { select: { faculty_name: true } },
          users_academic_departments_chair_idTousers: {
            select: { first_name: true, last_name: true },
          },
        },
      }),
      this.prisma.academic_departments.count({ where: baseWhere }),
    ]);
    const page = resultPage(rows, limit, total);
    return {
      items: page.rows.map((department) => ({
        id: department.id,
        name: department.name,
        code: department.code,
        description: department.description,
        faculty_id: department.faculty_id,
        chair_id: department.chair_id,
        is_active: department.is_active,
        faculty: department.faculties
          ? { name: department.faculties.faculty_name }
          : null,
        chair: department.users_academic_departments_chair_idTousers
          ? {
              first_name:
                department.users_academic_departments_chair_idTousers
                  .first_name ?? '',
              last_name:
                department.users_academic_departments_chair_idTousers
                  .last_name ?? '',
            }
          : null,
        created_at: department.created_at,
        updated_at: department.updated_at,
      })),
      pageInfo: page.pageInfo,
    };
  }
}
