import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { university_hostels } from '@prisma/client';
import { activeLeafSchools } from '../auth/role-grants/school-capability-grants.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  AmendHostelDto,
  CreateHostelDto,
} from './dto/tertiary-accommodation.dto';
import type { HostelViewDto } from './dto/tertiary-accommodation-response.dto';
import type { AccommodationActor } from './tertiary-accommodation.actor';
import {
  accommodationWrite,
  findHostel,
  HELD_ALLOCATION,
  recordAccommodationFact,
} from './tertiary-accommodation.helper';
import { recordAuthor, touchDraft } from './tertiary-stay.helper';
import { hostelView } from './tertiary-accommodation.view';

/** A repeated create is the same request only when every field agrees. */
function sameHostel(row: university_hostels, dto: CreateHostelDto): boolean {
  return (
    row.hostel_name === dto.hostel_name &&
    (row.hostel_type ?? null) === (dto.hostel_type ?? null) &&
    (row.location ?? null) === (dto.location ?? null) &&
    (row.mess_attached ?? false) === (dto.mess_attached ?? false)
  );
}

/** Feature 06 FR-014 (J088): the hostel lifecycle. Nothing is deleted. */
@Injectable()
export class TertiaryHostelsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    actor: AccommodationActor,
    dto: CreateHostelDto,
  ): Promise<HostelViewDto> {
    const schoolId = dto.organization_id;
    if (!actor.schools.includes(schoolId)) {
      throw new NotFoundException('School not found');
    }
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const leaves = await activeLeafSchools(tx, actor.tenantId, [schoolId]);
      if (!leaves.has(schoolId)) {
        throw new NotFoundException('School not found');
      }
      const existing = await tx.university_hostels.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          hostel_code: dto.hostel_code,
        },
      });
      if (existing) {
        if (sameHostel(existing, dto)) return hostelView(existing);
        throw new ConflictException('The hostel code is already in use.');
      }
      const created = await tx.university_hostels.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: schoolId,
          hostel_code: dto.hostel_code,
          hostel_name: dto.hostel_name,
          hostel_type: dto.hostel_type ?? null,
          location: dto.location ?? null,
          mess_attached: dto.mess_attached ?? false,
          total_rooms: 0,
          total_capacity: 0,
          current_occupancy: 0,
          is_active: true,
          drafted_by: actor.actorId,
        },
      });
      await recordAuthor(tx, actor, created);
      await recordAccommodationFact(tx, actor, {
        schoolId,
        action: 'tertiary.hostel.created',
        resourceType: 'Hostel',
        resourceId: created.id,
      });
      return hostelView(created);
    });
  }

  async amend(
    actor: AccommodationActor,
    hostelId: string,
    dto: AmendHostelDto,
  ): Promise<HostelViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      await touchDraft(tx, actor, hostel);
      const amended = await tx.university_hostels.update({
        where: { id: hostel.id, tenant_id: actor.tenantId },
        data: {
          hostel_name: dto.hostel_name,
          hostel_type: dto.hostel_type,
          location: dto.location,
          mess_attached: dto.mess_attached,
          updated_at: new Date(),
        },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: 'tertiary.hostel.amended',
        resourceType: 'Hostel',
        resourceId: hostel.id,
      });
      return hostelView(amended);
    });
  }

  retire(actor: AccommodationActor, hostelId: string): Promise<HostelViewDto> {
    return this.setActive(actor, hostelId, false);
  }

  reopen(actor: AccommodationActor, hostelId: string): Promise<HostelViewDto> {
    return this.setActive(actor, hostelId, true);
  }

  private setActive(
    actor: AccommodationActor,
    hostelId: string,
    active: boolean,
  ): Promise<HostelViewDto> {
    return accommodationWrite(this.prisma, actor.tenantId, async (tx) => {
      const hostel = await findHostel(tx, actor, hostelId);
      if (hostel.is_active === active) return hostelView(hostel);
      await touchDraft(tx, actor, hostel);
      if (!active) {
        const held = await tx.hostel_allocations.count({
          where: {
            tenant_id: actor.tenantId,
            hostel_rooms: { hostel_id: hostel.id },
            ...HELD_ALLOCATION,
          },
        });
        if (held > 0) {
          throw new ConflictException(
            `The hostel still has ${held} allocated or resident learners.`,
          );
        }
      }
      const changed = await tx.university_hostels.update({
        where: { id: hostel.id, tenant_id: actor.tenantId },
        data: { is_active: active, updated_at: new Date() },
      });
      await recordAccommodationFact(tx, actor, {
        schoolId: hostel.organization_id,
        action: active ? 'tertiary.hostel.reopened' : 'tertiary.hostel.retired',
        resourceType: 'Hostel',
        resourceId: hostel.id,
      });
      return hostelView(changed);
    });
  }
}
