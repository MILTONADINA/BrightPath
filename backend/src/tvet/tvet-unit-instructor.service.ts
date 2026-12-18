import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AssignCompetencyInstructorDto } from './dto/assign-competency-instructor.dto';
import {
  competencyUnitOrganizationWhere,
  TvetOrganizationCaller,
  unitInstructorOrganizationWhere,
} from './tvet-organization-scope.helper';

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

  async assign(
    dto: AssignCompetencyInstructorDto,
    userId: string,
    caller?: TvetOrganizationCaller,
  ) {
    const tenantId = await this.resolveTenantId(userId);

    const unit = await this.prisma.competency_units.findFirst({
      where: {
        id: dto.unitId,
        tenant_id: tenantId,
        ...(caller
          ? competencyUnitOrganizationWhere(caller.organizationScope)
          : {}),
      },
      select: { id: true, programs: { select: { organization_id: true } } },
    });
    if (!unit) {
      throw new NotFoundException('Competency unit not found for this tenant');
    }

    const instructor = await this.prisma.staff.findFirst({
      where: {
        id: dto.instructorId,
        tenant_id: tenantId,
        ...(caller?.organizationScope.tenantWide
          ? {}
          : caller
            ? {
                organization_id: {
                  in: caller.organizationScope.organizationIds,
                },
              }
            : {}),
      },
      select: { id: true, organization_id: true },
    });
    if (!instructor) {
      throw new NotFoundException('Instructor not found for this tenant');
    }
    if (unit.programs.organization_id !== instructor.organization_id) {
      throw new BadRequestException(
        'Competency unit and instructor must belong to the same organization',
      );
    }

    const assignmentOrganizationWhere = caller
      ? unitInstructorOrganizationWhere(caller.organizationScope)
      : {};

    // Idempotent: reactivate / return the existing active assignment instead of
    // duplicating it. The find-existing + create are wrapped in a single
    // $transaction to narrow the TOCTOU window; the durable, race-proof
    // backstop is the OWNER-GATED unique index
    //   tvet_unit_instructor_assignments_unit_instructor_key
    //   (tenant_id, competency_unit_id, instructor_id)
    // (see docs/audit/proposed-migrations/r85_assignment_unique_indexes.sql).
    // Once that index exists a true race surfaces as P2002 on the create and
    // we re-read + return the row the winning transaction inserted.
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.tvet_unit_instructor_assignments.findFirst({
          where: {
            tenant_id: tenantId,
            competency_unit_id: dto.unitId,
            instructor_id: dto.instructorId,
            ...assignmentOrganizationWhere,
          },
          select: { id: true, is_active: true },
        });

        if (existing) {
          if (!existing.is_active) {
            return tx.tvet_unit_instructor_assignments.update({
              where: { id: existing.id, tenant_id: tenantId },
              data: { is_active: true, updated_at: new Date() },
            });
          }
          return tx.tvet_unit_instructor_assignments.findUniqueOrThrow({
            where: { id: existing.id, tenant_id: tenantId },
          });
        }

        return tx.tvet_unit_instructor_assignments.create({
          data: {
            tenant_id: tenantId,
            competency_unit_id: dto.unitId,
            instructor_id: dto.instructorId,
            is_active: true,
          },
        });
      });
    } catch (err) {
      // Race backstop: a concurrent assign won and the unique index rejected
      // this insert with P2002. Return the existing row instead of erroring.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        return this.prisma.tvet_unit_instructor_assignments.findFirstOrThrow({
          where: {
            tenant_id: tenantId,
            competency_unit_id: dto.unitId,
            instructor_id: dto.instructorId,
            ...assignmentOrganizationWhere,
          },
        });
      }
      throw err;
    }
  }
}
