import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateFacultyDto } from './dto/faculty.dto';
import { assertDeanInTenant } from './university-fk-guards';
import { deleteFacultyLocked } from './university-faculty-delete.helper';
import {
  type UniversityAuthorizationContext,
  universityOrganizationWhere,
} from './university-authorization-context.helper';
import {
  mapUniversityFaculty,
  universityFacultySelect,
} from './university-faculty-response.helper';

@Injectable()
export class UniversityFacultyService {
  constructor(private prisma: PrismaService) {}
  async getFaculties(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const faculties = await this.prisma.faculties.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        ...universityOrganizationWhere(context),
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
        ...universityOrganizationWhere(context),
      },
      select: universityFacultySelect,
    });
    if (!faculty)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    return mapUniversityFaculty(faculty);
  }

  async updateFaculty(
    context: UniversityAuthorizationContext,
    id: string,
    data: UpdateFacultyDto,
  ) {
    const { tenantId } = context;
    const faculty = await this.prisma.faculties.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...universityOrganizationWhere(context),
      },
    });
    if (!faculty)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    // R14-02: a dean_id re-point must validate the NEW value is in-tenant; explicit null clears the dean, no lookup.
    if (data.dean_id != null)
      await assertDeanInTenant(
        this.prisma,
        tenantId,
        data.dean_id,
        faculty.organization_id,
      );
    if (data.faculty_code && data.faculty_code !== faculty.faculty_code) {
      const existing = await this.prisma.faculties.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: faculty.organization_id,
          faculty_code: data.faculty_code.toUpperCase(),
          id: { not: id },
        },
      });
      if (existing)
        throw new ConflictException(
          `Faculty with code ${data.faculty_code} already exists`,
        );
    }
    const updated = await this.prisma.faculties.update({
      where: { id },
      data: {
        ...(data.faculty_name != null && {
          faculty_name: data.faculty_name.trim(),
        }),
        ...(data.faculty_code != null && {
          faculty_code: data.faculty_code.toUpperCase().trim(),
        }),
        ...(data.dean_id !== undefined && { dean_id: data.dean_id }),
        ...(data.description !== undefined && {
          description: data.description?.trim() || null,
        }),
        ...(data.established_year !== undefined && {
          established_year: data.established_year,
        }),
        ...(data.is_active !== undefined && { is_active: data.is_active }),
        updated_at: new Date(),
      },
      select: universityFacultySelect,
    });
    return mapUniversityFaculty(updated);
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
        ...universityOrganizationWhere(context),
      },
      select: { id: true },
    });
    if (!authorized)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    return deleteFacultyLocked(this.prisma, tenantId, id);
  }
  async getPotentialDeans(context: UniversityAuthorizationContext) {
    const { tenantId } = context;
    const staff = await this.prisma.staff.findMany({
      where: {
        tenant_id: tenantId,
        ...universityOrganizationWhere(context),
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
        ...universityOrganizationWhere(context),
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
        ...universityOrganizationWhere(context),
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
