import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { assertStudentInTenant } from '../../counseling/counseling.helpers';
import { SelectPathwayDto } from '../dto/select-pathway.dto';
import { APP_ROLES } from '../../auth/app-roles';
import {
  assertLearnerReadable,
  assertLearnerWritable,
  INSTITUTION_STAFF_ROLES,
} from './institution-learner-scope.helper';

/**
 * JSS subject-pathway selection reads + writes, backed by
 * student_pathway_selections. Tenant is resolved from the caller's profile and
 * the referenced student is always verified in-tenant first, so the endpoints
 * cannot be used as a cross-tenant existence oracle.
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

  /** The student's most recent pathway selection, or null if none. */
  async studentPathway(userId: string, studentId: string) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) return null;
    await assertStudentInTenant(this.prisma, tenantId, studentId);
    // A learner of another school answers as one that does not exist.
    await assertLearnerReadable(this.prisma, tenantId, userId, studentId).catch(
      (error: unknown) => {
        if (!(error instanceof ForbiddenException)) throw error;
        throw new NotFoundException(`Student ${studentId} not found`);
      },
    );
    return this.prisma.student_pathway_selections.findFirst({
      where: { tenant_id: tenantId, student_id: studentId },
      orderBy: { created_at: 'desc' },
    });
  }

  /** Record a new (pending) pathway selection for a tenant student. */
  async selectPathway(userId: string, dto: SelectPathwayDto) {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    // Verify the student is in the caller's tenant before writing, and in one of
    // the caller's schools.
    await assertStudentInTenant(this.prisma, tenantId, dto.student_id);
    await assertLearnerWritable(this.prisma, tenantId, userId, dto.student_id, [
      ...INSTITUTION_STAFF_ROLES,
      APP_ROLES.COUNSELOR,
    ]);
    // academic_years is tenant-scoped — a caller-supplied academic_year_id must
    // belong to the caller's tenant too (mirrors enrollment-bulk-fk-guard R18-05),
    // else a tenant could reference another tenant's academic year.
    const ay = await this.prisma.academic_years.findFirst({
      where: { id: dto.academic_year_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!ay) throw new BadRequestException('Academic year not found in tenant');
    const pathway = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM subject_pathways
      WHERE id = ${dto.pathway_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND is_active = TRUE
      LIMIT 1
    `;
    if (pathway.length === 0) {
      throw new BadRequestException('Active pathway not found in tenant');
    }
    return this.prisma.student_pathway_selections.create({
      data: {
        tenant_id: tenantId,
        student_id: dto.student_id,
        pathway_id: dto.pathway_id,
        academic_year_id: dto.academic_year_id,
        selected_electives: dto.selected_electives ?? [],
        ...(dto.selection_date
          ? { selection_date: new Date(dto.selection_date) }
          : {}),
        // A new selection is always pending and cannot self-approve.
        status: 'pending',
      },
    });
  }
}
