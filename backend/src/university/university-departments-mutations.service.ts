import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { tertiaryOrganizationWhere } from './university-tertiary-scope.helper';
import { assertDepartmentChairInOrganization } from './university-department-fk.helper';

@Injectable()
export class UniversityDepartmentsMutationsService {
  constructor(private prisma: PrismaService) {}

  async createDepartment(
    context: UniversityAuthorizationContext,
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    const { tenantId } = context;
    const faculty = await this.prisma.faculties.findFirst({
      where: {
        id: data.faculty_id,
        tenant_id: tenantId,
        ...(await tertiaryOrganizationWhere(this.prisma, context, 'department.write')),
      },
      select: { id: true, organization_id: true },
    });
    if (!faculty)
      throw new NotFoundException(
        `Faculty with ID ${data.faculty_id} not found`,
      );
    await assertDepartmentChairInOrganization(
      this.prisma,
      tenantId,
      faculty.organization_id,
      data.chair_id,
    );
    const existing = await this.prisma.academic_departments.findFirst({
      where: { tenant_id: tenantId, code: data.code.toUpperCase() },
    });
    if (existing)
      throw new ConflictException(
        `Department with code ${data.code} already exists`,
      );
    const department = await this.prisma.academic_departments.create({
      data: {
        tenant_id: tenantId,
        faculty_id: data.faculty_id,
        name: data.name.trim(),
        code: data.code.toUpperCase().trim(),
        description: data.description?.trim() || null,
        chair_id: data.chair_id || null,
        is_active: true,
      },
      include: { faculties: { select: { faculty_name: true } } },
    });
    return {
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
      chair: null,
      created_at: department.created_at,
      updated_at: department.updated_at,
    };
  }

  async updateDepartment(
    context: UniversityAuthorizationContext,
    id: string,
    data: {
      name?: string;
      code?: string;
      faculty_id?: string;
      description?: string;
      chair_id?: string | null;
      is_active?: boolean;
    },
  ) {
    const { tenantId } = context;
    const existing = await this.prisma.academic_departments.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        faculties: {
          tenant_id: tenantId,
          ...(await tertiaryOrganizationWhere(this.prisma, context, 'department.write')),
        },
      },
      include: { faculties: { select: { organization_id: true } } },
    });
    if (!existing)
      throw new NotFoundException(`Department with ID ${id} not found`);
    let destinationOrganizationId = existing.faculties.organization_id;
    if (data.faculty_id) {
      const faculty = await this.prisma.faculties.findFirst({
        where: {
          id: data.faculty_id,
          tenant_id: tenantId,
          ...(await tertiaryOrganizationWhere(this.prisma, context, 'department.write')),
        },
        select: { id: true, organization_id: true },
      });
      if (!faculty)
        throw new NotFoundException(
          `Faculty with ID ${data.faculty_id} not found`,
        );
      destinationOrganizationId = faculty.organization_id;
    }
    if (data.chair_id != null)
      await assertDepartmentChairInOrganization(
        this.prisma,
        tenantId,
        destinationOrganizationId,
        data.chair_id,
      );
    if (data.code && data.code.toUpperCase() !== existing.code) {
      const duplicate = await this.prisma.academic_departments.findFirst({
        where: {
          tenant_id: tenantId,
          code: data.code.toUpperCase(),
          NOT: { id },
        },
      });
      if (duplicate)
        throw new ConflictException(
          `Department with code ${data.code} already exists`,
        );
    }
    // FR-015: the write repeats the tenant and the source leaf predicate.
    const updated = await this.prisma.academic_departments.update({
      where: {
        id,
        tenant_id: tenantId,
        faculties: { tenant_id: tenantId, organization_id: existing.faculties.organization_id },
      },
      data: {
        ...(data.name && { name: data.name.trim() }),
        ...(data.code && { code: data.code.toUpperCase().trim() }),
        ...(data.faculty_id && { faculty_id: data.faculty_id }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.chair_id !== undefined && { chair_id: data.chair_id }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
      include: {
        faculties: { select: { faculty_name: true } },
        users_academic_departments_chair_idTousers: {
          select: { first_name: true, last_name: true },
        },
      },
    });
    return {
      id: updated.id,
      name: updated.name,
      code: updated.code,
      description: updated.description,
      faculty_id: updated.faculty_id,
      chair_id: updated.chair_id,
      is_active: updated.is_active,
      faculty: updated.faculties
        ? { name: updated.faculties.faculty_name }
        : null,
      chair: updated.users_academic_departments_chair_idTousers
        ? {
            first_name:
              updated.users_academic_departments_chair_idTousers.first_name ??
              '',
            last_name:
              updated.users_academic_departments_chair_idTousers.last_name ??
              '',
          }
        : null,
      created_at: updated.created_at,
      updated_at: updated.updated_at,
    };
  }
}
