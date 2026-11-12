import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';
import { resolveLibraryActorScope } from './library-organization-scope.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

/** Roles that hold `library.fine.assess` / `library.fine.decide-appeal` today. */
export const FINE_ROLES = ['admin', 'librarian'] as const;

export type LateAppealRule = 'refuse' | 'review';

export interface PublishFinePolicyArgs {
  tenantId: string;
  actorUserId: string;
  organizationId: string;
  currency: string;
  maxAmountPerSource: string;
  appealWindowDays: number;
  lateAppealRule: LateAppealRule;
  intentId: string;
}

/**
 * BP-LIBRARY-FINE-ASSESS-001. Publishes the next version of a school's fine
 * policy. The version number is server-derived (latest + 1); the unique key
 * decides a publish race, and the loser is a conflict. The policy is the only
 * source of currency, headroom cap, appeal window and late-appeal rule: there
 * is no code default, so a school with no published version cannot assess.
 */
export async function publishLibraryFinePolicy(
  prisma: PrismaService,
  args: PublishFinePolicyArgs,
) {
  const scope = await resolveLibraryActorScope(
    prisma,
    args.tenantId,
    args.actorUserId,
    [...FINE_ROLES],
  );
  assertScopeCoversOrganization(scope, args.organizationId);
  const { tenantId, actorUserId, organizationId } = args;
  const payload = {
    organization_id: organizationId,
    currency: args.currency,
    max_amount_per_source: args.maxAmountPerSource,
    appeal_window_days: args.appealWindowDays,
    late_appeal_rule: args.lateAppealRule,
  };
  return prisma
    .$transaction((tx) =>
      runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId,
          operation: 'fine-policy.publish',
          intentId: args.intentId,
        },
        libraryIntentDigest('fine-policy.publish', payload),
        async () => {
          const latest = await tx.library_fine_policy_versions.findFirst({
            where: { tenant_id: tenantId, organization_id: organizationId },
            orderBy: { version: 'desc' },
            select: { version: true },
          });
          const row = await tx.library_fine_policy_versions.create({
            data: {
              tenant_id: tenantId,
              organization_id: organizationId,
              version: (latest?.version ?? 0) + 1,
              currency: args.currency,
              max_amount_per_source: new Prisma.Decimal(
                args.maxAmountPerSource,
              ),
              appeal_window_days: args.appealWindowDays,
              late_appeal_rule: args.lateAppealRule,
              published_by: actorUserId,
            },
          });
          await auditLibraryMutation(tx, {
            tenantId,
            actorUserId,
            schoolId: organizationId,
            action: 'CREATE',
            resourceType: 'LibraryFinePolicy',
            resourceId: row.id,
            changes: { operation: 'fine-policy.publish' },
          });
          return row;
        },
        (id) =>
          tx.library_fine_policy_versions.findFirst({
            where: { id, tenant_id: tenantId },
          }),
      ),
    )
    .catch((err: unknown) => {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new DomainException(
          ErrorCode.LIBRARY_FINE_POLICY_CONFLICT,
          'Fine policy version was published concurrently; retry',
        );
      }
      throw err;
    });
}
