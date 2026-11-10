import type { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * feature-36 FR-015 (BP-SCHOOL-MOVE-001). Reparents one leaf school under a
 * group organization of the SAME tenant.
 *
 * Authority: the caller must hold a role row scoped to the leaf (source) AND
 * a role row covering the destination group. Source-only and destination-only
 * grants are refused. A foreign tenant's leaf or destination resolves to null
 * (404), never to a distinguishable refusal.
 *
 * Atomicity: the leaf row is locked (FOR UPDATE), `expected_parent_organization_id`
 * is a compare-and-set on the current parent, and the parent change and the
 * append-only school_moves row commit together or not at all, so a partial
 * reparent is never observable.
 */
export interface SchoolMoveInput {
  tenantId: string;
  organizationId: string;
  destinationOrganizationId: string;
  expectedParentOrganizationId: string | null;
  intentId: string;
  actorId: string | null;
  actorScope: ActorOrganizationScope;
}

export interface SchoolMoveResult {
  organizationId: string;
  fromParentOrganizationId: string | null;
  toParentOrganizationId: string;
  replayed: boolean;
}

/** Bounded ancestor walk; ADR-006 topology is two levels deep, so this is generous. */
const MAX_ANCESTOR_DEPTH = 16;

function destinationInvalid(): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_MOVE_DESTINATION_INVALID,
    'The destination must be a group of this tenant that is not a school.',
  );
}

function baseConflict(): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_MOVE_BASE_CONFLICT,
    'The school parent changed. Reload and retry with the current parent.',
  );
}

function intentConflict(): DomainException {
  return new DomainException(
    ErrorCode.SCHOOL_MOVE_INTENT_CONFLICT,
    'This request id was already used for a different school move.',
  );
}

/** Returns null when the leaf or destination is not found in this tenant. */
export function moveSchoolLeaf(
  prisma: PrismaService,
  input: SchoolMoveInput,
): Promise<SchoolMoveResult | null> {
  return prisma.$transaction(async (tx) => {
    const leaf = await tx.organizations.findFirst({
      where: { id: input.organizationId, tenant_id: input.tenantId },
      select: { id: true, parent_organization_id: true },
    });
    if (!leaf) return null;
    const school = await tx.schools.findFirst({
      where: { organization_id: leaf.id, tenant_id: input.tenantId },
      select: { id: true },
    });
    if (!school) return null;

    // Source and destination authority are both required before any write.
    assertScopeCoversOrganization(input.actorScope, leaf.id, 'that school');
    assertScopeCoversOrganization(
      input.actorScope,
      input.destinationOrganizationId,
      'the destination group',
    );

    await tx.$queryRaw`SELECT id FROM public.organizations WHERE id = ${leaf.id}::uuid AND tenant_id = ${input.tenantId}::uuid FOR UPDATE`;

    const replay = await tx.school_moves.findFirst({
      where: { tenant_id: input.tenantId, intent_id: input.intentId },
      select: {
        organization_id: true,
        from_parent_organization_id: true,
        to_parent_organization_id: true,
      },
    });
    if (replay) {
      if (
        replay.organization_id !== leaf.id ||
        replay.to_parent_organization_id !== input.destinationOrganizationId
      ) {
        throw intentConflict();
      }
      return {
        organizationId: leaf.id,
        fromParentOrganizationId: replay.from_parent_organization_id,
        toParentOrganizationId: replay.to_parent_organization_id,
        replayed: true,
      };
    }

    const destination = await tx.organizations.findFirst({
      where: { id: input.destinationOrganizationId, tenant_id: input.tenantId },
      select: { id: true },
    });
    if (!destination) return null;

    // A stale base is reported before destination legality: the loser of a race
    // learns that the parent moved, not a derived topology refusal.
    const fromParentOrganizationId = leaf.parent_organization_id;
    if (fromParentOrganizationId !== input.expectedParentOrganizationId) {
      throw baseConflict();
    }
    await assertLegalDestination(tx, input, leaf.id);

    const moved = await tx.organizations.updateMany({
      where: {
        id: leaf.id,
        tenant_id: input.tenantId,
        parent_organization_id: input.expectedParentOrganizationId,
      },
      data: { parent_organization_id: input.destinationOrganizationId },
    });
    if (moved.count !== 1) throw baseConflict();

    await tx.school_moves.create({
      data: {
        tenant_id: input.tenantId,
        organization_id: leaf.id,
        from_parent_organization_id: fromParentOrganizationId,
        to_parent_organization_id: input.destinationOrganizationId,
        intent_id: input.intentId,
        actor_id: input.actorId,
      },
    });
    return {
      organizationId: leaf.id,
      fromParentOrganizationId,
      toParentOrganizationId: input.destinationOrganizationId,
      replayed: false,
    };
  });
}

/**
 * The destination must be a non-school group of this tenant, must not be the
 * leaf itself or already its parent, and must not sit beneath the leaf.
 */
async function assertLegalDestination(
  tx: Pick<Prisma.TransactionClient, 'schools' | 'organizations'>,
  input: SchoolMoveInput,
  leafId: string,
): Promise<void> {
  const destinationId = input.destinationOrganizationId;
  if (destinationId === leafId) throw destinationInvalid();
  if (destinationId === input.expectedParentOrganizationId) {
    throw destinationInvalid();
  }
  const destinationSchool = await tx.schools.findFirst({
    where: { organization_id: destinationId, tenant_id: input.tenantId },
    select: { id: true },
  });
  if (destinationSchool) throw destinationInvalid();

  let cursor: string | null = destinationId;
  for (let depth = 0; cursor !== null && depth < MAX_ANCESTOR_DEPTH; depth++) {
    const node: { id: string; parent_organization_id: string | null } | null =
      await tx.organizations.findFirst({
        where: { id: cursor, tenant_id: input.tenantId },
        select: { id: true, parent_organization_id: true },
      });
    if (!node) return;
    if (node.id === leafId) throw destinationInvalid();
    cursor = node.parent_organization_id;
  }
  if (cursor !== null) throw destinationInvalid();
}
