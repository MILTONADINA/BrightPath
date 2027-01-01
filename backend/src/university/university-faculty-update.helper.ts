import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { UpdateFacultyDto } from './dto/faculty.dto';
import { assertDeanInTenant } from './university-fk-guards';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  mapUniversityFaculty,
  universityFacultySelect,
} from './university-faculty-response.helper';
import {
  lockFacultySchool,
  managedStructureWrite,
} from './university-structure-write.helper';
import {
  tertiaryOrganizationWhere,
  tertiaryResourceNotFound,
} from './university-tertiary-scope.helper';

/**
 * Faculty update extracted from UniversityFacultyService (god-file cap).
 * FR-015: the lookup AND the write predicate tenant, school leaf and resource;
 * the update itself repeats tenant_id + organization_id so a row that moved
 * between the read and the write is never touched.
 */
export function updateScopedFaculty(
  root: PrismaService,
  context: UniversityAuthorizationContext,
  id: string,
  data: UpdateFacultyDto,
) {
  const { tenantId } = context;
  return managedStructureWrite(root, context, async (prisma, live) => {
    await lockFacultySchool(prisma, tenantId, id);
    const faculty = await prisma.faculties.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...(await tertiaryOrganizationWhere(prisma, live, 'faculty.write')),
      },
    });
    if (!faculty)
      throw tertiaryResourceNotFound(
        'faculty.write',
        id,
        `Faculty with ID ${id} not found`,
      );
    // R14-02: a dean_id re-point must validate the NEW value is in-tenant; explicit null clears the dean, no lookup.
    if (data.dean_id != null)
      await assertDeanInTenant(
        prisma,
        tenantId,
        data.dean_id,
        faculty.organization_id,
      );
    if (data.faculty_code && data.faculty_code !== faculty.faculty_code) {
      const existing = await prisma.faculties.findFirst({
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
    const updated = await prisma.faculties.update({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: faculty.organization_id,
      },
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
    // FR-025-AC13: this duty appoints nobody and is not told who is appointed.
    const {
      dean: _dean,
      dean_id: _deanId,
      ...unit
    } = mapUniversityFaculty(updated);
    return unit;
  });
}
