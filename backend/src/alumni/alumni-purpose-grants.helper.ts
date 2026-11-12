import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_GRANT_PURPOSES,
  isGrantEffective,
  type AlumniAudience,
  type AlumniGrantPurpose,
  type AlumniPurpose,
} from '../common/graph-alumni-profile-consent-policy-helper';
import {
  scopedWhere,
  type AlumniConsentCtx,
  type AlumniConsentDeps,
} from './alumni-consent-context.helper';
import {
  grantTable,
  grantView,
  latestGrant,
  writeGrantVersion,
} from './alumni-grant-versioning.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - independent purpose grants (FR-010, FR-015,
 * US-50.4). Each purpose is its own partition: a read for one purpose never
 * consults another's grant, a donation is never a grant, and no row reads as
 * NONE. Only the subject may write (the caller passes a subject context).
 */

/** Event name the directory, mentorship and fundraising features consume. */
export const ALUMNI_GRANT_WITHDRAWN_EVENT = 'alumni.grant.revoked';

export interface PutPurposeGrantInput {
  audience: AlumniAudience;
  window_start: Date;
  window_end: Date;
  expected_version: number;
  intent_id: string;
}

function assertSubject(ctx: AlumniConsentCtx): void {
  if (ctx.actorKind !== 'SUBJECT') {
    // Staff record, view and act within capability but never grant on the
    // alumnus's behalf (Data Ownership: subject authority).
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_REQUIRED,
      'Only the alumnus can change their own grants',
    );
  }
}

export async function putPurposeGrant(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  purpose: AlumniPurpose,
  input: PutPurposeGrantInput,
) {
  assertSubject(ctx);
  const row = await writeGrantVersion(deps, ctx, {
    table: 'alumni_purpose_grants',
    key: { purpose },
    intentId: input.intent_id,
    expectedVersion: input.expected_version,
    grant: {
      audience: input.audience,
      window_start: input.window_start,
      window_end: input.window_end,
    },
    auditEvent: 'alumni.grant.created',
  });
  return { purpose, ...grantView(row, deps.now()) };
}

export async function revokePurposeGrant(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  purpose: AlumniGrantPurpose,
  input: { expected_version: number; intent_id: string },
) {
  assertSubject(ctx);
  const row = await writeGrantVersion(deps, ctx, {
    table: 'alumni_purpose_grants',
    key: { purpose },
    intentId: input.intent_id,
    expectedVersion: input.expected_version,
    auditEvent: ALUMNI_GRANT_WITHDRAWN_EVENT,
  });
  return { purpose, ...grantView(row, deps.now()) };
}

/** FR-001: every purpose state; a missing row is NONE (opt-out). */
export async function readPurposeGrantStates(
  deps: Pick<AlumniConsentDeps, 'prisma' | 'now'>,
  ctx: AlumniConsentCtx,
) {
  const at = deps.now();
  const table = grantTable(deps.prisma, 'alumni_purpose_grants');
  const rows = await Promise.all(
    ALUMNI_GRANT_PURPOSES.map((purpose) =>
      latestGrant(table, ctx, { purpose }),
    ),
  );
  return ALUMNI_GRANT_PURPOSES.map((purpose, i) => ({
    purpose,
    ...grantView(rows[i], at),
  }));
}

/**
 * FR-015 consumer check: the ONLY question a dependent projection (lookup,
 * count, export, cache, queued communication) may ask before a new access or
 * dispatch. It reads the latest version of exactly one purpose at evaluation
 * time; a revoked or expired version answers false and nothing else (another
 * purpose, a donation) is consulted.
 */
export async function isPurposeAuthorized(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  ctx: Pick<AlumniConsentCtx, 'tenantId' | 'organizationId' | 'alumniId'>,
  purpose: AlumniGrantPurpose,
  audience: AlumniAudience,
  at: Date,
): Promise<boolean> {
  const latest = await grantTable(
    deps.prisma,
    'alumni_purpose_grants',
  ).findFirst({
    where: { ...scopedWhere(ctx as AlumniConsentCtx), purpose },
    orderBy: { version: 'desc' },
  });
  return (
    !!latest && latest.audience === audience && isGrantEffective(latest, at)
  );
}

/**
 * FR-015 bulk filter for recipient selection: keeps only alumni whose latest
 * version of `purpose` is effective for `audience` now. Bounded by the caller's
 * page (at most 100 ids).
 */
export async function filterAuthorizedAlumni(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  scope: { tenantId: string; organizationId: string },
  alumniIds: string[],
  purpose: AlumniGrantPurpose,
  audience: AlumniAudience,
  at: Date,
): Promise<string[]> {
  const ids = alumniIds.slice(0, 100);
  if (ids.length === 0) return [];
  const rows = await grantTable(deps.prisma, 'alumni_purpose_grants').findMany({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      alumni_id: { in: ids },
      purpose,
    },
    orderBy: [{ alumni_id: 'asc' }, { version: 'desc' }],
    // Latest version per alumnus only: one row each, bounded by ids.
    distinct: ['alumni_id'],
    take: ids.length,
  });
  const latest = new Map(rows.map((row) => [row.alumni_id, row]));
  return ids.filter((id) => {
    const row = latest.get(id);
    return !!row && row.audience === audience && isGrantEffective(row, at);
  });
}
