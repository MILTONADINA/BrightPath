import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';

/**
 * JSS subject-pathway selection reads.
 *
 * The schema has no student-pathway-selection table, so a student can never have
 * a stored selection. Rather than 404, this returns null (the portal consumes
 * `StudentPathwaySelection | null` and renders a "no selection yet" state). The
 * student is still tenant-verified first so the endpoint cannot be used as a
 * cross-tenant existence oracle.
 */
@Injectable()
export class InstitutionJssPathwayService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  async studentPathway(userId: string, studentId: string): Promise<null> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    await assertStudentInTenant(this.prisma, tenantId, studentId);
    // No pathway-selection store exists → no current selection.
    return null;
  }
}
