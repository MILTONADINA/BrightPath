import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AssignTertiaryInvigilatorDto,
  CreateExamVenueDto,
} from './dto/university-exams.dto';

/**
 * UniversityExamVenuesService — tertiary exam venues + invigilator
 * assignments. Tenant comes from the caller JWT, never the body.
 */
@Injectable()
export class UniversityExamVenuesService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException('No tenant resolved for caller');
    }
    return profile.tenant_id;
  }

  // ---- Venues ----
  async listVenues(userId: string) {
    const tenantId = await this.resolveTenant(userId);
    return this.prisma.university_exam_venues.findMany({
      where: { tenant_id: tenantId },
      orderBy: { venue_name: 'asc' },
      take: 100,
    });
  }

  async createVenue(userId: string, dto: CreateExamVenueDto) {
    const tenantId = await this.resolveTenant(userId);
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
  async assignInvigilator(userId: string, dto: AssignTertiaryInvigilatorDto) {
    const tenantId = await this.resolveTenant(userId);

    // The timetable slot must belong to the caller's tenant.
    const slot = await this.prisma.university_exam_timetable.findFirst({
      where: { id: dto.tertiary_exam_timetable_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!slot) {
      throw new NotFoundException('Exam timetable slot not found for tenant');
    }

    // The staff member must belong to the caller's tenant.
    const staff = await this.prisma.staff.findFirst({
      where: { id: dto.staff_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!staff) {
      throw new NotFoundException('Staff member not found for this tenant');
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

    // R74-14: block duplicate assignments. The findFirst pre-check covers the
    // common case, but it is a TOCTOU read-then-create: two concurrent assigns
    // can both pass it and double-insert. The durable backstop is the
    // OWNER-GATED partial unique index
    //   university_exam_invigilators_slot_staff_key
    //   (tertiary_exam_timetable_id, staff_id) WHERE both NOT NULL
    // (see supabase/migrations/<ts>_r74_race_unique_indexes.sql). Once that
    // index exists, a true race surfaces as P2002 on the create below and we
    // map it to the SAME ConflictException the findFirst path returns.
    const existing = await this.prisma.university_exam_invigilators.findFirst({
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

    try {
      return await this.prisma.university_exam_invigilators.create({
        data: {
          tenant_id: tenantId,
          tertiary_exam_timetable_id: dto.tertiary_exam_timetable_id,
          staff_id: dto.staff_id,
          exam_venue_id: dto.exam_venue_id ?? null,
        },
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
