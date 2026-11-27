import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  AlumniAudience,
  AlumniDisclosableField,
  AlumniGrantPurpose,
  FieldGrant,
} from '../common/graph-alumni-profile-consent-policy-helper';
import type {
  AlumniConsentCtx,
  AlumniConsentDeps,
} from './alumni-consent-context.helper';
import {
  grantTable,
  grantView,
  writeGrantVersion,
} from './alumni-grant-versioning.helper';

/**
 * BPB-ALUMNI-PROFILE-CONSENT D3 - field visibility grants (FR-007, FR-012).
 * Each (field, purpose, audience) is its own versioned grant with a window
 * and a receipt. Granting industry never touches employer, location, contact
 * or biography: they are different keys.
 */

export interface PutFieldVisibilityInput {
  purpose: AlumniGrantPurpose;
  audience: AlumniAudience;
  window_start: Date;
  window_end: Date;
  expected_version: number;
  intent_id: string;
}

function assertSubject(ctx: AlumniConsentCtx): void {
  if (ctx.actorKind !== 'SUBJECT') {
    throw new DomainException(
      ErrorCode.ALUMNI_CONSENT_REQUIRED,
      'Only the alumnus can change field visibility',
    );
  }
}

export async function putFieldVisibility(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  field: AlumniDisclosableField,
  input: PutFieldVisibilityInput,
) {
  assertSubject(ctx);
  // FR-008: a contact value is never a directory field. Its disclosure is the
  // purpose-bound contact capability, so a CONTACT visibility grant may only
  // name a non-directory purpose.
  if (field === 'CONTACT' && input.purpose === 'DIRECTORY') {
    throw new DomainException(
      ErrorCode.ALUMNI_FIELD_NOT_GRANTED,
      'Contact values are never disclosed through the directory',
    );
  }
  const key = { field, purpose: input.purpose, audience: input.audience };
  const row = await writeGrantVersion(deps, ctx, {
    table: 'alumni_field_visibility_grants',
    key,
    intentId: input.intent_id,
    expectedVersion: input.expected_version,
    grant: {
      audience: input.audience,
      window_start: input.window_start,
      window_end: input.window_end,
    },
    auditEvent: 'alumni.visibility.changed',
  });
  return { ...key, ...grantView(row, deps.now()) };
}

export async function revokeFieldVisibility(
  deps: AlumniConsentDeps,
  ctx: AlumniConsentCtx,
  field: AlumniDisclosableField,
  input: {
    purpose: AlumniGrantPurpose;
    audience: AlumniAudience;
    expected_version: number;
    intent_id: string;
  },
) {
  assertSubject(ctx);
  const key = { field, purpose: input.purpose, audience: input.audience };
  const row = await writeGrantVersion(deps, ctx, {
    table: 'alumni_field_visibility_grants',
    key,
    intentId: input.intent_id,
    expectedVersion: input.expected_version,
    auditEvent: 'alumni.visibility.changed',
  });
  return { ...key, ...grantView(row, deps.now()) };
}

/**
 * Latest version of every field grant for a bounded set of alumni (one page,
 * at most 100 ids), scoped to tenant and the caller's leaf schools.
 */
export async function loadLatestFieldGrants(
  deps: Pick<AlumniConsentDeps, 'prisma'>,
  tenantId: string,
  organizationIds: string[] | null,
  alumniIds: string[],
): Promise<Map<string, FieldGrant[]>> {
  const ids = alumniIds.slice(0, 100);
  const out = new Map<string, FieldGrant[]>();
  if (ids.length === 0) return out;
  const rows = await grantTable(
    deps.prisma,
    'alumni_field_visibility_grants',
  ).findMany({
    where: {
      tenant_id: tenantId,
      ...(organizationIds ? { organization_id: { in: organizationIds } } : {}),
      alumni_id: { in: ids },
    },
    orderBy: [
      { alumni_id: 'asc' },
      { field: 'asc' },
      { purpose: 'asc' },
      { audience: 'asc' },
      { version: 'desc' },
    ],
    distinct: ['alumni_id', 'field', 'purpose', 'audience'],
    // 9 fields x 5 purposes x 2 audiences latest versions per alumnus at most.
    take: ids.length * 90,
  });
  for (const row of rows) {
    const list = out.get(row.alumni_id) ?? [];
    list.push(row as unknown as FieldGrant);
    out.set(row.alumni_id, list);
  }
  return out;
}
