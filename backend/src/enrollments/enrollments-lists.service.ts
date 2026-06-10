import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: string;
  page?: number;
  limit?: number;
}

// List-fetch methods extracted from EnrollmentsQueryService for Q-10.
// These five methods return collections (with includes for the
// commonly-needed joins). Ownership checks + counts + checkExisting
// stay on the query service since they're single-row primitives used
// by the mutation services.

@Injectable()
export class EnrollmentsListsService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, filters?: EnrollmentFilters) {
    const page = Math.max(filters?.page ?? 1, 1);
    // Clamp at the service boundary so list responses can never return
    // unbounded rows, even if a caller bypasses the controller DTO.
    const limit = Math.min(Math.max(filters?.limit ?? 25, 1), 100);
    const where: {
      tenant_id: string;
      deleted_at: null;
      class_section_id?: string;
      academic_year_id?: string;
      status?: string;
    } = { tenant_id: tenantId, deleted_at: null };
    if (filters?.classSectionId)
      where.class_section_id = filters.classSectionId;
    if (filters?.academicYearId)
      where.academic_year_id = filters.academicYearId;
    if (filters?.status) where.status = filters.status;

    const [data, total] = await Promise.all([
      this.prisma.student_enrollments.findMany({
        where,
        include: {
          students: {
            select: {
              id: true,
              first_name: true,
              last_name: true,
              admission_number: true,
            },
          },
          class_sections: {
            select: {
              id: true,
              name: true,
              grade_levels: { select: { id: true, name: true } },
            },
          },
        },
        orderBy: { created_at: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.student_enrollments.count({ where }),
    ]);

    return {
      data,
      meta: { total, page, limit, hasMore: page * limit < total },
    };
  }

  async findByStudent(tenantId: string, studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { deleted_at: null, student_id: studentId, tenant_id: tenantId },
      include: {
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
        academic_years: { select: { id: true, name: true } },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findByStudentDetailed(tenantId: string, studentId: string) {
    return this.prisma.student_enrollments.findMany({
      where: { deleted_at: null, student_id: studentId, tenant_id: tenantId },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
        academic_years: {
          select: { id: true, name: true, start_date: true, end_date: true },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async findByClass(
    tenantId: string,
    classSectionId: string,
    status = 'enrolled',
  ) {
    return this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status,
        tenant_id: tenantId,
      },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
          },
        },
      },
      orderBy: { students: { last_name: 'asc' } },
      take: 100,
    });
  }

  async findByClassDetailed(
    tenantId: string,
    classSectionId: string,
    status = 'enrolled',
  ) {
    return this.prisma.student_enrollments.findMany({
      where: {
        deleted_at: null,
        class_section_id: classSectionId,
        status,
        tenant_id: tenantId,
      },
      include: {
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { full_name: true } },
          },
        },
        class_sections: {
          select: {
            id: true,
            name: true,
            grade_levels: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }
}
