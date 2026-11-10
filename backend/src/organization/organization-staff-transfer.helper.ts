import type { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-017 (BP-STAFF-SCHOOL-TRANSFER-001). Moves one staff member from
 * their current leaf school to a SIBLING leaf school of the same tenant (both
 * leaves share one group parent).
 *
 * Authority: the caller must hold a role row covering the source school AND one
 * covering the destination school. Source-only and destination-only grants are
 * refused before any write. A foreign tenant's staff or school resolves to null
 * (404), never to a distinguishable refusal.
 *
 * Atomicity: the staff row is locked (FOR UPDATE), `expected_organization_id` is
 * a compare-and-set on the current school, and the school change and the
 * append-only staff_school_transfers row commit together, so two racing
 * transfers from one base yield exactly one attributable transition.
 */
export interface StaffSchoolTransferInput {
  tenantId: string;
  staffId: string;
  destinationOrganizationId: string;
  expectedOrganizationId: string;
  intentId: string;
  actorId: string | null;
  actorScope: ActorOrganizationScope;
}

export interface StaffSchoolTransferResult {
  staffId: string;
  fromOrganizationId: string;
  toOrganizationId: string;
  replayed: boolean;
}

function destinationInvalid(): DomainException {
  return new DomainException(
    ErrorCode.STAFF_TRANSFER_DESTINATION_INVALID,
    'The destination must be a different school that is a sibling of the current school.',
  );
}

function baseConflict(): DomainException {
  return new DomainException(
    ErrorCode.STAFF_TRANSFER_BASE_CONFLICT,
    'The staff member school changed. Reload and retry with the current school.',
  );
}

function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.STAFF_TRANSFER_INTENT_CONFLICT,
    'This request id was already used for a different staff transfer.',
  );
}

/** Returns null when the staff member or destination school is not in this tenant. */
export function transferStaffSchool(
  prisma: PrismaService,
  input: StaffSchoolTransferInput,
): Promise<StaffSchoolTransferResult | null> {
  return prisma.$transaction(async (tx) => {
    const staff = await tx.staff.findFirst({
      where: { id: input.staffId, tenant_id: input.tenantId },
      select: { id: true, organization_id: true },
    });
    if (!staff) return null;

    const sourceOrganizationId = staff.organization_id;
    // Source and destination authority are both required before any write.
    assertScopeCoversOrganization(
      input.actorScope,
      sourceOrganizationId,
      'the current staff school',
    );
    assertScopeCoversOrganization(
      input.actorScope,
      input.destinationOrganizationId,
      'the destination school',
    );
    await tx.$queryRaw`SELECT id FROM public.staff WHERE id = ${staff.id}::uuid AND tenant_id = ${input.tenantId}::uuid FOR UPDATE`;

    const replay = await tx.staff_school_transfers.findFirst({
      where: { tenant_id: input.tenantId, intent_id: input.intentId },
      select: {
        staff_id: true,
        from_organization_id: true,
        to_organization_id: true,
      },
    });
    if (replay) {
      if (
        replay.staff_id !== staff.id ||
        replay.to_organization_id !== input.destinationOrganizationId
      ) {
        throw intentConflict();
      }
      return {
        staffId: staff.id,
        fromOrganizationId: replay.from_organization_id,
        toOrganizationId: replay.to_organization_id,
        replayed: true,
      };
    }

    // A stale base is reported before destination legality.
    if (sourceOrganizationId !== input.expectedOrganizationId) {
      throw baseConflict();
    }
    const destination = await tx.organizations.findFirst({
      where: { id: input.destinationOrganizationId, tenant_id: input.tenantId },
      select: { parent_organization_id: true },
    });
    if (!destination) return null;
    await assertSiblingDestination(
      tx,
      input,
      sourceOrganizationId,
      destination.parent_organization_id,
    );

    const moved = await tx.staff.updateMany({
      where: {
        id: staff.id,
        tenant_id: input.tenantId,
        organization_id: input.expectedOrganizationId,
      },
      data: { organization_id: input.destinationOrganizationId },
    });
    if (moved.count !== 1) throw baseConflict();

    await tx.staff_school_transfers.create({
      data: {
        tenant_id: input.tenantId,
        staff_id: staff.id,
        from_organization_id: sourceOrganizationId,
        to_organization_id: input.destinationOrganizationId,
        intent_id: input.intentId,
        actor_id: input.actorId,
      },
    });
    return {
      staffId: staff.id,
      fromOrganizationId: sourceOrganizationId,
      toOrganizationId: input.destinationOrganizationId,
      replayed: false,
    };
  });
}

/**
 * The destination must be a school leaf of this tenant, distinct from the
 * source, and a sibling: it shares the source school's group parent.
 */
async function assertSiblingDestination(
  tx: Pick<Prisma.TransactionClient, 'schools' | 'organizations'>,
  input: StaffSchoolTransferInput,
  sourceOrganizationId: string,
  destinationParentId: string | null,
): Promise<void> {
  const destinationId = input.destinationOrganizationId;
  if (destinationId === sourceOrganizationId) throw destinationInvalid();

  const destinationSchool = await tx.schools.findFirst({
    where: { organization_id: destinationId, tenant_id: input.tenantId },
    select: { id: true },
  });
  if (!destinationSchool) throw destinationInvalid();

  const source = await tx.organizations.findFirst({
    where: { id: sourceOrganizationId, tenant_id: input.tenantId },
    select: { parent_organization_id: true },
  });
  if (!source) throw destinationInvalid();
  if (
    source.parent_organization_id === null ||
    destinationParentId !== source.parent_organization_id
  ) {
    throw destinationInvalid();
  }
}
