import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/** Roles that reach the school scope for `library.reserve` today (no authority by themselves). */
export const RESERVATION_POLICY_ROLES = ['admin', 'librarian'] as const;

export interface PublishReservationPolicyArgs {
  tenantId: string;
  actorUserId: string;
  organizationId: string;
  holdHours: number;
  intentId: string;
}

/**
 * US-23.4 / LB-07. The hold period of a reservation is a versioned, published
 * policy record of the school. It has no code default: with no published
 * version the reservation is refused (LIBRARY_RESERVATION_POLICY_NOT_PUBLISHED)
 * and the caller can never supply the expiry.
 */
export async function resolveReservationHold(
  tx: Prisma.TransactionClient,
  tenantId: string,
  organizationId: string,
): Promise<{ policyVersionId: string; holdHours: number }> {
  const latest = await tx.library_reservation_policy_versions.findFirst({
    where: { tenant_id: tenantId, organization_id: organizationId },
    orderBy: { version: 'desc' },
    select: { id: true, hold_hours: true },
  });
  if (!latest) {
    throw new DomainException(
      ErrorCode.LIBRARY_RESERVATION_POLICY_NOT_PUBLISHED,
      'No reservation policy is published for this school',
    );
  }
  return { policyVersionId: latest.id, holdHours: latest.hold_hours };
}

/**
 * Publishes the next reservation policy version of a school. The version is
 * server-derived (latest + 1); the unique key decides a publish race and the
 * loser is a conflict. The audit fact is written in the same transaction.
 */
export async function publishLibraryReservationPolicy(
  prisma: PrismaService,
  args: PublishReservationPolicyArgs,
) {
  const scope = await resolveLibraryActorScope(
    prisma,
    args.tenantId,
    args.actorUserId,
    [...RESERVATION_POLICY_ROLES],
  );
  assertScopeCoversOrganization(scope, args.organizationId);
  const { tenantId, actorUserId, organizationId } = args;
  return prisma
    .$transaction((tx) =>
      runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId,
          operation: 'reservation-policy.publish',
          intentId: args.intentId,
        },
        libraryIntentDigest('reservation-policy.publish', {
          organization_id: organizationId,
          hold_hours: args.holdHours,
        }),
        async () => {
          const latest = await tx.library_reservation_policy_versions.findFirst(
            {
              where: { tenant_id: tenantId, organization_id: organizationId },
              orderBy: { version: 'desc' },
              select: { version: true },
            },
          );
          const row = await tx.library_reservation_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: organizationId,
              version: (latest?.version ?? 0) + 1,
              hold_hours: args.holdHours,
              published_by: actorUserId,
            },
          });
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: organizationId,
            action: 'CREATE',
            resourceType: 'LibraryReservationPolicy',
            resourceId: row.id,
            changes: { operation: 'reservation-policy.publish' },
          });
          return row;
        },
        (id) =>
          tx.library_reservation_policy_versions.findFirst({
            where: { id, tenant_id: tenantId, organization_id: organizationId },
          }),
      ),
    )
    .catch((err: unknown) => {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.LIBRARY_RESERVATION_POLICY_CONFLICT,
          'Reservation policy version was published concurrently; retry',
        );
      }
      throw err;
    });
}
