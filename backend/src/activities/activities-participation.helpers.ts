import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { isUniqueViolation } from './activities-leaf.helper';

/**
 * FR-008 legacy leaf scope (activity_participation.organization_id, migration
 * *_activity_legacy_leaf_scope.sql). Every read and write predicates tenant_id
 * AND the resolved leaf organization_id. A row whose organization_id is NULL
 * (unbackfilled or ambiguous) never matches an equality predicate, so it is
 * treated as not found: fail closed, never a wildcard.
 */
export interface LegacyLeaf {
  tenantId: string;
  organizationId: string;
}

// R86-04: shared activity capacity gate. LIVE-recounts the active
// participations (current_members_count is not maintained) for an activity
// inside the caller's tx and throws when the configured max_members is already
// met. MUST be called inside a Serializable $transaction so the recount is
// authoritative against concurrent enroll/revive races for the last slot.
export async function assertActivityHasCapacity(
  tx: Prisma.TransactionClient,
  activityId: string,
  leaf: LegacyLeaf,
  maxMembers: number | null,
): Promise<void> {
  if (maxMembers == null) return;
  const active = await tx.activity_participation.count({
    where: {
      activity_id: activityId,
      tenant_id: leaf.tenantId,
      organization_id: leaf.organizationId,
      status: 'active',
    },
  });
  if (active >= maxMembers) {
    throw new BadRequestException('activity is full');
  }
}

/** Scope columns are never client-writable on the legacy participation row. */
function withoutScopeColumns(
  data: Prisma.activity_participationUncheckedUpdateInput,
): Prisma.activity_participationUncheckedUpdateInput {
  const copy = { ...data };
  delete copy.tenant_id;
  delete copy.organization_id;
  delete copy.activity_id;
  delete copy.id;
  return copy;
}

/**
 * Update one legacy participation inside its tenant + leaf + activity. A miss
 * (including a NULL organization_id row) answers 404, never a broader write.
 */
export async function updateScopedParticipation(
  client: {
    activity_participation: Prisma.TransactionClient['activity_participation'];
  },
  id: string,
  activityId: string,
  leaf: LegacyLeaf,
  data: Prisma.activity_participationUncheckedUpdateInput,
) {
  const where = {
    id,
    tenant_id: leaf.tenantId,
    organization_id: leaf.organizationId,
    activity_id: activityId,
  };
  const moved = await client.activity_participation.updateMany({
    where,
    data: { ...withoutScopeColumns(data), updated_at: new Date() },
  });
  if (moved.count !== 1) {
    throw new NotFoundException('Participation record not found');
  }
  return client.activity_participation.findFirstOrThrow({ where });
}

// R86-04: revive-path capacity gate. Reviving an inactive participation back to
// 'active' via PATCH must re-run the enroll-path capacity invariant, otherwise it
// over-fills past max_members. The recount + update share one Serializable
// $transaction (TOCTOU defence, mirroring enrollStudent).
export function reviveParticipation(
  prisma: PrismaService,
  id: string,
  leaf: LegacyLeaf,
  activityId: string,
  data: Prisma.activity_participationUncheckedUpdateInput,
) {
  return prisma.$transaction(
    async (tx) => {
      const activity = await tx.extra_curricular_activities.findFirst({
        where: {
          id: activityId,
          tenant_id: leaf.tenantId,
          organization_id: leaf.organizationId,
        },
        select: { max_members: true },
      });
      if (!activity) throw new NotFoundException('Activity not found');
      await assertActivityHasCapacity(
        tx,
        activityId,
        leaf,
        activity.max_members,
      );
      return updateScopedParticipation(tx, id, activityId, leaf, data);
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
  );
}

/**
 * Active legacy participations of one learner, bounded and predicated on the
 * learner's own leaf (FR-008). A learner without a leaf yields 404.
 */
export async function findStudentActiveParticipations(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
) {
  const student = await prisma.students.findFirst({
    where: { id: studentId, tenant_id: tenantId, deleted_at: null },
    select: { organization_id: true },
  });
  if (!student?.organization_id) {
    throw new NotFoundException('Student not found');
  }
  return prisma.activity_participation.findMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      organization_id: student.organization_id,
      status: 'active',
      extra_curricular_activities: {
        tenant_id: tenantId,
        organization_id: student.organization_id,
      },
    },
    include: { extra_curricular_activities: true },
    take: 100,
  });
}

/** Leaf of a scope-checked legacy participation: its activity's school. */
export function participationLeaf(
  tenantId: string,
  participation: { extra_curricular_activities: { organization_id: string } },
): LegacyLeaf {
  return {
    tenantId,
    organizationId: participation.extra_curricular_activities.organization_id,
  };
}

/** The tenant's current academic year, or 400 when none is marked current. */
export async function currentAcademicYearId(
  tx: Prisma.TransactionClient,
  tenantId: string,
): Promise<string> {
  const currentYear = await tx.academic_years.findFirst({
    where: { tenant_id: tenantId, is_current: true },
    select: { id: true },
  });
  if (!currentYear) {
    throw new BadRequestException(
      'No current academic year found. Please specify academicYearId.',
    );
  }
  return currentYear.id;
}

/**
 * An unscoped (NULL organization_id) legacy row can still hold the
 * (activity, student, year) unique slot: fail closed with 409 instead of
 * adopting or overwriting it.
 */
export function failClosedOnUnscopedSlot(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new ConflictException('Participation record awaits scope repair');
  }
  throw error;
}
