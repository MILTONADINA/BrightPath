import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateFacultyDto } from './dto/faculty.dto';
import { updateScopedFaculty } from './university-faculty-update.helper';
import { deleteFacultyLocked } from './university-faculty-delete.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
  type TertiaryOperation,
} from './university-tertiary-scope.helper';
import {
  mapUniversityFaculty,
  universityFacultySelect,
} from './university-faculty-response.helper';

@Injectable()
export class UniversityFacultyService {
  constructor(private prisma: PrismaService) {}

  /** FR-015: the concrete operational-leaf predicate for one operation. */
  private leaves(
    context: UniversityAuthorizationContext,
    op: TertiaryOperation,
  ) {
    return tertiaryOrganizationWhere(this.prisma, context, op);
  }
  async getFaculties(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const faculties = await this.prisma.faculties.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(await this.leaves(context, 'faculty.read')),
      },
      select: universityFacultySelect,
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });
    return faculties.map(mapUniversityFaculty);
  }
  async getFacultyById(context: UniversityAuthorizationContext, id: string) {
    const { tenantId } = context;
    const faculty = await this.prisma.faculties.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(await this.leaves(context, 'faculty.read')),
      },
      select: universityFacultySelect,
    });
    if (!faculty)
      throw tertiaryResourceNotFound(
        'faculty.read',
        id,
        `Faculty with ID ${id} not found`,
      );
    return mapUniversityFaculty(faculty);
  }

  updateFaculty(
    context: UniversityAuthorizationContext,
    id: string,
    data: UpdateFacultyDto,
  ) {
    return updateScopedFaculty(this.prisma, context, id, data);
  }

  // The department guard and the delete must run inside ONE transaction that
  // holds the faculty locked — academic_departments.faculty_id is ON DELETE
  // CASCADE, so an unlocked guard silently erases a concurrently created
  // department. See university-faculty-delete.helper.ts.
  async deleteFaculty(context: UniversityAuthorizationContext, id: string) {
    const { tenantId } = context;
    const authorized = await this.prisma.faculties.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(await this.leaves(context, 'faculty.write')),
      },
      select: { id: true },
    });
    if (!authorized)
      throw tertiaryResourceNotFound(
        'faculty.write',
        id,
        `Faculty with ID ${id} not found`,
      );
    return deleteFacultyLocked(this.prisma, tenantId, id);
  }
  async getPotentialDeans(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const staff = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        ...(await this.leaves(context, 'faculty.read')),
        deleted_at: null,
        employment_status: 'active',
      },
      select: {
        id: true,
        users: { select: { first_name: true, last_name: true } },
      },
      orderBy: { users: { last_name: 'asc' } },
      take: 100,
    });
    return staff.map((s) => ({
      id: s.id,
      first_name: s.users?.first_name ?? '',
      last_name: s.users?.last_name ?? '',
    }));
  }
  async getFacultiesSimple(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const faculties = await this.prisma.faculties.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(await this.leaves(context, 'faculty.read')),
      },
      select: { id: true, faculty_name: true },
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });
    return faculties.map((f) => ({ id: f.id, name: f.faculty_name }));
  }

  async getDVCFaculties(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const faculties = await this.prisma.faculties.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...(await this.leaves(context, 'faculty.read')),
      },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
        academic_departments: {
          where: { is_active: true },
          select: { id: true, name: true },
        },
      },
      take: 100,
    });
    return faculties.map((f) => ({
      id: f.id,
      name: f.faculty_name,
      code: f.faculty_code,
      is_active: f.is_active,
      university_departments: f.academic_departments.map((d) => ({
        id: d.id,
        name: d.name,
      })),
    }));
  }
}
