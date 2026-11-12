import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignTertiaryInvigilatorDto,
  CreateExamVenueDto,
} from './dto/university-exams.dto';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { currentStaffAuthorityWhere } from './university-exam-invigilator-lifecycle.helper';

/**
 * UniversityExamVenuesService — tertiary exam venues + invigilator
 * assignments. Tenant comes from the caller JWT, never the body.
 */
@Injectable()
export class UniversityExamVenuesService {
  constructor(private readonly prisma: PrismaService) {}

  // ---- Venues ----
  async listVenues(context: UniversityAuthorizationContext) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.university_exam_venues.findMany({
      where: { tenant_id: tenantId },
      orderBy: { venue_name: 'asc' },
      take: 100,
    });
  }

  async createVenue(
    context: UniversityAuthorizationContext,
    dto: CreateExamVenueDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    return this.prisma.university_exam_venues.create({
      data: {
        tenant_id: tenantId,
        venue_name: dto.venue_name.trim(),
        capacity: dto.capacity,
        location: dto.location?.trim() ?? null,
        is_active: dto.is_active ?? true,
      },
    });
  }

  // ---- Invigilators ----
  async assignInvigilator(
    context: UniversityAuthorizationContext,
    dto: AssignTertiaryInvigilatorDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;

    // The timetable slot must belong to the caller's tenant.
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: dto.tertiary_exam_timetable_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }

    // The staff member must belong to the caller's tenant and hold current
    // authority (FR-011): contract-end and employment status are checked the
    // same way as replacement, and a lapsed person is refused with no write.
    const staff = await this.prisma.staff.findFirst({
      where: { id: dto.staff_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found for this tenant');
    }
    const authoritative = await this.prisma.staff.findFirst({
      where: {
        id: dto.staff_id,
        tenant_id: tenantId,
        ...currentStaffAuthorityWhere(new Date()),
      },
      select: { id: true },
    });
    if (!authoritative) {
      throw new ConflictException(
        'Staff authority is not current for this tenant',
      );
    }

    if (dto.exam_venue_id) {
      const venue = await this.prisma.university_exam_venues.findFirst({
        where: { id: dto.exam_venue_id, tenant_id: tenantId },
        select: { id: true },
      });
      if (!venue) {
        throw new NotFoundException('Exam venue not found for this tenant');
      }
    }

    // R74-14 / R85: block duplicate assignments. The find-existing + create are
    // wrapped in a single $transaction to narrow the TOCTOU window: without it
    // two concurrent assigns can both pass the findFirst pre-check and
    // double-insert. The durable, race-proof backstop is the OWNER-GATED
    // PARTIAL unique index
    //   university_exam_invigilators_slot_staff_key
    //   (tenant_id, tertiary_exam_timetable_id, staff_id)
    //   WHERE tertiary_exam_timetable_id IS NOT NULL AND staff_id IS NOT NULL
    // (see docs/audit/proposed-migrations/r85_assignment_unique_indexes.sql —
    // both columns are NULLABLE so the index must be PARTIAL). Once that index
    // exists, a true race surfaces as P2002 on the create and we map it to the
    // SAME ConflictException the findFirst path returns.
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.university_exam_invigilators.findFirst({
          where: {
            tenant_id: tenantId,
            tertiary_exam_timetable_id: dto.tertiary_exam_timetable_id,
            staff_id: dto.staff_id,
          },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException(
            'This staff member is already assigned to the slot',
          );
        }

        return tx.university_exam_invigilators.create({
          data: {
            tenant_id: tenantId,
            tertiary_exam_timetable_id: dto.tertiary_exam_timetable_id,
            staff_id: dto.staff_id,
            exam_venue_id: dto.exam_venue_id ?? null,
            lifecycle_status: 'offered',
          },
        });
      });
    } catch (err) {
      // Race backstop: the unique index rejected a concurrent duplicate.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'This staff member is already assigned to the slot',
        );
      }
      throw err;
    }
  }
}
