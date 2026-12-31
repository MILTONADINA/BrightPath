/**
 * Shared reads and writes of the tertiary accommodation services (feature 06
 * FR-014 to FR-018). The backend role bypasses RLS, so every read here carries
 * the tenant and the school predicate; rooms and allocations reach the school
 * through their hostel.
 */
import { NotFoundException } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { AccommodationActor } from './tertiary-accommodation.actor';

type Tx = Prisma.TransactionClient;

/**
 * One tenant lock serialises every accommodation write, so capacity, bed,
 * learner and total decisions are made against committed state (FR-015).
 */
export function accommodationWrite<T>(
  prisma: Pick<PrismaClient, '$transaction'>,
  tenantId: string,
  work: (tx: Tx) => Promise<T>,
): Promise<T> {
  return withNaturalKeyLock(prisma, 'tertiary-accommodation', [tenantId], work);
}

/**
 * Allocations that still hold their place. Written as exclusions so that an
 * unknown or missing status counts as held, never as free.
 */
export const HELD_ALLOCATION: Prisma.hostel_allocationsWhereInput = {
  OR: [
    { status: null },
    {
      AND: [
        { status: { not: 'cancelled' } },
        { status: { not: 'checked_out' } },
      ],
    },
  ],
};

export function hostelScope(actor: AccommodationActor) {
  return {
    tenant_id: actor.tenantId,
    organization_id: { in: actor.schools },
  };
}

export async function findHostel(
  tx: Pick<Tx, 'university_hostels'>,
  actor: AccommodationActor,
  hostelId: string,
) {
  const hostel = await tx.university_hostels.findFirst({
    where: { id: hostelId, ...hostelScope(actor) },
  });
  if (!hostel) throw new NotFoundException('Hostel not found');
  return hostel;
}

export async function findRoom(
  tx: Pick<Tx, 'hostel_rooms'>,
  actor: AccommodationActor,
  roomId: string,
) {
  const room = await tx.hostel_rooms.findFirst({
    where: {
      id: roomId,
      tenant_id: actor.tenantId,
      university_hostels: hostelScope(actor),
    },
    include: { university_hostels: true },
  });
  if (!room) throw new NotFoundException('Room not found');
  return room;
}

export async function findAllocation(
  tx: Pick<Tx, 'hostel_allocations'>,
  actor: AccommodationActor,
  allocationId: string,
) {
  const allocation = await tx.hostel_allocations.findFirst({
    where: {
      id: allocationId,
      tenant_id: actor.tenantId,
      hostel_rooms: {
        tenant_id: actor.tenantId,
        university_hostels: hostelScope(actor),
      },
    },
    include: { hostel_rooms: { include: { university_hostels: true } } },
  });
  if (!allocation) throw new NotFoundException('Allocation not found');
  return allocation;
}

/** The audit fact of one mutation, on the mutation's own transaction. */
export async function recordAccommodationFact(
  tx: Pick<Tx, 'audit_logs'>,
  actor: AccommodationActor,
  fact: {
    schoolId: string;
    action: string;
    resourceType: 'Hostel' | 'HostelRoom' | 'HostelAllocation' | 'HostelChange';
    resourceId: string;
    changes?: { bed_number: string | null };
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: actor.tenantId,
      user_id: actor.actorId,
      school_id: fact.schoolId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
      ...(fact.changes ? { changes: fact.changes } : {}),
    },
  });
}
