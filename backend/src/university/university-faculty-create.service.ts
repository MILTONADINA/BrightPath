import { Injectable, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { managedStructureWrite } from './university-structure-write.helper';
import { CreateFacultyDto } from './dto/faculty.dto';
import { assertDeanInTenant } from './university-fk-guards';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { requireTertiaryLeaf } from './university-tertiary-scope.helper';

// Faculty creation extracted from UniversityFacultyService for Q-10.
// Validates the tenant's organization exists + the (tenant, org,
// code) uniqueness constraint before inserting, then shapes the
// response identically to the original method.

@Injectable()
export class UniversityFacultyCreateService {
  constructor(private prisma: PrismaService) {}

  async createFaculty(
    context: UniversityAuthorizationContext,
    data: CreateFacultyDto,
  ) {
    const { tenantId } = context;
    return managedStructureWrite(this.prisma, context, async (tx, live) => {
      // FR-015: the target must be an operational school leaf the caller is
      // scoped to; a group root or another school answers 404 before any write.
      const leaf = await requireTertiaryLeaf(
        tx,
        live,
        data.organization_id,
        'faculty.write',
      );
      const organizationId = leaf.organizationId;
      // R14-02 (sibling): validate the client-supplied dean_id FK is in-tenant
      // before the write so a re-pointed dean can never leak foreign staff PII.
      await assertDeanInTenant(tx, tenantId, data.dean_id, organizationId);
      const existing = await tx.faculties.findFirst({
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
      const faculty = await tx.faculties.create({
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
    });
  }
}
