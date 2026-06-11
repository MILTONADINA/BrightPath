import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssignCompetencyInstructorDto } from './dto/assign-competency-instructor.dto';

/**
 * TvetUnitInstructorService — assign an instructor (staff) to a competency
 * unit. Tenant is ALWAYS resolved from the caller's JWT; both the unit and the
 * instructor are verified to belong to that tenant. Idempotent per the active
 * unique(competency_unit_id, instructor_id) constraint.
 */
@Injectable()
export class TvetUnitInstructorService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  async assign(dto: AssignCompetencyInstructorDto, userId: string) {
    const tenantId = await this.resolveTenantId(userId);

    const unit = await this.prisma.competency_units.findFirst({
      where: { id: dto.unitId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!unit) {
      throw new NotFoundException('Competency unit not found for this tenant');
    }

    const instructor = await this.prisma.staff.findFirst({
      where: { id: dto.instructorId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!instructor) {
      throw new NotFoundException('Instructor not found for this tenant');
    }

    // Idempotent: reactivate / return the existing active assignment instead of
    // duplicating it (unique active competency_unit_id + instructor_id).
    const existing =
      await this.prisma.tvet_unit_instructor_assignments.findFirst({
        where: {
          tenant_id: tenantId,
          competency_unit_id: dto.unitId,
          instructor_id: dto.instructorId,
        },
        select: { id: true, is_active: true },
      });

    if (existing) {
      if (!existing.is_active) {
        return this.prisma.tvet_unit_instructor_assignments.update({
          where: { id: existing.id },
          data: { is_active: true, updated_at: new Date() },
        });
      }
      return this.prisma.tvet_unit_instructor_assignments.findUniqueOrThrow({
        where: { id: existing.id },
      });
    }

    return this.prisma.tvet_unit_instructor_assignments.create({
      data: {
        tenant_id: tenantId,
        competency_unit_id: dto.unitId,
        instructor_id: dto.instructorId,
        is_active: true,
      },
    });
  }
}
