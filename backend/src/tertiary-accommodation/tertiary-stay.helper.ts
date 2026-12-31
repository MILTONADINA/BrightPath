/**
 * Feature 06 FR-019 (J088, J104): who may approve a draft, and which planned
 * days a new stay may take. Every read carries the tenant predicate and runs
 * inside the tenant's accommodation lock, so the last place has one winner.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { asDate } from './tertiary-residency.helper';

interface Drafted {
  drafted_by?: string | null;
  approved_by?: string | null;
}

/** Rows recorded before approval existed carry no drafter and are in use. */
export const awaitingApproval = (row: Drafted): boolean =>
  !!row.drafted_by && !row.approved_by;

export function assertSecondPerson(row: Drafted, actorId: string): void {
  if (row.drafted_by === actorId) {
    throw new ForbiddenException(
      'The person who recorded this cannot approve it.',
    );
  }
}

export interface Stay {
  from: string;
  to: string;
}

/** A semester or a pair of planned days; never neither, never half a pair. */
export function stayOf(dto: {
  semester_id?: string;
  stay_starts_on?: string;
  stay_ends_on?: string;
}): Stay | null {
  const { stay_starts_on: from, stay_ends_on: to } = dto;
  if (!from && !to && dto.semester_id) return null;
  if (!from || !to) {
    throw new BadRequestException('Give the first and last day of the stay.');
  }
  if (to < from) {
    throw new BadRequestException('The stay ends before it starts.');
  }
  return { from, to };
}

/** Places read per room or learner; more than this is refused, not guessed. */
export const HELD_BOUND = 1000;

interface Planned {
  stay_starts_on?: Date | null;
  stay_ends_on?: Date | null;
}

/** A row without planned days always counts. */
export const sharesDays = (row: Planned, stay: Stay): boolean =>
  (!row.stay_starts_on || row.stay_starts_on <= asDate(stay.to)) &&
  (!row.stay_ends_on || row.stay_ends_on >= asDate(stay.from));

/**
 * A direct write reaches only a draft, and whoever writes becomes its drafter.
 * Every author stays a row, and none of them may approve it.
 */
export async function touchDraft(
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; actorId: string },
  hostel: Drafted & {
    id: string;
    organization_id: string;
    version?: number | null;
  },
): Promise<void> {
  if (!awaitingApproval(hostel)) {
    throw new ConflictException(
      'This hostel is approved: propose the change for a second person.',
    );
  }
  // The drafter about to be replaced stays an author.
  if (hostel.drafted_by) {
    await recordAuthor(tx, { ...actor, actorId: hostel.drafted_by }, hostel);
  }
  await recordAuthor(tx, actor, hostel);
  await tx.university_hostels.update({
    where: { id: hostel.id, tenant_id: actor.tenantId },
    data: { drafted_by: actor.actorId, version: (hostel.version ?? 0) + 1 },
  });
}

export async function recordAuthor(
  tx: Prisma.TransactionClient,
  actor: { tenantId: string; actorId: string },
  hostel: { id: string; organization_id: string },
): Promise<void> {
  const own = {
    tenant_id: actor.tenantId,
    organization_id: hostel.organization_id,
    hostel_id: hostel.id,
    author_id: actor.actorId,
  };
  if (!(await tx.hostel_authors.findFirst({ where: own }))) {
    await tx.hostel_authors.create({ data: own });
  }
}

/** An approval names the version its author read (409 otherwise). */
export function assertReviewed(current: number | null, reviewed: number): void {
  if ((current ?? 0) !== reviewed) {
    throw new ConflictException('This changed since you opened it.');
  }
}

/** Only an approved stay that is still to come or running is billed. */
export function assertChargeable(
  row: Drafted & { status: string | null },
): void {
  if (row.status === 'cancelled') {
    throw new ConflictException('A cancelled allocation cannot be charged.');
  }
  if (row.status === 'checked_out') {
    throw new ConflictException('An ended stay cannot be charged.');
  }
  if (awaitingApproval(row)) {
    throw new ConflictException('The stay is not approved yet.');
  }
}
