import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  grantStateAt,
  type GrantState,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  assertSameIntent,
  auditConsentEvent,
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - append-only grant versions (FR-010, FR-012,
 * FR-015). A grant, a replacement and a revocation are each a NEW version
 * row; nothing is ever updated, so history stays attributable. Every write is
 * compare-and-set on the latest version (Feature 56 STATE_TRANSITION) and
 * replays by `intent_id`.
 */

export interface GrantRow {
  id: string;
  version: number;
  audience: string;
  window_start: Date;
  window_end: Date;
  revoked_at: Date | null;
  receipt_id: string;
  intent_id: string;
  alumni_id: string;
  actor_id: string | null;
}

/** Structural view of one grant table on a transaction client. */
export interface GrantTable {
  findFirst(args: {
    where: Record<string, unknown>;
    orderBy?: Record<string, 'asc' | 'desc'>;
  }): Promise<GrantRow | null>;
  findMany(args: {
    where: Record<string, unknown>;
    orderBy?: Array<Record<string, 'asc' | 'desc'>>;
    distinct?: string[];
    take?: number;
  }): Promise<Array<GrantRow & Record<string, unknown>>>;
  create(args: { data: Record<string, unknown> }): Promise<GrantRow>;
}

export type GrantTableName =
  'alumni_purpose_grants' | 'alumni_field_visibility_grants';

export function grantTable(
  client: Prisma.TransactionClient | AlumniConsentDeps['prisma'],
  name: GrantTableName,
): GrantTable {
  return (client as unknown as Record<GrantTableName, GrantTable>)[name];
}

export interface GrantWriteSpec {
  table: GrantTableName;
  /** Partition key: `{ purpose }` or `{ field, purpose, audience }`. */
  key: Record<string, string>;
  intentId: string;
  expectedVersion: number;
  /** Absent means revoke the latest version. */
  grant?: { audience: string; window_start: Date; window_end: Date };
  auditEvent: string;
  /** Revocations only: why the grant ended (FR-015 withdrawal event). */
  withdrawalCause?: AlumniGrantWithdrawalCause;
}

/**
 * FR-015 withdrawal event. Every revocation of a purpose or field grant
 * appends one row to `alumni_grant_withdrawal_events` in the SAME transaction
 * as the revocation version, so the event exists exactly when the revocation
 * does. Dependent projections (lookup, count, export, cache, queued
 * communication; features 45 to 48) consume it to purge or cancel; they must
 * still re-check the grant at evaluation time (`isPurposeAuthorized`) because
 * an expiry is a property of the window, not a write.
 */
export const ALUMNI_GRANT_WITHDRAWAL_EVENT = 'alumni.grant.withdrawn';
export type AlumniGrantWithdrawalCause = 'REVOKED' | 'DIRECTORY_WITHDRAWN';

async function emitGrantWithdrawal(
  tx: Prisma.TransactionClient,
  ctx: AlumniConsentCtx,
  spec: GrantWriteSpec,
  revocation: GrantRow,
  now: Date,
): Promise<void> {
  await tx.alumni_grant_withdrawal_events.create({
    data: {
      ...scopedWhere(ctx),
      grant_table:
        spec.table === 'alumni_purpose_grants' ? 'PURPOSE' : 'FIELD_VISIBILITY',
      grant_id: revocation.id,
      grant_version: revocation.version,
      purpose: spec.key.purpose ?? null,
      field: spec.key.field ?? null,
      audience: revocation.audience,
      cause: spec.withdrawalCause ?? 'REVOKED',
      actor_kind: ctx.actorKind,
      withdrawn_at: now,
      intent_id: spec.intentId,
    },
  });
}

export async function lockGrantKey(
  tx: Prisma.TransactionClient,
  ctx: AlumniConsentCtx,
  table: string,
  key: Record<string, string>,
): Promise<void> {
  const lock = `${table}:${ctx.tenantId}:${ctx.alumniId}:${Object.values(key).join(':')}`;
  await tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lock}, 0))`,
  );
}

export function latestGrant(
  table: GrantTable,
  ctx: AlumniConsentCtx,
  key: Record<string, string>,
): Promise<GrantRow | null> {
  return table.findFirst({
    where: { ...scopedWhere(ctx), ...key },
    orderBy: { version: 'desc' },
  });
}

function assertWindow(
  grant: NonNullable<GrantWriteSpec['grant']>,
  now: Date,
): void {
  if (
    grant.window_end.getTime() <= grant.window_start.getTime() ||
    grant.window_end.getTime() <= now.getTime()
  ) {
    throw new DomainException(
      ErrorCode.ALUMNI_GRANT_EXPIRED,
      'A grant window must end after it starts and after now',
    );
  }
}

/** Writes one grant or revocation version inside the caller's transaction. */
export async function writeGrantVersionTx(
  deps: AlumniConsentDeps,
  tx: Prisma.TransactionClient,
  ctx: AlumniConsentCtx,
  spec: GrantWriteSpec,
  now: Date,
): Promise<GrantRow | null> {
  const table = grantTable(tx, spec.table);
  await lockGrantKey(tx, ctx, spec.table, spec.key);
  const replay = await table.findFirst({
    where: {
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      intent_id: spec.intentId,
    },
  });
  if (
    assertSameIntent(
      replay ? { ...replay, withdrawal: replay.revoked_at !== null } : null,
      {
        alumni_id: ctx.alumniId,
        actor_id: ctx.actorUserId,
        ...spec.key,
        version: spec.expectedVersion + 1,
        withdrawal: !spec.grant,
        ...(spec.grant ?? {}),
      },
    )
  ) {
    return replay;
  }
  const latest = await latestGrant(table, ctx, spec.key);
  if ((latest?.version ?? 0) !== spec.expectedVersion) {
    throw new DomainException(
      ErrorCode.ALUMNI_GRANT_VERSION_CONFLICT,
      'The grant changed since it was read',
      { current_version: latest?.version ?? 0 },
    );
  }
  if (!spec.grant) {
    // Revoking nothing (no row, or already revoked) has no effect.
    if (!latest || latest.revoked_at) return latest;
  } else {
    assertWindow(spec.grant, now);
  }
  const base = spec.grant ?? {
    audience: latest!.audience,
    window_start: latest!.window_start,
    window_end: latest!.window_end,
  };
  const created = await table.create({
    data: {
      ...scopedWhere(ctx),
      ...spec.key,
      ...base,
      version: (latest?.version ?? 0) + 1,
      revoked_at: spec.grant ? null : now,
      actor_id: ctx.actorUserId,
      intent_id: spec.intentId,
    },
  });
  if (!spec.grant) await emitGrantWithdrawal(tx, ctx, spec, created, now);
  await auditConsentEvent(
    deps,
    ctx,
    spec.auditEvent,
    created.id,
    { version: created.version, purpose: spec.key.purpose },
    tx,
  );
  return created;
}

export function writeGrantVersion(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  spec: GrantWriteSpec,
): Promise<GrantRow | null> {
  const now = deps.now();
  return deps.prisma.$transaction((tx) =>
    writeGrantVersionTx(deps, tx, ctx, spec, now),
  );
}

/** Read-side projection of a grant; never exposes receipts to non-subjects. */
export function grantView(row: GrantRow | null, at: Date) {
  const state: GrantState = grantStateAt(row, at);
  return {
    state,
    version: row?.version ?? 0,
    audience: state === 'GRANTED' ? row!.audience : null,
    window_end: state === 'GRANTED' ? row!.window_end.toISOString() : null,
  };
}
