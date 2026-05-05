import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacultyDto, UpdateFacultyDto } from './dto/faculty.dto';

@Injectable()
export class UniversityFacultyService {
  constructor(private prisma: PrismaService) {}

  private mapFaculty(f: {
    id: string;
    faculty_name: string;
    faculty_code: string;
    is_active: boolean;
    dean_id: string | null;
    description: string | null;
    established_year: number | null;
    created_at: Date;
    updated_at: Date;
    staff?: {
      users: { first_name: string | null; last_name: string | null } | null;
    } | null;
  }) {
    return {
      id: f.id,
      name: f.faculty_name,
      code: f.faculty_code,
      is_active: f.is_active,
      dean_id: f.dean_id,
      description: f.description,
      established_year: f.established_year,
      dean: f.staff?.users
        ? {
            first_name: f.staff.users.first_name ?? '',
            last_name: f.staff.users.last_name ?? '',
          }
        : null,
      created_at: f.created_at,
      updated_at: f.updated_at,
    };
  }

  private facultySelect() {
    return {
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
        select: { users: { select: { first_name: true, last_name: true } } },
      },
    } as const;
  }

  async getFaculties(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: this.facultySelect(),
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });
    return faculties.map((f) => this.mapFaculty(f));
  }

  async getFacultyById(tenantId: string, id: string) {
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
      select: this.facultySelect(),
    });
    if (!faculty)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    return this.mapFaculty(faculty);
  }

  async createFaculty(tenantId: string, data: CreateFacultyDto) {
    const org = await this.prisma.organizations.findFirst({
      where: { tenant_id: tenantId },
      select: { id: true },
    });
    if (!org)
      throw new NotFoundException(
        'No organization found for this tenant. Please create an organization first.',
      );
    const organizationId = org.id;
    const existing = await this.prisma.faculties.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        faculty_code: data.faculty_code.toUpperCase(),
      },
    });
    if (existing)
      throw new ConflictException(
        `Faculty with code ${data.faculty_code} already exists`,
      );
    const faculty = await this.prisma.faculties.create({
      data: {
        tenant_id: tenantId,
        organization_id: organizationId,
        faculty_name: data.faculty_name.trim(),
        faculty_code: data.faculty_code.toUpperCase().trim(),
        dean_id: data.dean_id || null,
        description: data.description?.trim() || null,
        established_year: data.established_year || null,
        is_active: true,
      },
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
      },
    });
    return {
      id: faculty.id,
      name: faculty.faculty_name,
      code: faculty.faculty_code,
      is_active: faculty.is_active,
      dean_id: faculty.dean_id,
      description: faculty.description,
      established_year: faculty.established_year,
      dean: null,
      created_at: faculty.created_at,
      updated_at: faculty.updated_at,
    };
  }

  async updateFaculty(tenantId: string, id: string, data: UpdateFacultyDto) {
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!faculty)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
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
        ...(data.faculty_name !== undefined && {
          faculty_name: data.faculty_name.trim(),
        }),
        ...(data.faculty_code !== undefined && {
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
      select: this.facultySelect(),
    });
    return this.mapFaculty(updated);
  }

  async deleteFaculty(tenantId: string, id: string) {
    const faculty = await this.prisma.faculties.findFirst({
      where: { id, tenant_id: tenantId },
      include: { academic_departments: { take: 1 } },
    });
    if (!faculty)
      throw new NotFoundException(`Faculty with ID ${id} not found`);
    if (faculty.academic_departments.length > 0)
      throw new ConflictException(
        'Cannot delete faculty with associated departments. Remove departments first.',
      );
    await this.prisma.faculties.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { success: true, message: 'Faculty deleted successfully' };
  }

  async getPotentialDeans(tenantId: string) {
    const staff = await this.prisma.staff.findMany({
      where: { tenant_id: tenantId, employment_status: 'active' },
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

  async getFacultiesSimple(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: { id: true, faculty_name: true },
      orderBy: { faculty_name: 'asc' },
      take: 100,
    });
    return faculties.map((f) => ({ id: f.id, name: f.faculty_name }));
  }

  async getDVCFaculties(tenantId: string) {
    const faculties = await this.prisma.faculties.findMany({
      where: { tenant_id: tenantId, is_active: true },
      select: {
        id: true,
        faculty_name: true,
        faculty_code: true,
        is_active: true,
      },
      take: 100,
    });
    return faculties.map((f) => ({
      id: f.id,
      name: f.faculty_name,
      code: f.faculty_code,
      is_active: f.is_active,
    }));
  }
}
