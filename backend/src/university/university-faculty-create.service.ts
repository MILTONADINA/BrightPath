import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateFacultyDto } from './dto/faculty.dto';
import { assertDeanInTenant } from './university-fk-guards';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';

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
    assertScopeCoversOrganization(
      context.organizationScope,
      data.organization_id,
      'that faculty organization',
    );
    const org = await this.prisma.organizations.findFirst({
      where: { id: data.organization_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!org)
      throw new NotFoundException(
        'No organization found for this tenant. Please create an organization first.',
      );
    const organizationId = org.id;
    // R14-02 (sibling): validate the client-supplied dean_id FK is in-tenant
    // before the write so a re-pointed dean can never leak foreign staff PII.
    await assertDeanInTenant(
      this.prisma,
      tenantId,
      data.dean_id,
      organizationId,
    );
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
}
