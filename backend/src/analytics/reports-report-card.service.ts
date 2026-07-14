import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateReportCardDto } from './dto/generate-report-card.dto';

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

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Verify the student is in the caller's tenant, then return the streaming
   * report-card URL. Throws 404 when the tenant cannot be resolved or the
   * student does not exist in it — never fabricates a URL for a missing row.
   */
  async resolveUrl(
    userId: string,
    dto: GenerateReportCardDto,
  ): Promise<{ url: string }> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('Student not found');

    const student = await this.prisma.students.findFirst({
      where: {
        id: dto.studentId,
        tenant_id: tenantId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!student) throw new NotFoundException('Student not found');

    return {
      url: `/api/v1/report-cards/student/${dto.studentId}?termId=${dto.termId}`,
    };
  }
}
