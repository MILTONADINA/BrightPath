import type { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  canTransition,
  isDiscoverable,
  type AlumniAudience,
  type AlumniDirectoryState,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertSameIntent,
  auditConsentEvent,
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';
import {
  grantTable,
  latestGrant,
  writeGrantVersionTx,
} from './alumni-grant-versioning.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - directory lifecycle (FR-011, US-50.2).
 * No row means private. Every transition is a new append-only version with
 * actor, authority and the server instant; publication names the exact
 * DIRECTORY grant version it relies on, so a revoked, expired or replaced
 * grant leaves the profile undiscoverable (a stale publication exposes
 * nothing).
 */

export interface DirectoryTransitionInput {
  intent_id: string;
  expected_version: number;
  /** Publication only: the DIRECTORY grant the subject gives. */
  grant?: { audience: AlumniAudience; window_start: Date; window_end: Date };
  expected_grant_version?: number;
}

const AUTHORITY: Record<AlumniConsentCtx['actorKind'], string> = {
  SUBJECT: 'subject_grant',
  STAFF: 'staff_capability',
};

async function latestState(
  tx: Prisma.TransactionClient | AlumniConsentDeps['prisma'],
  ctx: AlumniConsentCtx,
) {
  return tx.alumni_directory_states.findFirst({
    where: scopedWhere(ctx),
    orderBy: { version: 'desc' },
  });
}

export async function transitionDirectory(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  to: AlumniDirectoryState,
  input: DirectoryTransitionInput,
) {
  const now = deps.now();
  return deps.prisma.$transaction(async (tx) => {
    const replay = await tx.alumni_directory_states.findFirst({
      where: {
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
        intent_id: input.intent_id,
      },
    });
    if (
      assertSameIntent(replay as unknown as Record<string, unknown> | null, {
        alumni_id: ctx.alumniId,
        state: to,
      })
    ) {
      return replay!;
    }
    const latest = await latestState(tx, ctx);
    if ((latest?.version ?? 0) !== input.expected_version) {
      throw new DomainException(
        ErrorCode.ALUMNI_GRANT_VERSION_CONFLICT,
        'The directory state changed since it was read',
        { current_version: latest?.version ?? 0 },
      );
    }
    const from = (latest?.state ?? 'NONE') as AlumniDirectoryState | 'NONE';
    if (!canTransition(ctx.actorKind, from, to)) {
      throw new DomainException(
        ErrorCode.ALUMNI_DIRECTORY_TRANSITION_INVALID,
        'That directory transition is not allowed',
        { from, to },
      );
    }
    let grantVersion: number | null = null;
    if (to === 'PUBLISHED') {
      if (!input.grant) {
        throw new DomainException(
          ErrorCode.ALUMNI_CONSENT_REQUIRED,
          'Publication requires an explicit directory grant',
        );
      }
      const grant = await writeGrantVersionTx(
        deps,
        tx,
        ctx,
        {
          table: 'alumni_purpose_grants',
          key: { purpose: 'DIRECTORY' },
          intentId: `${input.intent_id}:grant`,
          expectedVersion: input.expected_grant_version ?? 0,
          grant: input.grant,
          auditEvent: 'alumni.grant.created',
        },
        now,
      );
      grantVersion = grant!.version;
    } else if (to === 'WITHDRAWN') {
      // Withdrawal revokes the DIRECTORY grant so no projection can reuse it.
      const current = await latestGrant(
        grantTable(tx, 'alumni_purpose_grants'),
        ctx,
        { purpose: 'DIRECTORY' },
      );
      if (current && !current.revoked_at) {
        await writeGrantVersionTx(
          deps,
          tx,
          ctx,
          {
            table: 'alumni_purpose_grants',
            key: { purpose: 'DIRECTORY' },
            intentId: `${input.intent_id}:revoke`,
            expectedVersion: current.version,
            auditEvent: 'alumni.grant.revoked',
            withdrawalCause: 'DIRECTORY_WITHDRAWN',
          },
          now,
        );
      }
    }
    const row = await tx.alumni_directory_states.create({
      data: {
        ...scopedWhere(ctx),
        version: (latest?.version ?? 0) + 1,
        state: to,
        grant_version: grantVersion,
        actor_kind: ctx.actorKind,
        actor_id: ctx.actorUserId,
        authority: AUTHORITY[ctx.actorKind],
        effective_at: now,
        intent_id: input.intent_id,
      },
    });
    await auditConsentEvent(
      deps,
      ctx,
      `alumni.directory.${to.toLowerCase()}`,
      row.id,
      { version: row.version },
      tx,
    );
    return row;
  });
}

/** FR-011: discoverable only when PUBLISHED under its still-effective grant. */
export async function readDirectoryStatus(
  deps: Pick<AlumniConsentDeps, 'prisma' | 'now'>,
  ctx: AlumniConsentCtx,
) {
  const at = deps.now();
  const [latest, grant] = await Promise.all([
    latestState(deps.prisma, ctx),
    latestGrant(grantTable(deps.prisma, 'alumni_purpose_grants'), ctx, {
      purpose: 'DIRECTORY',
    }),
  ]);
  return {
    state: (latest?.state ?? 'PRIVATE') as AlumniDirectoryState | 'PRIVATE',
    version: latest?.version ?? 0,
    discoverable: isDiscoverable(
      latest
        ? {
            state: latest.state as AlumniDirectoryState,
            grant_version: latest.grant_version,
          }
        : null,
      grant,
      at,
    ),
  };
}
