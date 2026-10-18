import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateReportCardDto } from './dto/generate-report-card.dto';
import { AppRole } from '../auth/app-roles';
import { assertReportCardStudentAccess } from '../academic/report-cards/report-card-class-authz.helper';

/**
 * Resolves a URL-returning wrapper for the report-card resource.
 *
 * The heavy lifting (PDF rendering) is owned by the `report-cards` resource
 * (GET /report-cards/student/:studentId?termId=...). This service only
 * validates that the requested student is real and belongs to the caller's
 * tenant, then hands back the canonical API path so the portal's
 * `generateReportCard` helper (which expects `{ url }`) resolves instead of
 * 404-ing. No PDF is generated here.
 */
@Injectable()
export class ReportsReportCardService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Verify the student is in the caller's tenant, then return the streaming
   * report-card URL. Throws 404 when the tenant cannot be resolved or the
   * student does not exist in it — never fabricates a URL for a missing row.
   */
  async resolveUrl(
    userId: string,
    dto: GenerateReportCardDto,
    authenticatedTenantId?: string,
    roles: AppRole[] = [],
  ): Promise<{ url: string }> {
    const tenantId = authenticatedTenantId;
    if (!tenantId) throw new ForbiddenException('Tenant context is required');

    await assertReportCardStudentAccess(
      this.prisma,
      tenantId,
      dto.studentId,
      dto.termId,
      userId,
      roles,
    );

    return {
      url: `/api/v1/report-cards/student/${dto.studentId}?termId=${dto.termId}`,
    };
  }
}
