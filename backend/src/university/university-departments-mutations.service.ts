import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

// Department write paths extracted from UniversityDepartmentsService
// for Q-10. Both methods validate the faculty FK + uniqueness on
// (tenant_id, code) before writing, and shape the returned object
// the same way controller responses expect.

@Injectable()
export class UniversityDepartmentsMutationsService {
  constructor(private prisma: PrismaService) {}

  /**
   * R14-02: assert a client-supplied chair_id (a global users FK) belongs to
   * the caller's tenant. A null/undefined chair is allowed (no chair). Throws
   * NotFoundException on a foreign or missing id so a re-pointed chair can never
   * leak a foreign tenant's user PII through the eager chair read-join.
   */
  private async assertChairInTenant(
    tenantId: string,
    chairId?: string | null,
  ): Promise<void> {
    if (!chairId) return;
    const chair = await this.prisma.public_users.findFirst({
      // R107: deleted_at:null (matching the alumni organizer FK-guard twin) so a
      // soft-deleted/offboarded user can't be assigned — or resurface via the
      // eager chair read-join — as an active department chair.
      where: { id: chairId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    if (!chair)
      throw new NotFoundException(`Chair with ID ${chairId} not found`);
  }

  async createDepartment(
    tenantId: string,
    data: {
      name: string;
      code: string;
      faculty_id: string;
      description?: string;
      chair_id?: string;
    },
  ) {
    const faculty = await this.prisma.faculties.findFirst({
      where: { id: data.faculty_id, tenant_id: tenantId },
    });
    if (!faculty)
      throw new NotFoundException(
        `Faculty with ID ${data.faculty_id} not found`,
      );
    // R14-02: validate the client-supplied chair_id FK belongs to the caller's
    // tenant before the write. chair_id targets the global users table (which
    // Prisma reads with the DB role that bypasses RLS), so an unvalidated value
    // pointed at a foreign tenant's user would leak that user's first/last name
    // via the eager users_academic_departments_chair_idTousers join in
    // getDepartments/getDepartmentById.
    await this.assertChairInTenant(tenantId, data.chair_id);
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
    tenantId: string,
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
    const existing = await this.prisma.academic_departments.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing)
      throw new NotFoundException(`Department with ID ${id} not found`);
    if (data.faculty_id) {
      const faculty = await this.prisma.faculties.findFirst({
        where: { id: data.faculty_id, tenant_id: tenantId },
      });
      if (!faculty)
        throw new NotFoundException(
          `Faculty with ID ${data.faculty_id} not found`,
        );
    }
    // R14-02: a chair_id re-point on update must validate the NEW value belongs
    // to the caller's tenant — verifying only the department row's own tenant is
    // insufficient. A null clears the chair and needs no lookup.
    if (data.chair_id != null)
      await this.assertChairInTenant(tenantId, data.chair_id);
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
    const updated = await this.prisma.academic_departments.update({
      where: { id },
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
